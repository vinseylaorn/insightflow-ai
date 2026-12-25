from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import Settings
from app.main import create_app
from app.models.identity import db


class Cache:
    def __init__(self) -> None:
        self.data: dict[str, bytes] = {}

    async def get(self, k: str) -> bytes | None:
        return self.data.get(k)

    async def incr(self, k: str) -> int:
        return 1

    async def expire(self, k: str, n: int) -> None:
        pass

    async def set(self, k: str, value: bytes, ex: int) -> None:
        self.data[k] = value

    async def delete(self, k: str) -> None:
        self.data.pop(k, None)


class Local:
    def __init__(self, path: Path) -> None:
        engine = create_engine(f"sqlite:///{path}")
        db.create_all(engine)
        engine.dispose()
        self.engine = create_async_engine(f"sqlite+aiosqlite:///{path}")
        self.cache = Cache()

    async def postgres(self) -> bool:
        return True

    async def redis(self) -> bool:
        return True

    async def close(self) -> None:
        await self.engine.dispose()


@pytest.fixture()
def client(tmp_path: Path) -> Iterator[TestClient]:
    cfg = Settings(
        postgres_password=SecretStr(uuid4().hex),
        app_env="development",
        mail_dir=str(tmp_path / "mail"),
    )
    with TestClient(
        create_app(cfg, Local(tmp_path / "app.db")),
        base_url="http://localhost:3310",
        headers={"x-insightflow": "1"},
    ) as c:
        yield c
