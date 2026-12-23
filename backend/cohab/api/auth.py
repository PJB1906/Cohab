"""POST /auth/register, /verify, /login, /logout — build plan §4 Phase 4.

Validate (Pydantic), call `AuthService`, serialise. The
session cookie is set here, not in the service — cookies are an HTTP concern.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete
from sqlalchemy.orm import Session

from cohab.api.deps import get_current_user, get_db
from cohab.api.schemas import (
    AccountUpdateRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RegisterRequest,
    RegisterResponse,
    ResendOTPRequest,
    UserOut,
    VerifyOTPRequest,
)
from cohab.core.config import COOKIE_SECURE, SESSION_COOKIE_NAME, SESSION_TTL_DAYS
from cohab.core.ratelimit import (
    client_key,
    login_per_account,
    login_per_account_client,
    login_per_client,
)
from cohab.core.security import create_session_token, decode_session
from cohab.models import RevokedSession, User
from cohab.services.auth import (
    POLICY_VERSION,
    AccountNotActive,
    AlreadyVerified,
    AuthService,
    BlankFullName,
    EmailAlreadyRegistered,
    InvalidCredentials,
    InvalidOTP,
    OTPExpired,
    ResendTooSoon,
    TooManyOTPAttempts,
    UnknownEmailDomain,
    UserNotFound,
    update_account,
)
from cohab.services.otp import OTPDeliveryFailed, get_otp_sender

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger("cohab.auth")


def _set_session_cookie(response: Response, user: User, *, persistent: bool = True) -> None:
    """`persistent=False` ("keep me logged in" unticked) omits max_age, so
    the browser drops the cookie when it closes (D-14.27)."""
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=create_session_token(user.id, user.session_version),
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_DAYS * 24 * 60 * 60 if persistent else None,
        path="/",
    )


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: Session = Depends(get_db)) -> RegisterResponse:
    if not (body.adult_confirmed and body.terms_accepted and body.privacy_acknowledged):
        raise HTTPException(422, "Confirm you are 18 or older, accept the terms and acknowledge the privacy notice. Update Cohab if these choices are missing.")
    if body.policy_version != POLICY_VERSION:
        raise HTTPException(422, "Refresh or update Cohab to review the current policies.")
    service = AuthService(db, get_otp_sender())
    try:
        user = service.register(
            accepted_version=body.policy_version,
            email=body.email,
            password=body.password,
            full_name=body.full_name,
            gender=body.gender,
            seeker_type=body.seeker_type,
            course=body.course,
            phone_number=body.phone_number,
        )
    except UnknownEmailDomain:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "email domain is not a registered institution")
    except EmailAlreadyRegistered:
        raise HTTPException(status.HTTP_409_CONFLICT, "this email is already registered")
    except OTPDeliveryFailed:
        logger.error("Verification email delivery failed")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "couldn't send the verification email — try again shortly")
    return RegisterResponse(user_id=user.id)


@router.post("/resend-otp", response_model=RegisterResponse)
def resend_otp(body: ResendOTPRequest, db: Session = Depends(get_db)) -> RegisterResponse:
    service = AuthService(db, get_otp_sender())
    try:
        user = service.resend_otp(email=body.email)
    except UserNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "no account found for this email")
    except AlreadyVerified:
        raise HTTPException(status.HTTP_409_CONFLICT, "this account is already verified — log in instead")
    except ResendTooSoon as exc:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"wait a moment before requesting another code ({exc})")
    except OTPDeliveryFailed:
        logger.error("Verification email delivery failed")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "couldn't send the verification email — try again shortly")
    return RegisterResponse(user_id=user.id)


@router.post("/verify", response_model=UserOut)
def verify(body: VerifyOTPRequest, response: Response, db: Session = Depends(get_db)) -> User:
    service = AuthService(db, get_otp_sender())
    try:
        user = service.verify_otp(user_id=body.user_id, code=body.code)
    except TooManyOTPAttempts:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "too many incorrect attempts")
    except OTPExpired:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "code has expired")
    except InvalidOTP:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "incorrect code")
    _set_session_cookie(response, user)
    return user


@router.post("/login", response_model=UserOut)
def login(
    body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)
) -> User:
    client = client_key(request)
    account = str(body.email).strip().lower()
    pair = f"{client}|{account}"
    # Each attempt is counted before the password check, so parallel guesses count too.
    if not (
        login_per_account_client.hit(pair)
        and login_per_account.hit(account)
        and login_per_client.hit(client)
    ):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many failed attempts. Try again in 15 minutes or reset your password.",
        )
    service = AuthService(db, get_otp_sender())
    try:
        user = service.login(email=body.email, password=body.password)
    except InvalidCredentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "incorrect email or password")
    except AccountNotActive:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "account is not active")
    login_per_account_client.forget(pair)
    login_per_account.forget(account)
    login_per_client.undo(client)
    _set_session_cookie(response, user, persistent=body.remember)
    return user


@router.post("/password-reset/request", status_code=status.HTTP_202_ACCEPTED)
def password_reset_request(body: PasswordResetRequest, db: Session = Depends(get_db)) -> dict[str, bool]:
    """Always 202 for a well-formed email, whether or not it has an
    account, so the response never reveals who is registered."""
    service = AuthService(db, get_otp_sender())
    try:
        service.request_password_reset(email=body.email)
    except ResendTooSoon as exc:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"wait a moment before requesting another code ({exc})")
    except OTPDeliveryFailed:
        logger.error("Password reset email delivery failed")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "couldn't send the email — try again shortly")
    return {"sent": True}


@router.post("/password-reset/confirm", response_model=UserOut)
def password_reset_confirm(body: PasswordResetConfirm, response: Response, db: Session = Depends(get_db)) -> User:
    service = AuthService(db, get_otp_sender())
    try:
        user = service.reset_password(email=body.email, code=body.code, new_password=body.new_password)
    except TooManyOTPAttempts:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "too many incorrect attempts — request a new code")
    except OTPExpired:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "that code has expired — request a new one")
    except InvalidOTP:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "incorrect code")
    except AccountNotActive:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "account is not active")
    login_per_account.forget(user.email)
    _set_session_cookie(response, user, persistent=body.remember)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def logout(
    request: Request,
    response: Response,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    claims = decode_session(request.cookies.get(SESSION_COOKIE_NAME, ""))
    if claims and claims.sid:
        # Only this session ends; the same member stays signed in elsewhere.
        db.execute(delete(RevokedSession).where(RevokedSession.expires_at < datetime.now(timezone.utc)))
        db.merge(RevokedSession(sid=claims.sid, expires_at=claims.expires_at))
    elif claims:
        # An older cookie has no session id, so the only way to end it is to end all.
        _user.session_version += 1
    _user.push_token = None
    db.commit()
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(
    body: AccountUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    """Edit your own account details (docs/DECISIONS.md D-13.9).

    PATCH rather than PUT: the body carries only the fields being changed,
    and omitting one must leave it untouched rather than blanking it.
    """
    try:
        return update_account(
            db,
            user,
            full_name=body.full_name,
            course=body.course,
            phone_number=body.phone_number,
        )
    except BlankFullName:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "full name cannot be blank")
