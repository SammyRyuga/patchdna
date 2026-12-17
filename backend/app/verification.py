from dataclasses import dataclass

from .contracts import Repair, Scenario, Verification


@dataclass(frozen=True)
class Fixture:
    leaks_on_error: bool
    arrivals: tuple[int, ...]
    capacity: int = 4


FIXTURES: dict[Scenario, Fixture] = {
    "checkout": Fixture(True, (2,) * 12),
    "billing": Fixture(True, (3,) * 10),
    "traffic": Fixture(False, (2, 9, 1)),
}

LABELS = {
    "checkout": "A · Checkout connection leak",
    "billing": "B · Billing connection leak",
    "traffic": "C · Reporting traffic spike",
}


def verify(scenario: Scenario, repair: Repair) -> Verification:
    fixture = FIXTURES[scenario]
    capacity = fixture.capacity * (2 if repair == Repair.CAPACITY else 1)
    leaked = processed = rejected = pending = 0
    peak = 0
    trace = []
    for tick, arrivals in enumerate(fixture.arrivals, start=1):
        pending += arrivals
        accepted = min(pending, capacity - leaked)
        peak = max(peak, accepted + leaked)
        if repair == Repair.SHED:
            pending -= accepted
        else:
            rejected += pending - accepted
            pending = 0
        processed += accepted
        # Each fixture request exercises the simulated exception path for leaks.
        if fixture.leaks_on_error and repair != Repair.CLEANUP:
            leaked += accepted
        trace.append(f"Tick {tick:02}: arrivals={arrivals} served={accepted} queued={pending} leaked={leaked}")
    if pending:
        drained = pending if leaked < capacity else 0
        processed += drained
        rejected += pending - drained
        trace.append(f"After arrivals: served_from_queue={drained} rejected={pending - drained}")
    passed = rejected == 0 and leaked == 0 and processed == sum(fixture.arrivals)
    return Verification(
        test=f"pool-simulation/{scenario}", repair=repair, passed=passed,
        evidence=[f"Capacity={capacity}, peak checkout={peak}", *trace,
                  f"Final: served={processed}, rejected={rejected}, checked_out={leaked}"],
        processed=processed, rejected=rejected, open_after_drain=leaked,
    )


def sample(scenario: Scenario):
    from .contracts import IncidentInput

    service = {"checkout": "checkout-api", "billing": "billing-worker", "traffic": "reports-api"}[scenario]
    observed = verify(scenario, Repair.BASELINE)
    signal = (
        "after_drain_checked_out > 0 release_missing=true"
        if observed.open_after_drain else "after_drain_checked_out=0 queue_depth_spike=true"
    )
    return IncidentInput(
        service=service, environment="synthetic-staging",
        context="PostgreSQL-style pool simulation. Compare what happens after all requests drain.",
        logs=f"ERROR db.pool connection pool exhausted service={service}\n"
             f"WARN rejected={observed.rejected} {signal}\n"
             f"INFO processed={observed.processed} checked_out={observed.open_after_drain}",
    )
