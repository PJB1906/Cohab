from uuid import UUID

import pytest
from sqlalchemy import select

from cohab.models import User
from . import ACK
from .test_auth import REGISTER_PAYLOAD, _email, _register


@pytest.mark.parametrize("change", [
    {"adult_confirmed": False}, {"adult_confirmed": 1}, {"terms_accepted": False},
    {"privacy_acknowledged": False}, {"policy_version": "stale"}, {"policy_version": "v1.0"}, {},
])
def test_registration_requires_current_declarations(client, institution, db_session, change):
    data = {**REGISTER_PAYLOAD, "email": _email(institution), **change}
    if not change:
        for key in ACK:
            del data[key]
    assert client.post("/auth/register", json=data).status_code == 422
    assert db_session.scalar(select(User).where(User.email == data["email"])) is None


def test_registration_records_current_notice(client, db_session, institution):
    uid = UUID(_register(client, institution)["user_id"])
    account = db_session.get(User, uid)
    assert account.adult_confirmed is True
    assert account.policy_version == ACK["policy_version"]
    assert account.accepted_at.tzinfo is not None
