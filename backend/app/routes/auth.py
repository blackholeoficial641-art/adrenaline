from urllib.parse import urlencode

from authlib.integrations.base_client.errors import OAuthError
from authlib.integrations.flask_client import OAuth
from flask import Blueprint, current_app, jsonify, redirect, request, session, url_for
from flask_jwt_extended import create_access_token, current_user

from ..errors import ApiError
from ..extensions import db
from ..schemas.serializers import user_dict
from ..services import auth_service, oauth_service
from ..utils.auth import login_required

bp = Blueprint("auth", __name__, url_prefix="/api/auth")
oauth = OAuth()


def init_oauth(app):
    """Register only providers whose credentials are configured."""
    oauth.init_app(app)
    if app.config.get("GOOGLE_CLIENT_ID") and app.config.get("GOOGLE_CLIENT_SECRET"):
        oauth.register(
            name="google",
            server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
            client_id=app.config["GOOGLE_CLIENT_ID"],
            client_secret=app.config["GOOGLE_CLIENT_SECRET"],
            client_kwargs={"scope": "openid email profile"},
        )
    if app.config.get("GITHUB_CLIENT_ID") and app.config.get("GITHUB_CLIENT_SECRET"):
        oauth.register(
            name="github",
            client_id=app.config["GITHUB_CLIENT_ID"],
            client_secret=app.config["GITHUB_CLIENT_SECRET"],
            authorize_url="https://github.com/login/oauth/authorize",
            access_token_url="https://github.com/login/oauth/access_token",
            api_base_url="https://api.github.com/",
            client_kwargs={"scope": "user:email"},
        )


def _token_response(user, status=200):
    token = create_access_token(identity=user.id, additional_claims={"role": user.role})
    return jsonify({"access_token": token, "token_type": "Bearer", "user": user_dict(user, private=True)}), status


@bp.post("/register")
def register():
    return _token_response(auth_service.register(request.get_json(silent=True)), 201)


@bp.post("/login")
def login():
    return _token_response(auth_service.authenticate(request.get_json(silent=True)))


@bp.get("/me")
@login_required
def me():
    return jsonify({"user": user_dict(current_user, private=True)})


def _configured(provider):
    return bool(oauth.create_client(provider))


def _safe_next(path):
    return path if isinstance(path, str) and path.startswith("/") and not path.startswith("//") else "/"


def _frontend_login_redirect(next_path="/", code=None, error=None):
    params = {"next": _safe_next(next_path)}
    if code:
        params["oauth_code"] = code
    if error:
        params["oauth_error"] = error
    return redirect(f"{current_app.config['FRONTEND_URL'].rstrip('/')}/#/login?{urlencode(params)}")


def _oauth_callback_redirect(next_path="/", code=None, error=None):
    mobile_redirect = session.pop("oauth_mobile_redirect", None)
    if mobile_redirect == "adrenaline://oauth/callback":
        params = {}
        if code:
            params["oauth_code"] = code
        if error:
            params["oauth_error"] = error
        return redirect(f"{mobile_redirect}?{urlencode(params)}")
    return _frontend_login_redirect(next_path, code=code, error=error)


@bp.get("/oauth/providers")
def oauth_providers():
    return jsonify({"providers": {name: _configured(name) for name in ("google", "github")}})


@bp.get("/oauth/<provider>")
def oauth_start(provider):
    if provider not in ("google", "github"):
        raise ApiError(404, "oauth_provider_not_found", "Provedor de login não encontrado.")
    client = oauth.create_client(provider)
    if not client:
        raise ApiError(503, "oauth_not_configured", "Este login social ainda não foi configurado.")
    mobile_redirect = request.args.get("mobile_redirect_uri")
    if mobile_redirect == "adrenaline://oauth/callback":
        session["oauth_mobile_redirect"] = mobile_redirect
    else:
        session.pop("oauth_mobile_redirect", None)
    session["oauth_next"] = _safe_next(request.args.get("next", "/"))
    callback = url_for("auth.oauth_callback", provider=provider, _external=True)
    return client.authorize_redirect(callback)


@bp.get("/oauth/<provider>/callback")
def oauth_callback(provider):
    if provider not in ("google", "github"):
        raise ApiError(404, "oauth_provider_not_found", "Provedor de login não encontrado.")
    client = oauth.create_client(provider)
    next_path = _safe_next(session.pop("oauth_next", "/"))
    if not client:
        return _oauth_callback_redirect(next_path, error="not_configured")

    try:
        token = client.authorize_access_token()
        if provider == "google":
            profile = token.get("userinfo") or client.parse_id_token(token)
            email = profile.get("email")
            verified = profile.get("email_verified") is True
            subject = profile.get("sub")
            name = profile.get("name")
            photo_url = profile.get("picture")
        else:
            profile_response = client.get("user")
            profile_response.raise_for_status()
            profile = profile_response.json()
            emails_response = client.get("user/emails")
            emails_response.raise_for_status()
            emails = emails_response.json()
            verified_email = next((e for e in emails if e.get("primary") and e.get("verified")), None)
            verified_email = verified_email or next((e for e in emails if e.get("verified")), None)
            email = verified_email.get("email") if verified_email else profile.get("email")
            verified = bool(verified_email)
            subject = profile.get("id")
            name = profile.get("name") or profile.get("login")
            photo_url = profile.get("avatar_url")

        user = oauth_service.sign_in(provider, subject, email, verified, name=name, photo_url=photo_url)
        handoff_code = oauth_service.create_login_code(user)
        return _oauth_callback_redirect(next_path, code=handoff_code)
    except ApiError as error:
        db.session.rollback()
        error_key = "email_unverified" if error.code == "oauth_email_unverified" else "sign_in_failed"
        return _oauth_callback_redirect(next_path, error=error_key)
    except OAuthError:
        db.session.rollback()
        return _oauth_callback_redirect(next_path, error="cancelled")
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Falha no login OAuth (%s)", provider)
        return _oauth_callback_redirect(next_path, error="sign_in_failed")


@bp.post("/oauth/exchange")
def oauth_exchange():
    data = request.get_json(silent=True) or {}
    user = oauth_service.exchange_login_code(data.get("code"))
    return _token_response(user)



