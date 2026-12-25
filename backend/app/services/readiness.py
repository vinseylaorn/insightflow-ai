import asyncio
from collections.abc import Awaitable, Callable
from typing import Protocol

from app.schemas.status import CheckStatus, Readiness


class Probes(Protocol):
    async def postgres(self) -> bool: ...
    async def redis(self) -> bool: ...
    async def close(self) -> None: ...


async def check(probe: Callable[[], Awaitable[bool]]) -> CheckStatus:
    try:
        async with asyncio.timeout(3):
            if await probe():
                return "ok"
    except Exception:
        # Do not expose driver errors, hostnames or connection parameters.
        return "unavailable"
    return "unavailable"


async def readiness(probes: Probes) -> Readiness:
    database, cache = await asyncio.gather(check(probes.postgres), check(probes.redis))
    return Readiness(
        status="ready" if database == cache == "ok" else "degraded",
        postgres=database,
        redis=cache,
    )
