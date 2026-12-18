"""Integration coverage for private decision, planning and review workflows."""
import io
from datetime import datetime, timezone, timedelta
from uuid import UUID

from PIL import Image
from sqlalchemy import select

from cohab.models import User, UserBlock, SavedMatch, Message, MatchScore, Listing
from cohab.services import taste
from cohab.services.notifications import valid_endpoint
from .test_chat import mutual_pair, _login, _onboard
from .test_listing import _register_and_verify, VALID_LISTING


def upload():
    data = io.BytesIO()
    Image.new("RGB", (16, 16), "blue").save(data, "PNG")
    return {"file": ("sample.png", data.getvalue(), "image/png")}


def test_pair_tools_private_and_mutual(client, db_session, institution, mutual_pair):
    a, b, mid = mutual_pair
    url = f"/member/{mid}"
    assert client.post("/member/preview", json={"ids":[mid]}).json()[mid]["recent"] is False
    assert client.get(url + "/note").status_code == 404
    assert client.post("/saved/"+mid).status_code == 200
    assert client.put(url+"/note", json={"text":"personal reminder"}).status_code == 200
    assert "personal" not in db_session.scalar(select(SavedMatch.note).where(SavedMatch.user_id == UUID(a)))
    assert client.get(url+"/note").json()["text"] == "personal reminder"
    slot = (datetime.now(timezone.utc)+timedelta(days=2)).replace(microsecond=0,second=0).isoformat()
    for change in [{"key":"team","selected":True},{"key":"quiet","choice":1},{"key":"slots","slot":slot,"selected":True}]:
        assert client.put(url+"/plan",json=change).status_code == 200
    assert client.get(url+"/rooms").status_code == 403
    _login(client, f"bala@{institution.email_domain}")
    assert client.get(url+"/note").status_code == 404
    assert client.get(url+"/plan").json()["theirs"]["slots"] == [slot]
    assert client.put(url+"/plan",json={"key":"quiet","choice":1}).json()["agreed"] == ["Quiet after midnight"]
    client.put(url+"/plan",json={"key":"team","selected":True})
    assert client.get(url+"/rooms").status_code == 200
    assert client.patch("/member/settings",json={"activity":True}).json()["activity"]
    _login(client, f"asha@{institution.email_domain}")
    assert client.post("/member/preview",json={"ids":[mid]}).json()[mid]["recent"]
    assert client.get("/member/alerts").status_code == 200
    db_session.add(UserBlock(blocker_id=UUID(b), blocked_id=UUID(a)))
    db_session.commit()
    for path in ("/plan","/note","/rooms"):
        assert client.get(url+path).status_code == 403
    assert client.post("/member/preview",json={"ids":[mid]}).json() == {}
    assert not any(e["id"]==mid for e in client.get("/member/alerts").json())


def test_private_media_reply_pin_and_reaction(client, db_session, mutual_pair, institution):
    a, b, mid = mutual_pair
    url = f"/member/{mid}"
    assert client.post(url+"/media",files={"file":("x.png",b"bad","image/png")}).status_code == 422
    photo = client.post(url+"/media",files=upload()).json()["id"]
    message = db_session.get(Message, UUID(photo))
    assert message.media_data and not message.media_data.startswith("/9j/")
    assert client.get(url+"/media/"+photo).headers["cache-control"] == "private, no-store"
    _login(client, f"bala@{institution.email_domain}")
    assert client.get(url+"/media/"+photo).content.startswith(bytes.fromhex("ffd8"))
    assert client.patch(url+"/message/"+photo,json={"action":"pin","pinned":True}).status_code==200
    client.patch(url+"/message/"+photo,json={"action":"react","reaction":"👍"})
    chat = f"/chat/{mid}/messages"
    assert client.post(chat,json={"body":"Thanks","reply_id":photo}).json()["reply_id"]==photo
    assert client.post(chat,json={"body":"Thanks","reply_id":mid}).status_code==404
    first = client.get(chat).json()[0]
    assert first["reactions"]=={b:"👍"} and first["pinned"]
    db_session.add(UserBlock(blocker_id=UUID(a), blocked_id=UUID(b)))
    db_session.commit()
    assert client.get(url+"/media/"+photo).status_code == 403


