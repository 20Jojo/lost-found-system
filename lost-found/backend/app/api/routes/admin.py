from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime, date

from app.db.session import get_db
from app.models.user import User
from app.models.report import LostReport, FoundReport, Match, MatchStatus, ReportStatus
from app.schemas.user import UserOut
from app.schemas.report import DashboardStats
from app.core.security import get_current_user, require_role

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_lost = db.query(LostReport).count()
    total_found = db.query(FoundReport).count()
    total_matches = db.query(Match).count()
    pending_matches = db.query(Match).filter(Match.status == MatchStatus.pending).count()

    today = date.today()
    resolved_today = db.query(Match).filter(
        Match.status == MatchStatus.returned,
        func.date(Match.returned_at) == today
    ).count()

    # Recovery rate = resolved / total lost
    resolved_total = db.query(Match).filter(Match.status == MatchStatus.returned).count()
    recovery_rate = (resolved_total / total_lost * 100) if total_lost > 0 else 0.0

    return DashboardStats(
        total_lost=total_lost,
        total_found=total_found,
        total_matches=total_matches,
        pending_matches=pending_matches,
        resolved_today=resolved_today,
        recovery_rate=round(recovery_rate, 1)
    )


@router.get("/users", response_model=List[UserOut])
def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin"))
):
    return db.query(User).offset(skip).limit(limit).all()


@router.patch("/users/{user_id}/toggle-active", response_model=UserOut)
def toggle_user_active(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}/role")
def change_user_role(
    user_id: int,
    role: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin"))
):
    from app.models.user import UserRole
    if role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = role
    db.commit()
    return {"message": f"Role updated to {role}"}
