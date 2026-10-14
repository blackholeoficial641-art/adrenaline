from datetime import timedelta

from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import func, select

from ..errors import ApiError
from ..extensions import db
from ..models import Event, Location, Reservation, ReservationStatus, Review
from ..schemas.serializers import company_dict, event_dict, location_dict, review_dict
from ..services import event_service, location_service
from ..services import reservation_service as rsv
from ..services.rating_service import location_rating_map
from ..utils.auth import company_required
from ..utils.pagination import paginate
from ..utils.timeutil import iso_local, now_local, utcnow
from ..utils.validation import Validator
from .events import serialize_events
from .reservations import _dict as reservation_json

bp = Blueprint("company", __name__, url_prefix="/api/company")


@bp.get("/profile")
@company_required
def profile():
    return jsonify(company_dict(g.company))


@bp.patch("/profile")
@company_required
def update_profile():
    v = Validator(request.get_json(silent=True))
    c = g.company
    if v.has("name"):
        c.name = v.string("name", min=2, max=150)
    for f, mx in (("description", 3000), ("logo_url", 255), ("contact_email", 255), ("phone", 30)):
        if v.has(f):
            setattr(c, f, v.string(f, required=False, max=mx))
    v.raise_if_errors()
    db.session.commit()
    return jsonify(company_dict(c))


@bp.post("/verification/demo")
@company_required
def verify_company_demo():
    """Marca a conta como verificada apenas para o protótipo; não recebe documentos pessoais."""
    v = Validator(request.get_json(silent=True))
    confirmed = v.boolean("demo_only", default=False)
    v.raise_if_errors()
    if not confirmed:
        raise ApiError(422, "demo_confirmation_required", "Confirme que está usando apenas dados fictícios.")
    g.company.verification_status = "DEMO_VERIFIED"
    g.company.demo_verified_at = utcnow()
    db.session.commit()
    return jsonify(company_dict(g.company))


@bp.get("/dashboard")
@company_required
def dashboard():
    cid, now = g.company.id, now_local()
    rsv.complete_past_reservations()
    loc_ids = select(Location.id).where(Location.company_id == cid)
    res_q = Reservation.query.filter(Reservation.location_id.in_(loc_ids))
    upcoming = res_q.filter(Reservation.status.in_(ReservationStatus.ACTIVE), Reservation.starts_at >= now)
    today_end = now.replace(hour=23, minute=59, second=59)
    avg, cnt = (db.session.query(func.avg(Review.rating), func.count(Review.id))
                .filter(Review.location_id.in_(loc_ids)).one())
    recent = res_q.order_by(Reservation.created_at.desc()).limit(6).all()
    return jsonify({
        "company": company_dict(g.company),
        "stats": {
            "locations": Location.query.filter_by(company_id=cid, is_active=True).count(),
            "upcoming_events": Event.query.filter(Event.company_id == cid, Event.status == "SCHEDULED",
                                                  Event.starts_at >= now).count(),
            "upcoming_reservations": upcoming.count(),
            "reservations_today": upcoming.filter(Reservation.starts_at <= today_end).count(),
            "guests_upcoming": int(upcoming.with_entities(func.coalesce(func.sum(Reservation.party_size), 0)).scalar()),
            "rating": round(float(avg), 1) if avg is not None else None,
            "reviews": cnt,
        },
        "recent_reservations": [reservation_json(r, include_user=True) for r in recent],
    })


# ---------- Locais ----------
@bp.get("/locations")
@company_required
def my_locations():
    items, meta = paginate(location_service.search_locations(request.args, company_id=g.company.id,
                                                             include_inactive=True), default_per_page=50)
    ratings = location_rating_map([l.id for l in items])
    return jsonify({"items": [location_dict(l, ratings.get(l.id, (None, 0)), detail=True) for l in items], "meta": meta})


@bp.post("/locations")
@company_required
def create_location():
    loc = location_service.create_location(g.company, request.get_json(silent=True))
    return jsonify(location_dict(loc, detail=True)), 201


@bp.patch("/locations/<int:lid>")
@company_required
def update_location(lid):
    loc = location_service.update_location(g.company, lid, request.get_json(silent=True))
    return jsonify(location_dict(loc, location_rating_map([loc.id]).get(loc.id, (None, 0)), detail=True))


# ---------- Eventos ----------
@bp.get("/events")
@company_required
def my_events():
    q = event_service.list_events_query(request.args, company_id=g.company.id, include_past=True)
    items, meta = paginate(q.order_by(None).order_by(Event.starts_at.desc()), default_per_page=50)
    return jsonify({"items": serialize_events(items), "meta": meta})


