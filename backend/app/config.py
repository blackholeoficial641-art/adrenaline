"""Configuração centralizada. Todos os segredos vêm de variáveis de ambiente (.env)."""
import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


def _bool(value, default=False):
    if value is None:
        return default
    return str(value).strip().lower() in ("1", "true", "yes", "on")


class Config:
    # O protótipo recebe URLs e dados pequenos; uploads de documentos não são aceitos.
    MAX_CONTENT_LENGTH = 42 * 1024 * 1024
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER") or str(Path(__file__).resolve().parents[1] / "uploads")
    SECRET_KEY = os.getenv("SECRET_KEY")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.getenv("JWT_ACCESS_HOURS", "12")))
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL") or os.getenv("MYSQL_URL")
    if SQLALCHEMY_DATABASE_URI and SQLALCHEMY_DATABASE_URI.startswith("mysql://"):
        SQLALCHEMY_DATABASE_URI = SQLALCHEMY_DATABASE_URI.replace("mysql://", "mysql+pymysql://", 1)
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # READ COMMITTED é importante para o controle de vagas: após obter o lock da linha
    # (SELECT ... FOR UPDATE) a soma de reservas enxerga tudo que já foi commitado.
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
        "isolation_level": "READ COMMITTED",
    }
    JSON_SORT_KEYS = False

    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
    TIMEZONE = os.getenv("TIMEZONE", "America/Sao_Paulo")
    CANCELLATION_WINDOW_HOURS = int(os.getenv("CANCELLATION_WINDOW_HOURS", "24"))
    COMPLETION_GRACE_HOURS = int(os.getenv("COMPLETION_GRACE_HOURS", "2"))

    MAIL_BACKEND = os.getenv("MAIL_BACKEND", "console")
    MAIL_SERVER = os.getenv("MAIL_SERVER")
    MAIL_PORT = int(os.getenv("MAIL_PORT", "587"))
    MAIL_USERNAME = os.getenv("MAIL_USERNAME")
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD")
    MAIL_USE_TLS = _bool(os.getenv("MAIL_USE_TLS"), True)
    MAIL_DEFAULT_SENDER = os.getenv("MAIL_DEFAULT_SENDER", "Adrenaline <no-reply@adrenaline.local>")
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
    BEHIND_PROXY = _bool(os.getenv("BEHIND_PROXY"), False)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = _bool(os.getenv("SESSION_COOKIE_SECURE"), BEHIND_PROXY)
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
    GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
    GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID")
    GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET")

    @classmethod
    def validate(cls):
        missing = [k for k in ("SECRET_KEY", "JWT_SECRET_KEY", "SQLALCHEMY_DATABASE_URI") if not getattr(cls, k)]
        if missing:
            raise RuntimeError(
                "Variáveis de ambiente ausentes: SECRET_KEY, JWT_SECRET_KEY e/ou DATABASE_URL. "
                "Copie backend/.env.example para backend/.env e preencha."
            )


class TestingConfig(Config):
    TESTING = True
    SECRET_KEY = "test-secret"
    JWT_SECRET_KEY = "test-jwt-secret-with-enough-length-0123456789"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    MAIL_BACKEND = "console"

    @classmethod
    def validate(cls):
        pass
