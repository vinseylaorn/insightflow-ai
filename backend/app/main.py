from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response

from app.api.v1.accounts import auth
from app.api.v1.analytics import analytics
from app.api.v1.assistant import assistant
from app.api.v1.router import router
from app.core.config import Settings, get_settings
from app.database.runtime import Runtime
from app.middleware.http import configure_http
from app.schemas.status import ErrorResponse, Health, Readiness
from app.services.readiness import Probes, readiness


def create_app(settings: Settings | None = None, probes: Probes | None = None) -> FastAPI:
    config = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        runtime = probes if probes is not None else Runtime(config)
        app.state.probes = runtime
        try:
            yield
        finally:
            await runtime.close()

    app = FastAPI(
        title="InsightFlow AI",
        version="0.1.0",
        lifespan=lifespan,
        openapi_url="/openapi.json" if config.app_env in {"development", "test"} else None,
        responses={500: {"model": ErrorResponse}},
    )
    configure_http(app)
    app.state.config = config
    app.include_router(auth, prefix="/api/v1")
    app.include_router(assistant, prefix="/api/v1")
    app.include_router(analytics, prefix="/api/v1")
    app.include_router(router)

    @app.get("/health", tags=["system"])
    async def health() -> Health:
        return Health()

    @app.get("/ready", tags=["system"], responses={503: {"model": Readiness}})
    async def ready(request: Request, response: Response) -> Readiness:
        result = await readiness(request.app.state.probes)
        if result.status != "ready":
            response.status_code = 503
        return result

    return app
