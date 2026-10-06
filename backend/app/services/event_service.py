from sqlalchemy import or_

from ..errors import ApiError
from ..extensions import db
from ..models import Event, EventStatus, Location, NotificationType, Sport
from ..services import email_service
from ..services.notification_service import notify
from ..services.reservation_service import booked_for_event, cancel_all_for_event, _after_cancel_email
from ..utils.timeutil import now_local
from ..utils.validation import Validator, like


def list_events_query(args, company_id=None, include_past=False):
    q = Event.query
    if company_id is not None:
        q = q.filter(Event.company_id == company_id)
    if not include_past and args.get("upcoming", "1") != "0":
        q = q.filter(Event.starts_at >= now_local(), Event.status == EventStatus.SCHEDULED)
    if args.get("sport", type=int):
        q = q.filter(Event.sport_id == args.get("sport", type=int))
    if args.get("location", type=int):
        q = q.filter(Event.location_id == args.get("location", type=int))
    if args.get("city"):
        q = q.join(Location, Location.id == Event.location_id).filter(
            Location.city.ilike(like(args["city"][:100]), escape="\\"))
    term = (args.get("q") or "").strip()
    if term:
        pat = like(term[:100])
        q = q.filter(or_(Event.name.ilike(pat, escape="\\"), Event.description.ilike(pat, escape="\\")))
    for key, op in (("date_from", "ge"), ("date_to", "le")):
        raw = args.get(key)
        if raw:
            try:
                from datetime import datetime, time as dtime
                d = datetime.fromisoformat(raw).date()
            except ValueError:
                raise ApiError(422, "validation_error", "Data inválida.", fields={key: "Use AAAA-MM-DD."})
            q = q.filter(Event.starts_at >= datetime.combine(d, dtime.min)) if op == "ge" else \
                q.filter(Event.starts_at <= datetime.combine(d, dtime.max))
    return q.order_by(Event.starts_at.asc())


def _validate(data, company, partial=False, current=None):
    v = Validator(data)
    req = not partial
    out = {}
    if req or v.has("name"):
        out["name"] = v.string("name", min=3, max=150)
    if req or v.has("description"):
        out["description"] = v.string("description", required=False, max=5000)
    if req or v.has("image_url"):
        out["image_url"] = v.string("image_url", required=False, max=255)
    if req or v.has("starts_at"):
        out["starts_at"] = v.datetime("starts_at")
    if v.has("ends_at"):
        out["ends_at"] = v.datetime("ends_at", required=False)
    if req or v.has("capacity"):
        out["capacity"] = v.integer("capacity", min=1, max=100000)
    if req or v.has("price"):
        out["price"] = v.decimal("price", min=0, max=100000, default=0, required=False)
    if v.has("status"):
        out["status"] = v.choice("status", (EventStatus.SCHEDULED, EventStatus.CANCELLED))
    location_id = v.integer("location_id", required=req, min=1)
    sport_id = v.integer("sport_id", required=req, min=1)
    v.raise_if_errors()

    location = None
    if location_id is not None:
        location = db.session.get(Location, location_id)
        if not location or location.company_id != company.id:  # propriedade verificada no servidor
            raise ApiError(422, "validation_error", "Dados inválidos.", fields={"location_id": "Local inválido."})
        out["location_id"] = location.id
    loc_for_sport = location or (current.location if current else None)
    if sport_id is not None:
        sport = db.session.get(Sport, sport_id)
        if not sport or not sport.is_active:
            raise ApiError(422, "validation_error", "Dados inválidos.", fields={"sport_id": "Esporte inválido."})
        if loc_for_sport and loc_for_sport.sports and sport not in loc_for_sport.sports:
            raise ApiError(422, "validation_error", "Dados inválidos.",
                           fields={"sport_id": "Este local não oferece o esporte escolhido."})
        out["sport_id"] = sport.id
    if out.get("starts_at") and out["starts_at"] <= now_local() and (req or out["starts_at"] != getattr(current, "starts_at", None)):
        raise ApiError(422, "validation_error", "Dados inválidos.", fields={"starts_at": "Escolha uma data futura."})
    starts, ends = out.get("starts_at", getattr(current, "starts_at", None)), out.get("ends_at")
    if starts and ends and ends <= starts:
        raise ApiError(422, "validation_error", "Dados inválidos.", fields={"ends_at": "Deve ser após o início."})
    return out


def create_event(company, data):
    out = _validate(data, company)
    event = Event(company_id=company.id, **out)  # company_id da sessão
    db.session.add(event)
    db.session.commit()
    return event


def update_event(company, event_id, data):
    event = db.session.get(Event, event_id)
    if not event or event.company_id != company.id:
        raise ApiError(404, "not_found", "Evento não encontrado.")
    out = _validate(data, company, partial=True, current=event)
    # Bloqueia o evento para que a checagem de capacidade seja consistente com reservas simultâneas
    event = db.session.query(Event).filter(Event.id == event.id).with_for_update().one()
    if "capacity" in out and out["capacity"] < booked_for_event(event.id):
        raise ApiError(409, "capacity_below_booked", "A capacidade não pode ser menor que as vagas já reservadas.")
    cancelling = out.get("status") == EventStatus.CANCELLED and event.status != EventStatus.CANCELLED
    for k, val in out.items():
        setattr(event, k, val)
    cancelled = []
    if cancelling:
        cancelled = cancel_all_for_event(event)
    db.session.commit()
    for r in cancelled:
        _after_cancel_email(r)
    return event
