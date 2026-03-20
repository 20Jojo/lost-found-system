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
from app.services.email import send_verification_email, send_invite_email
from app.services.audit import log_action, Actions
from pydantic import BaseModel, EmailStr

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _now():
    """Timezone-naive UTC now for consistent comparisons."""
    return datetime.utcnow()


def _naive(dt):
    """Strip timezone info from a datetime for comparison."""
    if dt is None:
        return None
    return dt.replace(tzinfo=None)


def _validate_domain(email: str):
    domain = email.split("@")[-1].lower()
    if domain not in settings.allowed_domains:
        raise HTTPException(
            status_code=400,
            detail=f"Email domain not allowed. Must be one of: {', '.join(settings.allowed_domains)}"
        )
    return domain


def _derive_role(domain: str, invite_role: str = None) -> UserRole:
    if invite_role:
        return UserRole(invite_role)
    if "student" in domain:
        return UserRole.student
    if "staff" in domain:
        return UserRole.security_officer
    return UserRole.student


@router.post("/register", response_model=UserOut, status_code=201)
def register(user_data: UserCreate, request: Request, db: Session = Depends(get_db)):
    domain = _validate_domain(user_data.email)

    invite = None
    if user_data.invite_token:
        invite = db.query(InviteToken).filter(
            InviteToken.token == user_data.invite_token,
            InviteToken.is_used == False,
            InviteToken.email == user_data.email.lower(),
        ).first()
        if not invite or _naive(invite.expires_at) < _now():
            raise HTTPException(status_code=400, detail="Invalid or expired invite token")

    if db.query(User).filter(User.email == user_data.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if user_data.student_id:
        if db.query(User).filter(User.student_id == user_data.student_id).first():
            raise HTTPException(status_code=400, detail="Student ID already registered")

    role = _derive_role(domain, invite.role.value if invite else None)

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


@router.post("/login", response_model=Token)
def login(login_data: LoginRequest, request: Request, db: Session = Depends(get_db)):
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


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/me/permissions")
def get_my_permissions(current_user: User = Depends(get_current_user)):
    return {"role": current_user.role, "permissions": get_user_permissions(current_user)}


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
    if invite_data.role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    if invite_data.role == "admin" and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Only admins can invite other admins")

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