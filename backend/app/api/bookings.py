from fastapi import APIRouter, Depends

from app.api.deps import get_current_user

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get("/me")
def my_bookings(_=Depends(get_current_user)):
    return []
