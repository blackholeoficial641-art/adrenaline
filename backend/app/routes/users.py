import re

from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user

from ..errors import ApiError
from ..extensions import db
from ..models import Reservation, ReservationStatus, Review, Sport
from ..schemas.serializers import review_dict, user_dict
from ..utils.auth import login_required
from ..utils.validation import Validator

bp = Blueprint("users", __name__, url_prefix="/api/users")


@bp.get("/me")
@login_required
def me():
    d = user_dict(current_user, private=True)
    d["stats"] = {
        "reservations": Reservation.query.filter_by(user_id=current_user.id).count(),
        "completed": Reservation.query.filter_by(user_id=current_user.id, status=ReservationStatus.COMPLETED).count(),
        "reviews": Review.query.filter_by(user_id=current_user.id).count(),
    }
    return jsonify(d)


@bp.patch("/me")
@login_required
def update_me():
    v = Validator(request.get_json(silent=True))
    if v.has("name"):
        current_user.name = v.string("name", min=2, max=120)
    for field, mx in (("bio", 1000), ("city", 120)):
        if v.has(field):
            setattr(current_user, field, v.string(field, required=False, max=mx))
    if v.has("photo_url"):
        url = v.string("photo_url", required=False, max=255)
        if url and not re.match(r"^https?://", url):
            v.errors["photo_url"] = "Use uma URL http(s)."
        current_user.photo_url = url
    ids = v.id_list("interests")
    v.raise_if_errors()
    if ids is not None:
        sports = Sport.query.filter(Sport.id.in_(ids), Sport.is_active.is_(True)).all() if ids else []
        if len(sports) != len(ids):
            raise ApiError(422, "validation_error", "Dados inválidos.", fields={"interests": "Esporte inexistente."})
        current_user.interests = sports
    db.session.commit()
    return jsonify(user_dict(current_user, private=True))


@bp.get("/me/reviews")
@login_required
def my_reviews():
    items = Review.query.filter_by(user_id=current_user.id).order_by(Review.created_at.desc()).limit(50).all()
    return jsonify({"items": [review_dict(r, include_location=True) for r in items]})
