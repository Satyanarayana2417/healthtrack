"""30-day analytics and the ML severity trend."""
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.auth import CurrentUser, ensure_patient_access
from app.api.dependencies import ValidPatientId
from app.api.routes.symptoms import ERRORS
from app.database.session import get_db
from app.schemas.analytics import AnalyticsData
from app.schemas.symptom import ApiResponse
from app.services.analytics_service import compute_analytics

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get(
    "/{patient_id}",
    response_model=ApiResponse[AnalyticsData],
    summary="30-day analytics and severity trend for a patient",
    description=(
        "Daily average severity for each of the last 30 days (null on days with no entries), entry counts, "
        "symptom and severity distributions, and a Linear Regression trend over the observed days. "
        "The trend reports 'insufficient_data' until entries exist on enough different days."
    ),
    responses=ERRORS,
)
def get_analytics(
    patient_id: ValidPatientId, user: CurrentUser, db: Annotated[Session, Depends(get_db)]
) -> ApiResponse[AnalyticsData]:
    ensure_patient_access(user, patient_id)
    data = compute_analytics(db, patient_id)
    message = "Analytics ready" if data.summary.entries_last_30_days else "No entries in the last 30 days"
    return ApiResponse(message=message, data=data)
