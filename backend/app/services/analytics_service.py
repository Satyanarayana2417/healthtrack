"""30-day analytics for one patient, built from the stored entries."""
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy.orm import Session

from app.ml.insights import build_trend_insight
from app.ml.preprocessing import daily_averages, entries_to_frame
from app.schemas.analytics import AnalyticsData
from app.services.symptom_service import count_symptoms, list_symptoms

WINDOW_DAYS = 30
TOP_SYMPTOMS = 8


def _symptom_key(text: str) -> str:
    """'Headache', ' headache ' and 'HEADACHE' count as the same symptom."""
    return " ".join(text.split()).casefold()


def symptom_counts(descriptions: list[str]) -> list[dict]:
    counts: Counter[str] = Counter()
    labels: dict[str, str] = {}
    for text in descriptions:
        key = _symptom_key(text)
        counts[key] += 1
        labels.setdefault(key, " ".join(text.split()))  # show the first spelling the patient used
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    return [{"symptom": labels[key], "count": count} for key, count in ranked]


def compute_analytics(db: Session, patient_id: str, today: date | None = None) -> AnalyticsData:
    today = today or datetime.now(timezone.utc).date()
    window_start = today - timedelta(days=WINDOW_DAYS - 1)  # 30 calendar days including today
    entries = list_symptoms(db, patient_id, since=datetime.combine(window_start, time.min))

    frame = entries_to_frame((e.timestamp, e.severity) for e in entries)
    daily = daily_averages(frame)
    by_day = {row.date: row for row in daily.itertuples(index=False)}

    daily_points = []
    for offset in range(WINDOW_DAYS):
        day = window_start + timedelta(days=offset)
        row = by_day.get(day)
        daily_points.append(
            {
                "date": day.isoformat(),
                "average_severity": round(float(row.average_severity), 2) if row else None,
                "entry_count": int(row.entry_count) if row else 0,
            }
        )

    distribution = symptom_counts([e.symptom_description for e in entries])
    severity_counter = Counter(e.severity for e in entries)
    average = round(sum(e.severity for e in entries) / len(entries), 2) if entries else None

    return AnalyticsData.model_validate(
        {
            "patient_id": patient_id,
            "window_start": window_start.isoformat(),
            "window_end": today.isoformat(),
            "window_days": WINDOW_DAYS,
            "summary": {
                "total_entries_all_time": count_symptoms(db, patient_id),
                "entries_last_30_days": len(entries),
                "days_with_entries_last_30_days": len(daily),
                "average_severity_last_30_days": average,
                "most_frequent_symptom": distribution[0] if distribution else None,
            },
            "daily": daily_points,
            "symptom_distribution": distribution[:TOP_SYMPTOMS],
            "severity_distribution": [{"severity": s, "count": severity_counter.get(s, 0)} for s in range(1, 11)],
            "trend": build_trend_insight(daily),
        }
    )
