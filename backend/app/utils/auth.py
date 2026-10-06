from functools import wraps

from flask import g
from flask_jwt_extended import current_user, verify_jwt_in_request

from ..errors import ApiError
from ..extensions import db
from ..models import Company, Role


def roles_required(*roles):
    """Valida o JWT e o papel. O papel vem SEMPRE do banco (current_user), nunca do cliente."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            if roles and current_user.role not in roles:
                raise ApiError(403, "forbidden", "Você não tem permissão para acessar este recurso.")
            return fn(*args, **kwargs)

        return wrapper

    return decorator


login_required = roles_required()


def company_required(fn):
    """Exige papel COMPANY e injeta g.company (empresa do usuário autenticado)."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        if current_user.role != Role.COMPANY:
            raise ApiError(403, "forbidden", "Área exclusiva para empresas.")
        company = Company.query.filter_by(owner_id=current_user.id).first()
        if not company:
            raise ApiError(403, "no_company", "Conta de empresa sem perfil de empresa.")
        g.company = company
        return fn(*args, **kwargs)

    return wrapper


def get_or_404(model, ident, message="Recurso não encontrado."):
    obj = db.session.get(model, ident)
    if not obj:
        raise ApiError(404, "not_found", message)
    return obj
