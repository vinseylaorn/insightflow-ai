from pathlib import Path
from uuid import uuid4

import pyotp
from fastapi.testclient import TestClient

from app.services.access import digest

API = "/api/v1"
AUTH = API + "/auth/"


def signup(client: TestClient, tmp_path: Path, email: str) -> str:
    password = uuid4().hex
    result = client.post(
        AUTH + "register", json=dict(name="Test", email=email, password=password)
    )
    assert result.status_code == 202
    token = (tmp_path / "mail" / ("verify-" + digest(email))).read_text()
    assert client.post(AUTH + "verify-email", json={"token": token}).status_code == 200
    assert client.post(AUTH + "verify-email", json={"token": token}).status_code == 422
    return password


def test_access_and_replay(client: TestClient, tmp_path: Path) -> None:
    assert client.get(API + "/businesses").status_code == 401
    assert (
        client.post(AUTH + "demo", headers={"origin": "https://example.org"}).status_code == 403
    )
    assert client.post(AUTH + "demo", headers={"x-insightflow": ""}).status_code == 403
    signup(client, tmp_path, "admin@example.org")
    assert client.get(API + "/businesses").status_code == 200
    assert (
        client.get(API + "/branches", headers={"x-business-id": "foreign"}).status_code == 403
    )
    old = client.cookies["if_refresh"]
    assert client.post(AUTH + "refresh").status_code == 200
    assert (
        client.post(AUTH + "refresh", headers={"cookie": f"if_refresh={old}"}).status_code
        == 401
    )
    assert client.get(API + "/businesses").status_code == 401


def test_reset_and_factor(client: TestClient, tmp_path: Path) -> None:
    email = "shop@example.org"
    signup(client, tmp_path, email)
    client.post(AUTH + "forgot-password", json={"email": email})
    token = (tmp_path / "mail" / ("reset-" + digest(email))).read_text()
    pw = uuid4().hex
    assert client.post(AUTH + "reset-password", json=dict(token=token, password=pw)).is_success
    assert client.get(API + "/businesses").status_code == 401
    data = {"email": email, "password": pw}
    assert client.post(AUTH + "login", json=data).is_success
    secret = client.post(AUTH + "mfa", json={"password": pw}).json()["secret"]
    code = pyotp.TOTP(secret).now()
    assert client.post(AUTH + "mfa", json=dict(password=pw, otp=code)).is_success
    assert client.post(AUTH + "logout").status_code == 204
    assert client.post(AUTH + "login", json=data).json()["otp_required"]
    assert client.post(AUTH + "login", json={**data, "otp": code}).is_success
    assert client.post(AUTH + "login", json={**data, "otp": code}).status_code == 401


def test_grants(client: TestClient, tmp_path: Path) -> None:
    email = "restricted@example.org"
    pw = signup(client, tmp_path, email)
    signup(client, tmp_path, "owner@example.org")
    b = client.get(API + "/businesses").json()["businesses"][0]
    client.headers["x-business-id"] = b["id"]
    extra = client.post(API + "/branches", json={"name": "Private"}).json()
    grant = dict(email=email, role="Viewer", branch_ids=[b["branches"][0]["id"]])
    assert client.put(API + "/members", json=grant).is_success
    assert client.post(AUTH + "login", json=dict(email=email, password=pw)).is_success
    assert len(client.get(API + "/branches").json()) == 1
    assert extra not in client.get(API + "/branches").text
    assert client.get(API + "/users").status_code == 403
    assert client.put(API + "/members", json=grant).status_code == 403