@bp.post("/events")
@company_required
def create_event():
    event = event_service.create_event(g.company, request.get_json(silent=True))
    return jsonify(event_dict(event, 0)), 201


@bp.patch("/events/<int:eid>")
@company_required
def update_event(eid):
    event = event_service.update_event(g.company, eid, request.get_json(silent=True))
    return jsonify(event_dict(event, rsv.booked_for_event(event.id)))


# ---------- Reservas ----------
@bp.get("/reservations")
@company_required
def my_reservations():
    rsv.complete_past_reservations()
    loc_ids = select(Location.id).where(Location.company_id == g.company.id)
    q = Reservation.query.filter(Reservation.location_id.in_(loc_ids))
    if request.args.get("status") in ReservationStatus.ALL:
        q = q.filter(Reservation.status == request.args["status"])
    if request.args.get("location_id", type=int):
        q = q.filter(Reservation.location_id == request.args.get("location_id", type=int))
    if request.args.get("event_id", type=int):
        q = q.filter(Reservation.event_id == request.args.get("event_id", type=int))
    items, meta = paginate(q.order_by(Reservation.starts_at.desc()), default_per_page=30)
    return jsonify({"items": [reservation_json(r, include_user=True) for r in items], "meta": meta})


@bp.get("/assistant/agenda")
@company_required
def assistant_agenda():
    """Agenda automática por horário, com sugestões determinísticas e transparentes."""
    rsv.complete_past_reservations()
    now = now_local()
    loc_ids = select(Location.id).where(Location.company_id == g.company.id)
    reservations = (Reservation.query.filter(Reservation.location_id.in_(loc_ids),
                                               Reservation.status.in_(ReservationStatus.ACTIVE),
                                               Reservation.starts_at >= now)
                   .order_by(Reservation.starts_at.asc(), Reservation.location_id.asc())
                   .limit(200).all())
    grouped = {}
    for reservation in reservations:
        key = (reservation.location_id, reservation.event_id, reservation.starts_at)
        group = grouped.setdefault(key, {
            "starts_at": iso_local(reservation.starts_at),
            "location": reservation.location.name,
            "city": reservation.location.city,
            "event": reservation.event.name if reservation.event else None,
            "capacity": reservation.event.capacity if reservation.event else reservation.location.capacity,
            "guests": 0,
            "reservations": [],
        })
        group["guests"] += reservation.party_size
        group["reservations"].append({"code": reservation.code, "customer": reservation.user.name,
                                      "party_size": reservation.party_size, "status": reservation.status})
    slots = list(grouped.values())
    for slot in slots:
        slot["available"] = max(0, slot["capacity"] - slot["guests"])
    today = now.date().isoformat()
    todays = [slot for slot in slots if slot["starts_at"].startswith(today)]
    near_full = [slot for slot in slots if slot["available"] <= max(1, round(slot["capacity"] * 0.1))]
    suggestions = []
    if not slots:
        suggestions.append("Sua agenda futura está livre; novas reservas aparecerão aqui automaticamente.")
    else:
        suggestions.append(f"Agenda ordenada por horário: {len(slots)} faixa(s) futura(s) em {len({s['starts_at'][:10] for s in slots})} dia(s).")
    if near_full:
        suggestions.append(f"{len(near_full)} faixa(s) com poucas vagas: confira a equipe e os equipamentos antes do início.")
    if len(todays) >= 4:
        suggestions.append("Hoje há vários horários reservados; confira intervalos para preparar a troca de grupos.")
    return jsonify({"demo": True, "summary": {"reservations": len(reservations),
                                                "guests": sum(r.party_size for r in reservations),
                                                "today_slots": len(todays), "near_full_slots": len(near_full)},
                    "suggestions": suggestions, "slots": slots})


@bp.patch("/reservations/<int:rid>/cancel")
@company_required
def cancel_reservation(rid):
    return jsonify(reservation_json(rsv.cancel_reservation(rid, None, company=g.company), include_user=True))


@bp.patch("/reservations/<int:rid>/complete")
@company_required
def complete_reservation(rid):
    return jsonify(reservation_json(rsv.complete_reservation(rid, g.company), include_user=True))


# ---------- Avaliações ----------
@bp.get("/reviews")
@company_required
def my_reviews():
    loc_ids = select(Location.id).where(Location.company_id == g.company.id)
    q = Review.query.filter(Review.location_id.in_(loc_ids))
    if request.args.get("location_id", type=int):
        q = q.filter(Review.location_id == request.args.get("location_id", type=int))
    items, meta = paginate(q.order_by(Review.created_at.desc()), default_per_page=20)
    return jsonify({"items": [review_dict(r, include_location=True) for r in items], "meta": meta})
