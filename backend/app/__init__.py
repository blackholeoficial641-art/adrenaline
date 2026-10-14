import click
from pathlib import Path

from flask import Flask, abort, send_from_directory
from werkzeug.middleware.proxy_fix import ProxyFix

from .config import Config
from .errors import register_error_handlers
from .extensions import cors, db, jwt, migrate


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    config_class.validate()
    if app.config.get("BEHIND_PROXY"):
        # Railway termina HTTPS no proxy e encaminha X-Forwarded-* ao container.
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    from . import models  # noqa: F401  (registra modelos para o Alembic)
    register_error_handlers(app)

    from .routes import admin, auth, catalog, company, events, health, locations, marketplace, notifications
    from .routes import quiz, reservations, reviews, search, users
    auth.init_oauth(app)
    for module in (health, auth, users, catalog, locations, events, reservations, reviews, marketplace,
                   notifications, search, quiz, company, admin):
        app.register_blueprint(module.bp)

    frontend_dir = Path(__file__).resolve().parents[2] / "frontend"

    @app.get("/")
    def frontend_index():
        return send_from_directory(frontend_dir, "index.html")

    @app.get("/<path:asset_path>")
    def frontend_asset(asset_path):
        if asset_path == "api" or asset_path.startswith("api/"):
            abort(404)
        return send_from_directory(frontend_dir, asset_path)

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; "
            "script-src 'self' https://cdnjs.cloudflare.com; "
            "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; "
            "img-src 'self' data: blob: https:; font-src 'self' data: https://cdnjs.cloudflare.com; "
            "connect-src 'self' https:; form-action 'self' https://accounts.google.com https://github.com",
        )
        if app.config.get("BEHIND_PROXY"):
            resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    @app.cli.command("seed")
    @click.option("--reset", is_flag=True, help="Apaga dados de domínio antes (use só em desenvolvimento).")
    @click.option("--no-admin", is_flag=True, help="Não cria a conta admin de demonstração.")
    def seed_command(reset, no_admin):
        """Popula o banco com dados de desenvolvimento (idempotente)."""
        from .seed import run_seed
        run_seed(reset=reset, include_admin=not no_admin)
        click.echo("Seed concluído.")

    @app.cli.command("create-admin")
    @click.argument("email")
    @click.password_option()
    def create_admin(email, password):
        """Cria um administrador (admins nunca são criados pela API pública)."""
        from .models import Role, User
        if User.query.filter_by(email=email.lower()).first():
            raise click.ClickException("E-mail já cadastrado.")
        u = User(name="Administrador", email=email.lower(), role=Role.ADMIN)
        u.set_password(password)
        db.session.add(u)
        db.session.commit()
        click.echo("Administrador criado.")

    return app
