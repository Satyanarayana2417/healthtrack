"""Administrator view of all patients."""
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.auth import AdminUser
from app.api.dependencies import ValidPatientId
from app.database.session import get_db
from app.schemas.auth import PatientNameUpdate, PatientSummary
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
