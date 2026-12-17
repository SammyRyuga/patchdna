from typing import Literal

from pydantic import BaseModel, Field

from .contracts import Diagnosis, Experience, Scenario


class FactView(BaseModel):
    id: str
    text: str


class RecalledExperience(BaseModel):
    id: str
    metadata: dict[str, str]
    facts: list[FactView]
    applicability: Literal["match", "different", "uncertain"]
    relevance: str


class RunView(BaseModel):
    id: str
    incident_id: str
    created_at: str
    memory: bool
    memory_state: Literal["disabled", "degraded", "recalled"]
    diagnosis: Diagnosis | None
    evidence: list[RecalledExperience]
    warning: str | None


class IncidentView(BaseModel):
    service: str
    environment: str
    logs: str
    context: str
    id: str
    scenario: Scenario | None
    created_at: str


class IncidentDetail(IncidentView):
    runs: list[RunView] = Field(default_factory=list)


class AttemptView(BaseModel):
    id: str
    run_id: str
    experience: Experience
    retention: Literal["pending", "saved", "failed", "disabled"]
    retention_error: str | None


class ComparisonBranch(BaseModel):
    run: RunView
    attempt: AttemptView | None


class ComparisonView(BaseModel):
    incident: IncidentView
    created_at: str
    branches: list[ComparisonBranch]
