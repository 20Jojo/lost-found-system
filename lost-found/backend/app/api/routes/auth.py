import secrets
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from jose import JWTError, jwt

from app.db.session import get_db
from app.models.user import User, UserRole, InviteToken
from app.schemas.user import UserCreate, UserOut, Token, LoginRequest, TokenRefresh
from app.core.security import (
    verify_password, get_password_hash,
    create_access_token, create_refresh_token,
    get_current_user
)
from app.core.config import settings
from app.core.permissions import require_permission, get_user_permissions
from app.core.rate_limit import limit_login, limit_register, limit_invite
from app.services.email import send_verification_email, send_invite_email, send_password_reset_email
from app.services.audit import log_action, Actions
from pydantic import BaseModel, EmailStr

router = APIRouter(prefix="/auth", tags=["Authentication"])


# ── Timezone-safe datetime helpers ──────────────────────────────
def _now() -> datetime:
    """Timezone-naive UTC now."""
    return datetime.utcnow()


def _naive(dt: datetime) -> datetime:
    """Strip timezone info from a DB datetime for safe comparison."""
    if dt is None:
        return datetime.utcnow()
    return dt.replace(tzinfo=None)


# ── Domain + role helpers ────────────────────────────────────────
def _validate_domain(email: str) -> str:
    domain = email.split("@")[-1].lower()
    if domain not in settings.allowed_domains:
        raise HTTPException(
            status_code=400,
            detail=f"Email domain not allowed. Must be one of: {', '.join(settings.allowed_domains)}"
        )
    return domain


def _derive_role(invite_role: str = None) -> UserRole:
    """
    Role is ONLY ever set by an admin invite token.
    Public registration always creates a student — no exceptions.
    Admin role can never be assigned through registration, only via seed.
    """
    if invite_role:
        # Admin role cannot be assigned via invite either — only via seed script
        if invite_role == UserRole.admin.value:
            raise HTTPException(
                status_code=403,
                detail="Admin role cannot be assigned through registration."
            )
        return UserRole(invite_role)
    # Default: always student, regardless of email domain
    return UserRole.student


