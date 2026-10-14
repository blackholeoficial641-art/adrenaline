"""Add a fictional marketplace and simulated orders.

Revision ID: 0004_demo_marketplace
Revises: 0003_oauth_accounts
"""
import sqlalchemy as sa
from alembic import op

revision = "0004_demo_marketplace"
down_revision = "0003_oauth_accounts"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "products",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("price", sa.Numeric(10, 2), nullable=False),
        sa.Column("image_url", sa.String(255)),
        sa.Column("stock", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_products_company_id", "products", ["company_id"])
    op.create_table(
        "product_orders",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(14), nullable=False, unique=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("payment_method", sa.String(20), nullable=False),
        sa.Column("total_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("status", sa.String(24), nullable=False, server_default="SIMULATED_PAID"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_product_orders_user_id", "product_orders", ["user_id"])
    op.create_table(
        "product_order_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("product_orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
    )
    op.create_index("ix_product_order_items_order_id", "product_order_items", ["order_id"])


def downgrade():
    op.drop_index("ix_product_order_items_order_id", table_name="product_order_items")
    op.drop_table("product_order_items")
    op.drop_index("ix_product_orders_user_id", table_name="product_orders")
    op.drop_table("product_orders")
    op.drop_index("ix_products_company_id", table_name="products")
    op.drop_table("products")
