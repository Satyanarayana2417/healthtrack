"""Sign-up, login and the current account."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session as DbSession

from app.api.auth import CurrentUser
from app.core.security import create_access_token, login_throttle
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, Session, UserRead
from app.schemas.symptom import ApiResponse, ErrorResponse
from app.services import user_service

router = APIRouter(prefix="/api/auth", tags=["Accounts"])
Db = Annotated[DbSession, Depends(get_db)]

WRONG_LOGIN = "Incorrect username or password."


def _session(user: User) -> Session:
    token, expires_at = create_access_token(user.id, user.role)
    return Session(access_token=token, expires_at=expires_at, user=UserRead.model_validate(user))


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[Session],
    summary="Create a patient account",
    description="Creates a patient account with its own new patient ID and logs it in.",
    responses={409: {"model": ErrorResponse, "description": "Username already taken"}, 422: {"model": ErrorResponse}},
)
def register(payload: RegisterRequest, db: Db) -> ApiResponse[Session]:
    try:
        user = user_service.register_patient(db, payload)
    except user_service.UsernameTaken:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="That username is already taken. Please choose another.")
    return ApiResponse(message="Account created", data=_session(user))


@router.post(
    "/login",
    response_model=ApiResponse[Session],
    summary="Log in",
    description="Returns an access token. Send it as `Authorization: Bearer <token>` on the other endpoints.",
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse, "description": "Too many failed attempts"}},
)
def login(payload: LoginRequest, db: Db) -> ApiResponse[Session]:
    wait = login_throttle.retry_after(payload.username)
    if wait:
        minutes = max(1, round(wait / 60))
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed attempts. Please try again in about {minutes} minute{'s' if minutes > 1 else ''}.",
            headers={"Retry-After": str(wait)},
        )
    user = user_service.authenticate(db, payload.username, payload.password)
    if user is None:
        login_throttle.failed(payload.username)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail=WRONG_LOGIN)
    login_throttle.reset(payload.username)
    return ApiResponse(message="Logged in", data=_session(user))


@router.get("/me", response_model=ApiResponse[UserRead], summary="The logged-in account")
def me(user: CurrentUser) -> ApiResponse[UserRead]:
    return ApiResponse(message="OK", data=UserRead.model_validate(user))
