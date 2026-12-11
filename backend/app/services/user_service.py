"""Accounts: sign-up, login checks, the start-up admin and the admin's patient list."""
import logging

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import DUMMY_HASH, hash_password, verify_password
from app.models.patient_profile import PatientProfile
from app.models.symptom_log import SymptomLog
from app.models.user import ROLE_ADMIN, ROLE_PATIENT, User
from app.schemas.auth import RegisterRequest
from app.services.symptom_service import utc_now

logger = logging.getLogger("healthtrack")

# Patient IDs for new accounts: P1001, P1002, ... (never clash with records such as P001).
PATIENT_ID_OFFSET = 1000


class UsernameTaken(Exception):
    pass


class PatientHasAccount(Exception):
    pass


class PatientHasNoAccount(Exception):
    pass


class PatientNeedsName(Exception):
    pass


def get_user(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def get_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username.strip().lower()))


def register_patient(db: Session, payload: RegisterRequest) -> User:
    """Creates a patient account and gives it its own new patient ID."""
    user = User(
        username=payload.username,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role=ROLE_PATIENT,
        patient_id=f"PENDING-{payload.username}",  # replaced below once the row ID is known
        created_at=utc_now(),
    )
    db.add(user)
    try:
        db.flush()
        user.patient_id = f"P{PATIENT_ID_OFFSET + user.id}"
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UsernameTaken from exc
    db.refresh(user)
    return user


def authenticate(db: Session, username: str, password: str) -> User | None:
    user = get_by_username(db, username)
    if user is None:
        verify_password(password, DUMMY_HASH)  # same work as a real check: no timing hint
        return None
    return user if verify_password(password, user.password_hash) else None


def ensure_admin(db: Session, username: str, password: str) -> None:
    """Creates the admin account from settings if it does not exist. Never changes an existing account."""
    username = username.strip().lower()
    if get_by_username(db, username) is not None:
        return
    db.add(
        User(
            username=username,
            full_name="Administrator",
            password_hash=hash_password(password),
            role=ROLE_ADMIN,
            patient_id=None,
            created_at=utc_now(),
        )
    )
    db.commit()
    logger.info("Admin account '%s' created.", username)


def list_patients(db: Session) -> list[dict]:
    """Every patient ID that has an account, a name or recorded entries, with entry counts."""
    stats = {
        row.patient_id: (row.entries, row.last_entry_at)
        for row in db.execute(
            select(
                SymptomLog.patient_id,
                func.count(SymptomLog.id).label("entries"),
                func.max(SymptomLog.timestamp).label("last_entry_at"),
            ).group_by(SymptomLog.patient_id)
        )
    }
    profile_names = {p.patient_id: p.full_name for p in db.scalars(select(PatientProfile))}
    account_names = {
        u.patient_id: u.full_name
        for u in db.scalars(select(User).where(User.role == ROLE_PATIENT, User.patient_id.is_not(None)))
    }
    return [
        {
            "patient_id": pid,
            "full_name": account_names.get(pid) or profile_names.get(pid),
            "has_account": pid in account_names,
            "entries": stats.get(pid, (0, None))[0],
            "last_entry_at": stats.get(pid, (0, None))[1],
        }
        for pid in sorted(set(stats) | set(account_names) | set(profile_names))
    ]


def set_patient_name(db: Session, patient_id: str, full_name: str) -> dict:
    """Admins rename a patient: the account's name if there is one, otherwise the records' display name."""
    user = db.scalar(select(User).where(User.patient_id == patient_id))
    if user is not None:
        user.full_name = full_name
    else:
        profile = db.get(PatientProfile, patient_id)
        if profile is None:
            db.add(PatientProfile(patient_id=patient_id, full_name=full_name, updated_at=utc_now()))
        else:
            profile.full_name = full_name
            profile.updated_at = utc_now()
    db.commit()
    return next(p for p in list_patients(db) if p["patient_id"] == patient_id)


def create_patient_login(db: Session, patient_id: str, username: str, password: str) -> dict:
    """Admins give a patient ID without an account (for example P001) a login, using its saved name."""
    if db.scalar(select(User).where(User.patient_id == patient_id)) is not None:
        raise PatientHasAccount
    profile = db.get(PatientProfile, patient_id)
    if profile is None:
        raise PatientNeedsName
    db.add(User(username=username, full_name=profile.full_name, password_hash=hash_password(password),
                role=ROLE_PATIENT, patient_id=patient_id, created_at=utc_now()))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UsernameTaken from exc
    return next(p for p in list_patients(db) if p["patient_id"] == patient_id)


def reset_patient_password(db: Session, patient_id: str, password: str) -> User:
    """Admins set a new password for a patient's account."""
    user = db.scalar(select(User).where(User.patient_id == patient_id, User.role == ROLE_PATIENT))
    if user is None:
        raise PatientHasNoAccount
    user.password_hash = hash_password(password)
    db.commit()
    return user
