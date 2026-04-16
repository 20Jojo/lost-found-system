import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)


def _send_email(to: str, subject: str, html: str):
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        msg["To"] = to
        msg.attach(MIMEText(html, "html"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_USER:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.EMAIL_FROM, to, msg.as_string())
        logger.info(f"Email sent to {to}: {subject}")
    except Exception as e:
        logger.error(f"Failed to send email to {to}: {e}")


def send_verification_email(to: str, full_name: str, token: str):
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    html = f"""
    <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 32px;">
      <h2 style="color: #3366ff;">Verify your FindIt account</h2>
      <p>Hi {full_name},</p>
      <p>Click the button below to verify your email address and activate your account.</p>
      <a href="{verify_url}"
         style="display:inline-block; background:#3366ff; color:white; padding:12px 24px;
                border-radius:8px; text-decoration:none; font-weight:600; margin: 16px 0;">
        Verify Email
      </a>
      <p style="color:#64748b; font-size:12px;">
        This link expires in {settings.EMAIL_VERIFY_TOKEN_EXPIRE_HOURS} hours.<br>
        If you didn't create this account, ignore this email.
      </p>
      <p style="color:#64748b; font-size:12px;">Or copy this link: {verify_url}</p>
    </div>
    """
    _send_email(to, "Verify your FindIt account", html)


def send_invite_email(to: str, invited_by: str, role: str, token: str):
    invite_url = f"{settings.FRONTEND_URL}/register?invite={token}"
    role_label = role.replace("_", " ").title()
    html = f"""
    <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 32px;">
      <h2 style="color: #3366ff;">You've been invited to FindIt</h2>
      <p>{invited_by} has invited you to join as a <strong>{role_label}</strong>.</p>
      <a href="{invite_url}"
         style="display:inline-block; background:#3366ff; color:white; padding:12px 24px;
                border-radius:8px; text-decoration:none; font-weight:600; margin: 16px 0;">
        Accept Invitation
      </a>
      <p style="color:#64748b; font-size:12px;">
        This invite expires in {settings.INVITE_TOKEN_EXPIRE_HOURS} hours.
      </p>
      <p style="color:#64748b; font-size:12px;">Or copy: {invite_url}</p>
    </div>
    """
    _send_email(to, f"You're invited to FindIt as {role_label}", html)


def send_match_notification_email(to: str, full_name: str, match_id: int, score: float):
    match_url = f"{settings.FRONTEND_URL}/matches/{match_id}"
    html = f"""
    <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 32px;">
      <h2 style="color: #3366ff;">Potential match found!</h2>
      <p>Hi {full_name},</p>
      <p>The FindIt AI engine found a potential match for your lost device with a 
         <strong style="color:#10b981;">{round(score * 100)}% confidence score</strong>.</p>
      <a href="{match_url}"
         style="display:inline-block; background:#3366ff; color:white; padding:12px 24px;
                border-radius:8px; text-decoration:none; font-weight:600; margin: 16px 0;">
        View Match
      </a>
      <p style="color:#64748b; font-size:12px;">
        A security officer will verify the match before you can claim the device.
      </p>
    </div>
    """
    _send_email(to, "FindIt — Potential match found for your device", html)


def send_password_reset_email(to: str, full_name: str, token: str):
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    html = f"""
    <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 32px;">
      <h2 style="color: #3366ff;">Reset your password</h2>
      <p>Hi {full_name},</p>
      <p>We received a request to reset your FindIt password. Click the button below to set a new one.</p>
      <a href="{reset_url}"
         style="display:inline-block; background:#3366ff; color:white; padding:12px 24px;
                border-radius:8px; text-decoration:none; font-weight:600; margin: 16px 0;">
        Reset Password
      </a>
      <p style="color:#64748b; font-size:12px;">
        This link expires in 1 hour.<br>
        If you didn't request a password reset, you can safely ignore this email.
      </p>
      <p style="color:#64748b; font-size:12px;">Or copy this link: {reset_url}</p>
    </div>
    """
    _send_email(to, "FindIt — Reset your password", html)
