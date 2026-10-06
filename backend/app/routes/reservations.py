from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user
from flask import current_app

from ..errors import ApiError
from ..models import Reservation, ReservationStatus
from ..schemas.serializers import reservation_dict
from ..services import reservation_service as svc
from ..utils.auth import login_required
from ..utils.pagination import paginate

bp = Blueprint("reservations", __name__, url_prefix="/api/reservations")


def _dict(r, **kw):
    return reservation_dict(r, cancel_window_hours=current_app.config["CANCELLATION_WINDOW_HOURS"], **kw)


@bp.post("")
@login_required
def create():
    res = svc.create_reservation(current_user, request.get_json(silent=True))
    return jsonify(_dict(res)), 201


@bp.get("")
@login_required
def list_mine():
    svc.complete_past_reservations()
    q = Reservation.query.filter_by(user_id=current_user.id)
    status = request.args.get("status")
    if status:
        if status not in ReservationStatus.ALL:
            raise ApiError(422, "validation_error", "Status inválido.", fields={"status": "Valor inválido."})
        q = q.filter(Reservation.status == status)
    if request.args.get("location_id", type=int):
        q = q.filter(Reservation.location_id == request.args.get("location_id", type=int))
    if request.args.get("reviewable") == "1":
        q = q.filter(Reservation.status == ReservationStatus.COMPLETED, ~Reservation.review.has())
    items, meta = paginate(q.order_by(Reservation.starts_at.desc()), default_per_page=50)
    return jsonify({"items": [_dict(r) for r in items], "meta": meta})


@bp.get("/<int:rid>")
@login_required
def get_one(rid):
    r = Reservation.query.filter_by(id=rid, user_id=current_user.id).first()
    if not r:
        raise ApiError(404, "not_found", "Reserva não encontrada.")
    return jsonify(_dict(r))


@bp.patch("/<int:rid>/cancel")
@login_required
def cancel(rid):
    return jsonify(_dict(svc.cancel_reservation(rid, current_user)))
