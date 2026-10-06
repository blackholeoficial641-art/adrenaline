from ..extensions import db
from ..utils.timeutil import utcnow


class NotificationType:
    RESERVATION_CONFIRMED = "reservation_confirmed"
    RESERVATION_CANCELLED = "reservation_cancelled"
    NEW_RESERVATION = "new_reservation"
    NEW_REVIEW = "new_review"
    EVENT_CREATED = "event_created"
    EVENT_CANCELLED = "event_cancelled"
    WELCOME = "welcome"
    ACHIEVEMENT = "achievement"  # reservado (Fase 2)


class Notification(db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    type = db.Column(db.String(40), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    link = db.Column(db.String(255))
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
