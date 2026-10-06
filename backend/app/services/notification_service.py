from ..extensions import db
from ..models import Notification


def notify(user_id, type_, title, message, link=None):
    """Adiciona à sessão (commit fica com quem chamou, para ser atômico com a operação)."""
    n = Notification(user_id=user_id, type=type_, title=title, message=message, link=link)
    db.session.add(n)
    return n
