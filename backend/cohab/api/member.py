"""Member-only decision tools. Detail previews never open a match or chat."""
import os
import base64
import io
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from PIL import Image, ImageOps
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import select, case, func
from sqlalchemy.orm import Session

from cohab.api.deps import get_db, require_verified_user, require_moderator, get_active_weight_set
from cohab.core.crypto import decrypt_message, encrypt_message
from cohab.models import UserBlock, Listing, MatchScore, MatchStateEvent, Message, SavedMatch, User, WeightSet
from cohab.services.chat import ChatService, RateLimited, ThreadNotOpen
from cohab.services.match_access import ensure_pair_active, PairBlocked
from cohab.services.match_events import transition
from cohab.services.planning import plan_view, shared_rooms, TERMS, TOPICS
from cohab.services.notifications import public_key, valid_endpoint
from cohab.services import taste
from cohab.services.assistant import generate, safe_search
from cohab.services.privacy import ID_WINDOW, request_closure
from cohab.services.pii import detect_pii
from cohab.core.ratelimit import SlidingWindowLimiter

closure_limit = SlidingWindowLimiter(5, 900)
ai_limit = SlidingWindowLimiter(20, 3600)

router = APIRouter(prefix="/member", tags=["member"])
DB = Annotated[Session, Depends(get_db)]
Member = Annotated[User, Depends(require_verified_user)]
Moderator = Annotated[User, Depends(require_moderator)]
OPEN = ("mutual", "chatting", "contact_shared", "cohabiting")


def pair(db, user, mid, *, chat=False, lock=False, undo=False):
    row = db.get(MatchScore, mid, with_for_update=lock)
    if not row or user.id not in (row.user_id_a, row.user_id_b):
        raise HTTPException(404, "Match unavailable")
    other = db.get(User, row.user_id_b if row.user_id_a == user.id else row.user_id_a)
    if not other or other.account_status != "active" or other.verification_status != "verified":
        raise HTTPException(403, "Match unavailable")
    try:
        ensure_pair_active(db, row)
    except PairBlocked:
        raise HTTPException(403, "Match unavailable")
    if (chat and row.state not in OPEN) or (not undo and row.state in ("expired", "rejected")):
        raise HTTPException(403, "Match unavailable")
    return row, other


class Selection(BaseModel):
    ids: list[UUID] = Field(min_length=1, max_length=30)


@router.post("/preview")
def preview(body: Selection, db: DB, user: Member):
    result = {}
    for mid in dict.fromkeys(body.ids):
        try:
            row, other = pair(db, user, mid)
        except HTTPException:
            continue
        listing = other.listing
        profile = other.preference_profile
        if not profile or (listing and not listing.available):
            continue
        scores = {key: round(100 * min(v["sim_a"], v["sim_b"])) for key, v in row.breakdown.items()}
        result[str(mid)] = dict(
            scores=scores, institution=other.institution.name,
            recent=bool(other.activity_at and other.activity_at > datetime.now(timezone.utc) - timedelta(hours=24)),
            verified_id=other.id_review == "approved",
            verified_room=bool(listing and listing.review_status == "approved"),
            deposit=listing.deposit if listing else None,
            km=listing.campus_km if listing else None,
            photos=listing.photos if listing else [],
        )
    return result


@router.post("/{mid}/undo")
def undo(mid: UUID, db: DB, user: Member, weights: Annotated[WeightSet, Depends(get_active_weight_set)]):
    row, _ = pair(db, user, mid, lock=True, undo=True)
    event = db.scalar(select(MatchStateEvent).where(
        MatchStateEvent.match_score_id == mid).order_by(MatchStateEvent.at.desc()).limit(1))
    if (row.state != "rejected" or not event or event.to_state != "rejected" or event.actor_id != user.id
            or event.from_state not in ("viewed", "suggested", "interested")
            or row.rejection_reason == "safety" or
            event.at < datetime.now(timezone.utc) - timedelta(seconds=30)):
        raise HTTPException(409, "This decision can no longer be undone.")
    row.rejection_reason = None
    transition(db, row, event.from_state, actor_id=user.id, metadata={"undo": True})
    db.flush()
    taste.refresh(db, user, weights.weights)
    db.commit()
    return {"restored": True}


