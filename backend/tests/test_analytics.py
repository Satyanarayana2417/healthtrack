"""API tests for 30-day analytics."""
from datetime import datetime, time, timedelta, timezone

TODAY = datetime.now(timezone.utc).date()


def at(days_ago: int, hour: int = 9) -> datetime:
    return datetime.combine(TODAY - timedelta(days=days_ago), time(hour, 0))


def analytics(client, patient_id="P001") -> dict:
    response = client.get(f"/api/analytics/{patient_id}")
    assert response.status_code == 200
    return response.json()["data"]


def test_analytics_with_sufficient_data(client, insert_entry):
    # 10 logged days within the last 30 days, severity falling from 9 to 4; days 1, 3, 5... skipped.
    severities = [9, 9, 8, 7, 7, 6, 6, 5, 5, 4]
    for i, severity in enumerate(severities):
        insert_entry("P001", "Headache" if i % 3 else "Fatigue", severity, at(days_ago=20 - 2 * i))
    insert_entry("P001", "headache ", 5, at(days_ago=2, hour=18))  # second entry on one day, same symptom
    insert_entry("P001", "Old entry", 3, at(days_ago=45))  # outside the window

    data = analytics(client)
    summary = data["summary"]
    assert summary["total_entries_all_time"] == 12
    assert summary["entries_last_30_days"] == 11
    assert summary["days_with_entries_last_30_days"] == 10
    assert summary["average_severity_last_30_days"] == round((sum(severities) + 5) / 11, 2)
    assert summary["most_frequent_symptom"] == {"symptom": "Headache", "count": 7}

    daily = data["daily"]
    assert len(daily) == 30
    assert daily[0]["date"] == (TODAY - timedelta(days=29)).isoformat()
    assert daily[-1]["date"] == TODAY.isoformat()
    by_date = {d["date"]: d for d in daily}
    two_days_ago = by_date[(TODAY - timedelta(days=2)).isoformat()]
    assert two_days_ago == {"date": two_days_ago["date"], "average_severity": 4.5, "entry_count": 2}
    skipped_day = by_date[(TODAY - timedelta(days=19)).isoformat()]
    assert skipped_day["average_severity"] is None and skipped_day["entry_count"] == 0

    assert sum(b["count"] for b in data["severity_distribution"]) == 11
    assert [b["severity"] for b in data["severity_distribution"]] == list(range(1, 11))

    trend = data["trend"]
    assert trend["status"] == "ok"
    assert trend["direction"] == "decreasing"
    assert trend["slope_per_day"] < 0
    assert trend["observed_days"] == 10
    assert trend["evaluation"]["test_days"] >= 2
    assert trend["trend_line"][0]["date"] == (TODAY - timedelta(days=20)).isoformat()
    assert all(1 <= p["estimated_severity"] <= 10 for p in trend["trend_line"])
    assert "not a diagnosis" in trend["disclaimer"]


def test_analytics_with_insufficient_data(client, insert_entry):
    insert_entry("P001", "Cough", 3, at(days_ago=3))
    insert_entry("P001", "Cough", 4, at(days_ago=1))

    data = analytics(client)
    assert data["summary"]["entries_last_30_days"] == 2
    trend = data["trend"]
    assert trend["status"] == "insufficient_data"
    assert trend["direction"] is None
    assert trend["trend_line"] == []
    assert trend["observed_days"] == 2


def test_analytics_for_patient_without_entries(client):
    data = analytics(client, "P404")
    assert data["summary"]["total_entries_all_time"] == 0
    assert data["summary"]["average_severity_last_30_days"] is None
    assert data["summary"]["most_frequent_symptom"] is None
    assert all(d["average_severity"] is None for d in data["daily"])
    assert data["trend"]["status"] == "no_data"


def test_analytics_only_uses_the_requested_patients_data(client, insert_entry):
    for day in range(6):
        insert_entry("P002", "Back pain", 8, at(days_ago=day))
    data = analytics(client, "P001")
    assert data["summary"]["total_entries_all_time"] == 0
    assert data["trend"]["status"] == "no_data"


def test_analytics_rejects_invalid_patient_id(client):
    assert client.get("/api/analytics/not%20valid").status_code == 422
