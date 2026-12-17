import os
from uuid import uuid4

from fastapi.testclient import TestClient
import pytest

from app.config import Settings
from app.memory import HindsightMemory
from main import create_app
from tests.test_patchdna import analyze, seed


@pytest.mark.live
def test_live_hindsight_fresh_application_and_groq(tmp_path):
    if os.getenv("RUN_DEMO_SMOKE", "").lower() != "true":
        pytest.skip("Set RUN_DEMO_SMOKE=true to create a dedicated cloud smoke-test bank.")
    settings = Settings(
        database_url=f"sqlite:///{(tmp_path / 'first.db').as_posix()}",
        hindsight_bank_id=f"patchdna-smoke-{uuid4().hex[:10]}",
    )
    assert settings.hindsight_api_key.get_secret_value(), "HINDSIGHT_API_KEY is required for the live smoke"
    assert settings.groq_api_key.get_secret_value(), "GROQ_API_KEY is required for the live smoke"
    expected = {}
    with TestClient(create_app(settings)) as client:
        assert client.get("/api/system/status").json()["hindsight"] == "connected"
        first = seed(client, "checkout")
        run = analyze(client, first, memory=False)
        assert run["diagnosis"], run["warning"]
        for repair, passed in [("increase_pool", False), ("restore_cleanup", True)]:
            attempt = client.post(f"/api/runs/{run['id']}/verify", json={"repair": repair}).json()
            assert attempt["experience"]["verification"]["passed"] == passed
            assert attempt["retention"] == "saved", attempt["retention_error"]
            expected[attempt["id"]] = passed
    cloud = HindsightMemory(settings)
    records = cloud.recall("demo", "checkout-api connection pool exhaustion increase_pool restore_cleanup cleanup_leak")
    assert set(expected) <= {record["id"] for record in records}
    settings = settings.model_copy(update={"database_url": f"sqlite:///{(tmp_path / 'fresh.db').as_posix()}"})
    with TestClient(create_app(settings)) as fresh:
        run = analyze(fresh, seed(fresh, "billing"))
        assert run["diagnosis"], run["warning"]
        assert set(expected) & {record["id"] for record in run["evidence"]}
        print("Live isolated bank:", cloud.bank("demo"))
        print("Retained documents:", expected)
        print("Fresh incident evidence:", [record["id"] for record in run["evidence"]])
        cites = run["diagnosis"]["supporting_memory_ids"] + run["diagnosis"]["caution_memory_ids"]
        print("Model citations:", cites)
        assert set(expected) & set(cites), "Groq did not cite a retained checkout experience in this run."
