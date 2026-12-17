import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import desc, func, select

from app.config import get_settings
from app.contracts import AnalyzeInput, DemoInput, IncidentInput, RecallInput, Repair, VerifyInput
from app.frontend import FrontendFiles
from app.investigation import create_incident, get_or_404, investigate, verify_attempt
from app.memory import HindsightMemory, ProviderError
from app.reasoning import GroqReasoner
from app.responses import AttemptView, ComparisonView, IncidentDetail, IncidentView, RunView
from app.storage import Attempt, Base, Comparison, Incident, Run, database
from app.verification import LABELS, sample

log = logging.getLogger("uvicorn.error")


class BodyLimit:
    def __init__(self, app, limit=96_000):
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return
        data = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            data.extend(message.get("body", b""))
            if len(data) > self.limit:
                await JSONResponse({"detail": "Request exceeds the 96 KB limit."}, 413)(scope, receive, send)
                return
            if not message.get("more_body"):
                break

        sent = False

        async def replay():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": bytes(data)}
            return await receive()

        await self.app(scope, replay, send)


def create_app(settings=None, memory=None, groq=None):
    settings = settings or get_settings()
    memory = memory or HindsightMemory(settings)
    groq = groq or GroqReasoner(settings)
    engine, session = database(settings.database_url)

    @asynccontextmanager
    async def lifespan(_):
        Base.metadata.create_all(engine)
        log.info("PatchDNA SQLite initialized")
        yield
        engine.dispose()

    app = FastAPI(title="PatchDNA", version="1.0.0", lifespan=lifespan)
    app.add_middleware(BodyLimit)
    app.add_middleware(
        CORSMiddleware, allow_origins=[settings.frontend_url.rstrip("/")],
        allow_methods=["GET", "POST"], allow_headers=["Content-Type"],
    )

    @app.exception_handler(ProviderError)
    async def provider_error(_, exc):
        return JSONResponse({"detail": str(exc)}, status_code=503)

    def get_db():
        with session() as db:
            yield db

    def scope_access(scope):
        if scope not in {"demo", "workspace"}:
            raise HTTPException(422, "Choose demo or workspace scope.")
        if settings.demo_only and scope == "workspace":
            raise HTTPException(403, "This deployment accepts synthetic demo incidents only.")

    def accessible_incident(db, incident_id):
        item = get_or_404(db, Incident, incident_id)
        scope_access("demo" if item.scenario else "workspace")
        return item

    def accessible_run(db, run_id):
        run = get_or_404(db, Run, run_id)
        return run, accessible_incident(db, run.incident_id)

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    @app.get("/api/system/status")
    def status():
        memory_state, documents, note = "connected", None, None
        try:
            documents = memory.browse("demo")["total"]
        except ProviderError as exc:
            memory_state = "unavailable" if settings.hindsight_api_key.get_secret_value() else "setup_required"
            note = str(exc)
        return {"api": "online", "hindsight": memory_state, "memory_count": documents, "warning": note,
                "groq": "configured" if settings.groq_api_key.get_secret_value() else "setup_required",
                "model": settings.groq_model, "demo_only": settings.demo_only}

    @app.get("/api/incidents", response_model=list[IncidentView])
    def list_incidents(db=Depends(get_db)):
        stmt = select(Incident).order_by(desc(Incident.created_at)).limit(50)
        if settings.demo_only:
            stmt = stmt.where(Incident.scenario.is_not(None))
        return [item.view() for item in db.scalars(stmt)]

    @app.post("/api/incidents", status_code=201, response_model=IncidentView)
    def new_incident(data: IncidentInput, db=Depends(get_db)):
        scope_access("workspace")
        return create_incident(db, data).view()

    @app.get("/api/incidents/{incident_id}", response_model=IncidentDetail)
    def get_incident(incident_id: str, db=Depends(get_db)):
        incident = accessible_incident(db, incident_id)
        runs = db.scalars(select(Run).where(Run.incident_id == incident_id).order_by(desc(Run.created_at)).limit(30))
        return {**incident.view(), "runs": [run.view() for run in runs]}

    @app.post("/api/incidents/{incident_id}/analyze", response_model=RunView)
    def analyze(incident_id: str, data: AnalyzeInput, db=Depends(get_db)):
        incident = accessible_incident(db, incident_id)
        return investigate(db, incident, data.memory, memory, groq).view()

    @app.get("/api/runs/{run_id}/attempts", response_model=list[AttemptView])
    def attempts(run_id: str, db=Depends(get_db)):
        accessible_run(db, run_id)
        return [item.view() for item in db.scalars(
            select(Attempt).where(Attempt.run_id == run_id).order_by(Attempt.created_at)
        )]

    @app.post("/api/runs/{run_id}/verify", response_model=AttemptView)
    def verify(run_id: str, data: VerifyInput, db=Depends(get_db)):
        run, incident = accessible_run(db, run_id)
        chosen = data.repair or (Repair(run.diagnosis["proposed_repair"]) if run.diagnosis else None)
        if chosen is None or chosen == Repair.BASELINE:
            raise HTTPException(422, "Select an allowlisted repair or generate a proposal first.")
        return verify_attempt(db, incident, run, chosen, memory).view()

    @app.get("/api/dashboard")
    def dashboard(db=Depends(get_db)):
        query = select(Incident.id, Incident.service, Incident.scenario, Incident.created_at)
        if settings.demo_only:
            query = query.where(Incident.scenario.is_not(None))
        items = db.execute(query.order_by(desc(Incident.created_at)).limit(8)).mappings().all()
        total = db.scalar(select(func.count()).select_from(query.subquery()))
        finished = db.execute(select(Attempt.experience, Attempt.created_at)
                              .join(Run).join(Incident).where(Incident.scenario.is_not(None))).all()
        resolved = {exp["incident_id"] for exp, _ in finished if exp["verification"]["passed"]}
        failed = sum(not exp["verification"]["passed"] for exp, _ in finished)
        series = {}
        for exp, date in finished:
            key = date[:10]
            counts = series.setdefault(key, {"day": key, "passed": 0, "failed": 0})
            counts["passed" if exp["verification"]["passed"] else "failed"] += 1
        service_rows = db.execute(query).all()
        services = {}
        for incident_id, service, _, _ in service_rows:
            counts = services.setdefault(service, {"service": service, "total": 0, "resolved": 0})
            counts["total"] += 1
            counts["resolved"] += incident_id in resolved
        return {"total": total, "resolved": len(resolved), "failed": failed, "activity": sorted(series.values(), key=lambda k: k["day"])[-14:],
                "recent": [{**item, "resolved": item["id"] in resolved} for item in items],
                "services": sorted(services.values(), key=lambda item: item["service"])[:12]}

    @app.get("/api/memories")
    def memories(scope: str = "demo", offset: int = Query(0, ge=0, le=10000)):
        scope_access(scope)
        return memory.browse(scope, offset)

    @app.post("/api/memories/recall")
    def recall(data: RecallInput):
        scope_access(data.scope)
        return {"items": memory.recall(data.scope, data.query), "bank": memory.bank(data.scope)}

    @app.post("/api/memories/reflect")
    def reflect(data: RecallInput):
        scope_access(data.scope)
        return memory.reflect(data.scope, data.query)

    @app.get("/api/demo/scenarios")
    def scenarios():
        return [{"id": key, "label": label, **sample(key).model_dump()} for key, label in LABELS.items()]

    @app.post("/api/demo/seed", status_code=201, response_model=IncidentView)
    def seed(data: DemoInput, db=Depends(get_db)):
        return create_incident(db, sample(data.scenario), data.scenario).view()

    @app.post("/api/demo/run", response_model=ComparisonView)
    def compare(data: DemoInput, db=Depends(get_db)):
        incident = create_incident(db, sample(data.scenario), data.scenario)
        branches = []
        for enabled in (False, True):
            run = investigate(db, incident, enabled, memory, groq, checkout_only=True)
            result = None
            if run.diagnosis:
                repair = Repair(run.diagnosis["proposed_repair"])
                if repair not in {Repair.MANUAL, Repair.BASELINE}:
                    result = verify_attempt(db, incident, run, repair, memory, retain=False).view()
            branches.append({"run": run.view(), "attempt": result})
        record = {"incident": incident.view(), "branches": branches, "created_at": incident.created_at}
        db.add(Comparison(result=record))
        db.commit()
        return record

    @app.get("/api/demo/comparison", response_model=ComparisonView | None)
    def last_comparison(db=Depends(get_db)):
        record = db.scalar(select(Comparison).order_by(desc(Comparison.created_at)).limit(1))
        return record.result if record else None

    if settings.frontend_dist_dir is not None:
        if not (settings.frontend_dist_dir / "index.html").is_file():
            raise RuntimeError("FRONTEND_DIST_DIR must contain the built Vite index.html.")
        app.mount("/", FrontendFiles(directory=settings.frontend_dist_dir, html=True), name="frontend")

    return app


app = create_app()
