"""Cenários críticos: autenticação, autorização, janela de cancelamento, permissões entre empresas,
cancelamento de evento. (Escritos para SQLite em memória; a concorrência real exige MySQL — ver README.)"""
from datetime import timedelta

from app.extensions import db
from app.models import Event, Location, Reservation, User
from app.utils.timeutil import now_local


def _make_reservation(user_email, location_name, starts_at, party=2, status="CONFIRMED", code="TST0001"):
    user = User.query.filter_by(email=user_email).first()
    loc = Location.query.filter_by(name=location_name).first()
    r = Reservation(code=code, user_id=user.id, location_id=loc.id, starts_at=starts_at, party_size=party,
                    unit_price=loc.avg_price, total_price=loc.avg_price * party, status=status)
    db.session.add(r)
    db.session.commit()
    return r


# ---------- Autenticação ----------
def test_duplicate_email_and_weak_password(client):
    ok = {"name": "Ana", "email": "ana@x.com", "password": "senha1234"}
    assert client.post("/api/auth/register", json=ok).status_code == 201
    assert client.post("/api/auth/register", json=ok).status_code == 409
    assert client.post("/api/auth/register", json={**ok, "email": "b@x.com", "password": "12345678"}).status_code == 422


def test_login_wrong_password_is_generic(client):
    r = client.post("/api/auth/login", json={"email": "usuario@adrenaline.dev", "password": "errada123"})
    assert r.status_code == 401
    r2 = client.post("/api/auth/login", json={"email": "naoexiste@x.com", "password": "errada123"})
    assert r.get_json()["error"]["message"] == r2.get_json()["error"]["message"]


def test_company_registration_creates_company_profile(client):
    r = client.post("/api/auth/register", json={"name": "Dono", "email": "dono@x.com", "password": "senha1234",
                                                "account_type": "COMPANY", "company_name": "Minha Empresa"})
    assert r.status_code == 201 and r.get_json()["user"]["company"]["name"] == "Minha Empresa"
    h = {"Authorization": f"Bearer {r.get_json()['access_token']}"}
    assert client.get("/api/company/dashboard", headers=h).status_code == 200


def test_invalid_token_rejected(client):
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer lixo"}).status_code == 401


# ---------- Reservas ----------
def test_unauthenticated_cannot_reserve(client):
    assert client.post("/api/reservations", json={"event_id": 1, "party_size": 1}).status_code == 401
    assert client.get("/api/reservations").status_code == 401


def test_company_account_cannot_reserve(client, company_h):
    ev = Event.query.first()
    assert client.post("/api/reservations", json={"event_id": ev.id, "party_size": 1}, headers=company_h).status_code == 403


def test_user_cannot_cancel_inside_window(client, user_h):
    r = _make_reservation("usuario@adrenaline.dev", "Vento Sul Kite Center", now_local() + timedelta(hours=2))
    resp = client.patch(f"/api/reservations/{r.id}/cancel", headers=user_h)
    assert resp.status_code == 409 and resp.get_json()["error"]["code"] == "cancellation_window"


def test_user_cannot_read_other_users_reservation(client, user_h, user2_h):
    r = _make_reservation("usuario@adrenaline.dev", "Vento Sul Kite Center", now_local() + timedelta(days=5))
    assert client.get(f"/api/reservations/{r.id}", headers=user2_h).status_code == 404
    assert client.get(f"/api/reservations/{r.id}", headers=user_h).status_code == 200


def test_past_or_invalid_slot_rejected(client, user_h):
    loc = Location.query.filter_by(name="Vento Sul Kite Center").first()
    day = str((now_local() + timedelta(days=2)).date())
    base = {"location_id": loc.id, "date": day, "party_size": 1}
    assert client.post("/api/reservations", json={**base, "time": "03:00"}, headers=user_h).status_code == 422  # fora do horário
    past = str((now_local() - timedelta(days=1)).date())
    assert client.post("/api/reservations", json={**base, "date": past, "time": "10:00"}, headers=user_h).status_code == 409
    assert client.post("/api/reservations", json={**base, "time": "10:00", "party_size": 0}, headers=user_h).status_code == 422


def test_duplicate_active_reservation_same_slot_blocked(client, user_h):
    loc = Location.query.filter_by(name="Vento Sul Kite Center").first()
    day = str((now_local() + timedelta(days=4)).date())
    body = {"location_id": loc.id, "date": day, "time": "10:00", "party_size": 1}
    assert client.post("/api/reservations", json=body, headers=user_h).status_code == 201
    assert client.post("/api/reservations", json=body, headers=user_h).status_code == 409


# ---------- Empresas ----------
def test_company_cannot_cancel_or_complete_other_companys_reservation(client, company_h, company2_h):
    r = _make_reservation("usuario@adrenaline.dev", "Concreto Skate Park", now_local() + timedelta(days=3))  # empresa2
    assert client.patch(f"/api/company/reservations/{r.id}/cancel", headers=company_h).status_code == 404
    assert client.patch(f"/api/company/reservations/{r.id}/complete", headers=company_h).status_code == 404
    assert client.get("/api/company/reservations", headers=company_h).get_json()["items"] == [] or all(
        i["location"]["name"] != "Concreto Skate Park" for i in client.get("/api/company/reservations", headers=company_h).get_json()["items"])
    assert client.patch(f"/api/company/reservations/{r.id}/cancel", headers=company2_h).status_code == 200


