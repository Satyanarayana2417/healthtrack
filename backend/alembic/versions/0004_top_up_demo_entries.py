"""Demo data: give every patient that exists now at least 10 entries, on different days.

A one-time data step for the demo deployment, so every patient's charts and trend have
something to show. It never runs with ENVIRONMENT=production, adds only what is missing to
reach 10, and leaves patients who already have 10 or more untouched. All text is synthetic.

Revision ID: 0004_top_up_demo_entries
Revises: 0003_create_patient_profiles
Create Date: 2026-12-11
"""
from datetime import datetime, timedelta, timezone

import sqlalchemy as sa
from alembic import op

from app.core.config import get_settings

revision = "0004_top_up_demo_entries"
down_revision = "0003_create_patient_profiles"
branch_labels = None
depends_on = None

MIN_ENTRIES = 10

# (days ago, hours before "now" on that day, symptom, severity)
TOP_UP = {
    "P002": [  # a cold building up again: earlier, milder days before the existing entries
        (16, 3, "Blocked nose", 3),
        (14, 5, "Sneezing in the morning", 3),
        (12, 2, "Scratchy throat", 4),
        (9, 6, "Blocked nose", 3),
        (6, 4, "Tiredness", 4),
        (5, 2, "Scratchy throat", 4),
    ],
    "P1002": [  # stress and poor sleep, slowly easing
        (18, 3, "Trouble falling asleep", 7),
        (16, 5, "Restless and nervous before work", 7),
        (15, 2, "Cold hands and feet", 6),
        (13, 4, "Tension headache", 6),
        (11, 6, "Trouble falling asleep", 6),
        (9, 3, "Tight shoulders", 5),
        (7, 5, "Cold hands and feet", 5),
        (5, 2, "Tension headache", 4),
        (3, 4, "Restless evening", 4),
    ],
    "TEST01": [  # lower back pain, fairly steady
        (20, 4, "Lower back pain", 5),
        (18, 2, "Lower back pain after sitting", 6),
        (15, 5, "Stiff back in the morning", 5),
        (13, 3, "Lower back pain", 5),
        (11, 6, "Stiff back in the morning", 4),
        (9, 2, "Lower back pain after sitting", 5),
        (7, 4, "Stiff back in the morning", 5),
        (4, 3, "Lower back pain", 4),
        (2, 5, "Stiff back in the morning", 5),
    ],
}
# For any other patient below the minimum: a mild seasonal pattern.
GENERIC = [
    (19, 3, "Headache in the afternoon", 5),
    (17, 5, "Tiredness", 4),
    (15, 2, "Dry eyes after screen time", 3),
    (13, 4, "Headache in the afternoon", 5),
    (11, 6, "Tiredness", 4),
    (10, 3, "Mild back ache", 3),
    (8, 5, "Dry eyes after screen time", 3),
    (6, 2, "Headache in the afternoon", 4),
    (4, 4, "Tiredness", 3),
    (2, 3, "Mild back ache", 3),
]

symptom_logs = sa.table(
    "symptom_logs",
    sa.column("patient_id", sa.String),
    sa.column("symptom_description", sa.Text),
    sa.column("severity", sa.SmallInteger),
    sa.column("timestamp", sa.DateTime),
)


def upgrade() -> None:
    if get_settings().environment.lower() == "production":
        return
    bind = op.get_bind()
    counts = dict(bind.execute(sa.text("SELECT patient_id, COUNT(*) FROM symptom_logs GROUP BY patient_id")).all())
    for (pid,) in bind.execute(sa.text("SELECT patient_id FROM users WHERE role = 'patient'")):
        counts.setdefault(pid, 0)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    rows = []
    for patient_id, count in sorted(counts.items()):
        missing = MIN_ENTRIES - count
        if missing <= 0:
            continue
        pool = TOP_UP.get(patient_id, GENERIC)
        rows += [
            {"patient_id": patient_id, "symptom_description": text, "severity": severity,
             "timestamp": now - timedelta(days=days, hours=hours)}
            for days, hours, text, severity in pool[-missing:]
        ]
    if rows:
        op.bulk_insert(symptom_logs, rows)


def downgrade() -> None:
    # Demo entries are ordinary records once added; there is nothing safe to undo automatically.
    pass
