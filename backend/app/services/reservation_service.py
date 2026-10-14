"""Regras de reserva e controle de vagas.

CONCORRÊNCIA: cada criação de reserva trava (SELECT ... FOR UPDATE) a linha do recurso que tem a
capacidade (Evento ou Local), soma as vagas ocupadas e só então insere. Duas requisições
simultâneas para as mesmas últimas vagas são serializadas pelo banco: a segunda enxerga a primeira
(isolamento READ COMMITTED configurado em config.py) e é recusada com 409.
"""
import secrets
from datetime import datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP

from flask import current_app
from sqlalchemy import func

from ..errors import ApiError
from ..extensions import db
from ..models import (Event, EventStatus, Location, NotificationType, Reservation, ReservationStatus, Role)
from ..services import email_service
from ..services.notification_service import notify
from ..utils.timeutil import now_local, utcnow
from ..utils.validation import Validator

MAX_PARTY = 50


def _new_code():
    return "AD" + secrets.token_hex(4).upper()


def booked_for_slot(location_id, starts_at):
    return (db.session.query(func.coalesce(func.sum(Reservation.party_size), 0))
            .filter(Reservation.location_id == location_id, Reservation.event_id.is_(None),
                    Reservation.starts_at == starts_at, Reservation.status.in_(ReservationStatus.ACTIVE))
            .scalar())


def booked_for_event(event_id):
    return (db.session.query(func.coalesce(func.sum(Reservation.party_size), 0))
            .filter(Reservation.event_id == event_id, Reservation.status.in_(ReservationStatus.ACTIVE))
            .scalar())


def event_booked_map(event_ids):
    if not event_ids:
        return {}
    rows = (db.session.query(Reservation.event_id, func.sum(Reservation.party_size))
            .filter(Reservation.event_id.in_(event_ids), Reservation.status.in_(ReservationStatus.ACTIVE))
            .group_by(Reservation.event_id).all())
    return {eid: int(total) for eid, total in rows}


def availability(location, day):
    """Slots do dia com vagas restantes (apenas leitura; a verificação final é sempre refeita ao reservar)."""
    now = now_local()
    slots = location.slots_for(day)
    if not slots:
        return []
    rows = (db.session.query(Reservation.starts_at, func.sum(Reservation.party_size))
            .filter(Reservation.location_id == location.id, Reservation.event_id.is_(None),
                    Reservation.starts_at.in_(slots), Reservation.status.in_(ReservationStatus.ACTIVE))
            .group_by(Reservation.starts_at).all())
    booked = {s: int(t) for s, t in rows}
    return [{"time": s.strftime("%H:%M"), "capacity": location.capacity, "booked": booked.get(s, 0),
             "available": 0 if s <= now else max(location.capacity - booked.get(s, 0), 0)} for s in slots]


