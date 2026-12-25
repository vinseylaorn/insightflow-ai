"""Development-only, atomic synthetic Cambodian retail dataset."""

import argparse
import asyncio
import random
import secrets
from collections import Counter
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncConnection, create_async_engine

from app.api.v1.accounts import hasher
from app.core.config import get_settings
from app.models import commerce as c
from app.models.identity import branches, businesses, users
from app.services.workspace import workspace

CATALOG = [
    (
        "Beverages",
        "ភេសជ្ជៈ",
        "Kulen Water,Angkor Puro,Vital Water,Coca-Cola,Sting,Red Bull,Green Tea,Pepsi,Passion Juice,Iced Latte",
        65,
    ),
    (
        "Pantry",
        "គ្រឿងទេស",
        "Jasmine Rice 5kg,Phka Rumduol 2kg,Kampot Pepper,Soy Sauce,Fish Sauce,Palm Sugar,Cooking Oil,Sea Salt,Garlic Paste,Coconut Milk",
        330,
    ),
    (
        "Snacks",
        "អាហារសម្រន់",
        "Banana Chips,Cashews,Lotus Seeds,Peanuts,Rice Crackers,Seaweed,Choco Pie,Cassava Chips,Dried Mango,Butter Cookies",
        165,
    ),
    (
        "Dairy",
        "ផលិតផលទឹកដោះគោ",
        "Fresh Milk 1L,Yogurt,Cheddar,Butter,Condensed Milk,Soy Milk,Almond Milk,Ice Cream,Chocolate Milk,Cream",
        230,
    ),
    (
        "Produce",
        "បន្លែផ្លែឈើ",
        "Keo Romeat Mango,Dragon Fruit,Pineapple,Papaya,Banana,Lime,Watermelon,Longan,Cucumber,Tomatoes",
        152,
    ),
    (
        "Bakery",
        "នំប៉័ង",
        "Baguette,Croissant,Milk Bread,Butter Cake,Steamed Bun,Toast,Coconut Bun,Pandan Cake,Donut,Banana Cake",
        120,
    ),
    (
        "Noodles",
        "មី និងគុយទាវ",
        "Mama Tom Yum,Mi Sedaap,Indomie,Rice Vermicelli,Kuy Teav,Glass Noodles,Egg Noodles,Instant Pho,Cup Noodles,Spicy Ramen",
        80,
    ),
    (
        "Home care",
        "សម្ភារៈផ្ទះ",
        "Laundry Powder,Dish Soap,Tissue,Surface Cleaner,Floor Cleaner,Trash Bags,Sponge,Paper Towels,Mop,Softener",
        310,
    ),
    (
        "Personal care",
        "សម្ភារៈផ្ទាល់ខ្លួន",
        "Shampoo,Body Wash,Toothpaste,Soap,Conditioner,Toothbrush,Hand Gel,Sunscreen,Face Wash,Deodorant",
        340,
    ),
    (
        "Coffee & tea",
        "កាហ្វេ និងតែ",
        "Mondulkiri Coffee,Robusta Beans,Arabica Blend,Black Tea,Jasmine Tea,Lemongrass Tea,Instant Coffee,Milk Tea,Matcha,Cocoa Powder",
        485,
    ),
]


