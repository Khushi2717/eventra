from sqlalchemy import inspect

from app.core.config import Settings
from app.core.database import make_engine
from app.main import create_app


def test_tables_are_not_auto_created_when_disabled(tmp_path):
    """In production the schema is owned by Alembic, not create_all()."""
    url = f"sqlite:///{tmp_path / 'x.db'}"
    create_app(Settings(database_url=url, auto_create_tables=False))
    assert inspect(make_engine(url)).get_table_names() == []


def test_tables_are_auto_created_by_default_for_local_dev(tmp_path):
    url = f"sqlite:///{tmp_path / 'y.db'}"
    create_app(Settings(database_url=url))
    assert "events" in inspect(make_engine(url)).get_table_names()
