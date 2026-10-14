from ..extensions import db
from .mixins import TimestampMixin


class ReservationStatus:
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"
    # Futuro: REFUNDED, NO_SHOW (basta acrescentar; a coluna é string, sem migration de enum)
    ALL = (PENDING, CONFIRMED, CANCELLED, COMPLETED)
    ACTIVE = (PENDING, CONFIRMED)  # ocupam vagas


class Reservation(TimestampMixin, db.Model):
    __tablename__ = "reservations"
    __table_args__ = (
        db.Index("ix_res_slot", "location_id", "starts_at", "status"),
        db.Index("ix_res_event", "event_id", "status"),
    )
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(12), nullable=False, unique=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id"), nullable=False)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=True)
    starts_at = db.Column(db.DateTime, nullable=False)
    party_size = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    total_price = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    platform_fee = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    payment_method = db.Column(db.String(20), nullable=False, default="PIX")
    payment_status = db.Column(db.String(24), nullable=False, default="SIMULATED_APPROVED")
    status = db.Column(db.String(20), nullable=False, default=ReservationStatus.CONFIRMED)
    notes = db.Column(db.String(255))
    cancelled_at = db.Column(db.DateTime)
    cancelled_by = db.Column(db.String(20))  # USER | COMPANY | SYSTEM

    user = db.relationship("User")
    location = db.relationship("Location")
    event = db.relationship("Event")
    review = db.relationship("Review", back_populates="reservation", uselist=False)
