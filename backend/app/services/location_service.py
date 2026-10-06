from sqlalchemy import func, or_

from ..extensions import db
from ..errors import ApiError
from ..models import Location, LocationPhoto, Review, Sport
from ..utils.validation import Validator, like

SORTS = ("relevance", "rating", "price_asc", "price_desc", "newest", "name")


def search_locations(args, company_id=None, include_inactive=False):
    """Query composável: novos filtros (distância, data...) entram aqui sem mexer nas rotas."""
    rating_sq = (
        db.session.query(Review.location_id.label("lid"), func.avg(Review.rating).label("avg"))
        .group_by(Review.location_id).subquery()
    )
    avg_col = func.coalesce(rating_sq.c.avg, 0)
    q = db.session.query(Location).outerjoin(rating_sq, rating_sq.c.lid == Location.id)
    if company_id is not None:
        q = q.filter(Location.company_id == company_id)
    if not include_inactive:
        q = q.filter(Location.is_active.is_(True))

    term = (args.get("q") or "").strip()
    if term:
        pat = like(term[:100])
        q = q.filter(or_(Location.name.ilike(pat, escape="\\"), Location.city.ilike(pat, escape="\\"),
                         Location.description.ilike(pat, escape="\\"),
                         Location.sports.any(Sport.name.ilike(pat, escape="\\"))))
    if args.get("city"):
        q = q.filter(Location.city.ilike(like(args["city"][:100]), escape="\\"))
    if args.get("sport", type=int):
        q = q.filter(Location.sports.any(Sport.id == args.get("sport", type=int)))
    if args.get("category", type=int):
        q = q.filter(Location.sports.any(Sport.category_id == args.get("category", type=int)))
    if args.get("min_price", type=float) is not None:
        q = q.filter(Location.avg_price >= args.get("min_price", type=float))
    if args.get("max_price", type=float) is not None:
        q = q.filter(Location.avg_price <= args.get("max_price", type=float))
    if args.get("min_rating", type=float) is not None:
        q = q.filter(avg_col >= args.get("min_rating", type=float))

    sort = args.get("sort", "relevance")
    order = {
        "rating": [avg_col.desc(), Location.name],
        "price_asc": [Location.avg_price.asc(), Location.name],
        "price_desc": [Location.avg_price.desc(), Location.name],
        "newest": [Location.created_at.desc()],
        "name": [Location.name],
    }.get(sort, [avg_col.desc(), Location.name])
    return q.order_by(*order)


def validate_location_payload(data, partial=False):
    v = Validator(data)
    req = not partial
    out = {}

    def put(key, value):
        if not partial or v.has(key):
            out[key] = value

    put("name", v.string("name", required=req, min=2, max=150))
    put("description", v.string("description", required=False, max=5000))
    put("address", v.string("address", required=req, min=3, max=255))
    put("city", v.string("city", required=req, min=2, max=120))
    put("state", (v.string("state", required=req, min=2, max=2) or "").upper() or None)
    put("latitude", v.decimal("latitude", required=req, min=-90, max=90))
    put("longitude", v.decimal("longitude", required=req, min=-180, max=180))
    put("avg_price", v.decimal("avg_price", required=False, min=0, max=100000, default=0))
    put("opening_time", v.time("opening_time", required=req))
    put("closing_time", v.time("closing_time", required=req))
    put("slot_minutes", v.integer("slot_minutes", required=False, min=15, max=480, default=60))
    put("capacity", v.integer("capacity", required=req, min=1, max=100000))
    put("accepts_reservations", v.boolean("accepts_reservations", default=True))
    put("is_active", v.boolean("is_active", default=True))
    days = v.id_list("open_days")
    if days is not None:
        if not days or any(d < 1 or d > 7 for d in days):
            v.errors["open_days"] = "Use dias de 1 (segunda) a 7 (domingo)."
        else:
            out["open_days"] = ",".join(str(d) for d in sorted(days))
    elif not partial:
        out["open_days"] = "1,2,3,4,5,6,7"
    sport_ids = v.id_list("sport_ids")
    photos = v.photo_list("photos")
    v.raise_if_errors()

    ot, ct = out.get("opening_time"), out.get("closing_time")
    if ot and ct and ot >= ct:
        raise ApiError(422, "validation_error", "Dados inválidos.", fields={"closing_time": "Deve ser após a abertura."})
    return out, sport_ids, photos


def _apply(loc, out, sport_ids, photos):
    for k, val in out.items():
        setattr(loc, k, val)
    if sport_ids is not None:
        sports = Sport.query.filter(Sport.id.in_(sport_ids), Sport.is_active.is_(True)).all() if sport_ids else []
        if len(sports) != len(sport_ids):
            raise ApiError(422, "validation_error", "Dados inválidos.", fields={"sport_ids": "Esporte inexistente."})
        loc.sports = sports
    if photos is not None:
        loc.photos = [LocationPhoto(url=p["url"], alt=p["alt"], position=i) for i, p in enumerate(photos)]


def create_location(company, data):
    out, sport_ids, photos = validate_location_payload(data)
    loc = Location(company_id=company.id)  # company_id vem da sessão, NUNCA do payload
    _apply(loc, out, sport_ids, photos)
    db.session.add(loc)
    db.session.commit()
    return loc


def update_location(company, location_id, data):
    loc = db.session.get(Location, location_id)
    if not loc or loc.company_id != company.id:  # 404 também para locais de outras empresas (não vaza existência)
        raise ApiError(404, "not_found", "Local não encontrado.")
    out, sport_ids, photos = validate_location_payload(data, partial=True)
    ot, ct = out.get("opening_time", loc.opening_time), out.get("closing_time", loc.closing_time)
    if ot >= ct:
        raise ApiError(422, "validation_error", "Dados inválidos.", fields={"closing_time": "Deve ser após a abertura."})
    _apply(loc, out, sport_ids, photos)
    db.session.commit()
    return loc
