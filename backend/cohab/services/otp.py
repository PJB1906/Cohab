"""OTP delivery via Brevo, SMTP, Resend or the local development log."""

from __future__ import annotations

import logging
import smtplib
from email.mime.text import MIMEText
from typing import Protocol, runtime_checkable

import httpx
from email_validator import EmailNotValidError, validate_email

from cohab.core.config import (
    ALLOW_CONSOLE_OTP,
    BREVO_API_KEY,
    BREVO_SENDER_EMAIL,
    OTP_SENDER_EMAIL,
    OTP_TTL_MINUTES,
    RESEND_API_KEY,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USER,
)

logger = logging.getLogger("cohab.otp")

RESEND_API_URL = "https://api.resend.com/emails"


@runtime_checkable
class OTPSender(Protocol):
    def send(self, email: str, code: str) -> None: ...


class ConsoleOTPSender:
    """Log the verification code for local development without a mail provider."""

    def send(self, email: str, code: str) -> None:
        if not ALLOW_CONSOLE_OTP:
            raise OTPDeliveryFailed("No email provider configured")
        logger.info("OTP for %s: %s", email, code)


class OTPDeliveryFailed(Exception):
    """Raised when the email provider rejects or fails to deliver the email —
    kept distinct from `InvalidOTP`/`OTPExpired` etc. (services/auth.py) so
    callers can tell "we couldn't send it" from "the user got it wrong"."""


def brevo_configured() -> bool:
    """Check local syntax only. Never look up sender DNS or contact Brevo."""
    if not BREVO_API_KEY or not BREVO_API_KEY.isascii() or not BREVO_API_KEY.isprintable():
        return False
    if " " in BREVO_API_KEY or not BREVO_SENDER_EMAIL:
        return False
    try:
        validate_email(BREVO_SENDER_EMAIL, check_deliverability=False)
    except EmailNotValidError:
        return False
    return True


class BrevoOTPSender:
    """Submit one transactional message. Acceptance cannot confirm inbox delivery."""

    def __init__(self, api_key: str, from_email: str) -> None:
        self._api_key = api_key
        self._from_email = from_email

    def send(self, email: str, code: str) -> None:
        try:
            response = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": self._api_key},
                json={
                    "sender": {"name": "Cohab", "email": self._from_email},
                    "to": [{"email": email}],
                    "subject": "Your Cohab verification code",
                    "textContent": (
                        f"Your Cohab verification code is {code}. "
                        f"It expires in {OTP_TTL_MINUTES} minutes. Do not share this code."
                    ),
                },
                timeout=10.0,
                follow_redirects=False,
                trust_env=False,
            )
            if response.status_code != 201:
                logger.warning("Brevo OTP submission rejected (HTTP %d)", response.status_code)
                raise OTPDeliveryFailed(f"Brevo returned HTTP {response.status_code}")
            body = response.json()
        except (httpx.HTTPError, ValueError):
            logger.warning("Brevo OTP transport or response error")
            raise OTPDeliveryFailed("Brevo request failed") from None
        message_id = body.get("messageId") if isinstance(body, dict) else None
        if not isinstance(message_id, str) or not message_id.strip():
            logger.warning("Brevo OTP acceptance unconfirmed")
            raise OTPDeliveryFailed("Missing Brevo message ID")


class ResendOTPSender:
    """Sends the code as a real email via the Resend API
    (https://resend.com/docs/api-reference/emails/send-email). Never logs the
    code or the recipient address.

    `from_email` defaults to Resend's own shared sandbox address
    (`onboarding@resend.dev`), not the developer's personal address, per the
    user's explicit requirement. That sandbox address only delivers to the
    email the Resend account itself was signed up with until a real sending
    domain is verified in the Resend dashboard — a real pilot (many distinct
    student recipients) needs that domain verification done first; this
    class has no way to detect or work around that limit itself, it will
    just get an API error for any other recipient in the meantime.
    """

    def __init__(self, api_key: str, from_email: str) -> None:
        self._api_key = api_key
        self._from_email = from_email

    def send(self, email: str, code: str) -> None:
        try:
            response = httpx.post(
                RESEND_API_URL,
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={
                    "from": self._from_email,
                    "to": [email],
                    "subject": "Your Cohab verification code",
                    "html": f"<p>Your Cohab verification code is <strong>{code}</strong>. "
                    f"It expires in {OTP_TTL_MINUTES} minutes.</p>",
                },
                timeout=10.0,
            )
        except (httpx.HTTPError, ValueError):
            raise OTPDeliveryFailed("Resend request failed") from None
        if not response.is_success:
            raise OTPDeliveryFailed(f"Resend returned HTTP {response.status_code}")


class SMTPOTPSender:
    """Plain SMTP via `smtplib` (stdlib, no domain/DNS verification needed —
    unlike Resend without a verified domain, this delivers to any recipient).
    Meant for a throwaway mailbox (e.g. a fresh Gmail account + app
    password), not the developer's personal address, same requirement as
    `ResendOTPSender`."""

    def __init__(self, host: str, port: int, user: str, password: str, from_email: str) -> None:
        self._host = host
        self._port = port
        self._user = user
        self._password = password
        self._from_email = from_email

    def send(self, email: str, code: str) -> None:
        msg = MIMEText(f"Your Cohab verification code is {code}. It expires in {OTP_TTL_MINUTES} minutes.")
        msg["Subject"] = "Your Cohab verification code"
        msg["From"] = self._from_email
        msg["To"] = email
        try:
            with smtplib.SMTP(self._host, self._port, timeout=10) as server:
                server.starttls()
                server.login(self._user, self._password)
                server.sendmail(self._from_email, [email], msg.as_string())
        except (smtplib.SMTPException, OSError, ValueError):
            raise OTPDeliveryFailed("SMTP delivery failed") from None


def get_otp_sender() -> OTPSender:
    """Pick one provider. Never retry a failed delivery through another provider."""
    if BREVO_API_KEY or BREVO_SENDER_EMAIL:
        if not brevo_configured():
            return UnconfiguredOTPSender()
        return BrevoOTPSender(BREVO_API_KEY, BREVO_SENDER_EMAIL)
    if SMTP_HOST and SMTP_USER and SMTP_PASSWORD:
        return SMTPOTPSender(
            host=SMTP_HOST, port=SMTP_PORT, user=SMTP_USER, password=SMTP_PASSWORD, from_email=OTP_SENDER_EMAIL
        )
    if RESEND_API_KEY:
        return ResendOTPSender(api_key=RESEND_API_KEY, from_email=OTP_SENDER_EMAIL)
    if ALLOW_CONSOLE_OTP:
        return ConsoleOTPSender()
    return UnconfiguredOTPSender()


class UnconfiguredOTPSender:
    """Fail only operations that need mail. Login and verification remain usable."""

    def send(self, email: str, code: str) -> None:
        raise OTPDeliveryFailed("No email provider configured")
