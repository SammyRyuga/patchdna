import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.contracts import Experience, IncidentInput, Repair
from app.evidence import applicability, parse, redact
from app.memory import ProviderError, HindsightMemory
from app.reasoning import GroqReasoner
from app.verification import sample, verify
from main import create_app
from tests.providers import hindsight_server, mock_reasoner


def config(tmp_path, **extra):
    return Settings(_env_file=None, database_url=f"sqlite:///{(tmp_path / 'patchdna.db').as_posix()}",
                    hindsight_api_key=extra.pop("hindsight_api_key", ""),
                    groq_api_key=extra.pop("groq_api_key", ""), **extra)


def test_input_and_parsing():
    assert parse(sample("checkout")).fingerprint == "cleanup_leak"
    assert parse(sample("traffic")).fingerprint == "burst_load"
    assert parse(IncidentInput(service=" demo ", logs="pool exhausted", environment="local")).fingerprint == "unknown"
    with pytest.raises(ValidationError):
        IncidentInput(service=" ", logs="x", environment="local")
    assert redact("password=secret Authorization: Bearer xyz") == "password=[redacted] Authorization: Bearer [redacted]"


@pytest.mark.parametrize(("scenario", "repair", "expected", "rejected", "remaining"), [
    ("checkout", Repair.CAPACITY, False, 16, 8),
    ("checkout", Repair.CLEANUP, True, 0, 0),
    ("billing", Repair.CLEANUP, True, 0, 0),
    ("traffic", Repair.CLEANUP, False, 5, 0),
    ("traffic", Repair.SHED, True, 0, 0),
    ("traffic", Repair.CAPACITY, False, 1, 0),
])
def test_pool_simulation(scenario, repair, expected, rejected, remaining):
    result = verify(scenario, repair)
    assert (result.passed, result.rejected, result.open_after_drain) == (expected, rejected, remaining)


def test_context_matching():
    assert applicability(parse(sample("billing")), "cleanup_leak")[0] == "match"
    assert applicability(parse(sample("traffic")), "cleanup_leak")[0] == "different"
    assert applicability(parse(sample("billing")), "unknown")[0] == "uncertain"


def seed(client, scenario):
    response = client.post("/api/demo/seed", json={"scenario": scenario})
    assert response.status_code == 201
    return response.json()


def analyze(client, item, memory=True):
    response = client.post(f"/api/incidents/{item['id']}/analyze", json={"memory": memory})
    assert response.status_code == 200
    return response.json()


def test_api_missing_keys_validation_and_local_results(tmp_path):
    with TestClient(create_app(config(tmp_path))) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        assert client.get("/api/system/status").json()["hindsight"] == "setup_required"
        assert client.get("/api/memories").status_code == 503
        assert client.get("/api/incidents/missing").status_code == 404
        assert client.post("/api/incidents", content=b"x" * 96_001).status_code == 413
        assert client.post("/api/incidents", json={"service": "x"}).status_code == 422
        item = seed(client, "checkout")
        run = analyze(client, item)
        assert run["diagnosis"] is None
        assert "GROQ_API_KEY" in run["warning"]
        assert "HINDSIGHT_API_KEY" in run["warning"]
        route = f"/api/runs/{run['id']}/verify"
        assert client.post(route, json={"repair": "echo-anything"}).status_code == 422
        attempt = client.post(route, json={"repair": "increase_pool"}).json()
        assert attempt["retention"] == "failed"
        assert not attempt["experience"]["verification"]["passed"]
        assert client.post(route, json={"repair": "increase_pool"}).json()["id"] == attempt["id"]
        assert client.get("/api/dashboard").json()["failed"] == 1
    with TestClient(create_app(config(tmp_path))) as fresh:
        assert fresh.get(f"/api/incidents/{item['id']}").json()["runs"][0]["id"] == run["id"]
        assert len(fresh.get(f"/api/runs/{run['id']}/attempts").json()) == 1


