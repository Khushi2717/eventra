from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.schemas.event import EventOut


class BookRequest(BaseModel):
    # StrictInt: rejects 1.5, "2" and booleans; ge=1 rejects zero/negatives.
    tickets: StrictInt = Field(ge=1, le=1000)


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference: str
    tickets: int
    unit_price: Decimal
    total_price: Decimal
    status: str
    booked_at: datetime
    cancelled_at: datetime | None
    event: EventOut
