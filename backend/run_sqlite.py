"""Run the development API with a local SQLite database (no MySQL required).

Development only: SQLite does not provide the row-locking behavior used to
serialize competing reservations in production.
"""
import secrets

from sqlalchemy import inspect, text

from app import create_app
from app.extensions import db
from app.seed import run_seed
from app.config import Config


class SQLiteDevelopmentConfig(Config):
    SECRET_KEY = secrets.token_urlsafe(48)
    JWT_SECRET_KEY = secrets.token_urlsafe(48)
    SQLALCHEMY_DATABASE_URI = "sqlite:///adrenaline-local.db"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    MAIL_BACKEND = "console"

    @classmethod
    def validate(cls):
        pass


def upgrade_sqlite_demo_schema():
    """Additive schema updates for an existing local demo DB; keeps its rows intact."""
    additions = {
        "companies": {
            "verification_status": "VARCHAR(24) NOT NULL DEFAULT 'PENDING'",
            "demo_verified_at": "DATETIME",
        },
        "locations": {
            "listing_fee_amount": "NUMERIC(10, 2)",
            "listing_fee_method": "VARCHAR(20)",
            "listing_fee_status": "VARCHAR(24) NOT NULL DEFAULT 'EXEMPT'",
            "experience_type": "VARCHAR(32) NOT NULL DEFAULT 'ACTIVITY'",
            "booking_mode": "VARCHAR(20) NOT NULL DEFAULT 'PERSON'",
            "duration_minutes": "INTEGER",
            "audience": "VARCHAR(20) NOT NULL DEFAULT 'ALL'",
            "age_min": "SMALLINT",
            "age_max": "SMALLINT",
            "accessibility_notes": "TEXT",
            "safety_notes": "TEXT",
            "equipment_included": "BOOLEAN NOT NULL DEFAULT 0",
        },
        "reservations": {
            "platform_fee": "NUMERIC(10, 2) NOT NULL DEFAULT 0.00",
            "payment_method": "VARCHAR(20) NOT NULL DEFAULT 'PIX'",
            "payment_status": "VARCHAR(24) NOT NULL DEFAULT 'SIMULATED_APPROVED'",
        },
    }
    inspector = inspect(db.engine)
    with db.engine.begin() as connection:
        for table, columns in additions.items():
            existing = {column["name"] for column in inspector.get_columns(table)}
            for name, definition in columns.items():
                if name not in existing:
                    connection.execute(text(f'ALTER TABLE "{table}" ADD COLUMN "{name}" {definition}'))


def main():
    app = create_app(SQLiteDevelopmentConfig)
    with app.app_context():
        db.create_all()
        upgrade_sqlite_demo_schema()
        run_seed()
    app.run(host="127.0.0.1", port=5000, debug=False)


if __name__ == "__main__":
    main()
