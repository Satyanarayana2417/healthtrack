"""Add patient_profiles (names for patient IDs without an account) and name the sample patients.

Also removes one empty test account ('probe_only') that a deployment check created by mistake on
11 Dec 2026; it is deleted only if it still has no symptom entries.

Revision ID: 0003_create_patient_profiles
Revises: 0002_create_users
Create Date: 2026-12-11
"""
from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = "0003_create_patient_profiles"
down_revision = "0002_create_users"
branch_labels = None
depends_on = None

# Fictional names for the synthetic sample patients; applied only where those records exist.
SAMPLE_NAMES = {"P001": "Priya Nair", "P002": "Arjun Mehta", "TEST01": "Kavya Rao"}


def upgrade() -> None:
    profiles = op.create_table(
        "patient_profiles",
        sa.Column("patient_id", sa.String(length=50), primary_key=True),
        sa.Column("full_name", sa.String(length=100), nullable=False),
        sa.Column("updated_at", sa.DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql"), nullable=False),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )
    bind = op.get_bind()
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    with_records = {
        row[0]
        for row in bind.execute(
            sa.text("SELECT DISTINCT patient_id FROM symptom_logs WHERE patient_id IN :ids").bindparams(
                sa.bindparam("ids", expanding=True)
            ),
            {"ids": list(SAMPLE_NAMES)},
        )
    }
    rows = [{"patient_id": pid, "full_name": name, "updated_at": now}
            for pid, name in SAMPLE_NAMES.items() if pid in with_records]
    if rows:
        op.bulk_insert(profiles, rows)

    bind.execute(sa.text(
        "DELETE FROM users WHERE username = 'probe_only' AND role = 'patient' "
        "AND patient_id NOT IN (SELECT patient_id FROM (SELECT DISTINCT patient_id FROM symptom_logs) AS used)"
    ))


def downgrade() -> None:
    op.drop_table("patient_profiles")
