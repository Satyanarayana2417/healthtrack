"""Administrator view of all patients."""
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.auth import AdminUser
from app.database.session import get_db
from app.schemas.auth import PatientSummary
from app.schemas.symptom import ApiResponse
from app.services import user_service

router = APIRouter(prefix="/api/patients", tags=["Administration"])


@router.get("", response_model=ApiResponse[list[PatientSummary]], summary="All patients (admins only)")
def list_patients(_: AdminUser, db: Annotated[Session, Depends(get_db)]) -> ApiResponse[list[PatientSummary]]:
    patients = [PatientSummary(**p) for p in user_service.list_patients(db)]
    return ApiResponse(message=f"{len(patients)} patients", data=patients)
