"""Application factory."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, bookings, events
from app.core.config import Settings
from app.core.database import Base, make_engine, make_session_factory
from app.core.errors import register_error_handlers
import app.models  # noqa: F401  (register tables)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    app = FastAPI(title="Eventra API", version="1.0.0")
    engine = make_engine(settings.database_url)
    if settings.auto_create_tables:
        Base.metadata.create_all(engine)  # dev/test convenience; Alembic owns the production schema
    app.state.settings = settings
    app.state.session_factory = make_session_factory(engine)
    app.add_middleware(
        CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
        allow_methods=["*"], allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(auth.router)
    app.include_router(events.router)
    app.include_router(admin.router)
    app.include_router(bookings.router)
    return app


