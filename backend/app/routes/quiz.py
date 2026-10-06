from flask import Blueprint, jsonify, request

from ..schemas.serializers import sport_dict
from ..services import quiz_service

bp = Blueprint("quiz", __name__, url_prefix="/api/quiz")


@bp.get("/questions")
def questions():
    return jsonify({"items": quiz_service.QUESTIONS})


@bp.post("/recommend")
def recommend():
    results = quiz_service.recommend((request.get_json(silent=True) or {}).get("answers"))
    return jsonify({"items": [dict(r, sport=sport_dict(r["sport"])) for r in results]})
