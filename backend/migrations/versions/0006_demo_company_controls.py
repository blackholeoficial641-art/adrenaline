"""Add demo company verification and simulated location listing fee fields.

Revision ID: 0006_demo_company_controls
Revises: 0005_demo_payment
"""
import sqlalchemy as sa
from alembic import op

revision = "0006_demo_company_controls"
down_revision = "0005_demo_payment"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("companies", sa.Column("verification_status", sa.String(24), nullable=False,
                                          server_default="PENDING"))
    op.add_column("companies", sa.Column("demo_verified_at", sa.DateTime(), nullable=True))
    op.add_column("locations", sa.Column("listing_fee_amount", sa.Numeric(10, 2), nullable=True))
    op.add_column("locations", sa.Column("listing_fee_method", sa.String(20), nullable=True))
    op.add_column("locations", sa.Column("listing_fee_status", sa.String(24), nullable=False,
                                          server_default="EXEMPT"))


def downgrade():
    op.drop_column("locations", "listing_fee_status")
    op.drop_column("locations", "listing_fee_method")
    op.drop_column("locations", "listing_fee_amount")
    op.drop_column("companies", "demo_verified_at")
    op.drop_column("companies", "verification_status")
