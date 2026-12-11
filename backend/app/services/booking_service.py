"""Booking and cancellation. Both mutate inventory inside ONE transaction using
single-statement conditional updates, so concurrent requests can never oversell
or double-restore seats."""
import secrets
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models.booking import CANCELLED, CONFIRMED, Booking
from app.models.event import Event


def _now() -> datetime:
    return datetime.now(timezone.utc)


class BookingService:
    def __init__(self, db: Session):
        self.db = db

    def book(self, user_id: int, event_id: int, tickets: int) -> Booking:
        event = self.db.get(Event, event_id)
        if event is None:
            raise NotFoundError("Event not found")
        if event.starts_at <= _now():
            raise ConflictError("This event has already started and can no longer be booked")

        try:
            # Atomic check-and-decrement: only succeeds while enough seats remain.
            claimed = self.db.execute(
                update(Event).where(Event.id == event_id, Event.seats_available >= tickets)
                .values(seats_available=Event.seats_available - tickets)
            ).rowcount
            if claimed == 0:
                self.db.rollback()
                self.db.expire_all()
                remaining = self.db.get(Event, event_id).seats_available
                if remaining <= 0:
                    raise ConflictError("This event is sold out")
                raise ConflictError(f"Only {remaining} seats left; you requested {tickets}")

            booking = Booking(
                reference="EVT-" + secrets.token_hex(4).upper(), user_id=user_id, event_id=event_id,
                tickets=tickets, unit_price=event.ticket_price, total_price=event.ticket_price * tickets,
                status=CONFIRMED, booked_at=_now(),
            )
            self.db.add(booking)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return booking

    def list_for_user(self, user_id: int) -> list[Booking]:
        stmt = select(Booking).where(Booking.user_id == user_id).order_by(Booking.booked_at.desc(), Booking.id.desc())
        return list(self.db.scalars(stmt).unique())

    def cancel(self, user_id: int, booking_id: int) -> Booking:
        # Scoping by user_id means other users' bookings look non-existent (no IDOR leak).
        booking = self.db.scalar(select(Booking).where(Booking.id == booking_id, Booking.user_id == user_id))
        if booking is None:
            raise NotFoundError("Booking not found")
        if booking.status == CANCELLED:
            raise ConflictError("This booking has already been cancelled")
        if booking.event.starts_at <= _now():
            raise ConflictError("This event has already started; the booking can no longer be cancelled")

        try:
            # Conditional flip guarantees only one concurrent cancel wins.
            flipped = self.db.execute(
                update(Booking).where(Booking.id == booking_id, Booking.status == CONFIRMED)
                .values(status=CANCELLED, cancelled_at=_now())
            ).rowcount
            if flipped == 0:
                raise ConflictError("This booking has already been cancelled")
            self.db.execute(
                update(Event).where(Event.id == booking.event_id)
                .values(seats_available=Event.seats_available + booking.tickets)
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        self.db.expire_all()
        return self.db.get(Booking, booking_id)
