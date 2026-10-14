from flask import Blueprint, jsonify, request

from ..models import Category, Sport
from ..schemas.serializers import category_dict, sport_dict
from ..utils.auth import get_or_404
from ..utils.pagination import paginate
from ..utils.validation import like

bp = Blueprint("catalog", __name__, url_prefix="/api")


@bp.get("/categories")
def list_categories():
    cats = Category.query.order_by(Category.id).all()
    return jsonify({"items": [dict(category_dict(c), sports_count=sum(1 for s in c.sports if s.is_active)) for c in cats]})


@bp.get("/categories/<int:cid>")
def get_category(cid):
    return jsonify(category_dict(get_or_404(Category, cid, "Categoria não encontrada."), with_sports=True))


@bp.get("/sports")
def list_sports():
    q = Sport.query.filter_by(is_active=True).distinct()
    if request.args.get("category", type=int):
        q = q.filter(Sport.categories.any(Category.id == request.args.get("category", type=int)))
    if request.args.get("featured") == "1":
        q = q.filter(Sport.is_featured.is_(True))
    difficulty = (request.args.get("difficulty") or "").strip().lower()
    if difficulty in Sport.DIFFICULTIES:
        q = q.filter(Sport.difficulty == difficulty)
    if request.args.get("q"):
        q = q.filter(Sport.name.ilike(like(request.args["q"][:80]), escape="\\"))
    items, meta = paginate(q.order_by(Sport.name), default_per_page=48, max_per_page=400)
    return jsonify({"items": [sport_dict(s) for s in items], "meta": meta})


@bp.get("/sports/<int:sid>")
def get_sport(sid):
    return jsonify(sport_dict(get_or_404(Sport, sid, "Esporte não encontrado.")))
