import asyncio
from datetime import date
from decimal import Decimal
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, update
from sqlalchemy.ext.asyncio import create_async_engine

from app.analytics.engine import Ledger
from app.models import commerce as c
from app.models.identity import branches
from app.seed import seed


def test_profit_and_zero() -> None:
    ledger = Ledger()
    assert ledger.values(True)[5] is None
    ledger.post(Decimal("18"), 2, Decimal(4))
    ledger.post(Decimal("-9"), -1, Decimal(4))
    ledger.expenses = Decimal(3)
    assert ledger.values(True)[1] == 2
    assert ledger.values(False)[1] is None
    ledger.post(Decimal(1), 1, None)
    assert ledger.values(True)[1] is None


def load_demo(tmp_path: Path) -> None:
    async def load() -> None:
        engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path}/app.db")
        async with engine.begin() as con:
            for _ in range(2):
                await seed(con, date(2026, 12, 24))
        await engine.dispose()

    asyncio.run(load())


def test_dashboard(client: TestClient, tmp_path: Path) -> None:
    load_demo(tmp_path)
    engine = create_engine(f"sqlite:///{tmp_path}/app.db")
    with engine.connect() as db:
        for table, count in [
            (branches, 3),
            (c.categories, 10),
            (c.products, 100),
            (c.customers, 500),
        ]:
            assert db.scalar(select(func.count()).select_from(table)) == count
        assert (db.scalar(select(func.count()).select_from(c.sales)) or 0) > 10000
    assert client.post("/api/v1/auth/demo").status_code == 200
    tenant = client.get("/api/v1/businesses").json()["businesses"][0]
    client.headers["x-business-id"] = tenant["id"]
    url = "/api/v1/dashboard/summary"
    params = {"start": "2026-11-25", "end": "2026-12-24"}
    data = client.get(url, params=params)
    assert data.status_code == 200, data.text
    body = data.json()
    assert len(body["series"]) == 30 and len(body["metrics"]) == 8
    assert body["metrics"]["low"]["value"] > 0
    value = body["metrics"]["revenue"]["value"]
    for key in ["category", "branch", "product", "customer", "payment"]:
        assert round(sum(r["value"] for r in body[key]), 2) == value
    assert client.get(url, params={**params, "branch": "invalid"}).status_code == 403
    assert client.get(url, params={**params, "start": "2027-01-01"}).status_code == 422
    assert client.get(
        url, params={**params, "start": "2025-01-01", "end": "2025-01-05"}
    ).json()["empty"]
    other = client.get(url, params={**params, "currency": "KHR"}).json()
    assert other["currency"] == "KHR" and other["metrics"]["revenue"]["value"] != value
    assert (
        client.get("/api/v1/analytics/products", params={**params, "limit": 2}).json()["total"]
        > 2
    )
    assert (
        client.get(url, params={**params, "category": next(iter(body["categories"]))}).json()[
            "metrics"
        ]["revenue"]["value"]
        < value
    )
    with engine.begin() as db:
        db.execute(update(c.coverage).values(expenses_known=False))
    assert client.get(url, params=params).json()["metrics"]["profit"]["value"] is None
    engine.dispose()


def test_missing_coverage_and_empty_orders(client: TestClient, tmp_path: Path) -> None:
    import pytest
    from fastapi import HTTPException

    from app.analytics.engine import Filters

    assert Ledger().values(True)[:4] == [0, 0, 0, 0]
    with pytest.raises(HTTPException):
        Filters(start=date(2025, 1, 1), end=date(2026, 12, 30)).days()


def test_unique_index_names() -> None:
    import sqlalchemy as sa

    from app.database.base import Base

    names = [
        x.name
        for table in Base.metadata.tables.values()
        for x in table.constraints
        if isinstance(x, sa.UniqueConstraint)
    ]
    assert len(set(names)) == len(names)
