from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
from sqlalchemy import select

from cohab.models import User, VerificationRecord
from cohab.services.assistant import safe_search
from cohab.services.privacy import cleanup
from .test_auth import _register_and_verify, REGISTER_PAYLOAD
from .test_member import upload


def test_request_is_authenticated_confirmed_and_idempotent(client, institution, caplog, db_session):
    path = "/member/deletion-request"
    body = {"confirm": True, "password": REGISTER_PAYLOAD["password"]}
    assert client.post(path, json=body).status_code == 401
    account = _register_and_verify(client, institution, caplog)
    user = db_session.get(User, UUID(account["id"]))
    invalid = client.post("/api" + path, json={"password": body["password"]})
    assert invalid.status_code == 422 and body["password"] not in invalid.text
    assert client.post(path, json={**body, "email": "someone@example.org"}).status_code == 422
    assert client.post(path, json={**body, "confirm": False}).status_code == 422
    assert client.post(path, json={**body, "password": "wrong"}).status_code == 403
    assert user.deletion_requested_at is None
    assert client.post(path, json=body).status_code == 202
    first = user.deletion_requested_at
    assert first is not None and first.tzinfo
    assert client.get("/member/settings").json()["deletion_pending"]
    assert client.post(path, json=body).status_code == 202
    assert user.deletion_requested_at == first and user.account_status == "active"


def test_id_expiry_and_otp_cleanup(client, institution, db_session, caplog, moderator_user):
    account = _register_and_verify(client, institution, caplog)
    uid = UUID(account["id"])
    user = db_session.get(User, uid)
    assert client.post("/member/student-id", files=upload()).status_code == 200
    assert client.delete("/member/student-id").status_code == 200
    assert user.id_image is None and user.id_submitted_at is None
    assert client.post("/member/student-id", files=upload()).status_code == 200
    now = datetime.now(timezone.utc)
    record = db_session.scalar(select(VerificationRecord).where(VerificationRecord.user_id == uid))
    assert record.otp_hash is None
    record.otp_hash = "test-hash"
    record.otp_expires_at = now + timedelta(seconds=1)
    db_session.commit()
    cleanup(db_session, now)
    assert user.id_image and record.otp_hash
    user.id_submitted_at = now - timedelta(days=7)
    db_session.commit()
    from .test_chat import _login
    _login(client, moderator_user[1])
    assert not any(r["uid"] == str(uid) for r in client.get("/member/reviews").json())
    cleanup(db_session, now + timedelta(seconds=1))
    assert user.id_image is user.id_review is user.id_submitted_at is record.otp_hash is None
    assert cleanup(db_session, now) == (0, 0)


@pytest.mark.parametrize("value", [
    "me@example.org", "phone 123 456 7890", "otp 1234", "secret", "AB1234567",
    "Flat 2 on Main Road", "token abcdefgh", "password private", "１２３４５６",
])
def test_ai_rejects_sensitive_search(value):
    assert not safe_search(value)
    assert safe_search("Quiet vegetarian under ₹12,000")


def test_photo_retirement_checks_references(client, institution, db_session, caplog, tmp_path):
    from cohab.services.privacy import remove_retired_photo
    from cohab.services.storage import LocalDiskStorage

    storage = LocalDiskStorage(str(tmp_path))
    name = "a" * 32 + ".jpg"
    url = "/media/" + name
    storage.save(name, b"fixture")
    account = _register_and_verify(client, institution, caplog)
    user = db_session.get(User, UUID(account["id"]))
    user.avatar_url = url
    db_session.commit()
    assert not remove_retired_photo(db_session, storage, url, apply=True)
    with pytest.raises(ValueError):
        remove_retired_photo(db_session, storage, "/media/../secret", apply=True)
    user.avatar_url = None
    db_session.commit()
    assert remove_retired_photo(db_session, storage, url)
    assert storage.load(name) == b"fixture"
    assert remove_retired_photo(db_session, storage, url, apply=True)
    assert storage.load(name) is None


def test_edges_of_retention(client, db_session, institution, caplog):
    from cohab.services.privacy import PURGE_AFTER

    account = _register_and_verify(client, institution, caplog)
    user = db_session.get(User, UUID(account["id"]))
    now = datetime.now(timezone.utc)
    for age in (None, PURGE_AFTER):
        user.id_review = "pending"
        user.id_image = "fixture"
        user.id_submitted_at = now - age if age else None
        db_session.commit()
        cleanup(db_session, now)
        assert user.id_image is None and user.id_review is None


def test_r2_photo_removal_uses_exact_key(monkeypatch):
    from unittest.mock import Mock
    from cohab.services.storage import R2Storage

    provider = Mock()
    monkeypatch.setattr("cohab.services.storage.boto3.client", lambda *args, **kwargs: provider)
    storage = R2Storage(endpoint_url="", access_key_id="", secret_access_key="", bucket="fixture")
    storage.delete("example.jpg")
    provider.delete_object.assert_called_once_with(Bucket="fixture", Key="example.jpg")


def test_validation_omits_sensitive_body(client):
    marker = "private-test-only"
    response = client.post("/api/auth/register", json={"password": marker})
    assert response.status_code == 422 and marker not in response.text
