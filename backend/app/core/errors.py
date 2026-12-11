"""Turns every error into the same JSON shape, with messages a patient can understand.

Internal details (stack traces, SQL, credentials) are logged on the server and never sent to clients.
"""
import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("healthtrack")

FIELD_LABELS = {
    "patient_id": "Patient ID",
    "symptom_description": "Symptom description",
    "severity": "Severity",
    "full_name": "Full name",
    "username": "Username",
    "password": "Password",
}
PATIENT_ID_RULE = "Patient ID must be 1-50 letters, digits, '-' or '_' (for example P001)."
USERNAME_RULE = "Username must be 3-30 characters: letters, digits, '.', '_' or '-', starting with a letter or digit."
PASSWORD_RULE = "Password must be 8-128 characters and include at least one letter and one digit."
FULL_NAME_RULE = "Full name must be 2-100 characters."
FIELD_RULES = {
    "severity": "Severity must be a whole number from 1 to 10.",
    "patient_id": PATIENT_ID_RULE,
    "username": USERNAME_RULE,
    "password": PASSWORD_RULE,
    "full_name": FULL_NAME_RULE,
}


def _error_body(message: str, errors: list[dict] | None = None) -> dict:
    return {"success": False, "message": message, "errors": errors or []}


def _friendly(error: dict) -> dict:
    location = [part for part in error.get("loc", ()) if part not in ("body", "path", "query")]
    field = str(location[-1]) if location else None
    kind = error.get("type", "")

    if kind == "json_invalid":
        return {"field": None, "message": "The request body is not valid JSON."}
    if kind in ("model_attributes_type", "dict_type", "model_type"):
        return {"field": None, "message": "The request body must be a JSON object."}
    if kind == "missing":
        return {"field": field, "message": f"{FIELD_LABELS.get(field, field)} is required."}
    if kind == "extra_forbidden":
        if field == "timestamp":
            return {"field": field, "message": "'timestamp' is not accepted. The timestamp is set by the server."}
        return {"field": field, "message": f"'{field}' is not an accepted field."}
    if field == "symptom_description":
        if kind == "string_too_short":
            return {"field": field, "message": "Symptom description cannot be empty."}
        if kind == "string_too_long":
            return {"field": field, "message": "Symptom description must be 500 characters or fewer."}
        return {"field": field, "message": "Symptom description must be text."}
    if field == "full_name" and kind == "value_error":
        return {"field": field, "message": str(error.get("ctx", {}).get("error", FULL_NAME_RULE))}
    if field in FIELD_RULES:
        return {"field": field, "message": FIELD_RULES[field]}
    return {"field": field, "message": error.get("msg", "Invalid value.")}


async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [_friendly(e) for e in exc.errors()]
    message = errors[0]["message"] if len(errors) == 1 else f"Please fix {len(errors)} problems in the request."
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content=_error_body(message, errors))


async def http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    message = exc.detail if isinstance(exc.detail, str) else "Request failed."
    if exc.status_code == status.HTTP_404_NOT_FOUND and message == "Not Found":
        message = "This API endpoint does not exist."
    return JSONResponse(status_code=exc.status_code, content=_error_body(message), headers=exc.headers)


async def database_unavailable_handler(_: Request, exc: OperationalError) -> JSONResponse:
    logger.error("Database unavailable: %s", exc.__class__.__name__, exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=_error_body("The database is not reachable right now. Please try again in a moment."),
    )


async def database_error_handler(_: Request, exc: SQLAlchemyError) -> JSONResponse:
    logger.error("Database error", exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=_error_body("A database error occurred. Your entry was not saved."),
    )


async def unexpected_error_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unexpected error", exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=_error_body("Something went wrong on our side. Please try again."),
    )


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(StarletteHTTPException, http_error_handler)
    app.add_exception_handler(OperationalError, database_unavailable_handler)
    app.add_exception_handler(SQLAlchemyError, database_error_handler)
    app.add_exception_handler(Exception, unexpected_error_handler)
