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
    # MySQL DDL is not transactional. If an earlier attempt created the table
    # and then failed on a later statement, Alembic retries this revision while
    # the table is already present. Continue from the existing schema safely.
    inspector = sa.inspect(op.get_bind())
    if not inspector.has_table("sport_categories"):
        op.create_table(
            "sport_categories",
            sa.Column("sport_id", sa.Integer(), sa.ForeignKey("sports.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("category_id", sa.Integer(), sa.ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True),
        )

    inspector = sa.inspect(op.get_bind())
    indexes = {index["name"] for index in inspector.get_indexes("sport_categories")}
    if "ix_sport_categories_category_id" not in indexes:
        op.create_index("ix_sport_categories_category_id", "sport_categories", ["category_id"])

    # Preserve existing links and backfill the original one-category mapping.
    op.execute(sa.text(
        "INSERT INTO sport_categories (sport_id, category_id) "
        "SELECT s.id, s.category_id FROM sports AS s "
        "WHERE NOT EXISTS (SELECT 1 FROM sport_categories AS sc "
        "WHERE sc.sport_id = s.id AND sc.category_id = s.category_id)"
    ))

    location_columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("locations")}
    new_columns = (
        sa.Column("experience_type", sa.String(32), nullable=False, server_default="ACTIVITY"),
        sa.Column("booking_mode", sa.String(20), nullable=False, server_default="PERSON"),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("audience", sa.String(20), nullable=False, server_default="ALL"),
        sa.Column("age_min", sa.SmallInteger(), nullable=True),
        sa.Column("age_max", sa.SmallInteger(), nullable=True),
        sa.Column("accessibility_notes", sa.Text(), nullable=True),
        sa.Column("safety_notes", sa.Text(), nullable=True),
        sa.Column("equipment_included", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    for column in new_columns:
        if column.name not in location_columns:
            op.add_column("locations", column)
            location_columns.add(column.name)


def downgrade():
    columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("locations")}
    for name in (
        "equipment_included", "safety_notes", "accessibility_notes", "age_max", "age_min",
        "audience", "duration_minutes", "booking_mode", "experience_type",
    ):
        if name in columns:
            op.drop_column("locations", name)

    inspector = sa.inspect(op.get_bind())
    if inspector.has_table("sport_categories"):
        indexes = {index["name"] for index in inspector.get_indexes("sport_categories")}
        if "ix_sport_categories_category_id" in indexes:
            op.drop_index("ix_sport_categories_category_id", table_name="sport_categories")
        op.drop_table("sport_categories")
