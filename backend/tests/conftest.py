import pytest

from app import create_app
from app.config import TestingConfig
from app.extensions import db
from app.seed import run_seed


@pytest.fixture()
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()  # só nos testes; em dev/produção usa-se Alembic (flask db upgrade)
        run_seed()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def login(client, email, password):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.get_json()
    return {"Authorization": f"Bearer {r.get_json()['access_token']}"}


@pytest.fixture()
def user_h(client):
    return login(client, "usuario@adrenaline.dev", "Usuario@123")


@pytest.fixture()
def user2_h(client):
    return login(client, "usuario2@adrenaline.dev", "Usuario@123")


@pytest.fixture()
def company_h(client):
    return login(client, "empresa@adrenaline.dev", "Empresa@123")


@pytest.fixture()
def company2_h(client):
    return login(client, "empresa2@adrenaline.dev", "Empresa@123")
