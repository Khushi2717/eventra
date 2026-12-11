from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.booking import BookingOut, BookRequest
from app.services.booking_service import BookingService

router = APIRouter(tags=["bookings"])


@router.post("/api/events/{event_id}/book", response_model=BookingOut, status_code=201)
def book_event(event_id: int, body: BookRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return BookingService(db).book(user.id, event_id, body.tickets)


@router.get("/api/bookings/me", response_model=list[BookingOut])
def my_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return BookingService(db).list_for_user(user.id)


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return BookingService(db).cancel(user.id, booking_id)
