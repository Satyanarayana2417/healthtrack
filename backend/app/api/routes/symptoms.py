"""Symptom entry endpoints. Route handlers stay thin: validation is in the schemas, logic in services."""
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import ValidPatientId
from app.database.session import get_db
from app.schemas.symptom import ApiResponse, ErrorResponse, SymptomCreate, SymptomRead
from app.services import symptom_service

router = APIRouter(prefix="/api/symptoms", tags=["Symptoms"])
DbSession = Annotated[Session, Depends(get_db)]

ERRORS = {
    422: {"model": ErrorResponse, "description": "Invalid input, with a message per field"},
    503: {"model": ErrorResponse, "description": "Database not reachable"},
}


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[SymptomRead],
    summary="Record a new symptom entry",
    description=(
        "Validates the entry (non-empty description, severity 1-10 as a whole number, valid patient ID), "
        "stamps it with the current UTC time on the server and stores it. Existing entries are never changed."
    ),
    responses=ERRORS,
)
def create_symptom(payload: SymptomCreate, db: DbSession) -> ApiResponse[SymptomRead]:
    entry = symptom_service.create_symptom(db, payload)
    return ApiResponse(message="Symptom recorded successfully", data=SymptomRead.model_validate(entry))


@router.get(
    "/{patient_id}",
    response_model=ApiResponse[list[SymptomRead]],
    summary="Get a patient's symptom history",
    description=(
        "Returns every entry of one patient, sorted by timestamp ascending (oldest first, latest last), "
        "with the record ID as a tie-breaker. Returns an empty list when the patient has no entries."
    ),
    responses=ERRORS,
)
def get_symptom_history(patient_id: ValidPatientId, db: DbSession) -> ApiResponse[list[SymptomRead]]:
    entries = symptom_service.list_symptoms(db, patient_id)
    message = f"Found {len(entries)} entries" if entries else "No symptom entries recorded yet"
    return ApiResponse(message=message, data=[SymptomRead.model_validate(e) for e in entries])
