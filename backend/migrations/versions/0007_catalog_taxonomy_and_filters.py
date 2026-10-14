"""Expand the catalog taxonomy and searchable venue details.

Revision ID: 0007_catalog_taxonomy_and_filters
Revises: 0006_demo_company_controls
"""
import sqlalchemy as sa
from alembic import op

revision = "0007_catalog_taxonomy_and_filters"
down_revision = "0006_demo_company_controls"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "sport_categories",
        sa.Column("sport_id", sa.Integer(), sa.ForeignKey("sports.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True),
    )
    op.create_index("ix_sport_categories_category_id", "sport_categories", ["category_id"])
    op.execute(sa.text(
        "INSERT INTO sport_categories (sport_id, category_id) "
        "SELECT id, category_id FROM sports"
    ))
    op.add_column("locations", sa.Column("experience_type", sa.String(32), nullable=False,
                                          server_default="ACTIVITY"))
    op.add_column("locations", sa.Column("booking_mode", sa.String(20), nullable=False,
                                          server_default="PERSON"))
    op.add_column("locations", sa.Column("duration_minutes", sa.Integer(), nullable=True))
    op.add_column("locations", sa.Column("audience", sa.String(20), nullable=False,
                                          server_default="ALL"))
    op.add_column("locations", sa.Column("age_min", sa.SmallInteger(), nullable=True))
    op.add_column("locations", sa.Column("age_max", sa.SmallInteger(), nullable=True))
    op.add_column("locations", sa.Column("accessibility_notes", sa.Text(), nullable=True))
    op.add_column("locations", sa.Column("safety_notes", sa.Text(), nullable=True))
    op.add_column("locations", sa.Column("equipment_included", sa.Boolean(), nullable=False,
                                          server_default=sa.false()))


def downgrade():
    op.drop_column("locations", "equipment_included")
    op.drop_column("locations", "safety_notes")
    op.drop_column("locations", "accessibility_notes")
    op.drop_column("locations", "age_max")
    op.drop_column("locations", "age_min")
    op.drop_column("locations", "audience")
    op.drop_column("locations", "duration_minutes")
    op.drop_column("locations", "booking_mode")
    op.drop_column("locations", "experience_type")
    op.drop_index("ix_sport_categories_category_id", table_name="sport_categories")
    op.drop_table("sport_categories")
