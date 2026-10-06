from datetime import timedelta

from app.models import Event, Location
from app.utils.timeutil import now_local


def _slot(client, loc_id):
    day = (now_local() + timedelta(days=3)).date()
    slots = client.get(f"/api/locations/{loc_id}/availability?date={day}").get_json()["slots"]
    return day, slots[0]["time"]


def test_register_never_creates_admin(client):
    r = client.post("/api/auth/register", json={"name": "Hacker", "email": "h@x.com", "password": "abc12345",
                                                "account_type": "ADMIN"})
    assert r.status_code == 422


def test_register_login_and_me(client):
    r = client.post("/api/auth/register", json={"name": "Novo", "email": "novo@x.com", "password": "senha1234"})
    assert r.status_code == 201 and r.get_json()["user"]["role"] == "USER"
    assert "password" not in str(r.get_json())
    assert client.get("/api/auth/me").status_code == 401


def test_reservation_capacity_rules(client, user_h, user2_h):
    loc = Location.query.filter_by(name="Vento Sul Kite Center").first()  # capacidade 8
    day, time_ = _slot(client, loc.id)
    base = {"location_id": loc.id, "date": str(day), "time": time_}
    assert client.post("/api/reservations", json={**base, "party_size": 6}, headers=user_h).status_code == 201
    r = client.post("/api/reservations", json={**base, "party_size": 3}, headers=user2_h)  # restam 2
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "insufficient_capacity"
    assert r.get_json()["error"]["available"] == 2
    assert client.post("/api/reservations", json={**base, "party_size": 2}, headers=user2_h).status_code == 201


def test_cancel_frees_spots_and_enforces_ownership(client, user_h, user2_h):
    loc = Location.query.filter_by(name="Vento Sul Kite Center").first()
    day, time_ = _slot(client, loc.id)
    res = client.post("/api/reservations", json={"location_id": loc.id, "date": str(day), "time": time_,
                                                 "party_size": 8}, headers=user_h).get_json()
    assert client.patch(f"/api/reservations/{res['id']}/cancel", headers=user2_h).status_code == 404
    assert client.patch(f"/api/reservations/{res['id']}/cancel", headers=user_h).status_code == 200
    slots = client.get(f"/api/locations/{loc.id}/availability?date={day}").get_json()["slots"]
    assert [s for s in slots if s["time"] == time_][0]["available"] == 8


def test_event_reservation_respects_capacity(client, user_h):
    ev = Event.query.filter_by(name="Dia de Voo Duplo").first()  # capacidade 10
    assert client.post("/api/reservations", json={"event_id": ev.id, "party_size": 11}, headers=user_h).status_code == 409
    assert client.post("/api/reservations", json={"event_id": ev.id, "party_size": 10}, headers=user_h).status_code == 201


def test_company_cannot_touch_other_company_location(client, company_h, company2_h):
    other = Location.query.filter_by(name="Concreto Skate Park").first()  # pertence à empresa2
    r = client.patch(f"/api/company/locations/{other.id}", json={"name": "Invadido"}, headers=company_h)
    assert r.status_code == 404
    r = client.post("/api/company/events", headers=company_h, json={
        "name": "Evento falso", "location_id": other.id, "sport_id": 1,
        "starts_at": (now_local() + timedelta(days=5)).isoformat(), "capacity": 10})
    assert r.status_code == 422


def test_role_enforcement(client, user_h):
    assert client.get("/api/company/dashboard", headers=user_h).status_code == 403
    assert client.get("/api/admin/stats", headers=user_h).status_code == 403


def test_review_only_after_completed_and_once(client, user_h):
    mine = client.get("/api/reservations?reviewable=1", headers=user_h).get_json()["items"]
    assert mine, "seed deve ter reservas concluídas sem avaliação"
    rid = mine[0]["id"]
    assert client.post("/api/reviews", json={"reservation_id": rid, "rating": 6}, headers=user_h).status_code == 422
    assert client.post("/api/reviews", json={"reservation_id": rid, "rating": 5}, headers=user_h).status_code == 201
    assert client.post("/api/reviews", json={"reservation_id": rid, "rating": 4}, headers=user_h).status_code == 409


def test_quiz(client):
    r = client.post("/api/quiz/recommend", json={"answers": {"environment": "water", "focus": "speed",
                                                              "modality": "individual", "intensity": 4}})
    assert r.status_code == 200 and r.get_json()["items"][0]["sport"]["name"] == "Kitesurf"
