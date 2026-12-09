"""Validador mínimo e explícito: acumula erros por campo e levanta 422 de uma vez."""
import re
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation

from ..errors import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Validator:
    def __init__(self, data):
        if not isinstance(data, dict):
            raise ApiError(400, "invalid_json", "Envie um corpo JSON válido.")
        self.data, self.errors = data, {}

    def has(self, field):
        return field in self.data

    def _raw(self, field, required):
        v = self.data.get(field)
        if v is None or (isinstance(v, str) and not v.strip()):
            if required:
                self.errors[field] = "Campo obrigatório."
            return None
        return v

    def string(self, field, required=True, min=0, max=255, default=None):
        v = self._raw(field, required)
        if v is None:
            return default
        if not isinstance(v, str):
            self.errors[field] = "Deve ser texto."
            return default
        v = v.strip()
        if len(v) < min:
            self.errors[field] = f"Mínimo de {min} caracteres."
        elif len(v) > max:
            self.errors[field] = f"Máximo de {max} caracteres."
        return v

    def email(self, field, required=True):
        v = self.string(field, required, max=255)
        if v and not EMAIL_RE.match(v):
            self.errors[field] = "E-mail inválido."
        return v.lower() if v else v

    def integer(self, field, required=True, min=None, max=None, default=None):
        v = self._raw(field, required)
        if v is None:
            return default
        try:
            if isinstance(v, bool):
                raise ValueError
            n = int(v)
        except (TypeError, ValueError):
            self.errors[field] = "Deve ser um número inteiro."
            return default
        if min is not None and n < min:
            self.errors[field] = f"Deve ser no mínimo {min}."
        if max is not None and n > max:
            self.errors[field] = f"Deve ser no máximo {max}."
        return n

    def decimal(self, field, required=True, min=None, max=None, default=None):
        v = self._raw(field, required)
        if v is None:
            return default
        try:
            if isinstance(v, bool):
                raise InvalidOperation
            d = Decimal(str(v))
            if not d.is_finite():
                raise InvalidOperation
        except InvalidOperation:
            self.errors[field] = "Deve ser um número."
            return default
        if min is not None and d < Decimal(str(min)):
            self.errors[field] = f"Deve ser no mínimo {min}."
        if max is not None and d > Decimal(str(max)):
            self.errors[field] = f"Deve ser no máximo {max}."
        return d

    def choice(self, field, choices, required=True, default=None):
        v = self._raw(field, required)
        if v is None:
            return default
        if v not in choices:
            self.errors[field] = "Valor inválido. Opções: " + ", ".join(map(str, choices))
        return v

    def boolean(self, field, default=None):
        v = self.data.get(field, default)
        if v is not None and not isinstance(v, bool):
            self.errors[field] = "Deve ser verdadeiro ou falso."
            return default
        return v

    def date(self, field, required=True):
        v = self._raw(field, required)
        if v is None:
            return None
        try:
            return date.fromisoformat(str(v))
        except ValueError:
            self.errors[field] = "Data inválida (use AAAA-MM-DD)."

    def time(self, field, required=True):
        v = self._raw(field, required)
        if v is None:
            return None
        try:
            return time.fromisoformat(str(v)[:5])
        except ValueError:
            self.errors[field] = "Horário inválido (use HH:MM)."

    def datetime(self, field, required=True):
        v = self._raw(field, required)
        if v is None:
            return None
        try:
            return datetime.fromisoformat(str(v).replace("Z", "")).replace(tzinfo=None, microsecond=0)
        except ValueError:
            self.errors[field] = "Data/hora inválida (use AAAA-MM-DDTHH:MM)."

    def id_list(self, field):
        v = self.data.get(field)
        if v is None:
            return None
        if not isinstance(v, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in v):
            self.errors[field] = "Deve ser uma lista de IDs inteiros."
            return None
        return list(dict.fromkeys(v))

    def photo_list(self, field, max_items=12):
        v = self.data.get(field)
        if v is None:
            return None
        if not isinstance(v, list) or len(v) > max_items:
            self.errors[field] = f"Deve ser uma lista com até {max_items} itens."
            return None
        out = []
        for item in v:
            url = item.get("url") if isinstance(item, dict) else item
            normalized_url = url.strip() if isinstance(url, str) else ""
            uploaded_photo = re.fullmatch(r"/api/company/uploads/locations/[a-f0-9]{32}\.(?:jpg|jpeg|png|webp)", normalized_url)
            if not normalized_url or not (re.match(r"^(https?://|assets/)", normalized_url) or uploaded_photo) or len(normalized_url) > 255:
                self.errors[field] = "URLs inválidas (use http(s):// ou assets/...)."
                return None
            alt = item.get("alt") if isinstance(item, dict) else None
            out.append({"url": normalized_url, "alt": (alt or "")[:200] or None})
        return out

    def raise_if_errors(self):
        if self.errors:
            raise ApiError(422, "validation_error", "Dados inválidos.", fields=self.errors)


def like(term):
    """Escapa curingas de LIKE vindos do usuário."""
    t = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{t}%"
