from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user

from ..errors import ApiError
from ..extensions import db
from ..models import Notification
from ..schemas.serializers import notification_dict
from ..utils.auth import login_required
from ..utils.pagination import paginate

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@bp.get("")
@login_required
def list_all():
    q = Notification.query.filter_by(user_id=current_user.id)
    if request.args.get("unread") == "1":
        q = q.filter_by(is_read=False)
    items, meta = paginate(q.order_by(Notification.created_at.desc(), Notification.id.desc()), default_per_page=30)
    unread = Notification.query.filter_by(user_id=current_user.id, is_read=False).count()
    return jsonify({"items": [notification_dict(n) for n in items], "meta": meta, "unread_count": unread})


@bp.patch("/<int:nid>/read")
@login_required
def mark_read(nid):
    n = Notification.query.filter_by(id=nid, user_id=current_user.id).first()
    if not n:
        raise ApiError(404, "not_found", "Notificação não encontrada.")
    n.is_read = True
    db.session.commit()
    return jsonify(notification_dict(n))


@bp.patch("/read-all")
@login_required
def mark_all_read():
    Notification.query.filter_by(user_id=current_user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"ok": True})
