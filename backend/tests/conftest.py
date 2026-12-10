"""Test setup: every test runs against the separate TEST database, which is emptied before each test.

The development database (DB_NAME) is never touched, because DB_NAME is switched to TEST_DB_NAME
before the application (and its engine) is imported.
"""
import os
from collections.abc import Iterator
from datetime import datetime

import pytest

from app.core.config import Settings

_settings = Settings()
if _settings.test_db_name == _settings.db_name:
    raise RuntimeError("TEST_DB_NAME must differ from DB_NAME so tests can never wipe real data.")
os.environ["DB_NAME"] = _settings.test_db_name
os.environ["ENVIRONMENT"] = "test"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete  # noqa: E402

from app.database.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.symptom_log import SymptomLog  # noqa: E402

assert engine.url.database == _settings.test_db_name


@pytest.fixture(scope="session", autouse=True)
def _schema() -> Iterator[None]:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_table() -> None:
    with SessionLocal() as db:
        db.execute(delete(SymptomLog))
        db.commit()


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def insert_entry():
    """Inserts an entry with a chosen timestamp (the API always uses 'now', tests need the past)."""

    def _insert(patient_id: str, description: str, severity: int, timestamp: datetime) -> SymptomLog:
        with SessionLocal() as db:
            entry = SymptomLog(
                patient_id=patient_id, symptom_description=description, severity=severity, timestamp=timestamp
            )
            db.add(entry)
            db.commit()
            db.refresh(entry)
            return entry

    return _insert
