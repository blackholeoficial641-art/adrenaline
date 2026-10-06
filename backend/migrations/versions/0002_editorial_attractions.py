"""Allow editorial attractions without a partner or confirmed schedule.

Revision ID: 0002_editorial_attractions
Revises: 0001_initial
"""
import sqlalchemy as sa
from alembic import op

revision = "0002_editorial_attractions"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column("locations", "company_id", existing_type=sa.Integer(), nullable=True)
    op.alter_column("locations", "address", existing_type=sa.String(255), nullable=True)
    op.alter_column("locations", "latitude", existing_type=sa.Numeric(9, 6), nullable=True)
    op.alter_column("locations", "longitude", existing_type=sa.Numeric(9, 6), nullable=True)
    op.alter_column("locations", "avg_price", existing_type=sa.Numeric(10, 2), nullable=True)
    op.add_column("locations", sa.Column("price_note", sa.String(255), nullable=True))
    op.alter_column("locations", "opening_time", existing_type=sa.Time(), nullable=True)
    op.alter_column("locations", "closing_time", existing_type=sa.Time(), nullable=True)
    op.alter_column("locations", "open_days", existing_type=sa.String(20), nullable=True)


def downgrade():
    # Rows without partner/location/hour data must be completed before reverting this migration.
    op.alter_column("locations", "open_days", existing_type=sa.String(20), nullable=False)
    op.alter_column("locations", "closing_time", existing_type=sa.Time(), nullable=False)
    op.alter_column("locations", "opening_time", existing_type=sa.Time(), nullable=False)
    op.alter_column("locations", "avg_price", existing_type=sa.Numeric(10, 2), nullable=False)
    op.alter_column("locations", "longitude", existing_type=sa.Numeric(9, 6), nullable=False)
    op.alter_column("locations", "latitude", existing_type=sa.Numeric(9, 6), nullable=False)
    op.alter_column("locations", "address", existing_type=sa.String(255), nullable=False)
    op.alter_column("locations", "company_id", existing_type=sa.Integer(), nullable=False)
    op.drop_column("locations", "price_note")
