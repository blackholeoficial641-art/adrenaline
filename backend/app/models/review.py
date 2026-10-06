from ..extensions import db
from ..utils.timeutil import utcnow


class Review(db.Model):
    __tablename__ = "reviews"
    __table_args__ = (db.CheckConstraint("rating BETWEEN 1 AND 5", name="ck_reviews_rating"),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id"), nullable=False, index=True)
    # unique => uma avaliação por experiência (reserva concluída)
    reservation_id = db.Column(db.Integer, db.ForeignKey("reservations.id"), nullable=False, unique=True)
    rating = db.Column(db.SmallInteger, nullable=False)
    comment = db.Column(db.Text)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    user = db.relationship("User")
    location = db.relationship("Location")
    reservation = db.relationship("Reservation", back_populates="review")
