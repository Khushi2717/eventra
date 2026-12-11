"""Event business logic: CRUD, inventory top-up and search."""
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError, ValidationFailed
from app.models.event import Event
from app.schemas.event import EventIn


class EventService:
    def __init__(self, db: Session):
        self.db = db

    def get(self, event_id: int) -> Event:
        event = self.db.get(Event, event_id)
        if event is None:
            raise NotFoundError("Event not found")
        return event

    def create(self, data: EventIn) -> Event:
        event = Event(**data.model_dump())
        self.db.add(event)
        self._commit_unique_code()
        return event

    def update(self, event_id: int, data: EventIn) -> Event:
        event = self.get(event_id)
        for field, value in data.model_dump().items():
            setattr(event, field, value)
        self._commit_unique_code()
        return event

    def delete(self, event_id: int) -> None:
        self.db.delete(self.get(event_id))
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("Event has bookings and cannot be deleted")

    def add_seats(self, event_id: int, seats: int) -> Event:
        self.get(event_id)
        # Atomic increment: safe against concurrent bookings.
        self.db.execute(update(Event).where(Event.id == event_id).values(seats_available=Event.seats_available + seats))
        self.db.commit()
        self.db.expire_all()
        return self.get(event_id)

    def list_upcoming(self) -> list[Event]:
        return self.search()

    def search(self, *, q: str | None = None, venue: str | None = None, category: str | None = None,
               date_from: datetime | None = None, date_to: datetime | None = None,
               min_price: Decimal | None = None, max_price: Decimal | None = None,
               include_past: bool = False) -> list[Event]:
        if min_price is not None and max_price is not None and min_price > max_price:
            raise ValidationFailed("min_price cannot exceed max_price")
        if date_from and date_to and date_from > date_to:
            raise ValidationFailed("date_from cannot be after date_to")
        stmt = select(Event)
        if not include_past:
            stmt = stmt.where(Event.starts_at > datetime.now(timezone.utc))
        if q:
            # Free-text query matches either the event name or the venue.
            stmt = stmt.where(or_(Event.name.ilike(f"%{q}%"), Event.venue.ilike(f"%{q}%")))
        if venue:
            stmt = stmt.where(Event.venue.ilike(f"%{venue}%"))
        if category:
            stmt = stmt.where(Event.category == category)
        if date_from:
            stmt = stmt.where(Event.starts_at >= date_from)
        if date_to:
            stmt = stmt.where(Event.starts_at <= date_to)
        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)
        return list(self.db.scalars(stmt.order_by(Event.starts_at, Event.id)))

    def _commit_unique_code(self) -> None:
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("An event with this code already exists")
