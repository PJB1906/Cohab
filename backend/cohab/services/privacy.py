"""Self-service requests and bounded retention. Never erase an account here."""
import logging
import re
from datetime import datetime, timedelta, timezone

import anyio
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from cohab.core.security import verify_password
from cohab.db import SessionLocal
from cohab.models import Listing, User, VerificationRecord
from cohab.services.storage import ImageStorage, get_image_storage

ID_WINDOW = timedelta(days=7)
# Allow two scheduled runs before the hard review deadline.
PURGE_AFTER = ID_WINDOW - timedelta(hours=2)


def request_closure(db: Session, user: User, password: str) -> bool:
    # Re-read the authenticated account under lock in case of a concurrent reset.
    account = db.scalar(select(User).where(User.id == user.id).with_for_update()
                        .execution_options(populate_existing=True))
    if not account or account.account_status != "active" or account.verification_status != "verified":
        return False
    if len(password.encode()) > 72 or not verify_password(password, account.password_hash):
        return False
    if account.deletion_requested_at is None:
        account.deletion_requested_at = datetime.now(timezone.utc)
    db.commit()
    return True


def cleanup(db: Session, now: datetime) -> tuple[int, int]:
    # No trustworthy age exists on pre-migration submissions. Expire those
    # immediately instead of extending review access for another week.
    images = db.execute(update(User).where(
        User.id_review == "pending",
        or_(User.id_submitted_at.is_(None), User.id_submitted_at <= now - PURGE_AFTER),
    ).values(id_image=None, id_review=None, id_submitted_at=None)
        .execution_options(synchronize_session=False))
    codes = db.execute(update(VerificationRecord).where(
        VerificationRecord.otp_hash.is_not(None),
        or_(VerificationRecord.otp_expires_at.is_(None), VerificationRecord.otp_expires_at <= now),
    ).values(otp_hash=None).execution_options(synchronize_session=False))
    db.commit()
    return images.rowcount, codes.rowcount


def remove_retired_photo(db: Session, storage: ImageStorage, url: str, *, apply: bool = False) -> bool:
    """Operator only, after ownership, unlinking and legal hold checks."""
    if not re.fullmatch(r"/media/[0-9a-f]{32}\.(jpg|png|webp)", url):
        raise ValueError("Expected a generated photo path")
    if db.scalar(select(User.id).where(User.avatar_url == url).limit(1)):
        return False
    if db.scalar(select(Listing.id).where(Listing.photos.contains([url])).limit(1)):
        return False
    if apply:
        storage.delete(url.removeprefix("/media/"))
    return True


def run_cleanup() -> tuple[int, int]:
    with SessionLocal() as db:
        return cleanup(db, datetime.now(timezone.utc))


async def maintain_privacy() -> None:
    """Production catch-up on wake and while running. Also schedule independently."""
    while True:
        try:
            await anyio.to_thread.run_sync(run_cleanup)
        except Exception:
            logging.getLogger("cohab.privacy").error("Retention sweep failed")
        await anyio.sleep(3600)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--retired-photo", help="Verified, unlinked media path. Dry-run unless --apply.")
    args = parser.parse_args()
    if args.retired_photo:
        with SessionLocal() as db:
            if not remove_retired_photo(db, get_image_storage(), args.retired_photo, apply=args.apply):
                raise SystemExit("Still referenced")
            print("Removed" if args.apply else "Unreferenced. Check ownership, drafts and holds before removal.")
    elif args.apply:
        images, codes = run_cleanup()
        print(f"Cleared {images} pending IDs and {codes} expired hashes")
    else:
        with SessionLocal() as db:
            requests = select(User.id, User.deletion_requested_at).where(
                User.deletion_requested_at.is_not(None)).order_by(User.deletion_requested_at)
            for uid, requested in db.execute(requests):
                print(requested.isoformat(), uid)
