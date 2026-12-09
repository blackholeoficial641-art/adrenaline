from datetime import time as datetime_time

from sqlalchemy import func, or_
from decimal import Decimal
from math import asin, cos, isfinite, radians, sin, sqrt

from ..extensions import db
from ..errors import ApiError
from ..models import Category, Location, LocationPhoto, Reservation, ReservationStatus, Review, Sport
from ..utils.timeutil import now_local
from ..utils.validation import Validator, like

SORTS = ("relevance", "rating", "price_asc", "price_desc", "newest", "name")
EXPERIENCE_TYPES = ("ACTIVITY", "LESSON", "SPACE_RENTAL", "EQUIPMENT_RENTAL", "TICKET", "GUIDED_TOUR", "RIDE")
BOOKING_MODES = ("PERSON", "GROUP", "HOUR", "TICKET", "EQUIPMENT")
AUDIENCES = ("ALL", "CHILDREN", "ADULTS", "FAMILY", "GROUPS")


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
        category_id = args.get("category", type=int)
        q = q.filter(Location.sports.any(Sport.categories.any(Category.id == category_id)))
    if args.get("min_price", type=float) is not None:
        q = q.filter(Location.avg_price >= args.get("min_price", type=float))
    if args.get("max_price", type=float) is not None:
        q = q.filter(Location.avg_price <= args.get("max_price", type=float))
    if args.get("min_rating", type=float) is not None:
        q = q.filter(avg_col >= args.get("min_rating", type=float))
    for key, column, choices in (("experience_type", Location.experience_type, EXPERIENCE_TYPES),
                                  ("booking_mode", Location.booking_mode, BOOKING_MODES),
                                  ("audience", Location.audience, AUDIENCES)):
        value = (args.get(key) or "").strip().upper()
        if value in choices:
            q = q.filter(column == value)
    difficulty = (args.get("difficulty") or "").strip().lower()
    if difficulty in Sport.DIFFICULTIES:
        q = q.filter(Location.sports.any(Sport.difficulty == difficulty))
    for arg, column, operation in (("min_duration", Location.duration_minutes, "min"),
                                    ("max_duration", Location.duration_minutes, "max")):
        value = args.get(arg, type=int)
        if value is not None and value >= 0:
            q = q.filter(column >= value if operation == "min" else column <= value)
    if args.get("accessible") == "1":
        q = q.filter(Location.accessibility_notes.isnot(None), Location.accessibility_notes != "")
    if args.get("safety_info") == "1":
        q = q.filter(Location.safety_notes.isnot(None), Location.safety_notes != "")
    if args.get("equipment_included") == "1":
        q = q.filter(Location.equipment_included.is_(True))
    if (args.get("payment_method") or "").upper() in ("PIX", "BOLETO", "CARD"):
        # Os meios são apenas simulados; nesta versão só experiências reserváveis os oferecem.
        q = q.filter(Location.accepts_reservations.is_(True))
    age = args.get("age", type=int)
    if age is not None and 0 <= age <= 120:
        q = q.filter(or_(Location.age_min.is_(None), Location.age_min <= age),
                     or_(Location.age_max.is_(None), Location.age_max >= age))

    requested_date = (args.get("date") or "").strip()
    if requested_date:
        validator = Validator({"date": requested_date, "time": args.get("time"),
                               "party_size": args.get("party_size", 1)})
        day = validator.date("date")
        requested_time = validator.time("time", required=False)
        party_size = validator.integer("party_size", min=1, max=50)
        validator.raise_if_errors()
        candidates = q.all()
        slot_pairs = [(loc.id, start) for loc in candidates if loc.accepts_reservations
                      for start in loc.slots_for(day) if start > now_local()
                      and (requested_time is None or start.time() == requested_time)]
        if slot_pairs:
            booked_rows = (db.session.query(Reservation.location_id, Reservation.starts_at,
                                            func.sum(Reservation.party_size))
                           .filter(Reservation.location_id.in_({loc_id for loc_id, _ in slot_pairs}),
                                   Reservation.starts_at.in_({start for _, start in slot_pairs}),
                                   Reservation.event_id.is_(None),
                                   Reservation.status.in_(ReservationStatus.ACTIVE))
                           .group_by(Reservation.location_id, Reservation.starts_at).all())
            booked = {(loc_id, start): int(total) for loc_id, start, total in booked_rows}
            capacity_by_id = {loc.id: loc.capacity for loc in candidates}
            available_ids = {loc_id for loc_id, start in slot_pairs
                             if capacity_by_id[loc_id] - booked.get((loc_id, start), 0) >= party_size}
        else:
            available_ids = set()
        q = q.filter(Location.id.in_(available_ids))

    sort = args.get("sort", "relevance")
    order = {
        "rating": [avg_col.desc(), Location.name],
        "price_asc": [Location.avg_price.asc(), Location.name],
        "price_desc": [Location.avg_price.desc(), Location.name],
        "newest": [Location.created_at.desc()],
        "name": [Location.name],
    }.get(sort, [avg_col.desc(), Location.name])
    ordered = q.order_by(*order)
    origin_lat, origin_lng = args.get("origin_lat", type=float), args.get("origin_lng", type=float)
    radius = args.get("radius_km", type=float)
    if (origin_lat is None) != (origin_lng is None):
        raise ApiError(422, "validation_error", "Informe latitude e longitude de origem juntas.")
    if radius is not None and origin_lat is None:
        raise ApiError(422, "validation_error", "Informe sua localização para filtrar por distância.")
    if origin_lat is not None:
        if not isfinite(origin_lat) or not isfinite(origin_lng) or not -90 <= origin_lat <= 90 or not -180 <= origin_lng <= 180:
            raise ApiError(422, "validation_error", "Coordenadas de origem inválidas.")
        if radius is not None and (not isfinite(radius) or not 1 <= radius <= 500):
            raise ApiError(422, "validation_error", "O raio deve estar entre 1 e 500 km.")
        if radius is not None:
            results = ordered.all()
            def within_radius(loc):
                if loc.latitude is None or loc.longitude is None:
                    return False
                lat1, lon1, lat2, lon2 = map(radians, (origin_lat, origin_lng, float(loc.latitude), float(loc.longitude)))
                dlat, dlon = lat2 - lat1, lon2 - lon1
                a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
                return 6371 * 2 * asin(sqrt(min(1, a))) <= radius
            return [loc for loc in results if within_radius(loc)]
    return ordered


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
    put("experience_type", v.choice("experience_type", EXPERIENCE_TYPES, required=False, default="ACTIVITY"))
    put("booking_mode", v.choice("booking_mode", BOOKING_MODES, required=False, default="PERSON"))
    put("audience", v.choice("audience", AUDIENCES, required=False, default="ALL"))
    put("duration_minutes", v.integer("duration_minutes", required=False, min=15, max=1440))
    put("age_min", v.integer("age_min", required=False, min=0, max=100))
    put("age_max", v.integer("age_max", required=False, min=0, max=100))
    put("accessibility_notes", v.string("accessibility_notes", required=False, max=2000))
    put("safety_notes", v.string("safety_notes", required=False, max=2000))
    put("equipment_included", v.boolean("equipment_included", default=False))
    age_min, age_max = out.get("age_min"), out.get("age_max")
    if age_min is not None and age_max is not None and age_min > age_max:
        v.errors["age_max"] = "A idade máxima deve ser maior ou igual à idade mínima."
    days = v.id_list("open_days")
    if days is not None:
        if not days or any(d < 1 or d > 7 for d in days):
            v.errors["open_days"] = "Use dias de 1 (segunda) a 7 (domingo)."
        else:
            out["open_days"] = ",".join(str(d) for d in sorted(days))
    elif not partial:
        out["open_days"] = "1,2,3,4,5,6,7"
    if v.has("weekly_hours"):
        raw_hours = v.data.get("weekly_hours")
        if raw_hours is None:
            out["weekly_hours"] = None
        elif not isinstance(raw_hours, dict) or not raw_hours:
            v.errors["weekly_hours"] = "Informe ao menos um dia com horário de funcionamento."
        else:
            parsed_hours = {}
            for raw_day, raw_interval in raw_hours.items():
                try:
                    day = int(raw_day)
                except (TypeError, ValueError):
                    day = 0
                if day < 1 or day > 7 or not isinstance(raw_interval, dict):
                    v.errors["weekly_hours"] = "Cada horário deve corresponder a um dia da semana."
                    continue
                try:
                    opening = datetime_time.fromisoformat(str(raw_interval.get("opening_time", ""))[:5])
                    closing = datetime_time.fromisoformat(str(raw_interval.get("closing_time", ""))[:5])
                except ValueError:
                    v.errors[f"weekly_hours.{day}"] = "Informe horários válidos no formato HH:MM."
                    continue
                parsed_hours[str(day)] = {
                    "opening_time": opening.strftime("%H:%M"),
                    "closing_time": closing.strftime("%H:%M"),
                }
            if parsed_hours:
                selected_days = set(parsed_hours)
                if days is not None and selected_days != {str(day) for day in days}:
                    v.errors["weekly_hours"] = "Os horários precisam corresponder aos dias selecionados."
                elif not partial or days is None:
                    out["open_days"] = ",".join(str(day) for day in sorted(map(int, selected_days)))
                out["weekly_hours"] = parsed_hours
    sport_ids = v.id_list("sport_ids")
    photos = v.photo_list("photos")
    v.raise_if_errors()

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
    if company.verification_status != "DEMO_VERIFIED":
        raise ApiError(403, "company_verification_required", "Conclua a verificação demonstrativa da empresa antes de cadastrar locais.")
    fee_method = data.get("listing_fee_method") if isinstance(data, dict) else None
    if fee_method not in ("PIX", "CARD"):
        raise ApiError(422, "listing_fee_method_required", "Escolha Pix ou cartão para simular a taxa de cadastro.",
                       fields={"listing_fee_method": "Escolha uma forma de pagamento demonstrativa."})
    out, sport_ids, photos = validate_location_payload(data)
    loc = Location(company_id=company.id, listing_fee_amount=Decimal("19.90"),
                   listing_fee_method=fee_method, listing_fee_status="SIMULATED_PAID")
    _apply(loc, out, sport_ids, photos)
    db.session.add(loc)
    db.session.commit()
    return loc


def update_location(company, location_id, data):
    loc = db.session.get(Location, location_id)
    if not loc or loc.company_id != company.id:  # 404 também para locais de outras empresas (não vaza existência)
        raise ApiError(404, "not_found", "Local não encontrado.")
    out, sport_ids, photos = validate_location_payload(data, partial=True)
    age_min, age_max = out.get("age_min", loc.age_min), out.get("age_max", loc.age_max)
    if age_min is not None and age_max is not None and age_min > age_max:
        raise ApiError(422, "validation_error", "Dados inválidos.",
                       fields={"age_max": "A idade máxima deve ser maior ou igual à idade mínima."})
    _apply(loc, out, sport_ids, photos)
    db.session.commit()
    return loc
