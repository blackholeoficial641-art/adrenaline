from datetime import datetime, time, timedelta

from ..extensions import db
from .catalog import location_sports
from .mixins import TimestampMixin


class Location(TimestampMixin, db.Model):
    __tablename__ = "locations"
    id = db.Column(db.Integer, primary_key=True)
    # Editorial/catalog listings may describe public places that are not owned by a Flowstate partner.
    company_id = db.Column(db.Integer, db.ForeignKey("companies.id"), nullable=True, index=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text)
    address = db.Column(db.String(255))
    city = db.Column(db.String(120), nullable=False, index=True)
    state = db.Column(db.String(2), nullable=False)
    latitude = db.Column(db.Numeric(9, 6))
    longitude = db.Column(db.Numeric(9, 6))
    avg_price = db.Column(db.Numeric(10, 2))
    price_note = db.Column(db.String(255))
    opening_time = db.Column(db.Time)
    closing_time = db.Column(db.Time)
    open_days = db.Column(db.String(20), default="1,2,3,4,5,6,7")  # ISO: 1=segunda ... 7=domingo; NULL = não informado
    weekly_hours = db.Column(db.JSON, nullable=True)  # weekday -> opening/closing time
    slot_minutes = db.Column(db.Integer, nullable=False, default=60)
    capacity = db.Column(db.Integer, nullable=False)  # vagas POR horário (slot)
    accepts_reservations = db.Column(db.Boolean, nullable=False, default=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    listing_fee_amount = db.Column(db.Numeric(10, 2))
    listing_fee_method = db.Column(db.String(20))
    listing_fee_status = db.Column(db.String(24), nullable=False, default="EXEMPT")
    experience_type = db.Column(db.String(32), nullable=False, default="ACTIVITY")
    booking_mode = db.Column(db.String(20), nullable=False, default="PERSON")
    duration_minutes = db.Column(db.Integer)
    audience = db.Column(db.String(20), nullable=False, default="ALL")
    age_min = db.Column(db.SmallInteger)
    age_max = db.Column(db.SmallInteger)
    accessibility_notes = db.Column(db.Text)
    safety_notes = db.Column(db.Text)
    equipment_included = db.Column(db.Boolean, nullable=False, default=False)

    company = db.relationship("Company", back_populates="locations")
    sports = db.relationship("Sport", secondary=location_sports, lazy="selectin", order_by="Sport.name")
    photos = db.relationship("LocationPhoto", cascade="all, delete-orphan", order_by="LocationPhoto.position", lazy="selectin")

    @property
    def open_days_list(self):
        if self.weekly_hours is not None:
            try:
                return sorted(int(day) for day, hours in self.weekly_hours.items()
                              if str(day).isdigit() and 1 <= int(day) <= 7 and isinstance(hours, dict))
            except (AttributeError, TypeError, ValueError):
                return []
        return [int(d) for d in self.open_days.split(",") if d.strip()] if self.open_days else []

    def _hours_for_day(self, day):
        if self.weekly_hours is not None:
            entry = self.weekly_hours.get(str(day.isoweekday()))
            if not isinstance(entry, dict):
                return None
            try:
                opening = time.fromisoformat(str(entry.get("opening_time", ""))[:5])
                closing = time.fromisoformat(str(entry.get("closing_time", ""))[:5])
                return opening, closing
            except ValueError:
                return None
        if day.isoweekday() not in self.open_days_list or not self.opening_time or not self.closing_time:
            return None
        return self.opening_time, self.closing_time

    def _interval_for_day(self, day):
        hours = self._hours_for_day(day)
        if not hours:
            return None
        opening, closing = hours
        start = datetime.combine(day, opening)
        end_day = day + timedelta(days=1) if closing <= opening else day
        return start, datetime.combine(end_day, closing)

    def opening_status(self, now):
        """Return open/closed/unknown from published hours, without guessing missing schedules."""
        if self.weekly_hours is None and (not self.open_days or not self.opening_time or not self.closing_time):
            return "unknown"
        for day in (now.date(), now.date() - timedelta(days=1)):
            interval = self._interval_for_day(day)
            if interval and interval[0] <= now < interval[1]:
                return "open"
        return "closed"

    def slots_for(self, day):
        """Horários de início disponíveis em `day` (lista de datetime). Vazio se fechado nesse dia."""
        step = timedelta(minutes=self.slot_minutes)
        slots = []
        # Include overnight starts from the previous weekday under their real date.
        for operating_day in (day - timedelta(days=1), day):
            interval = self._interval_for_day(operating_day)
            if not interval:
                continue
            cur, end = interval[0], interval[1]
            while cur + step <= end:
                if cur.date() == day:
                    slots.append(cur)
                cur += step
        return sorted(slots)


class LocationPhoto(db.Model):
    __tablename__ = "location_photos"
    id = db.Column(db.Integer, primary_key=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True)
    url = db.Column(db.String(255), nullable=False)
    alt = db.Column(db.String(200))
    position = db.Column(db.Integer, nullable=False, default=0)