def test_id_review_is_moderated(client, moderator_user, institution, db_session, caplog):
    uid = _onboard(client,institution,caplog,name="Review",email_local="testreview")
    assert client.post("/member/student-id",files=upload()).json()["id_status"]=="pending"
    assert client.get("/member/reviews").status_code==403
    _login(client,moderator_user[1])
    path="/member/reviews/"+uid
    def token():
        return next(r["revision"] for r in client.get("/member/reviews").json() if r["uid"] == uid)
    stale = token()
    assert client.get(path+"/image", params={"revision":stale}).status_code == 200
    _login(client, f"testreview@{institution.email_domain}")
    client.post("/member/student-id", files=upload())
    _login(client,moderator_user[1])
    assert client.get(path+"/image", params={"revision":stale}).status_code == 404
    decision = {"kind":"id","decision":"approved","revision":stale}
    assert client.put(path, json=decision).status_code == 409
    fresh = token()
    assert client.put(path,json={**decision,"revision":fresh}).status_code==200
    assert client.get(path+"/image", params={"revision":fresh}).status_code==404
    assert db_session.get(User,UUID(uid)).id_image is None


def test_listing_review_and_expiry(client, moderator_user, institution, db_session, caplog):
    uid = _register_and_verify(client,institution,caplog,"has_place")
    body = {**VALID_LISTING,"photos":["/media/sample.jpg"],"description":"Sunny student room","campus_km":2.1}
    for changes in ({"description": "Contact me at 9876543210"}, {"locality": "room@example.com"}):
        assert client.put("/listing", json={**body, **changes}).status_code == 422
    assert client.put("/listing",json=body).json()["campus_km"]==2.1
    assert client.post("/member/review-room").status_code==200
    _login(client,moderator_user[1])
    rev = next(r["revision"] for r in client.get("/member/reviews").json() if r["uid"] == uid)
    decision = {"kind":"room","decision":"approved","revision":"stale"}
    assert client.put("/member/reviews/"+uid, json=decision).status_code == 409
    assert client.put("/member/reviews/"+uid, json={**decision,"revision":rev}).status_code == 200
    room = db_session.scalar(select(Listing).where(Listing.user_id==UUID(uid)))
    room.confirmed_at=datetime.now(timezone.utc)-timedelta(days=31)
    db_session.commit()
    _login(client,f"rahul-has_place@{institution.email_domain}")
    assert client.get("/listing").json()["available"] is False
    client.post("/member/confirm-room")
    assert client.get("/listing").json()["review_status"]=="approved"
    assert client.put("/listing",json=body).json()["review_status"] is None


def test_undo_owner_only(client, db_session, institution, weight_set, caplog):
    a = _onboard(client, institution, caplog, name="Asha", email_local="asha")
    b = _onboard(client, institution, caplog, name="Bala", email_local="bala")
    mid = next(m["match_id"] for m in client.get("/matches?limit=3000").json() if m["candidate_id"]==a)
    url = f"/member/{mid}/undo"
    client.post("/matches/"+mid+"/reject",json={"reason":"budget"})
    _login(client,f"asha@{institution.email_domain}")
    assert client.post(url).status_code==409
    _login(client,f"bala@{institution.email_domain}")
    assert client.post(url).status_code==200
    assert db_session.get(MatchScore,UUID(mid)).state=="suggested"
    assert not taste.load_decisions(db_session,UUID(b))
    client.post("/matches/"+mid+"/reject",json={"reason":"safety"})
    assert client.post(url).status_code==409


