"""Camada de e-mail desacoplada de provedor. MAIL_BACKEND=console loga; smtp envia via SMTP.
Falhas de e-mail NUNCA derrubam a operação principal."""
import logging
import re
import smtplib
from email.message import EmailMessage

from flask import current_app, render_template

log = logging.getLogger("adrenaline.mail")

SUBJECTS = {
    "welcome": "Bem-vindo(a) à Adrenaline!",
    "reservation_confirmed": "Reserva confirmada — {code}",
    "reservation_cancelled": "Reserva cancelada — {code}",
}


def _text_from_html(html):
    text = re.sub(r"<(br|/p|/h1|/h2|/tr)\s*/?>", "\n", html)
    return re.sub(r"\n\s*\n+", "\n\n", re.sub(r"<[^>]+>", "", text)).strip()


def send_template(to, template, **ctx):
    try:
        ctx.setdefault("frontend_url", current_app.config["FRONTEND_URL"])
        html = render_template(f"email/{template}.html", **ctx)
        subject = SUBJECTS[template].format(**ctx)
        _deliver(to, subject, html)
    except Exception:  # noqa: BLE001
        log.exception("Falha ao enviar e-mail '%s' para %s", template, to)


def _deliver(to, subject, html):
    cfg = current_app.config
    if cfg["MAIL_BACKEND"] != "smtp" or not cfg.get("MAIL_SERVER"):
        log.info("[email:console] para=%s assunto=%s\n%s", to, subject, _text_from_html(html))
        return
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = cfg["MAIL_DEFAULT_SENDER"], to, subject
    msg.set_content(_text_from_html(html))
    msg.add_alternative(html, subtype="html")
    with smtplib.SMTP(cfg["MAIL_SERVER"], cfg["MAIL_PORT"], timeout=10) as smtp:
        if cfg["MAIL_USE_TLS"]:
            smtp.starttls()
        if cfg.get("MAIL_USERNAME"):
            smtp.login(cfg["MAIL_USERNAME"], cfg["MAIL_PASSWORD"] or "")
        smtp.send_message(msg)
