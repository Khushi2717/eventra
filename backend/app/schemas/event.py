from datetime import datetime, timezone
from decimal import Decimal
from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StrictInt, computed_field

Category = Literal["concert", "conference", "sports", "theatre", "festival", "workshop"]


class EventIn(BaseModel):
    code: str = Field(min_length=1, max_length=40, pattern=r"^[A-Za-z0-9_-]+$")
    name: str = Field(min_length=1, max_length=150)
    venue: str = Field(min_length=1, max_length=150)
    category: Category
    starts_at: AwareDatetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    seats_available: StrictInt = Field(ge=0)
    description: str | None = Field(default=None, max_length=5000)
    image_url: str | None = Field(default=None, max_length=500)


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    seats_available: int
    description: str | None
    image_url: str | None

    @computed_field
    @property
    def is_sold_out(self) -> bool:
        return self.seats_available <= 0

    @computed_field
    @property
    def has_started(self) -> bool:
        return self.starts_at <= datetime.now(timezone.utc)


class AddSeatsIn(BaseModel):
    seats: StrictInt = Field(ge=1, le=100000)
