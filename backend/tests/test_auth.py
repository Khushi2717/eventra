import jwt

from app.core.security import hash_password, verify_password


def test_password_is_hashed_and_verifiable():
    hashed = hash_password("Passw0rd!x")
    assert hashed != "Passw0rd!x"
    assert verify_password("Passw0rd!x", hashed)
    assert not verify_password("wrong", hashed)


def test_register_creates_user_without_exposing_password(client):
    res = client.post("/api/auth/register", json={"name": "Asha", "email": "asha@x.com", "password": "Passw0rd!x"})
    assert res.status_code == 201
    body = res.json()
    assert body["email"] == "asha@x.com" and body["role"] == "user"
    assert "password" not in body and "password_hash" not in body


def test_register_duplicate_email_rejected(client):
    payload = {"name": "A", "email": "dup@x.com", "password": "Passw0rd!x"}
    client.post("/api/auth/register", json=payload)
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 409


def test_register_rejects_weak_password_and_bad_email(client):
    assert client.post("/api/auth/register", json={"name": "A", "email": "a@x.com", "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={"name": "A", "email": "nope", "password": "Passw0rd!x"}).status_code == 422


def test_login_returns_jwt(client, app):
    client.post("/api/auth/register", json={"name": "A", "email": "a@x.com", "password": "Passw0rd!x"})
    res = client.post("/api/auth/login", json={"email": "a@x.com", "password": "Passw0rd!x"})
    assert res.status_code == 200
    token = res.json()["access_token"]
    claims = jwt.decode(token, app.state.settings.jwt_secret, algorithms=["HS256"])
    assert claims["role"] == "user" and "sub" in claims


def test_login_wrong_password_is_401(client):
    client.post("/api/auth/register", json={"name": "A", "email": "a@x.com", "password": "Passw0rd!x"})
    res = client.post("/api/auth/login", json={"email": "a@x.com", "password": "Wrong-pass1"})
    assert res.status_code == 401


def test_protected_endpoint_requires_valid_token(client):
    assert client.get("/api/bookings/me").status_code == 401
    assert client.get("/api/bookings/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_configured_admin_email_gets_admin_role(client, admin_headers):
    me = client.get("/api/auth/me", headers=admin_headers)
    assert me.json()["role"] == "admin"


def test_cannot_self_assign_admin_role_on_register(client):
    res = client.post("/api/auth/register", json={"name": "Evil", "email": "evil@x.com", "password": "Passw0rd!x", "role": "admin"})
    assert res.status_code == 201 and res.json()["role"] == "user"
