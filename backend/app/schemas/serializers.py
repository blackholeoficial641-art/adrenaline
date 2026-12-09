"""Conversão modelo -> dict JSON. Nunca expõe password_hash."""
from ..models import ReservationStatus
from ..utils.timeutil import iso_local, iso_utc, now_local


def _num(v):
    return float(v) if v is not None else None


def _photo_url(url):
    if url and url.startswith("/api/company/uploads/locations/"):
        return url
    return url


def category_dict(c, with_sports=False):
    d = {"id": c.id, "name": c.name, "slug": c.slug, "icon": c.icon, "description": c.description}
    if with_sports:
        d["sports"] = [sport_dict(s) for s in c.sports if s.is_active]
    return d


def sport_dict(s):
    return {
        "id": s.id, "name": s.name, "slug": s.slug, "description": s.description, "image_url": s.image_url,
        "difficulty": s.difficulty, "intensity": s.intensity, "environment": s.environment, "focus": s.focus,
        "modality": s.modality, "is_featured": s.is_featured,
        "category": {"id": s.category.id, "name": s.category.name, "slug": s.category.slug, "icon": s.category.icon},
        "categories": [{"id": c.id, "name": c.name, "slug": c.slug, "icon": c.icon}
                       for c in s.categories],
    }


def company_dict(c):
    return {"id": c.id, "name": c.name, "description": c.description, "logo_url": c.logo_url,
            "contact_email": c.contact_email, "phone": c.phone,
            "verification_status": c.verification_status}


def user_dict(u, private=False):
    d = {"id": u.id, "name": u.name, "photo_url": u.photo_url, "bio": u.bio, "city": u.city,
         "interests": [sport_dict(s) for s in u.interests]}
    if private:
        d.update({"email": u.email, "role": u.role, "is_active": u.is_active, "created_at": iso_utc(u.created_at)})
        if u.company:
            d["company"] = company_dict(u.company)
    return d


def location_dict(loc, rating=(None, 0), detail=False):
    avg, count = rating
    d = {
        "id": loc.id, "name": loc.name, "city": loc.city, "state": loc.state, "address": loc.address,
        "latitude": _num(loc.latitude), "longitude": _num(loc.longitude), "avg_price": _num(loc.avg_price),
        "price_note": loc.price_note,
        "rating": round(float(avg), 1) if avg is not None else None, "reviews_count": count or 0,
        "sports": [{"id": s.id, "name": s.name, "slug": s.slug, "category": s.category.name} for s in loc.sports],
        "photos": [{"url": _photo_url(p.url), "alt": p.alt} for p in loc.photos],
        "accepts_reservations": loc.accepts_reservations,
        "opening_status": loc.opening_status(now_local()),
        "experience_type": loc.experience_type, "booking_mode": loc.booking_mode,
        "duration_minutes": loc.duration_minutes, "audience": loc.audience,
        "age_min": loc.age_min, "age_max": loc.age_max,
        "equipment_included": loc.equipment_included,
        "has_accessibility_info": bool(loc.accessibility_notes),
        "has_safety_info": bool(loc.safety_notes),
    }
    if detail:
        d.update({
            "description": loc.description, "capacity": loc.capacity, "slot_minutes": loc.slot_minutes,
            "opening_time": loc.opening_time.strftime("%H:%M") if loc.opening_time else None,
            "closing_time": loc.closing_time.strftime("%H:%M") if loc.closing_time else None,
            "open_days": loc.open_days_list, "is_active": loc.is_active,
            "weekly_hours": loc.weekly_hours,
            "accessibility_notes": loc.accessibility_notes, "safety_notes": loc.safety_notes,
            "company": ({"id": loc.company.id, "name": loc.company.name, "logo_url": loc.company.logo_url}
                        if loc.company else None),
        })
    return d


def event_dict(e, booked=0):
    return {
        "id": e.id, "name": e.name, "description": e.description, "image_url": e.image_url,
        "starts_at": iso_local(e.starts_at), "ends_at": iso_local(e.ends_at), "capacity": e.capacity,
        "price": _num(e.price), "status": e.status, "spots_left": max(e.capacity - booked, 0),
        "sport": {"id": e.sport.id, "name": e.sport.name, "slug": e.sport.slug},
        "location": {"id": e.location.id, "name": e.location.name, "city": e.location.city, "state": e.location.state},
        "company": {"id": e.company.id, "name": e.company.name},
    }


def reservation_dict(r, include_user=False, cancel_window_hours=24):
    can_cancel = (
        r.status in ReservationStatus.ACTIVE
        and (r.starts_at - now_local()).total_seconds() >= cancel_window_hours * 3600
    )
    d = {
        "id": r.id, "code": r.code, "status": r.status, "starts_at": iso_local(r.starts_at),
        "party_size": r.party_size, "unit_price": _num(r.unit_price), "total_price": _num(r.total_price),
        "platform_fee": _num(r.platform_fee), "payment_method": r.payment_method,
        "payment_status": r.payment_status,
        "notes": r.notes, "created_at": iso_utc(r.created_at), "cancelled_at": iso_utc(r.cancelled_at),
        "cancelled_by": r.cancelled_by, "can_cancel": can_cancel,
        "has_review": r.review is not None,
        "location": {"id": r.location.id, "name": r.location.name, "city": r.location.city, "state": r.location.state},
        "event": {"id": r.event.id, "name": r.event.name} if r.event else None,
    }
    if include_user:
        d["user"] = {"id": r.user.id, "name": r.user.name, "email": r.user.email}
    return d


def review_dict(rv, include_location=False):
    d = {"id": rv.id, "rating": rv.rating, "comment": rv.comment, "created_at": iso_utc(rv.created_at),
         "user": {"id": rv.user.id, "name": rv.user.name, "photo_url": rv.user.photo_url}}
    if include_location:
        d["location"] = {"id": rv.location.id, "name": rv.location.name}
    return d


def notification_dict(n):
    return {"id": n.id, "type": n.type, "title": n.title, "message": n.message, "link": n.link,
            "is_read": n.is_read, "created_at": iso_utc(n.created_at)}
