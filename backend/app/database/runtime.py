from pathlib import Path

from alembic.script import ScriptDirectory
from redis.asyncio import Redis
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import Settings


class Runtime:
    def __init__(self, settings: Settings) -> None:
        self.engine = create_async_engine(
            settings.database_url,
            pool_size=3,
            max_overflow=1,
            pool_timeout=2,
            pool_pre_ping=True,
            hide_parameters=True,
            connect_args={"connect_timeout": 3},
        )
        self.cache = Redis.from_url(
            settings.redis_url, socket_connect_timeout=2, socket_timeout=2, max_connections=6
        )
        migrations = Path(__file__).resolve().parents[2] / "migrations"
        self.head = ScriptDirectory(str(migrations)).get_current_head()

    async def postgres(self) -> bool:
        async with self.engine.connect() as connection:
            revision = await connection.scalar(text("SELECT version_num FROM alembic_version"))
            return self.head is not None and revision == self.head

    async def redis(self) -> bool:
        return bool(await self.cache.ping())

    async def close(self) -> None:
        await self.cache.aclose()
        await self.engine.dispose()
