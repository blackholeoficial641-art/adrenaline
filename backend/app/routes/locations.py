from flask import Blueprint, jsonify, request

from ..errors import ApiError
from ..extensions import db
from ..models import Location, Review
from ..schemas.serializers import location_dict, review_dict
from ..services import location_service, reservation_service
from ..services.rating_service import location_rating_map
from ..utils.pagination import paginate
from ..utils.validation import Validator

bp = Blueprint("locations", __name__, url_prefix="/api/locations")


def serialize_locations(items):
    ratings = location_rating_map([l.id for l in items])
    return [location_dict(l, ratings.get(l.id, (None, 0))) for l in items]


@bp.get("")
def list_locations():
    items, meta = paginate(location_service.search_locations(request.args), default_per_page=12)
    return jsonify({"items": serialize_locations(items), "meta": meta})


def _active_location(lid):
    loc = db.session.get(Location, lid)
    if not loc or not loc.is_active:
        raise ApiError(404, "not_found", "Local não encontrado.")
    return loc


@bp.get("/<int:lid>")
def get_location(lid):
    loc = _active_location(lid)
    rating = location_rating_map([loc.id]).get(loc.id, (None, 0))
    return jsonify(location_dict(loc, rating, detail=True))


@bp.get("/<int:lid>/reviews")
def location_reviews(lid):
    _active_location(lid)
    q = Review.query.filter_by(location_id=lid).order_by(Review.created_at.desc())
    items, meta = paginate(q, default_per_page=10)
    return jsonify({"items": [review_dict(r) for r in items], "meta": meta})


@bp.get("/<int:lid>/availability")
def location_availability(lid):
    loc = _active_location(lid)
    v = Validator({"date": request.args.get("date")})
    day = v.date("date")
    v.raise_if_errors()
    return jsonify({"date": day.isoformat(), "capacity": loc.capacity,
                    "slots": reservation_service.availability(loc, day)})
