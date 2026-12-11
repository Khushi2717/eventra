from decimal import Decimal

from pydantic import BaseModel


class EventStat(BaseModel):
    id: int
    code: str
    name: str
    seats_available: int
    tickets_sold: int
    revenue: Decimal


class AdminStats(BaseModel):
    total_events: int
    total_users: int
    confirmed_bookings: int
    cancelled_bookings: int
    tickets_sold: int
    revenue: Decimal
    events: list[EventStat]
