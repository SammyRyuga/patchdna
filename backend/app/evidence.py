import re
from dataclasses import dataclass

from .contracts import IncidentInput


@dataclass(frozen=True)
class Evidence:
    error_type: str
    fingerprint: str
    observations: tuple[str, ...]


def parse(incident: IncidentInput) -> Evidence:
    logs = incident.logs.lower()
    if not re.search(r"pool.{0,35}(exhaust|timeout)|connection.{0,35}(exhaust|timeout)", logs):
        return Evidence("unclassified", "unknown", ())
    if "after_drain_checked_out > 0" in logs and "release_missing=true" in logs:
        return Evidence("pool_exhaustion", "cleanup_leak", (
            "The log reports checked-out connections after traffic drained.",
            "The request trace reports missing releases.",
        ))
    if "after_drain_checked_out=0" in logs and "queue_depth_spike=true" in logs:
        return Evidence("pool_exhaustion", "burst_load", (
            "The log reports every connection returned after traffic drained.",
            "The request trace reports a queue-depth spike.",
        ))
    return Evidence("pool_exhaustion", "unknown", ("The log reports connection pool exhaustion.",))


def applicability(current: Evidence, historical: str,
                  current_environment: str = "", historical_environment: str = "") -> tuple[str, str]:
    if "unknown" in (current.fingerprint, historical):
        return "uncertain", "The current or historical release behavior is unknown."
    if current.fingerprint == historical:
        if current_environment and historical_environment and current_environment != historical_environment:
            return "uncertain", "Release behavior matches, but the recorded operating environments differ."
        return "match", "Release behavior and the pool failure mechanism agree."
    return "different", "The current drain behavior differs from the historical incident."


def redact(logs: str) -> str:
    logs = re.sub(r"(?i)(bearer\s+)[\w./+=-]+", r"\1[redacted]", logs)
    logs = re.sub(r"(?i)((?:api[_-]?key|password|secret|token)\s*[:=]\s*)\S+", r"\1[redacted]", logs)
    return re.sub(r"(?i)(\w+://)[^/\s@]+@", r"\1[redacted]@", logs)
