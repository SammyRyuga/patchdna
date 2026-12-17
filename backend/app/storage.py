from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import JSON, ForeignKey, String, Text, UniqueConstraint, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker


def now():
    return datetime.now(timezone.utc).isoformat()


def new_id():
    return str(uuid4())


class Base(DeclarativeBase):
    pass


class Incident(Base):
    __tablename__ = "incidents"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service: Mapped[str] = mapped_column(String(100))
    environment: Mapped[str] = mapped_column(String(100))
    logs: Mapped[str] = mapped_column(Text)
    context: Mapped[str] = mapped_column(Text)
    scenario: Mapped[str | None] = mapped_column(String(12))
    created_at: Mapped[str] = mapped_column(String(40), default=now, index=True)

    def view(self):
        return {name: getattr(self, name) for name in
                ("id", "service", "environment", "logs", "context", "scenario", "created_at")}


class Run(Base):
    __tablename__ = "runs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id"), index=True)
    memory: Mapped[bool]
    diagnosis: Mapped[dict | None] = mapped_column(JSON)
    evidence: Mapped[list] = mapped_column(JSON)
    memory_state: Mapped[str]
    warning: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(String(40), default=now, index=True)

    def view(self):
        return {name: getattr(self, name) for name in
                ("id", "incident_id", "memory", "diagnosis", "evidence", "memory_state", "warning", "created_at")}


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (UniqueConstraint("run_id", "repair"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    run_id: Mapped[str] = mapped_column(ForeignKey("runs.id"), index=True)
    repair: Mapped[str]
    experience: Mapped[dict] = mapped_column(JSON)
    retention: Mapped[str]
    retention_error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

    def view(self):
        return {"id": self.id, "run_id": self.run_id, "experience": self.experience,
                "retention": self.retention, "retention_error": self.retention_error}


class Comparison(Base):
    __tablename__ = "comparisons"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    result: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[str] = mapped_column(String(40), default=now, index=True)


def database(url):
    engine = create_engine(url)
    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def enable_constraints(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA busy_timeout=5000")
    return engine, sessionmaker(engine, expire_on_commit=False)
