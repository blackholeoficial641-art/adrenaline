"""Horários de reservas/eventos são "relógio de parede" do local (naive, no fuso TIMEZONE).
Timestamps de auditoria (created_at) são UTC naive e serializados com 'Z'."""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import current_app


def now_local():
    return datetime.now(ZoneInfo(current_app.config["TIMEZONE"])).replace(tzinfo=None, microsecond=0)


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def iso_utc(dt):
    return dt.isoformat() + "Z" if dt else None


def iso_local(dt):
    return dt.isoformat() if dt else None
