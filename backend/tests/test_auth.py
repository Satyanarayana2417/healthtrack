"""Accounts: sign-up, login, tokens, throttling and who may see which patient."""
import pytest

from app.core.security import decode_access_token, hash_password, verify_password

GOOD = {"full_name": "Asha Rao", "username": "asha.rao", "password": "sunrise2026"}


def register(client, **overrides):
    return client.post("/api/auth/register", json=GOOD | overrides)


def bearer(response) -> dict:
    return {"Authorization": f"Bearer {response.json()['data']['access_token']}"}


# --- passwords and tokens --------------------------------------------------------------------


def test_password_hash_is_salted_and_verifiable():
    first, second = hash_password("sunrise2026"), hash_password("sunrise2026")
    assert first != second and "sunrise2026" not in first
    assert verify_password("sunrise2026", first)
    assert not verify_password("sunrise2027", first)
    assert not verify_password("sunrise2026", "not-a-hash")


def test_tampered_token_is_rejected():
    assert decode_access_token("abc.def.ghi") is None


# --- sign-up ----------------------------------------------------------------------------------


def test_register_creates_patient_with_own_id_and_logs_in(anon_client):
    response = register(anon_client)
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["token_type"] == "bearer" and data["access_token"]
    user = data["user"]
    assert user["username"] == "asha.rao" and user["role"] == "patient"
    assert user["patient_id"].startswith("P1") and "password" not in str(user)
    me = anon_client.get("/api/auth/me", headers=bearer(response)).json()["data"]
    assert me["patient_id"] == user["patient_id"]


def test_two_accounts_get_different_patient_ids(anon_client):
    a = register(anon_client).json()["data"]["user"]["patient_id"]
    b = register(anon_client, username="ravi").json()["data"]["user"]["patient_id"]
    assert a != b


def test_duplicate_username_is_rejected_case_insensitively(anon_client):
    register(anon_client)
    response = register(anon_client, username="ASHA.RAO")
    assert response.status_code == 409
    assert "already taken" in response.json()["message"]


@pytest.mark.parametrize(
    ("field", "value"),
    [("password", "short1"), ("password", "lettersonly"), ("password", "12345678"),
     ("username", "ab"), ("username", "has space"), ("full_name", " "), ("full_name", "Asha123")],
)
def test_weak_or_invalid_signup_is_rejected(anon_client, field, value):
    response = register(anon_client, **{field: value})
    assert response.status_code == 422
    assert field in {e["field"] for e in response.json()["errors"]}


def test_full_name_cannot_be_an_email(anon_client):
    response = register(anon_client, full_name="john@gmail.com")
    assert response.status_code == 422
    assert response.json()["errors"] == [{"field": "full_name", "message": "Enter your name, not an email address."}]


@pytest.mark.parametrize("name", ["Mary-Jane O'Neil", "J. R. Rao", "సత్య నారాయణ", "José Núñez"])
def test_real_names_are_accepted(anon_client, name):
    response = register(anon_client, full_name=f"  {name}  ")
    assert response.status_code == 201
    assert response.json()["data"]["user"]["full_name"] == name


def test_register_cannot_choose_role(anon_client):
    response = register(anon_client, role="admin")
    assert response.status_code == 422


# --- login ------------------------------------------------------------------------------------


def test_login_with_correct_password(anon_client):
    register(anon_client)
    response = anon_client.post("/api/auth/login", json={"username": " Asha.Rao ", "password": "sunrise2026"})
    assert response.status_code == 200
    assert response.json()["data"]["user"]["username"] == "asha.rao"


