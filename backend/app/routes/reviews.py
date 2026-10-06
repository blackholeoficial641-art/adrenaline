from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user

from ..schemas.serializers import review_dict
from ..services.review_service import create_review
from ..utils.auth import login_required

bp = Blueprint("reviews", __name__, url_prefix="/api/reviews")


@bp.post("")
@login_required
def create():
    return jsonify(review_dict(create_review(current_user, request.get_json(silent=True)))), 201
