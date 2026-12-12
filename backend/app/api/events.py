from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import AwareDatetime
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_admin
from app.schemas.event import AddSeatsIn, Category, EventIn, EventOut
from app.services.event_service import EventService

# Every events endpoint requires a valid token; writes additionally require the admin role.
router = APIRouter(prefix="/api/events", tags=["events"], dependencies=[Depends(get_current_user)])


@router.post("", response_model=EventOut, status_code=201, dependencies=[Depends(require_admin)])
def create_event(body: EventIn, db: Session = Depends(get_db)):
    return EventService(db).create(body)


@router.get("", response_model=list[EventOut])
def list_events(db: Session = Depends(get_db)):
    return EventService(db).list_upcoming()


@router.get("/search", response_model=list[EventOut])
def search_events(
    q: str | None = Query(None, max_length=100), venue: str | None = Query(None, max_length=100),
    category: Category | None = None, date_from: AwareDatetime | None = None, date_to: AwareDatetime | None = None,
    min_price: Decimal | None = Query(None, ge=0), max_price: Decimal | None = Query(None, ge=0),
    include_past: bool = False, db: Session = Depends(get_db),
):
    return EventService(db).search(q=q, venue=venue, category=category, date_from=date_from,
                                   date_to=date_to, min_price=min_price, max_price=max_price,
                                   include_past=include_past)


@router.get("/{event_id}", response_model=EventOut)
def get_event(event_id: int, db: Session = Depends(get_db)):
    return EventService(db).get(event_id)


@router.put("/{event_id}", response_model=EventOut, dependencies=[Depends(require_admin)])
def update_event(event_id: int, body: EventIn, db: Session = Depends(get_db)):
    return EventService(db).update(event_id, body)


@router.delete("/{event_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_event(event_id: int, db: Session = Depends(get_db)):
    EventService(db).delete(event_id)
    return Response(status_code=204)


@router.post("/{event_id}/add-seats", response_model=EventOut, dependencies=[Depends(require_admin)])
def add_seats(event_id: int, body: AddSeatsIn, db: Session = Depends(get_db)):
    return EventService(db).add_seats(event_id, body.seats)
