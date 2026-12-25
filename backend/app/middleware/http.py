import json
import logging
from collections.abc import Awaitable, Callable
from http import HTTPStatus
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.schemas.status import ErrorDetails, ErrorResponse

logger = logging.getLogger("insightflow.http")
logger.setLevel(logging.INFO)
if not logger.handlers:
    logger.addHandler(logging.StreamHandler())
logger.propagate = False


def failure(request: Request, status: int, code: str, message: str) -> JSONResponse:
    body = ErrorResponse(
        error=ErrorDetails(code=code, message=message), request_id=request.state.request_id
    )
    return JSONResponse(body.model_dump(), status_code=status)


def configure_http(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> Response:
        phrase = HTTPStatus(exc.status_code).phrase
        response = failure(request, exc.status_code, phrase.lower().replace(" ", "_"), phrase)
        if exc.headers:
            response.headers.update(exc.headers)
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request: Request, exc: RequestValidationError) -> Response:
        return failure(request, 422, "invalid_input", "Invalid request")

    @app.middleware("http")
    async def request_context(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        started = perf_counter()
        request.state.request_id = str(uuid4())
        event = {"request_id": request.state.request_id, "method": request.method}
        try:
            response = await call_next(request)
        except Exception as exc:
            event["exception"] = type(exc).__name__
            response = failure(request, 500, "internal_error", "Internal server error")

        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["Cache-Control"] = "no-store"
        logger.info(
            json.dumps(
                {
                    **event,
                    "route": getattr(request.scope.get("route"), "path", "unknown"),
                    "status": response.status_code,
                    "duration_ms": round((perf_counter() - started) * 1000, 2),
                }
            )
        )
        return response
