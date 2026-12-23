import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from cohab.core.ratelimit import login_per_account, login_per_account_client, login_per_client
from cohab.core.security import create_session_token, hash_password
from cohab.db import SessionLocal
from cohab.main import app
from cohab.models import Institution, User

PASSWORD = "session-test-password"


@pytest.fixture
def member():
    for limiter in (login_per_account, login_per_account_client, login_per_client):
        limiter.reset()
    with SessionLocal() as db:
        institution = db.scalar(select(Institution))
        user = User(
            institution_id=institution.id,
            email=f"session-{uuid.uuid4().hex}@example.com",
            password_hash=hash_password(PASSWORD),
            full_name="Session Test",
            gender="female",
            seeker_type="needs_place",
            verification_status="verified",
        )
        db.add(user)
        db.commit()
        data = (user.id, user.email)
    yield data
    with SessionLocal() as db:
        db.delete(db.get(User, data[0]))
        db.commit()


def _login(client, email, password=PASSWORD):
    return client.post("/auth/login", json={"email": email, "password": password})


def _me_with(token):
    with TestClient(app) as client:
        client.cookies.set("cohab_session", token)
        return client.get("/auth/me").status_code


def test_repeated_wrong_passwords_are_blocked(member):
    _, email = member
    with TestClient(app) as client:
        codes = [_login(client, email, f"wrong-password-{i}").status_code for i in range(7)]
    assert codes == [401] * 5 + [429] * 2


def test_logout_ends_only_that_session(member):
    _, email = member
    with TestClient(app) as phone, TestClient(app) as laptop:
        _login(phone, email)
        _login(laptop, email)
        stolen = phone.cookies.get("cohab_session")
        assert phone.post("/auth/logout").status_code == 204
        assert _me_with(stolen) == 401
        assert laptop.get("/auth/me").status_code == 200


def test_raising_the_version_ends_every_session(member):
    user_id, _ = member
    old = create_session_token(user_id)
    assert _me_with(old) == 200
    with SessionLocal() as db:
        db.get(User, user_id).session_version += 1
        db.commit()
    assert _me_with(old) == 401
