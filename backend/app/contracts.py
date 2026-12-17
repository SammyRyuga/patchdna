from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
LogText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16000)]
Scenario = Literal["checkout", "billing", "traffic"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class IncidentInput(Input):
    service: Text
    environment: Text
    logs: LogText
    context: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""


class DemoInput(Input):
    scenario: Scenario


class AnalyzeInput(Input):
    memory: bool = True


class Repair(StrEnum):
    BASELINE = "observe"
    CAPACITY = "increase_pool"
    CLEANUP = "restore_cleanup"
    SHED = "bound_concurrency"
    MANUAL = "collect_more_evidence"


class VerifyInput(Input):
    repair: Repair | None = None


class Diagnosis(Input):
    summary: str
    likely_cause: str
    proposed_repair: Repair
    rationale: str
    uncertainty: str
    confidence: Literal["low", "medium", "high"]
    supporting_memory_ids: list[str]
    caution_memory_ids: list[str]


class Verification(Input):
    test: str
    repair: Repair
    passed: bool
    evidence: list[str]
    processed: int
    rejected: int
    open_after_drain: int


class Experience(Input):
    schema_version: Literal[1] = 1
    id: str
    incident_id: str
    service: str
    environment: str
    occurred_at: str
    recorded_at: str
    error_type: str
    log_summary: str
    context: str
    fingerprint: str
    hypothesis: str
    uncertainty: str
    confidence: Literal["low", "medium", "high"]
    verification: Verification
    confirmed_cause: str | None = None
    confirmed_fix: Repair | None = None
    supporting_ids: list[str] = Field(default_factory=list)


class RecallInput(Input):
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]
    scope: Literal["demo", "workspace"] = "demo"
