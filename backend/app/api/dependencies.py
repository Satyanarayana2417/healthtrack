"""Shared request dependencies."""
from typing import Annotated

from fastapi import Depends, Path

from app.schemas.symptom import PATIENT_ID_PATTERN


def patient_id_path(
    patient_id: Annotated[
        str,
        Path(
            pattern=PATIENT_ID_PATTERN,
            description="Patient identifier (case-insensitive), for example P001.",
            examples=["P001"],
        ),
    ],
) -> str:
    """Validates the patient ID in the URL and normalises it the same way the POST body does."""
    return patient_id.upper()


ValidPatientId = Annotated[str, Depends(patient_id_path)]