class Note(BaseModel):
    text: str = Field(max_length=1500)


def bookmark(db, user, mid):
    pair(db, user, mid)
    saved = db.scalar(select(SavedMatch).where(SavedMatch.user_id == user.id, SavedMatch.match_score_id == mid))
    if not saved:
        raise HTTPException(404, "Save this match first.")
    return saved


@router.get("/{mid}/note")
def read_note(mid: UUID, db: DB, user: Member):
    saved = bookmark(db, user, mid)
    return {"text": decrypt_message(saved.note) if saved.note else ""}


@router.put("/{mid}/note")
def save_note(mid: UUID, body: Note, db: DB, user: Member):
    saved = bookmark(db, user, mid)
    saved.note = encrypt_message(body.text) if body.text else None
    db.commit()
    return body


@router.get("/{mid}/plan")
def get_plan(mid: UUID, db: DB, user: Member):
    row, other = pair(db, user, mid, chat=True)
    return plan_view(row, user, other)


class PlanChange(BaseModel):
    key: str
    choice: Literal[0, 1] | None = None
    selected: bool = False
    slot: AwareDatetime | None = None


@router.put("/{mid}/plan")
def change_plan(mid: UUID, body: PlanChange, db: DB, user: Member):
    row, other = pair(db, user, mid, chat=True, lock=True)
    current = plan_view(row, user, other)
    side = "a" if row.user_id_a == user.id else "b"
    mine = dict(current["mine"])
    key = body.key
    if key == "slots" and body.slot:
        now = datetime.now(timezone.utc)
        if not now < body.slot < now + timedelta(days=180):
            raise HTTPException(422, "Pick a future date within 180 days.")
        slots = set(mine.get("slots", [])) & set(current["slots"])
        value = body.slot.astimezone(timezone.utc).replace(microsecond=0, second=0).isoformat()
        if body.selected:
            slots.add(value)
        else:
            slots.discard(value)
        if len(slots) > 6:
            raise HTTPException(422, "Remove a time before adding another.")
        mine[key] = sorted(slots)
    elif key in TERMS:
        if body.choice is None:
            mine.pop(key, None)
        else:
            mine[key] = body.choice
    elif key in TOPICS or (key == "team" and current["eligible"]):
        mine[key] = body.selected
    else:
        raise HTTPException(422, "Unknown plan option.")
    row.plan = {**(row.plan or {}), side: mine}
    db.commit()
    return plan_view(row, user, other)


@router.get("/{mid}/rooms")
def rooms(mid: UUID, db: DB, user: Member):
    row, other = pair(db, user, mid, chat=True)
    plan = plan_view(row, user, other)
    if not plan["eligible"] or not all(plan[k].get("team") for k in ("mine", "theirs")):
        raise HTTPException(403, "Both members must agree to search together.")
    return shared_rooms(db, user, other)


class MessageChange(BaseModel):
    action: Literal["pin", "react"]
    pinned: bool = False
    reaction: Literal["👍", "❤️", "😂", "✅", ""] = ""


@router.patch("/{mid}/message/{message_id}")
def edit_message(mid: UUID, message_id: UUID, body: MessageChange, db: DB, user: Member):
    pair(db, user, mid, chat=True)
    message = db.get(Message, message_id, with_for_update=True)
    if not message or message.match_score_id != mid:
        raise HTTPException(404, "Message unavailable")
    if body.action == "pin":
        message.pinned = body.pinned
    else:
        values = dict(message.reactions or {})
        if body.reaction:
            values[str(user.id)] = body.reaction
        else:
            values.pop(str(user.id), None)
        message.reactions = values
    db.commit()
    return {"updated": True}


def image_bytes(raw: bytes):
    try:
        with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as img:
            if img.width * img.height > 16000000:
                raise ValueError()
            img.thumbnail((1920, 1920))
            out = io.BytesIO()
            ImageOps.exif_transpose(img).convert("RGB").save(out, "JPEG", quality=85)
            return out.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Choose a valid JPG, PNG or WebP up to 16 megapixels.")


def private_bytes(token, mime):
    return Response(base64.b64decode(decrypt_message(token)), media_type=mime, headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
    })


