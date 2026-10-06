import re

from ..extensions import db
from ..errors import ApiError
from ..models import Company, Role, User
from ..services import email_service
from ..services.notification_service import notify
from ..models import NotificationType
from ..utils.validation import Validator

PASSWORD_RE = re.compile(r"^(?=.*[A-Za-z])(?=.*\d).{8,128}$")


def register(data):
    v = Validator(data)
    name = v.string("name", min=2, max=120)
    email = v.email("email")
    password = v.string("password", max=128)
    city = v.string("city", required=False, max=120)
    account_type = v.choice("account_type", (Role.USER, Role.COMPANY), required=False, default=Role.USER)
    company_name = v.string("company_name", required=(account_type == Role.COMPANY), min=2, max=150)
    if password and not PASSWORD_RE.match(password):
        v.errors["password"] = "A senha deve ter 8+ caracteres, com letras e números."
    v.raise_if_errors()

    if User.query.filter_by(email=email).first():
        raise ApiError(409, "email_taken", "Este e-mail já está cadastrado.", fields={"email": "E-mail já cadastrado."})

    # O papel vem apenas das duas opções públicas; ADMIN nunca é criado por esta rota.
    user = User(name=name, email=email, city=city, role=account_type)
    user.set_password(password)
    db.session.add(user)
    if account_type == Role.COMPANY:
        db.session.add(Company(owner=user, name=company_name, contact_email=email))
    db.session.flush()
    notify(user.id, NotificationType.WELCOME, "Bem-vindo(a) à Adrenaline!",
           "Sua conta foi criada. Explore esportes, locais e eventos.", "#/esportes")
    db.session.commit()
    email_service.send_template(user.email, "welcome", name=user.name)
    return user


def authenticate(data):
    v = Validator(data)
    email = v.email("email")
    password = v.string("password", max=128)
    v.raise_if_errors()
    user = User.query.filter_by(email=email).first()
    # Mensagem genérica: não revela se o e-mail existe.
    if not user or not user.check_password(password) or not user.is_active:
        raise ApiError(401, "invalid_credentials", "E-mail ou senha incorretos.")
    return user
