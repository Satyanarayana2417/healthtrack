"""Who is calling, and may they see this patient? Used as dependencies by the routes."""
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.user import ROLE_ADMIN, User
from app.services import user_service

bearer = HTTPBearer(auto_error=False, description="The access_token from /api/auth/login")

NOT_LOGGED_IN = "Please log in to continue."
NOT_YOURS = "You can only view and add records for your own patient ID."
ADMINS_ONLY = "Only administrators can do this."


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    user_id = decode_access_token(credentials.credentials) if credentials else None
    user = user_service.get_user(db, user_id) if user_id is not None else None
    if user is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, detail=NOT_LOGGED_IN, headers={"WWW-Authenticate": "Bearer"}
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != ROLE_ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=ADMINS_ONLY)
    return user


AdminUser = Annotated[User, Depends(require_admin)]


def ensure_patient_access(user: User, patient_id: str) -> None:
    """Admins see every patient; a patient sees only their own records."""
    if user.role != ROLE_ADMIN and user.patient_id != patient_id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=NOT_YOURS)
