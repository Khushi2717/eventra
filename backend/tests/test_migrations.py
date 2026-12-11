"""Alembic migrations must build the exact schema the models describe, from a clean DB."""
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import inspect

from app.core.config import Settings
from app.core.database import Base, make_engine
from app.main import create_app
import app.models  # noqa: F401

BACKEND = Path(__file__).resolve().parents[1]


@pytest.fixture()
def db_url(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'migrated.db'}"
    monkeypatch.setenv("DATABASE_URL", url)
    return url


def alembic_cfg() -> Config:
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "migrations"))
    return cfg


def test_upgrade_from_clean_database_creates_all_tables(db_url):
    command.upgrade(alembic_cfg(), "head")
    tables = set(inspect(make_engine(db_url)).get_table_names())
    assert {"users", "events", "bookings", "alembic_version"} <= tables


def test_migrated_schema_matches_models_exactly(db_url):
    command.upgrade(alembic_cfg(), "head")
    with make_engine(db_url).connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    assert diff == []


def test_downgrade_to_base_removes_application_tables(db_url):
    cfg = alembic_cfg()
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")
    assert set(inspect(make_engine(db_url)).get_table_names()) <= {"alembic_version"}


def test_app_works_on_migrated_database_without_create_all(db_url, tmp_path):
    command.upgrade(alembic_cfg(), "head")
    app = create_app(Settings(database_url=db_url, auto_create_tables=False, jwt_secret="x" * 40))
    from fastapi.testclient import TestClient
    with TestClient(app) as c:
        r = c.post("/api/auth/register", json={"name": "A", "email": "a@eventra.dev", "password": "Passw0rd!x"})
        assert r.status_code == 201


def test_data_persists_across_application_restart(tmp_path):
    from fastapi.testclient import TestClient
    settings = Settings(database_url=f"sqlite:///{tmp_path / 'p.db'}", jwt_secret="x" * 40)
    with TestClient(create_app(settings)) as c1:
        c1.post("/api/auth/register", json={"name": "A", "email": "a@eventra.dev", "password": "Passw0rd!x"})
    with TestClient(create_app(settings)) as c2:  # brand-new app instance = a restart
        r = c2.post("/api/auth/login", json={"email": "a@eventra.dev", "password": "Passw0rd!x"})
        assert r.status_code == 200
