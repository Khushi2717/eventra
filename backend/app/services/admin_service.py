"""Read-only aggregates for the admin dashboard. Cancelled bookings never count as sales."""
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.booking import CANCELLED, CONFIRMED, Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.admin import AdminStats, EventStat


class AdminService:
    def __init__(self, db: Session):
        self.db = db

    def stats(self) -> AdminStats:
        sold = func.coalesce(func.sum(case((Booking.status == CONFIRMED, Booking.tickets), else_=0)), 0)
        revenue = func.coalesce(func.sum(case((Booking.status == CONFIRMED, Booking.total_price), else_=0)), 0)
        rows = self.db.execute(
            select(Event.id, Event.code, Event.name, Event.seats_available, sold, revenue)
            .outerjoin(Booking, Booking.event_id == Event.id)
            .group_by(Event.id).order_by(Event.starts_at, Event.id)
        ).all()
        events = [EventStat(id=r[0], code=r[1], name=r[2], seats_available=r[3],
                            tickets_sold=int(r[4]), revenue=Decimal(r[5])) for r in rows]
        count = lambda status: self.db.scalar(select(func.count()).select_from(Booking).where(Booking.status == status))
        return AdminStats(
            total_events=len(events), total_users=self.db.scalar(select(func.count()).select_from(User)),
            confirmed_bookings=count(CONFIRMED), cancelled_bookings=count(CANCELLED),
            tickets_sold=sum(e.tickets_sold for e in events), revenue=sum((e.revenue for e in events), Decimal(0)),
            events=events,
        )
