"""Exercise the actual sender selection and routes with a mock HTTPS boundary."""
import re

import httpx

from cohab.api import auth
from cohab.services import otp
from .test_auth import REGISTER_PAYLOAD
from .test_password_reset import _age_code, _email


def test_brevo_registration_resend_and_recovery(client, institution, db_session, monkeypatch, caplog):
    email = _email(institution)
    codes = []

    def post(url, *, headers, json, timeout, follow_redirects, trust_env):
        assert url == "https://api.brevo.com/v3/smtp/email"
        assert headers == {"api-key": "test-key"}
        assert timeout == 10 and not follow_redirects and not trust_env
        assert json["to"] == [{"email": email}]
        assert json["sender"] == {"name": "Cohab", "email": "sender@example.org"}
        assert set(json) == {"sender", "to", "subject", "textContent"}
        assert f"{otp.OTP_TTL_MINUTES} minutes" in json["textContent"]
        codes.append(re.search(r"\b[0-9]{6}\b", json["textContent"]).group())
        return httpx.Response(201, json={"messageId": "<test@example.org>"})

    monkeypatch.setattr(httpx, "post", post)
    monkeypatch.setattr(otp, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(otp, "BREVO_SENDER_EMAIL", "sender@example.org")
    monkeypatch.setattr(auth, "get_otp_sender", otp.get_otp_sender)
    registered = client.post("/auth/register", json={**REGISTER_PAYLOAD, "email": email})
    assert registered.status_code == 201
    _age_code(db_session, institution)
    assert client.post("/auth/resend-otp", json={"email": email}).status_code == 200
    assert len(codes) == 2
    verify = {"user_id": registered.json()["user_id"], "code": codes[-1]}
    assert client.post("/auth/verify", json=verify).status_code == 200
    client.cookies.clear()
    assert client.post("/auth/password-reset/request", json={"email": email}).status_code == 202
    assert len(codes) == 3
    reset = {"email": email, "code": codes[-1], "new_password": "another test password"}
    assert client.post("/auth/password-reset/confirm", json=reset).status_code == 200
    client.cookies.clear()
    monkeypatch.setattr(otp, "BREVO_API_KEY", "")
    login = {"email": email, "password": reset["new_password"]}
    assert client.post("/auth/login", json=login).status_code == 200
    assert len(codes) == 3
    assert all(value not in caplog.text for value in [email, "test-key", *codes])


def test_brevo_rejection_allows_retry_without_exposing_response(client, institution, db_session, monkeypatch, caplog):
    db_session.commit()  # The institution must predate the registration rollback.
    email = _email(institution)
    calls = []

    def post(url, **kwargs):
        calls.append(url)
        if len(calls) == 1:
            return httpx.Response(429, text=f"private-response {email} test-key")
        return httpx.Response(201, json={"messageId": "<retry@example.org>"})

    monkeypatch.setattr(httpx, "post", post)
    monkeypatch.setattr(otp, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(otp, "BREVO_SENDER_EMAIL", "sender@example.org")
    monkeypatch.setattr(otp, "ALLOW_CONSOLE_OTP", False)
    monkeypatch.setattr(auth, "get_otp_sender", otp.get_otp_sender)
    payload = {**REGISTER_PAYLOAD, "email": email}
    failure = client.post("/auth/register", json=payload)
    assert failure.status_code == 502
    assert len(calls) == 1
    assert "HTTP 429" in caplog.text
    assert all(item not in caplog.text + failure.text for item in (email, "private-response", "test-key"))
    assert client.post("/auth/register", json=payload).status_code == 201
    assert calls == ["https://api.brevo.com/v3/smtp/email"] * 2