def test_real_sdk_mock_http_memory_loop_and_counterexample(tmp_path):
    captured = []
    with hindsight_server() as (url, remote):
        settings = config(tmp_path, hindsight_api_key="test-hindsight", groq_api_key="test-groq", hindsight_base_url=url)
        with TestClient(create_app(settings, groq=mock_reasoner(settings, captured))) as client:
            checkout = seed(client, "checkout")
            run = analyze(client, checkout)
            assert run["memory_state"] == "recalled"
            endpoint = f"/api/runs/{run['id']}/verify"
            saved = [
                client.post(endpoint, json={"repair": repair}).json()
                for repair in ("increase_pool", "restore_cleanup")
            ]
            assert all(item["retention"] == "saved" for item in saved)
            assert [item["experience"]["verification"]["passed"] for item in saved] == [False, True]
            assert saved[0]["experience"]["confirmed_fix"] is None
            assert saved[1]["experience"]["confirmed_fix"] == "restore_cleanup"
            for row in remote["documents"]["patchdna-demo"].values():
                experience = Experience.model_validate_json(row["content"].split("\n", 1)[1])
                assert experience.incident_id == checkout["id"]
                assert row["metadata"]["evidence"] == experience.verification.evidence[-1]
        # New application and SQLite file. Earlier documents can only arrive over HTTP.
        fresh_dir = tmp_path / "fresh"
        fresh_dir.mkdir()
        settings = settings.model_copy(update={"database_url": f"sqlite:///{(fresh_dir / 'new.db').as_posix()}"})
        with TestClient(create_app(settings, groq=mock_reasoner(settings, captured))) as fresh:
            billing = seed(fresh, "billing")
            result = analyze(fresh, billing)
            assert {record["id"] for record in result["evidence"]} == {item["id"] for item in saved}
            assert result["diagnosis"]["supporting_memory_ids"] == [saved[1]["id"]]
            assert result["diagnosis"]["caution_memory_ids"] == [saved[0]["id"]]
            traffic = analyze(fresh, seed(fresh, "traffic"))
            assert all(record["applicability"] == "different" for record in traffic["evidence"])
            assert traffic["diagnosis"]["supporting_memory_ids"] == []
            assert traffic["diagnosis"]["proposed_repair"] == "bound_concurrency"
            comparison = fresh.post("/api/demo/run", json={"scenario": "billing"}).json()
            without, with_memory = comparison["branches"]
            assert not without["run"]["evidence"] and with_memory["run"]["evidence"]
            assert without["attempt"]["retention"] == with_memory["attempt"]["retention"] == "disabled"
            assert without["attempt"]["experience"]["verification"]["passed"]
            assert with_memory["attempt"]["experience"]["verification"]["passed"]
            first, second = captured[-2:]
            assert first["model"] == second["model"] == "openai/gpt-oss-120b"
            assert first["messages"][0] == second["messages"][0]
            body_a, body_b = [json.loads(payload["messages"][1]["content"]) for payload in (first, second)]
            assert body_a.pop("historical_evidence") == []
            assert body_b.pop("historical_evidence")
            assert body_a == body_b
            assert fresh.get("/api/demo/comparison").json() == comparison
            assert fresh.get("/api/memories").json()["total"] == 2
            assert fresh.post("/api/memories/reflect", json={"query": "why checkout failed"}).is_success
            remote["offline"] = True
            assert fresh.get("/api/memories").status_code == 503
            assert analyze(fresh, billing)["memory_state"] == "degraded"
        assert len(remote["documents"]["patchdna-demo"]) == 2


def test_groq_retries_recoverable_error(tmp_path):
    calls = 0

    def transport(request):
        nonlocal calls
        calls += 1
        return httpx.Response(503 if calls == 1 else 401)

    reasoner = GroqReasoner(config(tmp_path, groq_api_key="test-groq"), httpx.MockTransport(transport))
    with pytest.raises(ProviderError, match="HTTP 401"):
        reasoner.analyze({"scenario": "checkout"}, parse(sample("checkout")), [])
    assert calls == 2


def test_cloud_transport_failure_exposes_no_fabricated_records(tmp_path):
    config_ = config(tmp_path, hindsight_api_key="test-hindsight", hindsight_base_url="http://127.0.0.1:1")
    with pytest.raises(ProviderError, match="Hindsight recall failed"):
        HindsightMemory(config_).recall("demo", "connection cleanup verification")


def test_public_demo_isolates_custom_input(tmp_path):
    with TestClient(create_app(config(tmp_path))) as first:
        item = first.post("/api/incidents", json=sample("checkout").model_dump()).json()
    with TestClient(create_app(config(tmp_path, demo_only=True))) as demo:
        assert demo.get("/api/incidents").json() == []
        assert demo.get(f"/api/incidents/{item['id']}").status_code == 403
        assert demo.get("/api/memories?scope=workspace").status_code == 403
        assert demo.post("/api/incidents", json=sample("checkout").model_dump()).status_code == 403
        assert demo.get("/api/dashboard").json()["total"] == 0
