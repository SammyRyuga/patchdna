from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from .contracts import Experience, IncidentInput, Repair
from .evidence import applicability, parse, redact
from .memory import ProviderError
from .storage import Attempt, Incident, Run, new_id, now
from .verification import verify




def create_incident(db, data, scenario=None):
    values = {key: redact(value) for key, value in data.model_dump().items()}
    incident = Incident(**values, scenario=scenario)
    db.add(incident)
    db.commit()
    return incident


def get_or_404(db, table, key):
    row = db.get(table, key)
    if row is None:
        raise HTTPException(404, f"{table.__name__} not found.")
    return row


def incident_evidence(incident):
    return parse(IncidentInput.model_validate(incident.view(), extra="ignore"))


def investigate(db, incident, enabled, memory, groq, checkout_only=False):
    evidence = incident_evidence(incident)
    histories, warning = [], None
    state = "disabled"
    if enabled:
        state = "recalled"
        scope = "demo" if incident.scenario else "workspace"
        query = (
            f"Past {evidence.error_type} incidents and verified repairs for {incident.service}. "
            f"Environment: {incident.environment}. Fingerprint: {evidence.fingerprint}. "
            f"{' '.join(evidence.observations)}. Compare pool capacity increase, cleanup, and traffic spikes."
        )
        try:
            for record in memory.recall(scope, query, checkout_only):
                if record["metadata"].get("incident_id") == incident.id:
                    continue
                fit, reason = applicability(
                    evidence, record["metadata"].get("fingerprint", "unknown"),
                    incident.environment, record["metadata"].get("environment", ""),
                )
                histories.append({**record, "applicability": fit, "relevance": reason})
        except ProviderError as exc:
            state, warning = "degraded", str(exc)
    decision = None
    try:
        decision = groq.analyze(
            {key: value for key, value in incident.view().items() if key not in {"id", "created_at"}},
            evidence, histories,
        )
    except ProviderError as exc:
        warning = " ".join(filter(None, (warning, str(exc))))
    run = Run(
        incident_id=incident.id, memory=enabled, evidence=histories, memory_state=state,
        diagnosis=decision.model_dump(mode="json") if decision else None, warning=warning,
    )
    db.add(run)
    db.commit()
    return run


def verify_attempt(db, incident, run, repair, memory, retain=True):
    if not incident.scenario or repair == Repair.MANUAL:
        raise HTTPException(422, "Choose a supported synthetic repair to run verification.")
    existing_query = select(Attempt).where(Attempt.run_id == run.id, Attempt.repair == repair.value)
    attempt = db.scalar(existing_query)
    if attempt is None:
        result = verify(incident.scenario, repair)
        parsed = incident_evidence(incident)
        diagnosis = run.diagnosis or {}
        experience = Experience(
            id=new_id(), incident_id=incident.id, service=incident.service,
            environment=incident.environment, occurred_at=incident.created_at, recorded_at=now(),
            error_type=parsed.error_type, log_summary=" ".join(parsed.observations),
            context=incident.context, fingerprint=parsed.fingerprint,
            hypothesis=diagnosis.get("likely_cause", "Operator-selected simulation repair"),
            uncertainty=diagnosis.get("uncertainty", "Synthetic fixture only."),
            confidence=diagnosis.get("confidence", "low"), verification=result,
            confirmed_cause=parsed.fingerprint,
            confirmed_fix=repair if result.passed else None,
            supporting_ids=diagnosis.get("supporting_memory_ids", []),
        )
        attempt = Attempt(
            id=experience.id, run_id=run.id, repair=repair.value, experience=experience.model_dump(mode="json"),
            retention="pending" if retain else "disabled",
        )
        db.add(attempt)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            attempt = db.scalar(existing_query)
            if attempt is None:
                raise
    if retain and attempt.retention in {"pending", "failed"}:
        try:
            memory.retain("demo", Experience.model_validate(attempt.experience), incident.scenario)
            state, error = "saved", None
        except ProviderError as exc:
            state, error = "failed", str(exc)
        db.execute(update(Attempt).where(Attempt.id == attempt.id, Attempt.retention != "saved")
                   .values(retention=state, retention_error=error))
        db.commit()
        db.refresh(attempt)
    return attempt