@router.post("/{mid}/media")
def add_media(mid: UUID, file: UploadFile, db: DB, user: Member):
    pair(db, user, mid, chat=True)
    raw = file.file.read(5_242_881)
    if len(raw) > 5_242_880:
        raise HTTPException(413, "Choose a file under 5 MB.")
    mime = (file.content_type or "").split(";")[0]
    if mime.startswith("image/"):
        raw, mime = image_bytes(raw), "image/jpeg"
    elif not ((mime == "audio/webm" and raw.startswith(bytes.fromhex("1a45dfa3")) and b"webm" in raw[:128])
              or (mime == "audio/ogg" and raw.startswith(b"OggS"))
              or (mime == "audio/mp4" and raw[4:8] == b"ftyp")):
        raise HTTPException(422, "Unsupported recording format.")
    try:
        message = ChatService(db).send_message(user, mid, "Photo" if mime == "image/jpeg" else "Voice note",
            media_type=mime, media_data=encrypt_message(base64.b64encode(raw).decode()))
    except RateLimited as exc:
        raise HTTPException(429, str(exc))
    except (ThreadNotOpen, PairBlocked):
        raise HTTPException(403, "Chat unavailable")
    return {"id": message.id}


@router.get("/{mid}/media/{message_id}")
def get_media(mid: UUID, message_id: UUID, db: DB, user: Member):
    pair(db, user, mid, chat=True)
    message = db.get(Message, message_id)
    if not message or message.match_score_id != mid or not message.media_type:
        raise HTTPException(404, "Attachment unavailable")
    return private_bytes(message.media_data, message.media_type)


class ListingFacts(BaseModel):
    rent: int = Field(gt=0)
    deposit: int = Field(ge=0)
    room: Literal["private", "shared"]
    amenities: list[str] = Field(max_length=20)


class Assist(BaseModel):
    task: Literal["summary", "coach", "search", "agreement", "listing"]
    consent: Literal[True]
    mid: UUID | None = None
    ids: list[UUID] = Field(default_factory=list, max_length=30)
    query: str = Field(default="", max_length=250)
    listing: ListingFacts | None = None


@router.post("/assist")
def assist(body: Assist, db: DB, user: Member):
    if not ai_limit.hit(str(user.id)):
        raise HTTPException(429, "Please wait before requesting another suggestion.")
    if body.task == "search":
        if detect_pii(body.query) or not safe_search(body.query):
            raise HTTPException(422, "Use only housing preferences. Leave out addresses, contact details, codes and private information.")
        facts = body.query
    elif body.task == "listing":
        if not body.listing or user.seeker_type != "has_place":
            raise HTTPException(422, "Add room details first.")
        facts = body.listing.model_dump()
        facts["amenities"] = [x for x in facts["amenities"] if x in {
            "Wi-Fi", "Washing machine", "Fridge", "Geyser", "Power backup", "AC", "Attached bath", "Parking"}]
    elif body.mid:
        row, other = pair(db, user, body.mid, chat=body.task != "summary")
        facts = {key: round(min(v["sim_a"], v["sim_b"])*100) for key,v in row.breakdown.items()}
        if body.task == "agreement":
            facts = plan_view(row, user, other)["agreed"]
        if not facts:
            raise HTTPException(422, "No shared details available yet.")
    else:
        raise HTTPException(422, "Choose a match first.")
    try:
        answer = generate(body.task, facts)
    except RuntimeError as exc:
        raise HTTPException(503, str(exc))
    if body.task != "search":
        return {"text": answer}
    if not answer:
        raise HTTPException(422, "Try a budget, area, distance, room type, diet, noise or sleep preference.")
    ids = []
    for mid in body.ids:
        try:
            _, other = pair(db, user, mid)
        except HTTPException:
            continue
        listing, profile = other.listing, other.preference_profile
        if not profile or (listing and not listing.available):
            continue
        if "max_rent" in answer and (listing.rent_per_person if listing else profile.budget_min) > answer["max_rent"]:
            continue
        if "area" in answer and (not listing or answer["area"].casefold() not in listing.locality.casefold()):
            continue
        if "room_type" in answer and (not listing or listing.room_type != answer["room_type"]):
            continue
        if "max_km" in answer and (not listing or listing.campus_km is None or listing.campus_km > answer["max_km"]):
            continue
        if all(k not in answer or profile.questionnaire.get(field) == answer[k]
               for k,field in [("diet","diet"),("noise","noise_behaviour"),("sleep","sleep_schedule")]):
            ids.append(mid)
    return {"ids": ids, "filters": answer}


