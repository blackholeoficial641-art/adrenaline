"""Erros da API em formato único: {"error": {"code", "message", "fields?"}}."""
from flask import jsonify
from werkzeug.exceptions import HTTPException

from .extensions import db, jwt


class ApiError(Exception):
    def __init__(self, status=400, code="bad_request", message="Requisição inválida.", fields=None, **extra):
        super().__init__(message)
        self.status, self.code, self.message, self.fields, self.extra = status, code, message, fields, extra

    def to_response(self):
        body = {"code": self.code, "message": self.message}
        if self.fields:
            body["fields"] = self.fields
        body.update(self.extra)
        return jsonify({"error": body}), self.status


def _err(status, code, message):
    return jsonify({"error": {"code": code, "message": message}}), status


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def handle_api_error(e):
        return e.to_response()

    @app.errorhandler(HTTPException)
    def handle_http(e):
        return _err(e.code, (e.name or "error").lower().replace(" ", "_"), e.description)

    @app.errorhandler(Exception)
    def handle_unexpected(e):
        app.logger.exception("Erro inesperado")
        return _err(500, "internal_error", "Erro interno do servidor.")

    @jwt.unauthorized_loader
    def _missing(reason):
        return _err(401, "unauthorized", "Autenticação necessária.")

    @jwt.invalid_token_loader
    def _invalid(reason):
        return _err(401, "invalid_token", "Token inválido.")

    @jwt.expired_token_loader
    def _expired(header, payload):
        return _err(401, "token_expired", "Sessão expirada. Entre novamente.")

    @jwt.user_lookup_error_loader
    def _lookup(header, payload):
        return _err(401, "unauthorized", "Usuário não encontrado ou inativo.")

    @jwt.user_identity_loader
    def _identity(user_id):
        return str(user_id)

    @jwt.user_lookup_loader
    def _load_user(header, payload):
        from .models import User
        user = db.session.get(User, int(payload["sub"]))
        return user if user and user.is_active else None

