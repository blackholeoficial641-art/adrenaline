"""Add per-weekday opening hours for locations.

Revision ID: 0008_weekly_hours
Revises: 0007_catalog_filters
"""
import sqlalchemy as sa
from alembic import op

revision = "0008_weekly_hours"
down_revision = "0007_catalog_filters"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    if "weekly_hours" not in {column["name"] for column in inspector.get_columns("locations")}:
        op.add_column("locations", sa.Column("weekly_hours", sa.JSON(), nullable=True))


def downgrade():
    inspector = sa.inspect(op.get_bind())
    if "weekly_hours" in {column["name"] for column in inspector.get_columns("locations")}:
        op.drop_column("locations", "weekly_hours")
