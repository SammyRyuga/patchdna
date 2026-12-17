from fastapi.testclient import TestClient
import pytest

from app.config import Settings
from main import create_app


def settings_for(tmp_path):
    return Settings(
        _env_file=None,
        demo_only=True,
        frontend_dist_dir=tmp_path / "dist",
        database_url=f"sqlite:///{(tmp_path / 'demo.db').as_posix()}",
        hindsight_api_key="",
        groq_api_key="",
    )


def test_production_frontend_routes_and_missing_resources(tmp_path):
    settings = settings_for(tmp_path)
    assets = settings.frontend_dist_dir / "assets"
    assets.mkdir(parents=True)
    (assets.parent / "index.html").write_text("<html>PatchDNA</html>", encoding="utf-8")
    (assets / "app-CD12803A.js").write_text("console.info('app loaded')", encoding="utf-8")

    with TestClient(create_app(settings)) as client:
        for route in ("/", "/workbench", "/workbench/example", "/memory", "/compare"):
            response = client.get(route)
            assert response.status_code == 200
            assert response.text == "<html>PatchDNA</html>"
            assert response.headers["cache-control"] == "no-cache"
        script = client.get("/assets/app-CD12803A.js")
        assert script.status_code == 200
        assert "javascript" in script.headers["content-type"]
        assert client.get("/api/health").json() == {"status": "ok"}
        for route in ("/api", "/api/unknown", "/assets/missing", "/favicon.ico", "/.env"):
            response = client.get(route)
            assert response.status_code == 404
            assert response.json() == {"detail": "Not Found"}
        assert client.post("/api/unknown", json={}).status_code == 404
        assert client.post("/workbench", json={}).status_code == 405
        assert client.get("/api/system/status").json()["demo_only"] is True


def test_missing_frontend_build_fails_at_startup(tmp_path):
    with pytest.raises(RuntimeError, match="FRONTEND_DIST_DIR"):
        create_app(settings_for(tmp_path))
