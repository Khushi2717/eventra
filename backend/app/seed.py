"""Demo data for local development: `python -m app.seed`. Safe to run repeatedly."""
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_password
from app.models import Event, User

DEMO_PASSWORD = "Eventra#2026"

# (code, name, venue, category, days_ahead, hour, price, seats, description)
EVENTS = [
    ("MIDNIGHT-26", "Midnight Sessions: Live in Concert", "Palace Grounds, Bengaluru", "concert", 9, 19, "1800", 240,
     "Four bands, one open-air stage, and a late-night finale under the lights."),
    ("PYCON-IN", "PyCon India Bengaluru", "KTPO Convention Centre, Whitefield", "conference", 21, 9, "3500", 600,
     "Two days of talks, workshops and hallway conversations for Python developers."),
    ("DERBY-SBC", "Southern Derby: Bengaluru FC vs Kerala Blasters", "Sree Kanteerava Stadium", "sports", 6, 20, "750", 1200,
     "The season's loudest fixture. Gates open two hours before kick-off."),
    ("HAMLET-NCPA", "Hamlet, in the round", "Ranga Shankara, JP Nagar", "theatre", 4, 19, "600", 90,
     "A stripped-back staging with the audience on all four sides."),
    ("JAZZ-BLR", "Blue Hour Jazz Evening", "Jazz Lounge, Indiranagar", "concert", 2, 21, "1200", 5,
     "An intimate set from a six-piece ensemble. Only a handful of seats remain."),
    ("SUNBURN-LITE", "Sunrise Rave Festival", "Nandi Hills Open Grounds", "festival", 35, 16, "4200", 2000,
     "A full day and night of electronic music, food trucks and art installations."),
    ("AIWORK-01", "Applied AI Workshop: Build a RAG app", "T-Hub Bengaluru", "workshop", 12, 10, "1500", 40,
     "Hands-on, laptop-required. Ship a working retrieval-augmented chatbot by evening."),
    ("COMEDY-LOL", "Stand-Up Saturday", "Good Shepherd Auditorium", "theatre", 3, 20, "500", 0,
     "Five comedians, one stage. This show is sold out."),
    ("MARATHON-10K", "Cubbon Park 10K Run", "Cubbon Park, Bengaluru", "sports", 15, 6, "400", 800,
     "A flat, fast, closed-road 10K with timing chips and finisher medals."),
    ("DEVOPS-SUMMIT", "Cloud & DevOps Summit", "Taj Yeshwantpur", "conference", 28, 9, "2800", 350,
     "Platform engineering, observability and cost control from teams running it in production."),
]


def run_seed(db: Session, settings: Settings) -> None:
    admin_email = next(iter(sorted(settings.admin_email_set)), "admin@eventra.dev")
    for name, email, role in (("Eventra Admin", admin_email, "admin"), ("Demo User", "demo@eventra.dev", "user")):
        if db.scalar(select(User).where(User.email == email)) is None:
            db.add(User(name=name, email=email, password_hash=hash_password(DEMO_PASSWORD), role=role))
    ist = ZoneInfo("Asia/Kolkata")  # seed times are written as IST wall-clock, stored as UTC
    today = datetime.now(ist)
    existing = set(db.scalars(select(Event.code)))
    for code, name, venue, category, days, hour, price, seats, desc in EVENTS:
        if code not in existing:
            starts = (today + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
            db.add(Event(code=code, name=name, venue=venue, category=category, starts_at=starts,
                         ticket_price=Decimal(price), seats_available=seats, description=desc))
    db.commit()


if __name__ == "__main__":
    from app.core.database import make_engine, make_session_factory

    cfg = Settings()
    with make_session_factory(make_engine(cfg.database_url))() as session:
        run_seed(session, cfg)
    print(f"Seeded. Admin: {sorted(cfg.admin_email_set) or ['admin@eventra.dev']} / demo@eventra.dev — password: {DEMO_PASSWORD}")