def test_groq_sends_only_structured_facts(client, mutual_pair, monkeypatch):
    mid = mutual_pair[2]
    seen=[]
    def fake(url, **kwargs):
        seen.append(kwargs["json"])
        class Result:
            def raise_for_status(self): pass
            def json(self): return {"choices":[{"message":{"content":'{"max_rent":15000}'}}]}
        return Result()
    monkeypatch.setenv("GROQ_API_KEY","test")
    monkeypatch.setattr("cohab.services.assistant.httpx.post",fake)
    assert client.post("/member/assist",json={"task":"summary","mid":mid}).status_code==422
    assert not seen
    client.post("/member/assist",json={"task":"summary","mid":mid,"consent":True})
    assert "Asha" not in str(seen) and mid not in str(seen) and "sleep_schedule" in str(seen)
    res=client.post("/member/assist",json={"task":"search","query":"under 15000","ids":[mid],"consent":True})
    assert res.json()["ids"]==[mid]
    assert not valid_endpoint("https://fcm.googleapis.com.invalid/wp/test")
    assert not valid_endpoint("http://localhost/")



def test_groq_drafts(client, mutual_pair, institution, caplog, monkeypatch):
    import json
    import httpx
    seen = []

    def fake(url, **kwargs):
        seen.append(json.loads(kwargs["json"]["messages"][1]["content"]))
        return httpx.Response(200, request=httpx.Request("POST", url),
                              json={"choices": [{"message": {"content": "Draft"}}]})

    monkeypatch.setenv("GROQ_API_KEY", "test")
    monkeypatch.setattr("cohab.services.assistant.httpx.post", fake)
    mid = mutual_pair[2]
    plan = f"/member/{mid}/plan"
    base = {"mid": mid, "consent": True}
    draft = {**base, "task": "agreement"}
    assert client.post("/member/assist", json={**base, "task": "coach"}).json()["text"] == "Draft"
    assert "guests" in seen[0] and mid not in str(seen[0])
    client.put(plan, json={"key": "costs", "choice": 0})
    client.put(plan, json={"key": "quiet", "choice": 1})
    assert client.post("/member/assist", json=draft).status_code == 422
    _login(client, f"bala@{institution.email_domain}")
    client.put(plan, json={"key": "costs", "choice": 0})
    assert client.post("/member/assist", json=draft).status_code == 200
    assert seen[1] == ["Split bills equally"]
    _register_and_verify(client, institution, caplog, "has_place")
    room = {"rent": 10000, "deposit": 20000, "room": "private", "amenities": ["Wi-Fi", "private text"]}
    assert client.post("/member/assist", json={"task": "listing", "listing": room, "consent": True}).status_code == 200
    assert seen[2] == {**room, "amenities": ["Wi-Fi"]}


def test_opt_in_push_and_logout(client, mutual_pair, db_session, monkeypatch):
    from cohab.services.notifications import notify

    monkeypatch.setenv("VAPID_PRIVATE_KEY", "test")
    monkeypatch.setenv("VAPID_PUBLIC_KEY", "public")
    monkeypatch.setenv("VAPID_SUBJECT", "mailto:pilot@example.com")
    calls = []
    monkeypatch.setattr("pywebpush.webpush", lambda **kwargs: calls.append(kwargs))
    member = db_session.get(User, UUID(mutual_pair[0]))
    notify(member)
    assert not calls
    sub = {"endpoint": "https://fcm.googleapis.com/fcm/send/example",
           "keys": {"auth": "x" * 22, "p256dh": "y" * 87}}
    assert client.put("/member/push", json=sub).json()["push"]
    db_session.refresh(member)
    assert "googleapis" not in member.push_token
    notify(member)
    assert calls[0]["subscription_info"] == sub and calls[0]["data"] == '{"url":"/matches"}'
    assert client.post("/auth/logout").status_code == 204
    db_session.refresh(member)
    assert member.push_token is None



def test_agreement_cannot_add_or_drop_terms():
    from cohab.services.assistant import render_agreement, CLAUSES
    from cohab.services.planning import TERMS
    assert set(CLAUSES) == {item for choices in TERMS.values() for item in choices}
    terms = ["Split bills equally", "Quiet after 10 pm"]
    text = render_agreement(terms, '{"clauses":["Keep receipts.", "We will split bills equally.", "We will alternate chores weekly."]}')
    assert text == "Our household agreement\n\n• We will split bills equally.\n• We will keep quiet after 10 pm."
    assert render_agreement(terms, "unexpected text") == text
