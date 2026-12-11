"""Application settings, read from environment variables (and backend/.env in development)."""
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"  # backend/.env; real environment variables win


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    app_name: str = "HealthTrack API"
    environment: str = Field(default="development", description="development | test | demo | production")

    db_host: str = "127.0.0.1"
    db_port: int = 3306
    db_user: str = "healthtrack"
    db_password: str = ""
    db_name: str = "healthtrack_db"
    test_db_name: str = "healthtrack_test_db"

    # TLS for managed MySQL providers. DB_SSL_CA points to the provider's CA certificate,
    # which turns on certificate verification. DB_SSL_REQUIRED alone encrypts without verifying.
    db_ssl_ca: str | None = None
    db_ssl_required: bool = False

    # Signs login tokens. Required outside development/test; generate a long random value.
    jwt_secret: str = ""
    jwt_expire_minutes: int = 480

    # Optional: creates this admin account at start-up when it does not exist yet.
    admin_username: str | None = None
    admin_password: str | None = None

    # Comma-separated list of browser origins allowed to call the API.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
