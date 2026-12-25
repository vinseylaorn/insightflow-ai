from typing import Literal

from pydantic import BaseModel

CheckStatus = Literal["ok", "unavailable"]


class Readiness(BaseModel):
    status: Literal["ready", "degraded"]
    postgres: CheckStatus
    redis: CheckStatus


class Health(BaseModel):
    status: Literal["ok"] = "ok"


class Service(BaseModel):
    name: str = "InsightFlow AI"
    version: str = "v1"


class ErrorDetails(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetails
    request_id: str
