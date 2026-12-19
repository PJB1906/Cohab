"""No network or external credentials."""
import httpx
import pytest

from cohab.services import otp


@pytest.fixture
def configured(monkeypatch):
    monkeypatch.setattr(otp, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(otp, "BREVO_SENDER_EMAIL", "sender@example.org")
    monkeypatch.setattr(otp, "RESEND_API_KEY", "other")
    monkeypatch.setattr(otp, "SMTP_HOST", "example.org")
    monkeypatch.setattr(otp, "SMTP_USER", "test")
    monkeypatch.setattr(otp, "SMTP_PASSWORD", "test")
    monkeypatch.setattr(otp, "ALLOW_CONSOLE_OTP", True)


@pytest.mark.parametrize("missing", ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"])
def test_partial_config_fails_closed(configured, missing, monkeypatch):
    monkeypatch.setattr(otp, missing, "")
    assert isinstance(otp.get_otp_sender(), otp.UnconfiguredOTPSender)


@pytest.mark.parametrize("status,body", [
    (301, {}), (401, {}), (429, {}), (503, {}), (200, {}), (201, []),
    (201, {"messageId": " "}), (201, None), (0, None),
])
def test_rejected_or_ambiguous_response(configured, monkeypatch, caplog, status, body):
    calls = []
    private = "student@example.edu 012345 test-key"

    def post(url, **kwargs):
        calls.append(url)
        if not status:
            raise httpx.ReadTimeout(private)
        if body is None or status >= 300:
            return httpx.Response(status, text=private)
        return httpx.Response(status, json=body)

    monkeypatch.setattr(httpx, "post", post)
    with pytest.raises(otp.OTPDeliveryFailed) as error:
        otp.get_otp_sender().send("student@example.edu", "012345")
    assert calls == ["https://api.brevo.com/v3/smtp/email"]
    assert all(item not in str(error.value) + caplog.text for item in private.split())


@pytest.mark.parametrize("field,value", [
    ("BREVO_API_KEY", "invalid key"),
    ("BREVO_API_KEY", "invalid\nheader"),
    ("BREVO_SENDER_EMAIL", "invalid"),
    ("BREVO_SENDER_EMAIL", "sender@example.org,other@example.org"),
])
def test_invalid_configuration_disables_delivery(configured, monkeypatch, field, value):
    monkeypatch.setattr(otp, field, value)
    assert isinstance(otp.get_otp_sender(), otp.UnconfiguredOTPSender)


def test_render_environment_without_network(monkeypatch):
    import importlib
    from cohab.core import config

    # Load settings independently so other tests retain their original module.
    monkeypatch.setattr("dotenv.load_dotenv", lambda: False)
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.setenv("COHAB_ENV", "production")
    monkeypatch.setenv("COOKIE_SECURE", "False")
    monkeypatch.setenv("BREVO_API_KEY", " pilot-key ")
    monkeypatch.setenv("BREVO_SENDER_EMAIL", " sender@example.org ")
    spec = importlib.util.spec_from_file_location("pilot_settings", config.__file__)
    settings = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(settings)
    assert not settings.ALLOW_CONSOLE_OTP
    for name in ("BREVO_API_KEY", "BREVO_SENDER_EMAIL", "ALLOW_CONSOLE_OTP"):
        monkeypatch.setattr(otp, name, getattr(settings, name))
    assert otp.BREVO_API_KEY == "pilot-key"
    assert otp.BREVO_SENDER_EMAIL == "sender@example.org"
    assert isinstance(otp.get_otp_sender(), otp.BrevoOTPSender)