class ClosureRequest(BaseModel):
    model_config = {"extra": "forbid"}
    password: str
    confirm: bool = Field(strict=True)


@router.post("/deletion-request", status_code=202)
def queue_closure(body: ClosureRequest, user: Member, db: DB):
    if not body.confirm:
        raise HTTPException(422, "Confirm your request first.")
    if not closure_limit.hit(str(user.id)):
        raise HTTPException(429, "Please wait before trying again.")
    if not request_closure(db, user, body.password):
        raise HTTPException(403, "Check your current password and try again.")
    return {"requested": True}


@router.get("/settings")
def settings(user: Member):
    return {"deletion_pending": user.deletion_requested_at is not None,
            "activity": user.activity_at is not None, "id_status": user.id_review,
            "push": bool(user.push_token), "push_key": public_key(), "ai": bool(os.getenv("GROQ_API_KEY"))}


class SettingsChange(BaseModel):
    activity: bool | None = None
    seen: bool = False
    heartbeat: bool = False


@router.patch("/settings")
def update_settings(body: SettingsChange, user: Member, db: DB):
    now = datetime.now(timezone.utc)
    if body.activity is not None:
        user.activity_at = now if body.activity else None
    if body.heartbeat and user.activity_at:
        user.activity_at = now
    if body.seen:
        user.alerts_seen = now
    db.commit()
    return settings(user)


class Push(BaseModel):
    endpoint: str = Field(max_length=1800)
    keys: dict[str, str]


@router.put("/push")
def save_subscription(body: Push, user: Member, db: DB):
    if not public_key() or not valid_endpoint(body.endpoint) or set(body.keys) != {"p256dh", "auth"}:
        raise HTTPException(422, "Push is unavailable for this browser.")
    if any(not 12 <= len(x) <= 200 for x in body.keys.values()):
        raise HTTPException(422, "Invalid subscription.")
    user.push_token = encrypt_message(body.model_dump_json())
    db.commit()
    return settings(user)


@router.delete("/push")
def remove_subscription(user: Member, db: DB):
    user.push_token = None
    db.commit()
    return settings(user)


@router.get("/alerts")
def alerts(db: DB, user: Member):
    other_id = case((MatchScore.user_id_a == user.id, MatchScore.user_id_b), else_=MatchScore.user_id_a)
    blocked = select(UserBlock.id).where(
        ((UserBlock.blocker_id == user.id) & (UserBlock.blocked_id == User.id))
        | ((UserBlock.blocked_id == user.id) & (UserBlock.blocker_id == User.id))).exists()
    active = MatchScore.state.in_(OPEN)
    date = case((active, MatchScore.updated_at), else_=MatchScore.created_at)
    rows = db.execute(select(MatchScore.id, date, User.full_name, active).join(User, User.id == other_id)
        .outerjoin(Listing, Listing.user_id == User.id)
        .where((MatchScore.user_id_a == user.id) | (MatchScore.user_id_b == user.id),
               User.account_status == "active", User.verification_status == "verified", ~blocked,
               MatchScore.state.notin_(("rejected", "expired")), MatchScore.first_shown_at.is_not(None),
               active | Listing.id.is_(None) | (Listing.confirmed_at >= datetime.now(timezone.utc) - timedelta(days=30)))
        .order_by(date.desc()).limit(15))
    return [{"id":mid, "name":name, "chat":chat, "at":at, "new":not user.alerts_seen or at>user.alerts_seen}
            for mid, at, name, chat in rows]


@router.post("/student-id")
def submit_id(file: UploadFile, db: DB, user: Member):
    data = file.file.read(5242881)
    if len(data) > 5242880:
        raise HTTPException(413, "Choose an image up to 5 MB.")
    user.id_image = encrypt_message(base64.b64encode(image_bytes(data)).decode())
    user.id_submitted_at = datetime.now(timezone.utc)
    user.id_review = "pending"
    db.commit()
    return settings(user)


