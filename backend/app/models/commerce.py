"""Commerce schema, revision 0003. Prices exclude pass-through tax."""

import sqlalchemy as sa

from app.models.identity import C, S, db, fk, table

money = sa.Numeric(20, 4)
number = sa.Integer
day = sa.Date
before = set(db.tables)


def tenant(name: str, *items: sa.schema.SchemaItem) -> sa.Table:
    return table(
        name, fk("business_id", "businesses"), *items, sa.UniqueConstraint("business_id", "id")
    )


def local(key: str, target: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        ["business_id", key], [target + ".business_id", target + ".id"]
    )


def fact(name: str, *items: sa.schema.SchemaItem) -> sa.Table:
    return tenant(
        name,
        C("branch_id", S(36), nullable=False),
        local("branch_id", "branches"),
        C("day", day, nullable=False),
        C("currency", S(3), nullable=False),
        sa.CheckConstraint("currency in ('USD','KHR')", name="currency"),
        sa.Index("ix_" + name + "_period", "business_id", "branch_id", "day"),
        *items,
    )


categories = tenant(
    "categories",
    C("name", S, nullable=False),
    C("km", S, nullable=False),
    sa.UniqueConstraint("business_id", "name"),
)
products = tenant(
    "products",
    C("category_id", S(36), nullable=False),
    local("category_id", "categories"),
    C("name", S, nullable=False),
    C("sku", S, nullable=False),
    sa.UniqueConstraint("business_id", "sku"),
)
customers = tenant("customers", C("name", S, nullable=False))
sales = fact(
    "sales",
    C("customer_id", S(36)),
    local("customer_id", "customers"),
    C("hour", number, nullable=False),
    C("status", S, nullable=False),
)
items = tenant(
    "sale_items",
    C("sale_id", S(36), index=True, nullable=False),
    local("sale_id", "sales"),
    C("product_id", S(36), index=True, nullable=False),
    local("product_id", "products"),
    C("qty", number, nullable=False),
    C("price", money, nullable=False),
    C("cost", money),
    C("discount", money, nullable=False),
    C("tax", money, nullable=False),
)
payments = tenant(
    "payments",
    C("sale_id", S(36), nullable=False),
    local("sale_id", "sales"),
    C("method", S, nullable=False),
    C("amount", money, nullable=False),
    sa.UniqueConstraint("business_id", "sale_id"),
)
refunds = tenant(
    "refunds",
    C("item_id", S(36), nullable=False),
    local("item_id", "sale_items"),
    C("day", day, nullable=False),
    C("amount", money, nullable=False),
    C("restocked", number, nullable=False),
    sa.UniqueConstraint("business_id", "item_id"),
)
expenses = fact(
    "expenses",
    C("category_id", S(36), nullable=False),
    local("category_id", "categories"),
    C("amount", money, nullable=False),
)
stock = fact(
    "inventory_movements",
    C("product_id", S(36), nullable=False),
    local("product_id", "products"),
    C("change", number, nullable=False),
    C("cost", money),
    C("reorder", number, nullable=False),
)
orders = fact(
    "purchase_orders",
    C("product_id", S(36), nullable=False),
    local("product_id", "products"),
    C("qty", number, nullable=False),
    C("status", S, nullable=False),
)
coverage = tenant(
    "coverage_windows",
    C("branch_id", S(36), nullable=False),
    local("branch_id", "branches"),
    C("currency", S(3), nullable=False),
    C("start", day, nullable=False),
    C("end", day, nullable=False),
    C("expenses_known", sa.Boolean, nullable=False),
    sa.UniqueConstraint("business_id", "branch_id", "currency"),
)
commerce_tables = [t for t in db.sorted_tables if t.name not in before]