def test_company_cannot_use_foreign_company_id_in_payload(client, company_h):
    payload = {"name": "Novo Local", "address": "Rua 1", "city": "Santos", "state": "sp", "latitude": -23.9, "longitude": -46.3,
               "opening_time": "08:00", "closing_time": "17:00", "capacity": 5, "company_id": 999}
    r = client.post("/api/company/locations", json=payload, headers=company_h)
    assert r.status_code == 201
    loc = db.session.get(Location, r.get_json()["id"])
    assert loc.company.owner.email == "empresa@adrenaline.dev" and loc.state == "SP" and loc.is_active is True


def test_event_cancellation_cancels_reservations_and_notifies(client, user_h, company_h):
    ev = Event.query.filter_by(name="Dia de Voo Duplo").first()  # empresa2
    assert client.patch(f"/api/company/events/{ev.id}", json={"status": "CANCELLED"}, headers=company_h).status_code == 404
    r = client.post("/api/reservations", json={"event_id": ev.id, "party_size": 2}, headers=user_h)
    assert r.status_code == 201
    from .conftest import login
    h2 = login(client, "empresa2@adrenaline.dev", "Empresa@123")
    assert client.patch(f"/api/company/events/{ev.id}", json={"status": "CANCELLED"}, headers=h2).status_code == 200
    assert client.get(f"/api/reservations/{r.get_json()['id']}", headers=user_h).get_json()["status"] == "CANCELLED"
    notes = client.get("/api/notifications", headers=user_h).get_json()
    assert notes["unread_count"] >= 1
    assert client.post("/api/reservations", json={"event_id": ev.id, "party_size": 1}, headers=user_h).status_code == 409


def test_event_capacity_cannot_drop_below_booked(client, user_h):
    from .conftest import login
    ev = Event.query.filter_by(name="Dia de Voo Duplo").first()
    assert client.post("/api/reservations", json={"event_id": ev.id, "party_size": 5}, headers=user_h).status_code == 201
    h2 = login(client, "empresa2@adrenaline.dev", "Empresa@123")
    assert client.patch(f"/api/company/events/{ev.id}", json={"capacity": 3}, headers=h2).status_code == 409


# ---------- Avaliações / notificações ----------
def test_review_requires_own_completed_reservation(client, user_h, user2_h):
    mine = client.get("/api/reservations?reviewable=1", headers=user_h).get_json()["items"][0]
    assert client.post("/api/reviews", json={"reservation_id": mine["id"], "rating": 5}, headers=user2_h).status_code == 404
    upcoming = _make_reservation("usuario@adrenaline.dev", "Vento Sul Kite Center", now_local() + timedelta(days=3), code="TST0002")
    assert client.post("/api/reviews", json={"reservation_id": upcoming.id, "rating": 5}, headers=user_h).status_code == 409


def test_review_appears_on_location_and_updates_rating(client, user_h):
    mine = client.get("/api/reservations?reviewable=1", headers=user_h).get_json()["items"][0]
    assert client.post("/api/reviews", json={"reservation_id": mine["id"], "rating": 3, "comment": "ok"}, headers=user_h).status_code == 201
    lid = mine["location"]["id"]
    revs = client.get(f"/api/locations/{lid}/reviews").get_json()["items"]
    assert any(r["comment"] == "ok" for r in revs)
    assert client.get(f"/api/locations/{lid}").get_json()["reviews_count"] >= 2


def test_notifications_mark_read_only_own(client, user_h, user2_h):
    from app.models import Notification
    u1 = User.query.filter_by(email="usuario@adrenaline.dev").first()
    n = Notification(user_id=u1.id, type="welcome", title="Oi", message="Teste")
    db.session.add(n)
    db.session.commit()
    assert client.get("/api/notifications", headers=user_h).get_json()["unread_count"] == 1
    assert client.patch(f"/api/notifications/{n.id}/read", headers=user2_h).status_code == 404
    assert client.patch(f"/api/notifications/{n.id}/read", headers=user_h).status_code == 200
    assert client.get("/api/notifications", headers=user_h).get_json()["unread_count"] == 0


# ---------- Busca ----------
def test_search_and_filters(client):
    r = client.get("/api/search?q=surf").get_json()
    assert any(s["name"] == "Surf" for s in r["sports"]) and any("Surf" in l["name"] for l in r["locations"])
    r = client.get("/api/locations?max_price=50&sort=price_asc").get_json()["items"]
    assert r and all(l["avg_price"] <= 50 for l in r)
    assert client.get("/api/locations?q=%25_").get_json()["items"] == []  # curingas de LIKE escapados
    assert client.get("/api/locations/99999").status_code == 404
