"""Business logic for storing and reading symptom entries (no HTTP concerns here)."""
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.symptom_log import SymptomLog
from app.schemas.symptom import SymptomCreate


def utc_now() -> datetime:
    """Current time as naive UTC, the form stored in MySQL."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def create_symptom(db: Session, payload: SymptomCreate) -> SymptomLog:
    """Insert a new entry. Entries are append-only: nothing is ever overwritten."""
    entry = SymptomLog(
        patient_id=payload.patient_id,
        symptom_description=payload.symptom_description,
        severity=payload.severity,
        timestamp=utc_now(),
    )
    db.add(entry)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(entry)
    return entry


def list_symptoms(db: Session, patient_id: str, since: datetime | None = None) -> list[SymptomLog]:
    """All entries of one patient, oldest first. `id` breaks ties so the order is always the same."""
    query = select(SymptomLog).where(SymptomLog.patient_id == patient_id)
    if since is not None:
        query = query.where(SymptomLog.timestamp >= since)
    query = query.order_by(SymptomLog.timestamp.asc(), SymptomLog.id.asc())
    return list(db.scalars(query))


def count_symptoms(db: Session, patient_id: str) -> int:
    return db.scalar(select(func.count(SymptomLog.id)).where(SymptomLog.patient_id == patient_id)) or 0
