"""Shared fixtures. Tests use a real file-backed SQLite database (never in-memory)."""
from datetime import datetime, timedelta, timezone

import os

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base

from app.core.config import Settings
from app.main import create_app

ADMIN_EMAIL = "admin@eventra.dev"


@pytest.fixture()
def app(tmp_path):
    # Default: throwaway file-backed SQLite. Set TEST_DATABASE_URL to run the whole suite on PostgreSQL.
    settings = Settings(
        database_url=os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{tmp_path / 'test.db'}",
        jwt_secret="test-secret-test-secret-test-secret-1234",
        admin_emails=ADMIN_EMAIL,
        auto_create_tables=True,
    )
    application = create_app(settings)
    yield application
    if os.environ.get("TEST_DATABASE_URL"):  # keep tests isolated on a shared server database
        engine = application.state.session_factory.kw["bind"]
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture()
def client(app):
    with TestClient(app) as c:
        yield c


def _register_and_login(client, email, password="Passw0rd!x", name="Test User"):
    client.post("/api/auth/register", json={"name": name, "email": email, "password": password})
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def admin_headers(client):
    return _register_and_login(client, ADMIN_EMAIL, name="Admin")


@pytest.fixture()
def user_headers(client):
    return _register_and_login(client, "user@eventra.dev")


@pytest.fixture()
def other_user_headers(client):
    return _register_and_login(client, "other@eventra.dev", name="Other")


def future(hours=48):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def past(hours=48):
    return (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()


def event_payload(**overrides):
    data = {
        "code": "CONC-001",
        "name": "Midnight Sessions",
        "venue": "Palace Grounds, Bengaluru",
        "category": "concert",
        "starts_at": future(),
        "ticket_price": "1500.00",
        "seats_available": 100,
        "description": "A night of live music.",
        "image_url": None,
    }
    data.update(overrides)
    return data
