from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import Field

from app.analytics.engine import Filters, summary
from app.api.v1.accounts import protect
from app.services.access import DB, Tenant

analytics = APIRouter(tags=["analytics"], dependencies=[Depends(protect)])


@analytics.get("/dashboard/summary")
async def dashboard(
    conn: DB, scope: Tenant, filters: Annotated[Filters, Query()]
) -> dict[str, Any]:
    data = await summary(conn, scope, filters)
    if "details" not in scope.rights:
        for key in ["customer", "stock", "product"]:
            data.pop(key, None)
    return data


class Detail(Filters):
    page: int = Field(default=1, ge=1, le=5000)
    limit: int = Field(default=25, ge=1, le=100)
    direction: Literal["asc", "desc"] = "desc"


@analytics.get("/analytics/{kind}")
async def detail(
    kind: Literal[
        "sales", "revenue", "profit", "products", "inventory", "customers", "branches"
    ],
    conn: DB,
    scope: Tenant,
    filters: Annotated[Detail, Query()],
) -> dict[str, Any]:
    scope.require("customers" if kind == "customers" else "details")
    data = await summary(conn, scope, filters)
    source = {
        "branches": "branch",
        "inventory": "stock",
        "customers": "customer",
        "products": "product",
    }.get(kind, "series")
    rows = data.get(source, [])
    if (filters.direction == "desc") == (source in {"stock", "series"}):
        rows = rows[::-1]
    offset = (filters.page - 1) * filters.limit
    return dict(
        data=rows[offset : offset + filters.limit],
        total=len(rows),
        currency=filters.currency,
        start=filters.start,
        end=filters.end,
        quality=data.get("quality", "coverage"),
    )
