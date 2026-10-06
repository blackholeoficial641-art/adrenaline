from flask import Blueprint, jsonify, request

from ..errors import ApiError
from ..extensions import db
from ..models import Event, EventStatus
from ..schemas.serializers import event_dict
from ..services.event_service import list_events_query
from ..services.reservation_service import booked_for_event, event_booked_map
from ..utils.pagination import paginate

bp = Blueprint("events", __name__, url_prefix="/api/events")


def serialize_events(items):
    booked = event_booked_map([e.id for e in items])
    return [event_dict(e, booked.get(e.id, 0)) for e in items]


@bp.get("")
def list_events():
    items, meta = paginate(list_events_query(request.args), default_per_page=12)
    return jsonify({"items": serialize_events(items), "meta": meta})


@bp.get("/<int:eid>")
def get_event(eid):
    e = db.session.get(Event, eid)
    if not e:
        raise ApiError(404, "not_found", "Evento não encontrado.")
    return jsonify(event_dict(e, booked_for_event(e.id)))
