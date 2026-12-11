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
# Tests create their own users; never let a local .env bootstrap an admin into the test database.
os.environ["ADMIN_USERNAME"] = ""
os.environ["ADMIN_PASSWORD"] = ""

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete  # noqa: E402

from app.database.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.core.security import create_access_token, hash_password, login_throttle  # noqa: E402
from app.models.patient_profile import PatientProfile  # noqa: E402
from app.models.symptom_log import SymptomLog  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.symptom_service import utc_now  # noqa: E402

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
        db.execute(delete(User))
        db.execute(delete(PatientProfile))
        db.commit()
    login_throttle.reset()


def _create_user(username: str, role: str, patient_id: str | None, password: str = "secret123") -> User:
    with SessionLocal() as db:
        user = User(
            username=username,
            full_name=username.title(),
            password_hash=hash_password(password),
            role=role,
            patient_id=patient_id,
            created_at=utc_now(),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


@pytest.fixture
def make_user():
    """Creates an account and returns (user, auth headers)."""

    def _make(username: str, role: str = "patient", patient_id: str | None = None, password: str = "secret123"):
        user = _create_user(username, role, patient_id, password)
        token, _ = create_access_token(user.id, user.role)
        return user, {"Authorization": f"Bearer {token}"}

    return _make


@pytest.fixture
def anon_client() -> Iterator[TestClient]:
    """A client that is not logged in."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client(anon_client, make_user) -> TestClient:
    """A client logged in as an administrator, who may read and write every patient."""
    _, headers = make_user("admin", role="admin")
    anon_client.headers.update(headers)
    return anon_client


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
