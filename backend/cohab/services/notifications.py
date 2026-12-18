"""Generic push payloads. Neither names nor message contents leave the server."""
import json
import logging
import os
from urllib.parse import urlsplit

from cohab.core.crypto import decrypt_message
from cohab.core.ratelimit import SlidingWindowLimiter

limit = SlidingWindowLimiter(4, 3600)


def public_key():
    return os.getenv("VAPID_PUBLIC_KEY") if os.getenv("VAPID_PRIVATE_KEY") and os.getenv("VAPID_SUBJECT") else None


def valid_endpoint(url):
    try:
        parsed = urlsplit(url)
        return (parsed.scheme == "https" and parsed.netloc in {
            "fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"
        } and parsed.path.startswith(("/fcm/", "/wp/", "/wpush/", "/Q", "/A"))
            and not parsed.fragment and not parsed.query)
    except ValueError:
        return False


def notify(user):
    if not public_key() or not user.push_token or not limit.hit(str(user.id)):
        return
    try:
        from pywebpush import webpush
        subscription = json.loads(decrypt_message(user.push_token))
        if not valid_endpoint(subscription["endpoint"]):
            return
        webpush(subscription_info=subscription, data='{"url":"/matches"}',
                vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
                vapid_claims={"sub": os.environ["VAPID_SUBJECT"]}, timeout=5, ttl=3600)
    except Exception:
        logging.getLogger(__name__).warning("Push unavailable for this subscription")


def notify_pair(mid, sender):
    if not public_key():
        return
    from cohab.db import SessionLocal
    from cohab.models import MatchScore, User
    from cohab.services.safety import is_blocked_between
    with SessionLocal() as db:
        row = db.get(MatchScore, mid)
        if not row or row.state not in ("mutual", "chatting", "contact_shared", "cohabiting"):
            return
        other = db.get(User, row.user_id_b if sender == row.user_id_a else row.user_id_a)
        if other and other.account_status == "active" and not is_blocked_between(db, sender, other.id):
            notify(other)


def new_member_alerts(uid):
    """Notify subscribed members when a newly completed profile fits their constraints."""
    if not public_key():
        return
    from sqlalchemy import select
    from cohab.db import SessionLocal
    from cohab.models import User
    from cohab.services.matches import _load_candidate
    from cohab.services.matching.eligibility import passes_hard_constraints
    from cohab.services.safety import blocked_pairs_for
    with SessionLocal() as db:
        subject = _load_candidate(db, uid)
        if not subject:
            return
        blocks = blocked_pairs_for(db, uid)
        for member in db.scalars(select(User).where(User.push_token.is_not(None), User.id != uid)):
            if member.listing and not member.listing.available:
                continue
            candidate = _load_candidate(db, member.id)
            if candidate and passes_hard_constraints(subject, candidate, blocks)[0]:
                notify(member)
