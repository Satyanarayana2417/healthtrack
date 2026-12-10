"""SQLAlchemy engine and session factory for MySQL."""
import ssl
from collections.abc import Iterator

from sqlalchemy import URL, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import Settings, get_settings


class Base(DeclarativeBase):
    """Base class for all ORM models."""


def build_database_url(settings: Settings, database: str | None = None) -> URL:
    # URL.create escapes special characters in the password, unlike string formatting.
    return URL.create(
        drivername="mysql+pymysql",
        username=settings.db_user,
        password=settings.db_password,
        host=settings.db_host,
        port=settings.db_port,
        database=database or settings.db_name,
        query={"charset": "utf8mb4"},
    )


def build_connect_args(settings: Settings) -> dict:
    # Every connection works in UTC, so MySQL never shifts stored timestamps.
    args: dict = {"init_command": "SET time_zone = '+00:00'", "connect_timeout": 10}
    if settings.db_ssl_ca:
        args["ssl"] = {"ca": settings.db_ssl_ca}
    elif settings.db_ssl_required:
        context = ssl.create_default_context()
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        args["ssl"] = context
    return args


def create_db_engine(settings: Settings, database: str | None = None) -> Engine:
    return create_engine(
        build_database_url(settings, database),
        connect_args=build_connect_args(settings),
        pool_pre_ping=True,  # drop dead connections (managed MySQL closes idle ones)
        pool_recycle=280,
    )


engine = create_db_engine(get_settings())
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
