"""Wait briefly for the hosted MySQL service before migrations and seed."""
from time import sleep

from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from app import create_app
from app.extensions import db

app = create_app()

with app.app_context():
    for attempt in range(60):
        try:
            with db.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            break
        except OperationalError:
            if attempt == 59:
                raise
            sleep(2)
