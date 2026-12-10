"""FastAPI application entry point: `uvicorn app.main:app`."""
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import analytics, symptoms
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.database.session import engine

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Patients record symptoms with a severity from 1 to 10 and review their history and 30-day trends.\n\n"
        "Demo system with synthetic data: patient IDs are not an identity or authentication system. "
        "Trend insights are statistics on recorded numbers, not medical advice."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
register_error_handlers(app)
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
