"""Optional demo data: synthetic, fictional entries for patients P001 and P002.

Run manually:   python -m scripts.seed            (skips patients that already have entries)
                python -m scripts.seed --reset    (replaces the entries of P001 and P002 only)
Refuses to run when ENVIRONMENT=production. The demo deployment (render.yaml, ENVIRONMENT=demo)
runs it at start-up; because existing patients are skipped, that only fills an empty database.
"""
import argparse
import sys
from datetime import timedelta

from sqlalchemy import delete

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.models.patient_profile import PatientProfile
from app.models.symptom_log import SymptomLog
from app.services.symptom_service import count_symptoms, utc_now

# (days ago, hours before "now" on that day, symptom, severity). P001: severity easing over ~3 weeks.
P001 = [
    (24, 2, "Migraine headache with light sensitivity", 8),
    (24, 9, "Nausea in the morning", 6),
    (23, 5, "Migraine headache", 9),
    (21, 3, "Fatigue after poor sleep", 6),
    (20, 6, "Migraine headache", 8),
    (19, 1, "Nausea in the morning", 7),
    (17, 4, "Migraine headache", 7),
    (17, 11, "Fatigue after poor sleep", 7),
    (16, 7, "Dizziness when standing up", 6),
    (14, 2, "Fatigue after poor sleep", 6),
    (13, 5, "Migraine headache", 6),
    (11, 3, "Neck stiffness", 5),
    (10, 6, "Migraine headache", 5),
    (10, 12, "Neck stiffness", 4),
    (8, 2, "Fatigue after poor sleep", 4),
    (7, 4, "Mild headache", 4),
    (5, 1, "Neck stiffness", 3),
    (4, 5, "Mild headache", 3),
    (4, 10, "Fatigue after poor sleep", 4),
    (2, 3, "Fatigue after poor sleep", 3),
    (1, 2, "Mild headache", 2),
    (0, 1, "Mild headache", 2),
]
# P002: a cold building up again over ~2 weeks (a rising trend).
P002 = [
    (16, 3, "Blocked nose", 3),
    (14, 5, "Sneezing in the morning", 3),
    (12, 2, "Scratchy throat", 4),
    (9, 6, "Blocked nose", 3),
    (6, 4, "Tiredness", 4),
    (5, 2, "Scratchy throat", 4),
    (3, 4, "Dry cough", 4),
    (2, 6, "Sore throat", 5),
    (2, 2, "Dry cough", 5),
    (1, 3, "Mild fever", 6),
]
DEMO_PATIENTS = {"P001": P001, "P002": P002}
# Fictional display names for the synthetic patients (they have records but no login account).
DEMO_NAMES = {"P001": "Priya Nair", "P002": "Arjun Mehta"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="delete existing entries of P001 and P002 first")
    args = parser.parse_args()

    settings = get_settings()
    if settings.environment.lower() == "production":
        print("Refusing to seed: ENVIRONMENT is 'production'. Demo data never goes into production.")
        return 1

    now = utc_now()
    with SessionLocal() as db:
        for patient_id, name in DEMO_NAMES.items():
            if db.get(PatientProfile, patient_id) is None:
                db.add(PatientProfile(patient_id=patient_id, full_name=name, updated_at=now))
        db.commit()
        for patient_id, rows in DEMO_PATIENTS.items():
            if args.reset:
                db.execute(delete(SymptomLog).where(SymptomLog.patient_id == patient_id))
                db.commit()
            elif count_symptoms(db, patient_id):
                print(f"{patient_id}: already has entries, skipped (use --reset to replace them).")
                continue
            for days_ago, hours_back, description, severity in rows:
                timestamp = now - timedelta(days=days_ago, hours=hours_back, minutes=7 * len(description) % 50)
                db.add(SymptomLog(patient_id=patient_id, symptom_description=description,
                                  severity=severity, timestamp=timestamp))
            db.commit()
            print(f"{patient_id}: inserted {len(rows)} synthetic entries.")
    print(f"Database: {settings.db_name} on {settings.db_host}:{settings.db_port}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
