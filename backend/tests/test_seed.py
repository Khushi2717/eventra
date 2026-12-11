from sqlalchemy import func, select

from app.core.config import Settings
from app.models import Event, User
from app.seed import run_seed


def test_seed_creates_admin_and_events_and_is_idempotent(client, app):
    settings = Settings(admin_emails="admin@eventra.dev")
    with app.state.session_factory() as db:
        run_seed(db, settings)
        first = (db.scalar(select(func.count()).select_from(Event)), db.scalar(select(func.count()).select_from(User)))
        run_seed(db, settings)  # second run must not duplicate anything
        second = (db.scalar(select(func.count()).select_from(Event)), db.scalar(select(func.count()).select_from(User)))
        assert first == second and first[0] >= 8
        assert db.scalar(select(User.role).where(User.email == "admin@eventra.dev")) == "admin"
        assert db.scalar(select(func.count()).select_from(Event).where(Event.seats_available == 0)) >= 1
