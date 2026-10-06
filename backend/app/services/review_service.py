from ..errors import ApiError
from ..extensions import db
from ..models import NotificationType, Review, Reservation, ReservationStatus
from ..services.notification_service import notify
from ..services.reservation_service import complete_past_reservations
from ..utils.validation import Validator


def create_review(user, data):
    v = Validator(data)
    reservation_id = v.integer("reservation_id", min=1)
    rating = v.integer("rating", min=1, max=5)
    comment = v.string("comment", required=False, max=2000)
    v.raise_if_errors()

    complete_past_reservations()
    res = Reservation.query.filter_by(id=reservation_id, user_id=user.id).first()
    if not res:
        raise ApiError(404, "not_found", "Reserva não encontrada.")
    if res.status != ReservationStatus.COMPLETED:
        raise ApiError(409, "not_completed", "Você só pode avaliar após a experiência ser concluída.")
    if Review.query.filter_by(reservation_id=res.id).first():
        raise ApiError(409, "already_reviewed", "Esta experiência já foi avaliada.")

    review = Review(user_id=user.id, location_id=res.location_id, reservation_id=res.id, rating=rating, comment=comment)
    db.session.add(review)
    notify(res.location.company.owner_id, NotificationType.NEW_REVIEW, "Nova avaliação",
           f"{user.name} avaliou {res.location.name} com {rating}★.", "#/empresa/avaliacoes")
    db.session.commit()
    return review
