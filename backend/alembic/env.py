"""Runs migrations against the database configured in app settings."""
from logging.config import fileConfig

from alembic import context

from app.core.config import get_settings
from app.database.session import Base, create_db_engine
import app.models  # noqa: F401  (registers the models on Base.metadata)

if context.config.config_file_name is not None:
    fileConfig(context.config.config_file_name)

target_metadata = Base.metadata


def run_migrations_online() -> None:
    engine = create_db_engine(get_settings())
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()