# ── Register ─────────────────────────────────────────────────────
@router.post("/register", response_model=UserOut, status_code=201)
def register(user_data: UserCreate, request: Request, db: Session = Depends(get_db)):
    limit_register(request)

    domain = _validate_domain(user_data.email)

    # ── Invite token handling ────────────────────────────────────
    invite = None
    if user_data.invite_token:
        invite = db.query(InviteToken).filter(
            InviteToken.token == user_data.invite_token,
            InviteToken.is_used == False,
            InviteToken.email == user_data.email.lower(),
        ).first()
        if not invite or _naive(invite.expires_at) < _now():
            raise HTTPException(status_code=400, detail="Invalid or expired invite token")
    else:
        # No invite token — block staff and university domains from self-registering
        # They must go through admin invite flow
        if "staff" in domain or "university" in domain:
            raise HTTPException(
                status_code=403,
                detail="Staff and university accounts must be registered via an administrator invite link."
            )

    if db.query(User).filter(User.email == user_data.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if user_data.student_id:
        if db.query(User).filter(User.student_id == user_data.student_id).first():
            raise HTTPException(status_code=400, detail="Student ID already registered")

    # Role is always student unless an invite explicitly sets it
    role = _derive_role(invite.role.value if invite else None)

    verification_token = secrets.token_urlsafe(32)
    token_expires = _now() + timedelta(hours=settings.EMAIL_VERIFY_TOKEN_EXPIRE_HOURS)

    user = User(
        full_name=user_data.full_name,
        email=user_data.email.lower(),
        student_id=user_data.student_id,
        phone=user_data.phone,
        hashed_password=get_password_hash(user_data.password),
        role=role,
        is_verified=False,
        verification_token=verification_token,
        verification_token_expires=token_expires,
    )
    db.add(user)
    db.flush()

    if invite:
        invite.is_used = True
        invite.used_at = _now()

    db.commit()
    db.refresh(user)

    send_verification_email(user.email, user.full_name, verification_token)

    log_action(db, Actions.USER_REGISTERED, user_id=user.id,
               entity_type="user", entity_id=user.id,
               details={"email": user.email, "role": role.value},
               ip_address=request.client.host)

    return user


# ── Email verification ────────────────────────────────────────────
@router.get("/verify-email")
def verify_email(token: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid verification token")
    if _naive(user.verification_token_expires) < _now():
        raise HTTPException(status_code=400, detail="Verification token expired")

    user.is_verified = True
    user.verification_token = None
    user.verification_token_expires = None
    db.commit()

    log_action(db, Actions.USER_VERIFIED_EMAIL, user_id=user.id,
               entity_type="user", entity_id=user.id)

    return {"message": "Email verified successfully. You can now log in."}


@router.post("/resend-verification")
def resend_verification(email: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email.lower()).first()
    if not user or user.is_verified:
        return {"message": "If that email exists and is unverified, a new link has been sent."}

    token = secrets.token_urlsafe(32)
    user.verification_token = token
    user.verification_token_expires = _now() + timedelta(hours=settings.EMAIL_VERIFY_TOKEN_EXPIRE_HOURS)
    db.commit()

    send_verification_email(user.email, user.full_name, token)
    return {"message": "Verification email sent."}


# ── Login ─────────────────────────────────────────────────────────
@router.post("/login", response_model=Token)
def login(login_data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    limit_login(request)
    user = db.query(User).filter(User.email == login_data.email.lower()).first()
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Account deactivated")
    if not user.is_verified:
        raise HTTPException(status_code=400,
                            detail="Email not verified. Check your inbox or request a new verification link.")

    log_action(db, Actions.USER_LOGIN, user_id=user.id,
               entity_type="user", entity_id=user.id,
               ip_address=request.client.host)

    return Token(
        access_token=create_access_token({"sub": str(user.id)}),
        refresh_token=create_refresh_token({"sub": str(user.id)}),
        user=user
    )


@router.post("/refresh", response_model=Token)
def refresh_token(token_data: TokenRefresh, db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token_data.refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        if not user_id or payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return Token(
        access_token=create_access_token({"sub": str(user.id)}),
        refresh_token=create_refresh_token({"sub": str(user.id)}),
        user=user
    )


# ── Me ────────────────────────────────────────────────────────────
@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/me/permissions")
def get_my_permissions(current_user: User = Depends(get_current_user)):
    return {"role": current_user.role, "permissions": get_user_permissions(current_user)}


# ── Invite system ─────────────────────────────────────────────────
class InviteCreate(BaseModel):
    email: EmailStr
    role: str


@router.post("/invite", status_code=201)
def create_invite(
    invite_data: InviteCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("create_invite"))
):
    limit_invite(request, current_user.id)

    if invite_data.role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    if invite_data.role == UserRole.admin.value:
        raise HTTPException(status_code=403, detail="Admin role cannot be assigned via invite. It is configured at system setup only.")

    domain = invite_data.email.split("@")[-1].lower()
    if domain not in settings.allowed_domains:
        raise HTTPException(status_code=400, detail="Email domain not allowed")

    if db.query(User).filter(User.email == invite_data.email.lower()).first():
        raise HTTPException(status_code=400, detail="User already registered")

    token = secrets.token_urlsafe(32)
    invite = InviteToken(
        token=token,
        email=invite_data.email.lower(),
        role=UserRole(invite_data.role),
        created_by_id=current_user.id,
        expires_at=_now() + timedelta(hours=settings.INVITE_TOKEN_EXPIRE_HOURS),
    )
    db.add(invite)
    db.commit()

    send_invite_email(invite_data.email, current_user.full_name, invite_data.role, token)

    log_action(db, Actions.INVITE_CREATED, user_id=current_user.id,
               details={"invited_email": invite_data.email, "role": invite_data.role},
               ip_address=request.client.host)

    return {"message": f"Invite sent to {invite_data.email}", "token": token}


@router.get("/invite/validate")
def validate_invite(token: str, db: Session = Depends(get_db)):
    invite = db.query(InviteToken).filter(
        InviteToken.token == token,
        InviteToken.is_used == False,
    ).first()
    if not invite or _naive(invite.expires_at) < _now():
        raise HTTPException(status_code=400, detail="Invalid or expired invite")
    return {"email": invite.email, "role": invite.role, "valid": True}


# ── Password Reset ────────────────────────────────────────────────
class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
def forgot_password(data: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    from app.core.rate_limit import check_rate_limit, get_ip
    check_rate_limit(f"forgot:{get_ip(request)}", 3, request)

    user = db.query(User).filter(User.email == data.email.lower()).first()

    if not user or not user.is_active:
        return {"message": "If that email exists, a reset link has been sent."}

    token = secrets.token_urlsafe(32)
    user.reset_token = token
    user.reset_token_expires = _now() + timedelta(hours=1)
    db.commit()

    send_password_reset_email(user.email, user.full_name, token)

    return {"message": "If that email exists, a reset link has been sent."}


@router.get("/reset-password/validate")
def validate_reset_token(token: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == token).first()
    if not user or not user.reset_token_expires:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    if _naive(user.reset_token_expires) < _now():
        raise HTTPException(status_code=400, detail="Reset token has expired")
    return {"valid": True, "email": user.email}


@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == data.token).first()
    if not user or not user.reset_token_expires:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    if _naive(user.reset_token_expires) < _now():
        raise HTTPException(status_code=400, detail="Reset token has expired")
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    user.hashed_password = get_password_hash(data.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()

    log_action(db, "user.password_reset", user_id=user.id,
               entity_type="user", entity_id=user.id)

    return {"message": "Password reset successfully. You can now log in."}