def create_reservation(user, data):
    if user.role != Role.USER:
        raise ApiError(403, "forbidden", "Apenas contas de usuário podem fazer reservas.")
    v = Validator(data)
    party = v.integer("party_size", min=1, max=MAX_PARTY)
    event_id = v.integer("event_id", required=False, min=1)
    location_id = v.integer("location_id", required=event_id is None, min=1)
    day = v.date("date", required=event_id is None)
    time_ = v.time("time", required=event_id is None)
    notes = v.string("notes", required=False, max=255)
    payment_method = v.choice("payment_method", ("PIX", "BOLETO", "CARD"), required=False, default="PIX")
    v.raise_if_errors()
    now = now_local()

    if event_id:
        event = (db.session.query(Event).filter(Event.id == event_id).with_for_update().first())  # LOCK
        if not event:
            raise ApiError(404, "not_found", "Evento não encontrado.")
        if event.status != EventStatus.SCHEDULED:
            raise ApiError(409, "event_unavailable", "Este evento não está mais disponível.")
        if event.starts_at <= now:
            raise ApiError(409, "event_started", "Este evento já começou.")
        location, starts_at = event.location, event.starts_at
        capacity, unit_price = event.capacity, event.price
        booked = booked_for_event(event.id)
        dup = Reservation.query.filter_by(user_id=user.id, event_id=event.id).filter(
            Reservation.status.in_(ReservationStatus.ACTIVE)).first()
    else:
        location = (db.session.query(Location).filter(Location.id == location_id, Location.is_active.is_(True))
                    .with_for_update().first())  # LOCK
        if not location:
            raise ApiError(404, "not_found", "Local não encontrado.")
        if not location.accepts_reservations:
            raise ApiError(409, "reservations_closed", "Este local não aceita reservas no momento.")
        starts_at = datetime.combine(day, time_)
        if starts_at <= now:
            raise ApiError(409, "past_slot", "Escolha um horário futuro.")
        if starts_at not in location.slots_for(day):
            raise ApiError(422, "invalid_slot", "Horário fora do funcionamento do local.", fields={"time": "Horário inválido."})
        capacity, unit_price = location.capacity, location.avg_price
        booked = booked_for_slot(location.id, starts_at)
        dup = Reservation.query.filter_by(user_id=user.id, location_id=location.id, starts_at=starts_at,
                                          event_id=None).filter(Reservation.status.in_(ReservationStatus.ACTIVE)).first()

    if dup:
        raise ApiError(409, "duplicate_reservation", "Você já possui uma reserva ativa para este horário.")
    available = capacity - int(booked)
    if party > available:
        raise ApiError(409, "insufficient_capacity",
                       f"Vagas insuficientes: restam {max(available, 0)} para este horário.", available=max(available, 0))

    total_price = (Decimal(unit_price) * party).quantize(Decimal("0.01"))
    # A comissão é contabilizada no protótipo, sem processamento de dinheiro real.
    platform_fee = (total_price * Decimal("0.01")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if event_id else Decimal("0.00")
    res = Reservation(code=_new_code(), user_id=user.id, location_id=location.id, event_id=event_id,
                      starts_at=starts_at, party_size=party, unit_price=unit_price, total_price=total_price,
                      platform_fee=platform_fee, payment_method=payment_method, payment_status="SIMULATED_APPROVED",
                      status=ReservationStatus.CONFIRMED, notes=notes)
    db.session.add(res)
    db.session.flush()
    label = event.name if event_id else location.name
    when = starts_at.strftime("%d/%m/%Y às %H:%M")
    notify(user.id, NotificationType.RESERVATION_CONFIRMED, "Reserva confirmada",
           f"{label} — {when} ({party} pessoa(s)). Código {res.code}.", "#/minhas-reservas")
    if location.company:
        notify(location.company.owner_id, NotificationType.NEW_RESERVATION, "Nova reserva",
               f"{user.name} reservou {party} vaga(s) em {label} — {when}.", "#/empresa/reservas")
    db.session.commit()  # libera o lock
    email_service.send_template(user.email, "reservation_confirmed", name=user.name, reservation=res,
                                label=label, when=when, code=res.code)
    return res


def cancel_reservation(res_id, actor, *, company=None):
    """Usuário: dono da reserva, ativa e dentro da janela. Empresa: qualquer reserva ativa dos seus locais."""
    res = db.session.query(Reservation).filter(Reservation.id == res_id).with_for_update().first()
    if not res:
        raise ApiError(404, "not_found", "Reserva não encontrada.")
    by = "USER"
    if company is not None:
        if res.location.company_id != company.id:
            raise ApiError(404, "not_found", "Reserva não encontrada.")
        by = "COMPANY"
    elif res.user_id != actor.id:
        raise ApiError(404, "not_found", "Reserva não encontrada.")
    if res.status not in ReservationStatus.ACTIVE:
        raise ApiError(409, "not_cancellable", "Esta reserva não pode mais ser cancelada.")
    if by == "USER":
        hours = current_app.config["CANCELLATION_WINDOW_HOURS"]
        if res.starts_at - now_local() < timedelta(hours=hours):
            raise ApiError(409, "cancellation_window", f"O cancelamento é permitido até {hours}h antes do início.")
    _do_cancel(res, by)
    db.session.commit()
    _after_cancel_email(res)
    return res


def _do_cancel(res, by):
    res.status, res.cancelled_at, res.cancelled_by = ReservationStatus.CANCELLED, utcnow(), by
    label = res.event.name if res.event else res.location.name
    notify(res.user_id, NotificationType.RESERVATION_CANCELLED, "Reserva cancelada",
           f"Sua reserva {res.code} em {label} foi cancelada.", "#/minhas-reservas")
    if by == "USER" and res.location.company:
        notify(res.location.company.owner_id, NotificationType.RESERVATION_CANCELLED, "Reserva cancelada pelo cliente",
               f"{res.user.name} cancelou {res.code} ({label}).", "#/empresa/reservas")


def _after_cancel_email(res):
    label = res.event.name if res.event else res.location.name
    email_service.send_template(res.user.email, "reservation_cancelled", name=res.user.name, label=label,
                                when=res.starts_at.strftime("%d/%m/%Y às %H:%M"), code=res.code)


def cancel_all_for_event(event):
    """Usado quando a empresa cancela um evento: cancela e notifica todos os participantes (mesma transação)."""
    active = Reservation.query.filter(Reservation.event_id == event.id,
                                      Reservation.status.in_(ReservationStatus.ACTIVE)).all()
    for r in active:
        _do_cancel(r, "SYSTEM")
    return active


def complete_reservation(res_id, company):
    res = db.session.query(Reservation).filter(Reservation.id == res_id).with_for_update().first()
    if not res or res.location.company_id != company.id:
        raise ApiError(404, "not_found", "Reserva não encontrada.")
    if res.status != ReservationStatus.CONFIRMED:
        raise ApiError(409, "invalid_status", "Apenas reservas confirmadas podem ser concluídas.")
    if res.starts_at > now_local():
        raise ApiError(409, "not_started", "A experiência ainda não aconteceu.")
    res.status = ReservationStatus.COMPLETED
    notify(res.user_id, "reservation_completed", "Como foi a experiência?",
           f"Avalie {res.location.name} e ajude a comunidade.", "#/minhas-reservas")
    db.session.commit()
    return res


def complete_past_reservations():
    """CONFIRMED cujo horário já passou (+ tolerância) viram COMPLETED. Chamado de forma preguiçosa em
    listagens/avaliações; em produção pode virar um job agendado."""
    limit = now_local() - timedelta(hours=current_app.config["COMPLETION_GRACE_HOURS"])
    n = (Reservation.query.filter(Reservation.status == ReservationStatus.CONFIRMED, Reservation.starts_at <= limit)
         .update({"status": ReservationStatus.COMPLETED}, synchronize_session=False))
    if n:
        db.session.commit()
