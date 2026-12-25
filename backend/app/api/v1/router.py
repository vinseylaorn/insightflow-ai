from fastapi import APIRouter

from app.schemas.status import Service

router = APIRouter(prefix="/api/v1")


@router.get("/status", tags=["system"])
async def status() -> Service:
    return Service()
