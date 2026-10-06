from flask import Blueprint, jsonify, request
from sqlalchemy import or_

from ..models import Sport
from ..schemas.serializers import sport_dict
from ..services import location_service
from ..services.event_service import list_events_query
from ..utils.validation import like
from .events import serialize_events
from .locations import serialize_locations

bp = Blueprint("search", __name__, url_prefix="/api/search")


@bp.get("")
def search():
    """Busca unificada: esportes, locais (nome/cidade/esporte) e eventos. Filtros avançados ficam em /locations e /events."""
    term = (request.args.get("q") or "").strip()[:100]
    kinds = request.args.get("type", "all")
    limit = 12
    out = {"q": term, "sports": [], "locations": [], "events": []}
    if kinds in ("all", "sports"):
        q = Sport.query.filter_by(is_active=True)
        if term:
            pat = like(term)
            q = q.filter(or_(Sport.name.ilike(pat, escape="\\"), Sport.description.ilike(pat, escape="\\")))
        out["sports"] = [sport_dict(s) for s in q.order_by(Sport.name).limit(limit).all()]
    if kinds in ("all", "locations"):
        out["locations"] = serialize_locations(location_service.search_locations(request.args).limit(limit).all())
    if kinds in ("all", "events"):
        out["events"] = serialize_events(list_events_query(request.args).limit(limit).all())
    return jsonify(out)
