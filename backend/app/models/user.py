from werkzeug.security import check_password_hash, generate_password_hash

from ..extensions import db
from .catalog import user_sports
from .mixins import TimestampMixin


class Role:
    USER = "USER"
    COMPANY = "COMPANY"
    ADMIN = "ADMIN"
    ALL = (USER, COMPANY, ADMIN)


class User(TimestampMixin, db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False, unique=True)
    password_hash = db.Column(db.String(255), nullable=False)
    photo_url = db.Column(db.String(255))
    bio = db.Column(db.Text)
    city = db.Column(db.String(120))
    role = db.Column(db.String(20), nullable=False, default=Role.USER, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    interests = db.relationship("Sport", secondary=user_sports, lazy="selectin", order_by="Sport.name")
    company = db.relationship("Company", back_populates="owner", uselist=False)
    oauth_accounts = db.relationship("OAuthAccount", back_populates="user", cascade="all, delete-orphan")

    def set_password(self, raw):
        self.password_hash = generate_password_hash(raw)

    def check_password(self, raw):
        return check_password_hash(self.password_hash, raw)


class Company(TimestampMixin, db.Model):
    __tablename__ = "companies"
    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text)
    logo_url = db.Column(db.String(255))
    contact_email = db.Column(db.String(255))
    phone = db.Column(db.String(30))
    verification_status = db.Column(db.String(24), nullable=False, default="PENDING")
    demo_verified_at = db.Column(db.DateTime)
    owner = db.relationship("User", back_populates="company")
    locations = db.relationship("Location", back_populates="company")


class OAuthAccount(TimestampMixin, db.Model):
    __tablename__ = "oauth_accounts"
    __table_args__ = (
        db.UniqueConstraint("provider", "provider_user_id", name="uq_oauth_provider_subject"),
        db.UniqueConstraint("user_id", "provider", name="uq_oauth_user_provider"),
    )
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = db.Column(db.String(20), nullable=False)
    provider_user_id = db.Column(db.String(255), nullable=False)
    user = db.relationship("User", back_populates="oauth_accounts")


class OAuthLoginCode(db.Model):
    __tablename__ = "oauth_login_codes"
    id = db.Column(db.Integer, primary_key=True)
    code_hash = db.Column(db.String(64), nullable=False, unique=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False, index=True)
    user = db.relationship("User")
