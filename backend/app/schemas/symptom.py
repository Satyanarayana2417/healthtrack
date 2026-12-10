"""Request and response schemas for symptom entries."""
from datetime import datetime, timezone
from typing import Annotated, Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field, StrictInt, StringConstraints, field_serializer

PATIENT_ID_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$"
DESCRIPTION_MAX_LENGTH = 500

# Patient IDs are case-insensitive ("p001" is "P001"); surrounding spaces are removed.
PatientId = Annotated[
    str,
    StringConstraints(strip_whitespace=True, to_upper=True, pattern=PATIENT_ID_PATTERN),
    Field(description="Patient identifier: 1-50 letters, digits, '-' or '_'.", examples=["P001"]),
]

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    """Envelope used by every successful response."""

    success: bool = True
    message: str
    data: T


class ErrorDetail(BaseModel):
    field: str | None = Field(description="The input field the error refers to, if any.")
    message: str


class ErrorResponse(BaseModel):
    """Envelope used by every error response."""

    success: bool = False
    message: str
    errors: list[ErrorDetail] = []


class SymptomCreate(BaseModel):
    """Body of POST /api/symptoms. The timestamp is set by the server, never by the client."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {"patient_id": "P001", "symptom_description": "Headache", "severity": 7}},
    )

    patient_id: PatientId
    symptom_description: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=DESCRIPTION_MAX_LENGTH),
        Field(description="What the patient feels. Empty or whitespace-only text is rejected."),
    ]
    # StrictInt: "7", 7.5 and true are rejected instead of being silently converted.
    severity: Annotated[StrictInt, Field(ge=1, le=10, description="Whole number from 1 (mild) to 10 (worst).")]


class SymptomRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: str
    symptom_description: str
    severity: int
    timestamp: datetime = Field(description="When the entry was recorded, in UTC (ISO 8601).")

    @field_serializer("timestamp")
    def serialize_timestamp(self, value: datetime) -> str:
        # The database stores naive UTC; send it with an explicit "Z" so every client reads it as UTC.
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
