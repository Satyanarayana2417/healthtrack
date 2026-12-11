"""FastAPI application entry point: `uvicorn app.main:app`."""
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import analytics, auth, patients, symptoms
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.database.session import SessionLocal, engine
from app.services.user_service import ensure_admin

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()
logger = logging.getLogger("healthtrack")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Creates the configured admin account on first start (ADMIN_USERNAME / ADMIN_PASSWORD)."""
    if settings.admin_username and settings.admin_password:
        try:
            with SessionLocal() as db:
                ensure_admin(db, settings.admin_username, settings.admin_password)
        except Exception:  # noqa: BLE001 - the API still starts; /health reports database problems
            logger.exception("Could not create the admin account")
    yield

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Patients record symptoms with a severity from 1 to 10 and review their history and 30-day trends.\n\n"
        "Sign up or log in with `/api/auth/register` or `/api/auth/login`, then click **Authorize** and paste the "
        "`access_token`. Patients see only their own records; administrators see every patient.\n\n"
        "Trend insights are statistics on recorded numbers, not medical advice."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type", "Authorization"],
)
register_error_handlers(app)
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(symptoms.router)
app.include_router(analytics.router)


@app.get("/health", tags=["Health"], summary="API and database health")
def health() -> JSONResponse:
    """200 when the API can reach MySQL, 503 when it cannot."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return JSONResponse({"status": "ok", "database": "connected"})
    except Exception:  # noqa: BLE001 - any failure means "not healthy"; details go to the log only
        logging.getLogger("healthtrack").exception("Health check failed")
        return JSONResponse({"status": "degraded", "database": "unavailable"}, status_code=503)


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {"name": settings.app_name, "docs": "/docs", "health": "/health"}