async def seed(conn: AsyncConnection, anchor: date) -> None:
    if await conn.scalar(select(users.c.id).where(users.c.demo)):
        return
    rng = random.Random(7284)

    def key() -> str:
        return str(UUID(int=rng.getrandbits(128), version=4))

    uid = key()
    await conn.execute(
        users.insert().values(
            id=uid,
            name="Sokha Chan",
            email="demo@insightflow.local",
            verified=True,
            demo=True,
            password_hash=hasher.hash(secrets.token_urlsafe(32)),
        )
    )
    business = await workspace(
        conn, uid, "Mekong Mart", ["Phnom Penh", "Siem Reap", "Battambang"], True
    )
    await conn.execute(
        update(businesses).where(businesses.c.id == business).values(anchor=anchor)
    )
    places = list(
        await conn.scalars(
            select(branches.c.id)
            .where(branches.c.business_id == business)
            .order_by(branches.c.name.desc())
        )
    )
    # Keep random choices independent of database-generated branch IDs.
    records: dict[str, list[dict[str, Any]]] = {t.name: [] for t in c.commerce_tables}

    def add(table: str, **values: Any) -> str:
        ident = key()
        records[table].append(dict(id=ident, business_id=business, **values))
        return ident

    async def flush() -> None:
        for table in c.commerce_tables:
            rows = records[table.name]
            for i in range(0, len(rows), 800):
                await conn.execute(table.insert(), rows[i : i + 800])
            rows.clear()

    cats = []
    prices: dict[str, int] = {}
    for title, km, names, base in CATALOG:
        cat = add("categories", name=title, km=km)
        cats.append(cat)
        for name in names.split(","):
            pid = add("products", category_id=cat, name=name, sku=f"MM-{len(prices) + 1:03}")
            prices[pid] = round(base * rng.uniform(0.65, 1.6))
    products = list(prices)
    firsts = "Sokha Dara Sreyneang Vanna Rithy Kanha Sopheak Bopha Piseth Samnang".split()
    lasts = "Chan Lim Kong Chea Heng Sok Keo Mao Kim Chhin".split()
    people = [
        add("customers", name=f"{rng.choice(lasts)} {rng.choice(firsts)} · {i + 1:03}")
        for i in range(500)
    ]
    start = anchor - timedelta(days=365)
    level: dict[tuple[str, str], int] = {}

    def currency(product: str) -> str:
        return "KHR" if products.index(product) % 5 == 4 else "USD"

    def price(product: str) -> Decimal:
        return (
            Decimal(prices[product]) * 40
            if currency(product) == "KHR"
            else Decimal(prices[product]) / 100
        )

    def cost(product: str) -> Decimal:
        return (price(product) * Decimal("0.62")).quantize(
            Decimal(1 if currency(product) == "KHR" else "0.01")
        )

    for branch in places:
        for cur in ["USD", "KHR"]:
            add(
                "coverage_windows",
                branch_id=branch,
                start=start,
                end=anchor,
                currency=cur,
                expenses_known=True,
            )
        for p in products:
            level[branch, p] = rng.randint(25, 120)
            add(
                "inventory_movements",
                day=start,
                branch_id=branch,
                product_id=p,
                currency=currency(p),
                change=level[branch, p],
                reorder=12,
                cost=cost(p),
            )
    weights = [(1.8 if i < 20 else 1) * (3 if i % 10 == 0 else 1) for i in range(100)]
    groups = {cur: [p for p in products if currency(p) == cur] for cur in ("USD", "KHR")}
    for n in range(366):
        day = start + timedelta(days=n)
        promo = day.day in (5, 15, 25)
        demand = (1.3 if day.weekday() >= 5 else 1) * (1.45 if promo else 1)
        demand *= 1.35 if day.month in (4, 11, 12) else 1
        sold: Counter[tuple[str, str]] = Counter()
        for _ in range(int(rng.randint(28, 40) * demand * (0.90 + n / 1500))):
            branch = rng.choices(places, [29, 50, 21])[0]
            p = rng.choices(products, weights)[0]
            cur = currency(p)
            status = "cancelled" if rng.random() < 0.02 else "completed"
            sale = add(
                "sales",
                day=day,
                branch_id=branch,
                customer_id=rng.choice(people),
                currency=cur,
                hour=rng.randint(7, 21),
                status=status,
            )
            total = Decimal(0)
            for product in [p, *rng.sample(groups[cur], rng.randint(0, 2))]:
                qty = rng.randint(1, 4) if rng.random() > 0.001 else 30
                gross = price(product) * qty
                unit = Decimal("0.01" if cur == "USD" else "1")
                discount = (gross / 10).quantize(unit, ROUND_HALF_UP) if promo else Decimal(0)
                net = gross - discount
                tax = (net / 10).quantize(unit, ROUND_HALF_UP)
                item = add(
                    "sale_items",
                    sale_id=sale,
                    product_id=product,
                    qty=qty,
                    price=price(product),
                    discount=discount,
                    tax=tax,
                    cost=cost(product),
                )
                total += net + tax
                if status != "completed":
                    continue
                if rng.random() < 0.021:
                    add("refunds", item_id=item, day=day, amount=net, restocked=qty)
                else:
                    sold[branch, product] += qty
            if status == "completed":
                add(
                    "payments",
                    sale_id=sale,
                    amount=total,
                    method=rng.choices(["KHQR", "Cash", "Card", "Wallet"], [52, 29, 12, 7])[0],
                )
        for (branch, product), units in sold.items():
            cur = currency(product)
            amount = level[branch, product]
            received = 0
            if amount < units or (amount < 13 and rng.random() < 0.15):
                received = rng.randint(48, 120) + units
                add(
                    "purchase_orders",
                    day=day,
                    currency=cur,
                    branch_id=branch,
                    product_id=product,
                    qty=received,
                    status="received",
                )
            level[branch, product] += received - units
            add(
                "inventory_movements",
                day=day,
                currency=cur,
                branch_id=branch,
                product_id=product,
                cost=cost(product),
                change=received - units,
                reorder=12,
            )
        for branch in places:
            for cat in cats:
                for cur in groups:
                    add(
                        "expenses",
                        day=day,
                        branch_id=branch,
                        category_id=cat,
                        currency=cur,
                        amount=Decimal(rng.randint(600, 2400))
                        if cur == "KHR"
                        else Decimal(rng.randint(90, 320)) / 100,
                    )
        if n % 25 == 0:
            await flush()
    await flush()


async def main(anchor: date) -> None:
    cfg = get_settings()
    if cfg.app_env != "development":
        return
    engine = create_async_engine(cfg.database_url)
    async with engine.begin() as conn:
        await seed(conn, anchor)
    await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--anchor",
        type=date.fromisoformat,
        default=datetime.now(ZoneInfo("Asia/Phnom_Penh")).date(),
    )
    asyncio.run(main(parser.parse_args().anchor))