@router.delete("/student-id")
def withdraw_id(db: DB, user: Member):
    user.id_submitted_at = user.id_image = user.id_review = None
    db.commit()
    return settings(user)


@router.post("/confirm-room")
def confirm_room(db: DB, user: Member):
    if not user.listing:
        raise HTTPException(404, "List your room first.")
    user.listing.confirmed_at = datetime.now(timezone.utc)
    db.commit()
    return {"confirmed": True}


def duplicate_count(db, listing):
    # A review signal, not a verdict. Photo URL reuse or an identical
    # description, rent and neighbourhood require a human decision.
    others = db.scalars(select(Listing).where(Listing.id != listing.id))
    return sum(1 for item in others if set(listing.photos) & set(item.photos)
        or (item.locality.strip().casefold() == listing.locality.strip().casefold()
            and item.rent_per_person == listing.rent_per_person
            and listing.description and len(listing.description.strip()) >= 20
            and (item.description or "").strip().casefold() == listing.description.strip().casefold()))


@router.post("/review-room")
def request_review(db: DB, user: Member):
    listing = user.listing
    if not listing or not listing.photos or not listing.available:
        raise HTTPException(422, "Confirm availability and add a room photo before review.")
    listing.review_status = "pending"
    db.commit()
    return {"pending": True}


@router.get("/reviews")
def pending_reviews(db: DB, moderator: Moderator):
    # Fingerprint randomized ciphertext in Postgres. No document bytes are
    # returned until a moderator opens the image. A resubmission changes the token.
    pending = db.execute(select(User, func.md5(User.id_image)).where(
        User.id_submitted_at > datetime.now(timezone.utc) - ID_WINDOW,
        User.id != moderator.id, User.id_review == "pending", User.id_image.is_not(None)))
    result = [dict(uid=m.id, name=m.full_name, institution=m.institution.name,
                   kind="id", revision=revision) for m, revision in pending]
    for listing in db.scalars(select(Listing).where(Listing.review_status == "pending", Listing.user_id != moderator.id)):
        result.append(dict(uid=listing.user_id, name=listing.user.full_name, kind="room", area=listing.locality,
                           photos=listing.photos, rent=listing.rent_per_person, description=listing.description,
                           revision=listing.updated_at.isoformat(), duplicates=duplicate_count(db, listing)))
    return result


@router.get("/reviews/{uid}/image")
def review_image(uid: UUID, revision: str, db: DB, moderator: Moderator):
    account = db.scalar(select(User).where(User.id == uid, User.id_submitted_at > datetime.now(timezone.utc) - ID_WINDOW,
                                          func.md5(User.id_image) == revision)
                        .with_for_update(read=True))
    if not account or moderator.id == uid or account.id_review != "pending" or not account.id_image:
        raise HTTPException(404, "Document unavailable")
    return private_bytes(account.id_image, "image/jpeg")


class Review(BaseModel):
    revision: str = Field(min_length=1, max_length=64)
    kind: Literal["room", "id"]
    decision: Literal["approved", "declined"]


@router.put("/reviews/{uid}")
def review(uid: UUID, body: Review, db: DB, moderator: Moderator):
    account = db.get(User, uid, with_for_update=True)
    if not account or moderator.id == uid:
        raise HTTPException(403, "Cannot review this account")
    if body.kind == "id" and account.id_review == "pending":
        if not account.id_submitted_at or account.id_submitted_at <= datetime.now(timezone.utc) - ID_WINDOW:
            raise HTTPException(409, "This submission has expired.")
        revision = db.scalar(select(func.md5(User.id_image)).where(User.id == uid))
        if revision != body.revision:
            raise HTTPException(409, "The document changed. Refresh the review queue.")
        account.id_review = body.decision
        account.id_submitted_at = account.id_image = None
    elif body.kind == "room":
        listing = db.scalar(select(Listing).where(Listing.user_id == uid).with_for_update())
        if not listing or listing.review_status != "pending" or listing.updated_at.isoformat() != body.revision:
            raise HTTPException(409, "The listing changed. Refresh the review queue.")
        listing.review_status = body.decision
    else:
        raise HTTPException(409, "This request is no longer pending.")
    db.commit()
    return {"reviewed": True}
