"""Request and response models for sign-up, login and patient lists."""
import re
import unicodedata
from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, field_serializer, field_validator

USERNAME_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$"  # stored lower-case

Username = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=USERNAME_PATTERN)]




def _real_name(value: str) -> str:
    if "@" in value:
        raise ValueError("Enter your name, not an email address.")
    allowed = all(unicodedata.category(ch)[0] in "LM" or ch in " .'-" for ch in value)
    if not allowed or sum(ch.isalpha() for ch in value) < 2:
        raise ValueError("Use letters for your name; spaces, '.', '-' and ' are allowed between names.")
    return " ".join(value.split())


FullName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100), AfterValidator(_real_name)
]


def _strong_password(value: str) -> str:
    if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
        raise ValueError("Password must include at least one letter and one digit.")
    return value


Password = Annotated[str, Field(min_length=8, max_length=128), AfterValidator(_strong_password)]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: FullName
    username: Username
    password: Password


class PatientLoginCreate(BaseModel):
    """An administrator gives an existing patient ID (for example P001) its own login."""

    model_config = ConfigDict(extra="forbid")

    username: Username
    password: Password


class PasswordReset(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: Password


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, min_length=1, max_length=30)]
    password: Annotated[str, Field(min_length=1, max_length=128)]


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str
    role: str
    patient_id: str | None


class Session(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: UserRead

    @field_serializer("expires_at")
    def _iso(self, value: datetime) -> str:
        aware = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return aware.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class PatientNameUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {"full_name": "Priya Nair"}})

    full_name: FullName


class PatientSummary(BaseModel):
    patient_id: str
    full_name: str | None = Field(description="Account holder's name, or the name an admin gave records without an account")
    has_account: bool
    entries: int
    last_entry_at: datetime | None

    @field_serializer("last_entry_at")
    def _utc(self, value: datetime | None) -> str | None:
        return None if value is None else value.isoformat(timespec="milliseconds") + "Z"
