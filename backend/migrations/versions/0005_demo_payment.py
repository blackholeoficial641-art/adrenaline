"""Add explicitly simulated reservation payment details.

Revision ID: 0005_demo_payment
Revises: 0004_demo_marketplace
"""
import sqlalchemy as sa
from alembic import op

revision = "0005_demo_payment"
down_revision = "0004_demo_marketplace"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("reservations", sa.Column("platform_fee", sa.Numeric(10, 2), nullable=False, server_default="0.00"))
    op.add_column("reservations", sa.Column("payment_method", sa.String(20), nullable=False, server_default="PIX"))
    op.add_column("reservations", sa.Column("payment_status", sa.String(24), nullable=False,
                                             server_default="SIMULATED_APPROVED"))


def downgrade():
    op.drop_column("reservations", "payment_status")
    op.drop_column("reservations", "payment_method")
    op.drop_column("reservations", "platform_fee")
