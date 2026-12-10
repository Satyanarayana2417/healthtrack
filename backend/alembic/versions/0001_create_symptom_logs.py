"""Create the symptom_logs table.

Revision ID: 0001_create_symptom_logs
Revises:
Create Date: 2026-12-10
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = "0001_create_symptom_logs"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "symptom_logs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("patient_id", sa.String(length=50), nullable=False),
        sa.Column("symptom_description", sa.Text(), nullable=False),
        sa.Column("severity", sa.SmallInteger(), nullable=False),
        sa.Column("timestamp", sa.DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql"), nullable=False),
        sa.CheckConstraint("severity BETWEEN 1 AND 10", name="ck_symptom_logs_severity_range"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )
    op.create_index("ix_symptom_logs_patient_id_timestamp", "symptom_logs", ["patient_id", "timestamp"])


def downgrade() -> None:
    op.drop_index("ix_symptom_logs_patient_id_timestamp", table_name="symptom_logs")
    op.drop_table("symptom_logs")
