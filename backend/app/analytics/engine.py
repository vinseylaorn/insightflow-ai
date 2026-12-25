"""Scoped daily ledger. Financial arithmetic stays decimal until presentation."""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any, Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import Table, func, select
from sqlalchemy.ext.asyncio import AsyncConnection

from app.models import commerce as c
from app.models.identity import branches
from app.services.access import Scope

ZERO = Decimal(0)
DAY = timedelta(days=1)
METRICS = (
    "revenue",
    "profit",
    "expenses",
    "orders",
    "customers",
    "average",
    "inventory",
    "low",
)


class Filters(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start: date
    end: date
    branch: str = ""
    category: str = ""
    currency: Literal["USD", "KHR"] = "USD"
    lang: Literal["en", "km"] = "en"

    def days(self) -> int:
        length = (self.end - self.start).days + 1
        if length < 1 or length > 366 or self.start.year < 1900 or self.end.year > 2100:
            raise HTTPException(422)
        return length


@dataclass
class Ledger:
    revenue: Decimal = ZERO
    cost: Decimal = ZERO
    expenses: Decimal = ZERO
    missing: bool = False
    orders: set[str] = field(default_factory=set)
    customers: set[str] = field(default_factory=set)
    inventory: Decimal | None = None
    low: int | None = None

    def post(self, net: Decimal, units: int, cost: Decimal | None) -> None:
        self.revenue += net
        if cost is None and units:
            self.missing = True
        elif cost is not None:
            self.cost += cost * units

    def values(self, known: bool) -> list[Decimal | int | None]:
        profit = None if self.missing or not known else self.revenue - self.cost - self.expenses
        return [
            self.revenue,
            profit,
            self.expenses if known else None,
            len(self.orders),
            len(self.customers),
            self.revenue / len(self.orders) if self.orders else None,
            self.inventory,
            self.low,
        ]


def combine(days: list[Ledger]) -> Ledger:
    result = Ledger()
    for d in days:
        result.revenue += d.revenue
        result.cost += d.cost
        result.expenses += d.expenses
        result.missing |= d.missing
        result.orders.update(d.orders)
        result.customers.update(d.customers)
        result.inventory = d.inventory
        result.low = d.low
    return result


async def summary(conn: AsyncConnection, s: Scope, q: Filters) -> dict[str, Any]:
    n = q.days()
    allowed = s.allowed(q.branch)
    previous = q.start - DAY * n
    earliest = min(previous, q.start - 7 * DAY)

    def display(value: Decimal | int | None) -> float | int | None:
        if value is None or isinstance(value, int):
            return value
        return float(
            value.quantize(Decimal("0.01" if q.currency == "USD" else "1"), ROUND_HALF_UP)
        )

    def scoped(table: Table) -> Any:
        return (
            (table.c.business_id == s.business)
            & table.c.branch_id.in_(allowed)
            & (table.c.currency == q.currency)
        )

    cats = {
        row.id: (row.km if q.lang == "km" else row.name)
        for row in await conn.execute(
            select(c.categories).where(c.categories.c.business_id == s.business)
        )
    }
    if q.category and q.category not in cats:
        raise HTTPException(422)
    cover = list(await conn.execute(select(c.coverage).where(scoped(c.coverage))))
    payload: dict[str, Any] = dict(
        start=str(q.start),
        end=str(q.end),
        previous_start=str(previous),
        previous_end=str(q.start - DAY),
        currency=q.currency,
        categories=cats,
        timezone=s.timezone,
        version=1,
    )

    def complete(start: date, end: date) -> bool:
        return len(cover) == len(allowed) and all(
            r.start <= start and r.end >= end for r in cover
        )

    if not complete(q.start, q.end):
        return {**payload, "empty": True, "reason": "coverage"}
    known = all(r.expenses_known for r in cover)
    daily: defaultdict[date, Ledger] = defaultdict(Ledger)
    groups: dict[str, defaultdict[str, Decimal]] = {
        key: defaultdict(Decimal)
        for key in ["category", "branch", "payment", "product", "customer"]
    }
    quantities: defaultdict[str, int] = defaultdict(int)
    heat: defaultdict[tuple[int, int], Decimal] = defaultdict(Decimal)
    first: dict[str, date] = {}
    prod = c.products.c
    sale = c.sales.c
    line = c.items.c
    refund = c.refunds.c
    stmt = (
        select(
            sale.id,
            sale.day,
            sale.hour,
            sale.customer_id,
            branches.c.name.label("branch"),
            prod.name.label("product"),
            prod.category_id,
            c.customers.c.name.label("customer"),
            line.qty,
            line.price,
            line.cost,
            line.discount,
            refund.day.label("returned"),
            refund.amount,
            refund.restocked,
            c.payments.c.method,
        )
        .select_from(c.sales)
        .join(c.items, line.sale_id == sale.id)
        .join(c.products, prod.id == line.product_id)
        .join(branches, branches.c.id == sale.branch_id)
        .outerjoin(c.customers, c.customers.c.id == sale.customer_id)
        .outerjoin(c.refunds, refund.item_id == line.id)
        .outerjoin(c.payments, c.payments.c.sale_id == sale.id)
        .where(scoped(c.sales), sale.status == "completed", sale.day <= q.end)
    )
    if q.category:
        stmt = stmt.where(prod.category_id == q.category)
    # Read historical first purchases once. Only stream the requested ledger and late returns.
    first_query = (
        stmt.with_only_columns(sale.customer_id, func.min(sale.day))
        .where(sale.customer_id.is_not(None))
        .group_by(sale.customer_id)
    )
    for customer, initial in await conn.execute(first_query):
        first[customer] = initial
    result = await conn.stream(stmt.where((sale.day >= earliest) | (refund.day >= earliest)))
    async for r in result:
        day = daily[r.day]
        day.orders.add(r.id)
        if r.customer_id:
            day.customers.add(r.customer_id)
        events = [(r.day, r.price * r.qty - r.discount, r.qty)]
        if r.returned and r.returned <= q.end:
            events.append((r.returned, -r.amount, -r.restocked))
        for posted, net, units in events:
            daily[posted].post(net, units, r.cost)
            if posted < q.start:
                continue
            groups["category"][cats[r.category_id]] += net
            groups["product"][r.product] += net
            groups["branch"][r.branch] += net
            groups["payment"][r.method or "Other"] += net
            if r.customer and "customers" in s.rights:
                groups["customer"][r.customer] += net
            quantities[r.product] += units
            heat[posted.weekday(), r.hour] += net

    exp = c.expenses.c
    costs = select(exp.day, exp.amount).where(
        scoped(c.expenses), exp.day.between(earliest, q.end)
    )
    if q.category:
        costs = costs.where(exp.category_id == q.category)
    for d, amount in await conn.execute(costs):
        daily[d].expenses += amount

    stock = c.stock.c
    moves = (
        select(
            stock.day,
            stock.branch_id,
            stock.product_id,
            stock.change,
            stock.cost,
            stock.reorder,
            prod.name,
            branches.c.name.label("branch"),
        )
        .select_from(c.stock)
        .join(c.products, prod.id == stock.product_id)
        .join(branches, branches.c.id == stock.branch_id)
        .where(scoped(c.stock), stock.day <= q.end)
        .order_by(stock.day)
    )
    if q.category:
        moves = moves.where(prod.category_id == q.category)
    changes: defaultdict[date, list[Any]] = defaultdict(list)
    for row in await conn.execute(moves):
        changes[max(previous, row.day)].append(row)
    balances: defaultdict[tuple[str, str], int] = defaultdict(int)
    latest: dict[tuple[str, str], Any] = {}
    inventory = []
    for i in range(n * 2):
        date_key = previous + i * DAY
        for m in changes[date_key]:
            pair = (m.branch_id, m.product_id)
            balances[pair] += m.change
            latest[pair] = m
        if not balances:
            continue
        low = set()
        value = ZERO
        valid = True
        for pair, count in balances.items():
            item = latest[pair]
            if item.cost is None or count < 0:
                valid = False
            else:
                value += item.cost * count
            if count <= item.reorder:
                low.add(item.product_id)
            if date_key == q.end:
                inventory.append(
                    dict(
                        name=item.name,
                        branch=item.branch,
                        count=count,
                        threshold=item.reorder,
                        status="out"
                        if count <= 0
                        else "low"
                        if count <= item.reorder
                        else "healthy",
                    )
                )
        daily[date_key].low = len(low)
        daily[date_key].inventory = value if valid else None

    dates = [q.start + i * DAY for i in range(n)]
    current = combine([daily[d] for d in dates])
    prior = combine([daily[d - n * DAY] for d in dates])
    before: list[Decimal | int | None] = (
        prior.values(known) if complete(previous, q.start - DAY) else [None] * 8
    )
    metrics = {}
    for i, key in enumerate(METRICS):
        now, old = current.values(known)[i], before[i]
        change = (
            None
            if now is None or not old
            else round(float((Decimal(now) - Decimal(old)) * 100 / abs(Decimal(old))), 1)
        )
        metrics[key] = {
            "value": display(now),
            "previous": display(old),
            "delta": change,
            "spark": [display(daily[d].values(known)[i]) for d in dates[-14:]],
        }
    series = []
    new: defaultdict[date, int] = defaultdict(int)
    for d in first.values():
        new[d] += 1
    for d in dates:
        prediction = None
        if complete(d - 7 * DAY, d):
            prediction = display(
                sum((daily[d - j * DAY].revenue for j in range(1, 8)), ZERO) / 7
            )
        series.append(
            dict(
                day=str(d),
                revenue=display(daily[d].revenue),
                profit=display(daily[d].values(known)[1]),
                expenses=display(daily[d].values(known)[2]),
                orders=len(daily[d].orders),
                customers=new[d],
                baseline=prediction,
            )
        )
    for key, group in groups.items():
        payload[key] = [
            {
                "name": k,
                "value": display(v),
                **({"units": quantities[k]} if key == "product" else {}),
            }
            for k, v in sorted(group.items(), key=lambda pair: pair[1], reverse=True)
        ]
    return dict(
        **payload,
        empty=False,
        metrics=metrics,
        series=series,
        quality="missing_cost"
        if current.missing
        else "missing_expenses"
        if not known
        else "ok",
        heat=[[h, d, display(value)] for (d, h), value in sorted(heat.items())],
        stock=sorted(inventory, key=lambda item: item["count"]),
    )
