"""API tests for creating and reading symptom entries."""
from datetime import datetime, timedelta

import pytest
from sqlalchemy.exc import DBAPIError, OperationalError

from app.database.session import SessionLocal, get_db
from app.main import app
from app.models.symptom_log import SymptomLog
from app.services.symptom_service import utc_now


def post(client, **overrides):
    body = {"patient_id": "P001", "symptom_description": "Headache", "severity": 7} | overrides
    return client.post("/api/symptoms", json=body)


def field_errors(response) -> dict:
    return {e["field"]: e["message"] for e in response.json()["errors"]}


# --- create ---------------------------------------------------------------------------------


def test_valid_submission_is_stored_with_server_timestamp(client):
    before = utc_now()
    response = post(client)

    assert response.status_code == 201
    body = response.json()
    assert body["success"] is True
    assert body["message"] == "Symptom recorded successfully"
    data = body["data"]
    assert data["id"] > 0
    assert (data["patient_id"], data["symptom_description"], data["severity"]) == ("P001", "Headache", 7)
    assert data["timestamp"].endswith("Z")
    saved = datetime.fromisoformat(data["timestamp"].replace("Z", ""))
    assert before - timedelta(seconds=1) <= saved <= utc_now() + timedelta(seconds=1)


def test_five_entries_for_one_patient_get_unique_timestamps(client):
    for severity in range(1, 6):
        assert post(client, severity=severity).status_code == 201

    records = client.get("/api/symptoms/P001").json()["data"]
    assert len(records) == 5
    assert len({r["timestamp"] for r in records}) == 5
    assert len({r["id"] for r in records}) == 5


def test_description_is_trimmed_and_patient_id_normalised(client):
    data = post(client, patient_id="  p001 ", symptom_description="  Mild nausea  ").json()["data"]
    assert data["patient_id"] == "P001"
    assert data["symptom_description"] == "Mild nausea"


def test_empty_description_is_rejected(client):
    response = post(client, symptom_description="")
    assert response.status_code == 422
    assert response.json()["success"] is False
    assert field_errors(response)["symptom_description"] == "Symptom description cannot be empty."


def test_whitespace_only_description_is_rejected(client):
    response = post(client, symptom_description="   \t\n ")
    assert response.status_code == 422
    assert field_errors(response)["symptom_description"] == "Symptom description cannot be empty."


def test_too_long_description_is_rejected(client):
    response = post(client, symptom_description="a" * 501)
    assert response.status_code == 422
    assert "500 characters" in field_errors(response)["symptom_description"]


@pytest.mark.parametrize("severity", [0, 11, -3])
def test_severity_out_of_range_is_rejected(client, severity):
    response = post(client, severity=severity)
    assert response.status_code == 422
    assert field_errors(response)["severity"] == "Severity must be a whole number from 1 to 10."


@pytest.mark.parametrize("severity", ["seven", "7", 7.5, True, None])
def test_severity_with_wrong_type_is_rejected(client, severity):
    response = post(client, severity=severity)
    assert response.status_code == 422
    assert field_errors(response)["severity"] == "Severity must be a whole number from 1 to 10."


@pytest.mark.parametrize("severity", [1, 10])
def test_severity_boundaries_are_accepted(client, severity):
    assert post(client, severity=severity).status_code == 201


def test_missing_fields_are_reported_individually(client):
    response = client.post("/api/symptoms", json={})
    assert response.status_code == 422
    errors = field_errors(response)
    assert set(errors) == {"patient_id", "symptom_description", "severity"}
    assert errors["severity"] == "Severity is required."


@pytest.mark.parametrize("patient_id", ["", "P 001", "P001;DROP", "x" * 51])
def test_invalid_patient_id_is_rejected(client, patient_id):
    response = post(client, patient_id=patient_id)
    assert response.status_code == 422
    assert "Patient ID" in field_errors(response)["patient_id"]


def test_client_cannot_set_the_timestamp(client):
    response = post(client, timestamp="2020-01-01T00:00:00Z")
    assert response.status_code == 422
    assert "timestamp" in field_errors(response)


def test_malformed_json_is_rejected(client):
    response = client.post("/api/symptoms", content="{not json", headers={"Content-Type": "application/json"})
    assert response.status_code == 422
    assert response.json()["success"] is False


def test_database_constraint_blocks_out_of_range_severity_even_without_the_api():
    with SessionLocal() as db:
        db.add(SymptomLog(patient_id="P001", symptom_description="x", severity=11, timestamp=utc_now()))
        with pytest.raises(DBAPIError):
            db.commit()


# --- read -----------------------------------------------------------------------------------


def test_history_returns_patient_records(client):
    post(client, symptom_description="Headache", severity=6)
    post(client, symptom_description="Fatigue", severity=4)

    response = client.get("/api/symptoms/P001")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert [r["symptom_description"] for r in body["data"]] == ["Headache", "Fatigue"]


def test_history_is_sorted_by_timestamp_ascending(client, insert_entry):
    base = datetime(2026, 12, 1, 9, 0, 0)
    # Inserted out of order on purpose; equal timestamps must fall back to id order.
    insert_entry("P001", "third", 3, base + timedelta(days=2))
    insert_entry("P001", "first", 1, base)
    tie_a = insert_entry("P001", "second-a", 2, base + timedelta(days=1))
    tie_b = insert_entry("P001", "second-b", 2, base + timedelta(days=1))

    records = client.get("/api/symptoms/P001").json()["data"]
    assert [r["symptom_description"] for r in records] == ["first", "second-a", "second-b", "third"]
    assert [r["id"] for r in records[1:3]] == [tie_a.id, tie_b.id]
    timestamps = [r["timestamp"] for r in records]
    assert timestamps == sorted(timestamps)


def test_patient_with_no_entries_gets_an_empty_list(client):
    response = client.get("/api/symptoms/P999")
    assert response.status_code == 200
    assert response.json()["data"] == []


def test_patients_never_see_each_others_records(client):
    post(client, patient_id="P001", symptom_description="Headache")
    post(client, patient_id="P002", symptom_description="Back pain")
    post(client, patient_id="P002", symptom_description="Cough")

    p1 = client.get("/api/symptoms/P001").json()["data"]
    p2 = client.get("/api/symptoms/P002").json()["data"]
    assert [r["symptom_description"] for r in p1] == ["Headache"]
    assert [r["symptom_description"] for r in p2] == ["Back pain", "Cough"]
    assert {r["patient_id"] for r in p2} == {"P002"}


def test_history_lookup_is_case_insensitive(client):
    post(client, patient_id="P001")
    assert len(client.get("/api/symptoms/p001").json()["data"]) == 1


def test_invalid_patient_id_in_url_is_rejected(client):
    response = client.get("/api/symptoms/bad%20id!")
    assert response.status_code == 422
    assert "Patient ID" in response.json()["message"]


def test_unknown_route_returns_json_error(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {"success": False, "message": "This API endpoint does not exist.", "errors": []}


# --- infrastructure -------------------------------------------------------------------------


def test_health_reports_database_connected(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_outage_returns_503_without_leaking_details(client):
    def broken_db():
        raise OperationalError("SELECT 1", {}, Exception("Access denied for user 'secret'@'host'"))

    app.dependency_overrides[get_db] = broken_db
    try:
        response = client.post("/api/symptoms", json={"patient_id": "P001", "symptom_description": "x", "severity": 2})
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert "secret" not in response.text
    assert response.json()["message"].startswith("The database is not reachable")
