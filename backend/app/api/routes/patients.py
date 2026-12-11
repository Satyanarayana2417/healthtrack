"""Administrator view of all patients."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.auth import AdminUser
from app.api.dependencies import ValidPatientId
from app.database.session import get_db
from app.core.security import login_throttle
from app.schemas.auth import PasswordReset, PatientLoginCreate, PatientNameUpdate, PatientSummary
from app.schemas.symptom import ApiResponse, ErrorResponse
from app.services import user_service

router = APIRouter(prefix="/api/patients", tags=["Administration"])


@router.get("", response_model=ApiResponse[list[PatientSummary]], summary="All patients (admins only)")
def list_patients(_: AdminUser, db: Annotated[Session, Depends(get_db)]) -> ApiResponse[list[PatientSummary]]:
    patients = [PatientSummary(**p) for p in user_service.list_patients(db)]
    return ApiResponse(message=f"{len(patients)} patients", data=patients)


@router.put(
    "/{patient_id}/name",
    response_model=ApiResponse[PatientSummary],
    summary="Rename a patient (admins only)",
    description="Sets the account holder's name, or the display name of records that have no account.",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def rename_patient(
    patient_id: ValidPatientId, payload: PatientNameUpdate, _: AdminUser, db: Annotated[Session, Depends(get_db)]
) -> ApiResponse[PatientSummary]:
    patient = PatientSummary(**user_service.set_patient_name(db, patient_id, payload.full_name))
    return ApiResponse(message=f"{patient_id} is now named {patient.full_name}.", data=patient)


@router.post(
    "/{patient_id}/account",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[PatientSummary],
    summary="Create a login for an existing patient ID (admins only)",
    description="Links a new patient account to records that have no account yet, such as P001. "
    "The patient's saved name is used, so name the patient first.",
    responses={
        401: {"model": ErrorResponse}, 403: {"model": ErrorResponse},
        409: {"model": ErrorResponse, "description": "Patient already has a login, or username taken"},
        422: {"model": ErrorResponse},
    },
)
def create_patient_login(
    patient_id: ValidPatientId, payload: PatientLoginCreate, _: AdminUser, db: Annotated[Session, Depends(get_db)]
) -> ApiResponse[PatientSummary]:
    try:
        patient = user_service.create_patient_login(db, patient_id, payload.username, payload.password)
    except user_service.PatientHasAccount:
        raise HTTPException(status.HTTP_409_CONFLICT, f"{patient_id} already has a login. Reset its password instead.") from None
    except user_service.PatientNeedsName:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Add a name for {patient_id} before creating a login.") from None
    except user_service.UsernameTaken:
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is already taken. Please choose another.") from None
    return ApiResponse(message=f"{patient_id} can now log in as {payload.username}.", data=PatientSummary(**patient))


@router.put(
    "/{patient_id}/password",
    response_model=ApiResponse[None],
    summary="Set a new password for a patient's login (admins only)",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse},
               422: {"model": ErrorResponse}},
)
def reset_patient_password(
    patient_id: ValidPatientId, payload: PasswordReset, _: AdminUser, db: Annotated[Session, Depends(get_db)]
) -> ApiResponse[None]:
    try:
        user = user_service.reset_patient_password(db, patient_id, payload.password)
    except user_service.PatientHasNoAccount:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{patient_id} has no login yet. Create one first.") from None
    login_throttle.reset(user.username)  # a fresh password also lifts a lock-out
    return ApiResponse(message=f"New password saved for {user.username}.", data=None)
