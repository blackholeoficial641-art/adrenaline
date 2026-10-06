from sqlalchemy import func

from ..extensions import db
from ..models import Review


def location_rating_map(location_ids):
    """{location_id: (média, quantidade)} em uma única query."""
    if not location_ids:
        return {}
    rows = (
        db.session.query(Review.location_id, func.avg(Review.rating), func.count(Review.id))
        .filter(Review.location_id.in_(location_ids))
        .group_by(Review.location_id)
        .all()
    )
    return {lid: (avg, cnt) for lid, avg, cnt in rows}
