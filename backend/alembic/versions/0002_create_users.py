"""Create the users table for login accounts.

Revision ID: 0002_create_users
Revises: 0001_create_symptom_logs
Create Date: 2026-12-11
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = "0002_create_users"
down_revision = "0001_create_symptom_logs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("username", sa.String(length=30), nullable=False),
        sa.Column("full_name", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("patient_id", sa.String(length=50), nullable=True),
        sa.Column("created_at", sa.DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql"), nullable=False),
        sa.CheckConstraint("role IN ('admin', 'patient')", name="ck_users_role"),
        sa.CheckConstraint("role = 'admin' OR patient_id IS NOT NULL", name="ck_users_patient_has_id"),
        sa.UniqueConstraint("username"),
        sa.UniqueConstraint("patient_id"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )


def downgrade() -> None:
    op.drop_table("users")
