"""Run the development API with a local SQLite database (no MySQL required).

Development only: SQLite does not provide the row-locking behavior used to
serialize competing reservations in production.
"""
import secrets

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


def main():
    app = create_app(SQLiteDevelopmentConfig)
    with app.app_context():
        db.create_all()
        run_seed()
    app.run(host="127.0.0.1", port=5000, debug=False)


if __name__ == "__main__":
    main()
