from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from app.main import create_app


def config(**kwargs: str) -> Settings:
    return Settings.model_validate({"postgres_password": uuid4().hex, **kwargs})


class FakeProbes:
    def __init__(self, database: bool, cache: bool) -> None:
        self.database = database
        self.cache = cache
        self.closed = False

    async def postgres(self) -> bool:
        return self.database

    async def redis(self) -> bool:
        if not self.cache:
            raise ConnectionError("sensitive driver message")
        return True

    async def close(self) -> None:
        self.closed = True


@pytest.mark.parametrize(
    "database,cache", [(True, True), (True, False), (False, True), (False, False)]
)
def test_readiness_and_lifespan(database: bool, cache: bool) -> None:
    probes = FakeProbes(database, cache)
    with TestClient(create_app(config(), probes)) as client:
        assert client.get("/health").json() == {"status": "ok"}
        result = client.get("/ready")
        assert result.status_code == (200 if database and cache else 503)
        assert result.json() == {
            "status": "ready" if database and cache else "degraded",
            "postgres": "ok" if database else "unavailable",
            "redis": "ok" if cache else "unavailable",
        }
        assert result.headers["cache-control"] == "no-store"
    assert probes.closed


def test_version_and_openapi() -> None:
    with TestClient(
        create_app(config(app_env="development"), FakeProbes(True, True))
    ) as client:
        assert client.get("/api/v1/status").json()["version"] == "v1"
        schema = client.get("/openapi.json").json()
        assert "503" in schema["paths"]["/ready"]["get"]["responses"]
        assert client.get("/docs").status_code == 200


def test_error_contract_and_production_docs() -> None:
    with TestClient(create_app(config(app_env="production"), FakeProbes(True, True))) as client:
        missing = client.get("/docs")
        assert missing.status_code == 404
        body = missing.json()
        assert body["error"]["code"] == "not_found"
        assert UUID(body["request_id"]).version == 4
        assert body["request_id"] == missing.headers["x-request-id"]
        assert client.post("/health").status_code == 405
        assert client.get("/health").headers["x-request-id"] != body["request_id"]


def test_internal_error_is_private() -> None:
    app = create_app(config(), FakeProbes(True, True))

    @app.get("/fail")
    async def fail() -> None:
        raise RuntimeError("sensitive driver message")

    with TestClient(app) as client:
        response = client.get("/fail")
        assert response.status_code == 500
        assert "sensitive" not in response.text
        assert response.json()["error"]["code"] == "internal_error"


def test_settings() -> None:
    with pytest.raises(ValidationError):
        Settings(postgres_password=SecretStr("short"))
    with pytest.raises(ValidationError):
        config(app_timezone="Cambodia/Unknown")
    settings = config()
    assert settings.postgres_password.get_secret_value() not in str(settings.database_url)
