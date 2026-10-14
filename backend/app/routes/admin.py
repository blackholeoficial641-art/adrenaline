"""Base para o painel administrativo (Fase 2 expande). Já permite gerir catálogo sem alterar código."""
import re
import unicodedata

from flask import Blueprint, jsonify, request

from ..errors import ApiError
from ..extensions import db
from ..models import Category, Company, Event, Location, Reservation, Role, Sport, User
from ..schemas.serializers import category_dict, sport_dict, user_dict
from ..utils.auth import get_or_404, roles_required
from ..utils.pagination import paginate
from ..utils.validation import Validator

bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def slugify(text):
    s = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


@bp.get("/stats")
@roles_required(Role.ADMIN)
def stats():
    return jsonify({"users": User.query.count(), "companies": Company.query.count(),
                    "locations": Location.query.count(), "events": Event.query.count(),
                    "reservations": Reservation.query.count(), "sports": Sport.query.count()})


@bp.get("/users")
@roles_required(Role.ADMIN)
def users():
    items, meta = paginate(User.query.order_by(User.created_at.desc()), default_per_page=30)
    return jsonify({"items": [user_dict(u, private=True) for u in items], "meta": meta})


@bp.patch("/users/<int:uid>")
@roles_required(Role.ADMIN)
def update_user(uid):
    u = get_or_404(User, uid, "Usuário não encontrado.")
    v = Validator(request.get_json(silent=True))
    active = v.boolean("is_active")
    v.raise_if_errors()
    if active is not None:
        u.is_active = active
    db.session.commit()
    return jsonify(user_dict(u, private=True))


@bp.post("/categories")
@roles_required(Role.ADMIN)
def create_category():
    v = Validator(request.get_json(silent=True))
    name = v.string("name", min=2, max=60)
    icon = v.string("icon", required=False, max=16)
    desc = v.string("description", required=False, max=255)
    v.raise_if_errors()
    if Category.query.filter_by(slug=slugify(name)).first():
        raise ApiError(409, "duplicate", "Categoria já existe.")
    c = Category(name=name, slug=slugify(name), icon=icon, description=desc)
    db.session.add(c)
    db.session.commit()
    return jsonify(category_dict(c)), 201


@bp.post("/sports")
@roles_required(Role.ADMIN)
def create_sport():
    v = Validator(request.get_json(silent=True))
    name = v.string("name", min=2, max=80)
    category_id = v.integer("category_id", min=1)
    fields = {
        "description": v.string("description", required=False, max=3000),
        "image_url": v.string("image_url", required=False, max=255),
        "difficulty": v.choice("difficulty", Sport.DIFFICULTIES, required=False, default="medium"),
        "intensity": v.integer("intensity", required=False, min=1, max=5, default=3),
        "environment": v.choice("environment", Sport.ENVIRONMENTS, required=False, default="land"),
        "focus": v.choice("focus", Sport.FOCUSES, required=False, default="balanced"),
        "modality": v.choice("modality", Sport.MODALITIES, required=False, default="both"),
        "is_featured": bool(v.boolean("is_featured", default=False)),
    }
    v.raise_if_errors()
    category = get_or_404(Category, category_id, "Categoria não encontrada.")
    if Sport.query.filter_by(slug=slugify(name)).first():
        raise ApiError(409, "duplicate", "Esporte já existe.")
    s = Sport(name=name, slug=slugify(name), category_id=category_id, **fields)
    s.categories = [category]
    db.session.add(s)
    db.session.commit()
    return jsonify(sport_dict(s)), 201
