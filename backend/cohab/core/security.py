"""Password hashing, session tokens and OTP hashing — Phase 4.

Two different hashing primitives, deliberately: `bcrypt` (slow, salted) for
passwords, which are long-lived credentials worth defending against an
offline dictionary attack on a stolen hash; HMAC-SHA256 for OTPs, which are
6-digit, single-use and expire in minutes — `OTP_MAX_ATTEMPTS` is the actual
defence against guessing, not hash cost.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from cohab.core.config import OTP_LENGTH, SECRET_KEY, SESSION_TTL_DAYS

JWT_ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_session_token(user_id: uuid.UUID, version: int = 0) -> str:
    payload = {
        "sub": str(user_id),
        "sid": secrets.token_hex(16),
        "ver": version,
        "exp": datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=JWT_ALGORITHM)


@dataclass(frozen=True)
class SessionClaims:
    user_id: uuid.UUID
    sid: str | None  # None for cookies issued before sessions were revocable
    version: int
    expires_at: datetime


def decode_session(token: str) -> SessionClaims | None:
    """None for any invalid/expired/malformed token — the caller (an
    authentication dependency) turns that into a 401, not an exception."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[JWT_ALGORITHM])
        return SessionClaims(
            user_id=uuid.UUID(payload["sub"]),
            sid=payload.get("sid"),
            version=int(payload.get("ver", 0)),
            expires_at=datetime.fromtimestamp(payload["exp"], tz=timezone.utc),
        )
    except (jwt.InvalidTokenError, KeyError, ValueError, TypeError):
        return None


def decode_session_token(token: str) -> uuid.UUID | None:
    claims = decode_session(token)
    return claims.user_id if claims else None


def generate_otp() -> str:
    return "".join(secrets.choice("0123456789") for _ in range(OTP_LENGTH))


def hash_otp(code: str) -> str:
    return hmac.new(SECRET_KEY.encode("utf-8"), code.encode("utf-8"), hashlib.sha256).hexdigest()


def verify_otp_hash(code: str, otp_hash: str) -> bool:
    return hmac.compare_digest(hash_otp(code), otp_hash)
