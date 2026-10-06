"""OAuth identity linking and one-time handoff codes for first-party JWT sessions."""
from datetime import timedelta
from hashlib import sha256
import secrets

from ..errors import ApiError
from ..extensions import db
from ..models import NotificationType, OAuthAccount, OAuthLoginCode, Role, User
from ..utils.timeutil import utcnow
from .notification_service import notify


def sign_in(provider, subject, email, email_verified, name=None, photo_url=None):
    if not email or not email_verified:
        raise ApiError(400, "oauth_email_unverified", "O provedor não confirmou um e-mail verificado para esta conta.")
    if not subject or provider not in ("google", "github"):
        raise ApiError(400, "oauth_profile_invalid", "Não foi possível confirmar a conta no provedor.")

    email = email.strip().lower()
    identity = OAuthAccount.query.filter_by(provider=provider, provider_user_id=str(subject)).first()
    if identity:
        user = identity.user
    else:
        user = User.query.filter_by(email=email).first()
        is_new = user is None
        if is_new:
            user = User(name=(name or email.split("@", 1)[0])[:120], email=email, role=Role.USER,
                        photo_url=photo_url)
            user.set_password(secrets.token_urlsafe(48))
            db.session.add(user)
            db.session.flush()
            notify(user.id, NotificationType.WELCOME, "Bem-vindo(a) à Adrenaline!",
                   "Sua conta foi criada. Explore esportes, locais e eventos.", "#/esportes")
        if not user.is_active:
            db.session.rollback()
            raise ApiError(403, "account_inactive", "Esta conta está desativada.")
        if OAuthAccount.query.filter_by(user_id=user.id, provider=provider).first():
            db.session.rollback()
            raise ApiError(409, "oauth_account_linked", "Esta conta já está vinculada a outro perfil no Flowstate.")
        db.session.add(OAuthAccount(user_id=user.id, provider=provider, provider_user_id=str(subject)))

    if not user.is_active:
        db.session.rollback()
        raise ApiError(403, "account_inactive", "Esta conta está desativada.")
    db.session.commit()
    return user


def create_login_code(user):
    now = utcnow()
    OAuthLoginCode.query.filter(OAuthLoginCode.expires_at <= now).delete(synchronize_session=False)
    raw = secrets.token_urlsafe(32)
    db.session.add(OAuthLoginCode(code_hash=sha256(raw.encode()).hexdigest(), user_id=user.id,
                                  expires_at=now + timedelta(minutes=2)))
    db.session.commit()
    return raw


def exchange_login_code(raw):
    if not raw or len(raw) > 128:
        raise ApiError(401, "oauth_code_invalid", "O código de login é inválido ou expirou.")
    digest = sha256(raw.encode()).hexdigest()
    row = (db.session.query(OAuthLoginCode).filter_by(code_hash=digest).with_for_update().first())
    if not row or row.expires_at <= utcnow():
        if row:
            db.session.delete(row)
            db.session.commit()
        raise ApiError(401, "oauth_code_invalid", "O código de login é inválido ou expirou.")
    user = db.session.get(User, row.user_id)
    db.session.delete(row)
    if not user or not user.is_active:
        db.session.commit()
        raise ApiError(401, "oauth_code_invalid", "O código de login é inválido ou expirou.")
    db.session.commit()
    return user
