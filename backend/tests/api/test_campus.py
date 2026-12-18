"""Real pair scores, consent changes and two-party household isolation."""
from uuid import UUID

from cohab.models import UserBlock, MatchScore
from .test_chat import _onboard, _login, mutual_pair


def test_campus_membership_and_group_consent(client, mutual_pair, db_session, institution, caplog):
    a, b, mid = mutual_pair

    def act(action, key="", vote=None):
        response = client.put("/campus", json=dict(action=action, key=key, vote=vote))
        assert response.status_code == 200, response.text
        return response.json()

    def login(name):
        _login(client, f"{name}@{institution.email_domain}")

    assert client.put("/campus", json=dict(action="vote", key="study", vote=1)).status_code == 409
    act("join", "study")
    assert act("vote", "study", 1)["clubs"][0]["totals"] == [0, 1, 0]
    assert act("enable")["suggestions"] == []
    login("bala")
    assert client.get("/campus").json()["clubs"][0]["totals"] == []
    assert act("join", "study")["clubs"][0]["friends"][0]["thread"] == mid
    act("enable")
    c = _onboard(client, institution, caplog, name="Cathy", email_local="cathy")
    ids = {v["candidate_id"]: v["match_id"] for v in client.get("/matches").json()}
    for other in (a, b):
        client.post(f"/matches/{ids[other]}/interest")
    assert act("enable")["suggestions"] == []
    for name, other in [("asha", a), ("bala", b)]:
        login(name)
        client.post(f"/matches/{ids[other]}/interest")
    group = client.get("/campus").json()["suggestions"][0]
    assert group["minimum"] == 10000 and group["size"] == 3
    assert act("choose", group["key"])["suggestions"][0]["votes"] == 1
    login("cathy")
    assert act("choose", group["key"])["suggestions"][0]["votes"] == 2
    login("asha")
    assert act("choose", group["key"])["suggestions"][0]["votes"] == 3
    assert not act("disable")["suggestions"]
    assert act("enable")["suggestions"][0]["votes"] == 2
    # Four members need all six mutual connections, including peer-to-peer ones.
    _onboard(client, institution, caplog, name="Diya", email_local="diya")
    fourth = {m["candidate_id"]: m["match_id"] for m in client.get("/matches").json()}
    act("enable")
    for uid in (a, b, c):
        client.post(f"/matches/{fourth[uid]}/interest")
    for name, uid in [("asha", a), ("bala", b), ("cathy", c)]:
        login(name)
        client.post(f"/matches/{fourth[uid]}/interest")
    assert any(g["size"] == 4 for g in client.get("/campus").json()["suggestions"])
    login("diya")
    act("disable")
    login("asha")
    db_session.add(UserBlock(blocker_id=UUID(b), blocked_id=UUID(c)))
    db_session.commit()
    assert client.get("/campus").json()["suggestions"] == []
    assert client.put("/campus", json=dict(action="choose", key=group["key"])).status_code == 409
    db_session.add(UserBlock(blocker_id=UUID(a), blocked_id=UUID(b)))
    db_session.commit()
    assert client.get("/campus").json()["clubs"][0]["friends"] == []
    assert act("leave", "study")["clubs"][0]["count"] == 0


def test_home_shared_bills_and_chores(client, mutual_pair, db_session, institution):
    a, b, mid = mutual_pair
    path = f"/member/{mid}/home"
    assert client.get(path).status_code == 403
    row = db_session.get(MatchScore, UUID(mid))
    row.state = "cohabiting"
    db_session.commit()
    assert client.put(path, json=dict(action="claim", name="Kitchen")).json()["chores"][0]["mine"]
    assert client.put(path, json=dict(action="expense", name="Water", amount=-100)).status_code == 422
    result = client.put(path, json=dict(action="expense", name="Water", amount=101)).json()
    assert result["balance"] == 50.5
    entry = result["expenses"][0]["id"]
    _login(client, f"bala@{institution.email_domain}")
    assert client.get(path).json()["balance"] == -50.5
    assert client.put(path, json=dict(action="remove", entry=entry)).status_code == 409
    assert client.put(path, json=dict(action="finish", name="Kitchen")).status_code == 409
    _login(client, f"asha@{institution.email_domain}")
    assert client.put(path, json=dict(action="settle", entry=entry)).json()["balance"] == 0
    assert not client.put(path, json=dict(action="finish", name="Kitchen")).json()["chores"][0]["taken"]
    assert not client.put(path, json=dict(action="remove", entry=entry)).json()["expenses"]
    db_session.add(UserBlock(blocker_id=UUID(b), blocked_id=UUID(a)))
    db_session.commit()
    assert client.get(path).status_code == 403