def test_wrong_password_and_unknown_user_get_the_same_answer(anon_client):
    register(anon_client)
    wrong = anon_client.post("/api/auth/login", json={"username": "asha.rao", "password": "nope12345"})
    unknown = anon_client.post("/api/auth/login", json={"username": "nobody", "password": "nope12345"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["message"] == unknown.json()["message"] == "Incorrect username or password."


def test_login_is_blocked_after_five_failures(anon_client):
    register(anon_client)
    for _ in range(5):
        anon_client.post("/api/auth/login", json={"username": "asha.rao", "password": "wrong1234"})
    blocked = anon_client.post("/api/auth/login", json={"username": "asha.rao", "password": "sunrise2026"})
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


# --- access control ---------------------------------------------------------------------------


@pytest.mark.parametrize("path", ["/api/symptoms/P001", "/api/analytics/P001", "/api/auth/me", "/api/patients"])
def test_endpoints_need_login(anon_client, path):
    response = anon_client.get(path)
    assert response.status_code == 401
    assert response.json()["message"] == "Please log in to continue."


def test_post_needs_login(anon_client):
    body = {"patient_id": "P001", "symptom_description": "Headache", "severity": 5}
    assert anon_client.post("/api/symptoms", json=body).status_code == 401


def test_patient_reads_and_writes_only_own_records(anon_client, make_user):
    _, headers = make_user("meena", patient_id="P1001")
    own = {"patient_id": "P1001", "symptom_description": "Headache", "severity": 5}
    other = own | {"patient_id": "P001"}

    assert anon_client.post("/api/symptoms", json=own, headers=headers).status_code == 201
    assert anon_client.get("/api/symptoms/P1001", headers=headers).status_code == 200
    assert anon_client.get("/api/analytics/p1001", headers=headers).status_code == 200
    for response in (
        anon_client.post("/api/symptoms", json=other, headers=headers),
        anon_client.get("/api/symptoms/P001", headers=headers),
        anon_client.get("/api/analytics/P001", headers=headers),
        anon_client.get("/api/patients", headers=headers),
    ):
        assert response.status_code == 403


def test_admin_lists_patients_with_names_and_counts(client, anon_client, make_user):
    make_user("meena", patient_id="P1001")
    client.post("/api/symptoms", json={"patient_id": "P001", "symptom_description": "Cough", "severity": 3})
    rows = {p["patient_id"]: p for p in client.get("/api/patients").json()["data"]}
    assert rows["P001"]["entries"] == 1 and rows["P001"]["full_name"] is None
    assert rows["P1001"]["entries"] == 0 and rows["P1001"]["full_name"] == "Meena"
    assert rows["P001"]["has_account"] is False and rows["P1001"]["has_account"] is True


def test_admin_names_records_without_an_account(client):
    client.post("/api/symptoms", json={"patient_id": "P001", "symptom_description": "Cough", "severity": 3})
    response = client.put("/api/patients/p001/name", json={"full_name": "  Priya   Nair "})
    assert response.status_code == 200
    assert response.json()["data"] | {"last_entry_at": None} == {
        "patient_id": "P001", "full_name": "Priya Nair", "has_account": False, "entries": 1, "last_entry_at": None}

    client.put("/api/patients/P001/name", json={"full_name": "Priya N. Menon"})
    rows = {p["patient_id"]: p for p in client.get("/api/patients").json()["data"]}
    assert rows["P001"]["full_name"] == "Priya N. Menon"


def test_admin_rename_updates_the_account_name(client, make_user):
    make_user("john", patient_id="P1002")
    response = client.put("/api/patients/P1002/name", json={"full_name": "John Mathew"})
    assert response.status_code == 200 and response.json()["data"]["has_account"] is True
    rows = {p["patient_id"]: p for p in client.get("/api/patients").json()["data"]}
    assert rows["P1002"]["full_name"] == "John Mathew"


def test_rename_rules(anon_client, make_user):
    _, patient = make_user("meena", patient_id="P1001")
    _, admin = make_user("boss", role="admin")
    body = {"full_name": "Someone Else"}
    assert anon_client.put("/api/patients/P1001/name", json=body).status_code == 401
    assert anon_client.put("/api/patients/P1001/name", json=body, headers=patient).status_code == 403
    bad = anon_client.put("/api/patients/P1001/name", json={"full_name": "a@b.com"}, headers=admin)
    assert bad.status_code == 422 and bad.json()["message"] == "Enter your name, not an email address."
    assert anon_client.put("/api/patients/bad id/name", json=body, headers=admin).status_code == 422


def test_browser_may_send_the_rename_request(anon_client):
    """The rename call is a PUT with a token; the CORS preflight must allow both."""
    response = anon_client.options(
        "/api/patients/P001/name",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert response.status_code == 200
    assert "PUT" in response.headers["access-control-allow-methods"]


# --- admin-created logins -------------------------------------------------------------------


def test_admin_creates_a_login_for_named_records(client, anon_client):
    client.post("/api/symptoms", json={"patient_id": "P001", "symptom_description": "Cough", "severity": 3})
    client.put("/api/patients/P001/name", json={"full_name": "Priya Nair"})
    response = client.post("/api/patients/p001/account", json={"username": "Priya", "password": "sunrise2026"})
    assert response.status_code == 201
    assert response.json()["data"]["has_account"] is True

    login = anon_client.post("/api/auth/login", json={"username": "priya", "password": "sunrise2026"})
    assert login.status_code == 200
    user = login.json()["data"]["user"]
    assert user == user | {"full_name": "Priya Nair", "role": "patient", "patient_id": "P001"}
    own = {"Authorization": f"Bearer {login.json()['data']['access_token']}"}
    assert anon_client.get("/api/symptoms/P001", headers=own).status_code == 200
    assert anon_client.get("/api/symptoms/P002", headers=own).status_code == 403


def test_create_login_rules(client, make_user):
    body = {"username": "arjun", "password": "sunrise2026"}
    needs_name = client.post("/api/patients/P002/account", json=body)
    assert needs_name.status_code == 422 and "Add a name" in needs_name.json()["message"]

    make_user("meena", patient_id="P1001")
    assert client.post("/api/patients/P1001/account", json=body).status_code == 409

    client.put("/api/patients/P002/name", json={"full_name": "Arjun Mehta"})
    taken = client.post("/api/patients/P002/account", json=body | {"username": "meena"})
    assert taken.status_code == 409 and "already taken" in taken.json()["message"]
    weak = client.post("/api/patients/P002/account", json=body | {"password": "short"})
    assert weak.status_code == 422


def test_admin_resets_a_patient_password(client, anon_client, make_user):
    make_user("meena", patient_id="P1001", password="oldpass123")
    for _ in range(5):
        anon_client.post("/api/auth/login", json={"username": "meena", "password": "wrong-pass1"})
    response = client.put("/api/patients/P1001/password", json={"password": "newpass456"})
    assert response.status_code == 200
    # the new password works at once, even after the lock-out
    assert anon_client.post("/api/auth/login", json={"username": "meena", "password": "newpass456"}).status_code == 200
    assert anon_client.post("/api/auth/login", json={"username": "meena", "password": "oldpass123"}).status_code == 401
    assert client.put("/api/patients/P404/password", json={"password": "newpass456"}).status_code == 404


def test_only_admins_manage_logins(anon_client, make_user):
    _, patient = make_user("meena", patient_id="P1001")
    for response in (
        anon_client.post("/api/patients/P001/account", json={"username": "x1y", "password": "sunrise2026"}, headers=patient),
        anon_client.put("/api/patients/P1001/password", json={"password": "sunrise2026"}, headers=patient),
    ):
        assert response.status_code == 403
