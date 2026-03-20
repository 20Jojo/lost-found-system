from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime, date

from app.db.session import get_db
from app.models.user import User
from app.models.report import LostReport, FoundReport, Match, MatchStatus, ReportStatus, AuditLog
from app.schemas.user import UserOut
from app.schemas.report import DashboardStats
from app.core.security import get_current_user
from app.core.permissions import require_permission
from app.services.audit import log_action, Actions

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
    current_user: User = Depends(require_permission("manage_users"))
):
    return db.query(User).offset(skip).limit(limit).all()


@router.patch("/users/{user_id}/toggle-active", response_model=UserOut)
def toggle_user_active(
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("manage_users"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    db.commit()
    db.refresh(user)

    action = Actions.USER_ACTIVATED if user.is_active else Actions.USER_DEACTIVATED
    log_action(db, action, user_id=current_user.id,
               entity_type="user", entity_id=user_id,
               ip_address=request.client.host)

    return user


@router.patch("/users/{user_id}/role")
def change_user_role(
    user_id: int,
    role: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("change_roles"))
):
    from app.models.user import UserRole
    if role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    old_role = user.role
    user.role = role
    db.commit()

    log_action(db, Actions.ROLE_CHANGED, user_id=current_user.id,
               entity_type="user", entity_id=user_id,
               details={"old_role": old_role, "new_role": role},
               ip_address=request.client.host)

    return {"message": f"Role updated to {role}"}


@router.get("/audit-logs")
def get_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    action: str = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("view_audit_logs"))
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    logs = query.order_by(AuditLog.created_at.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id": log.id,
            "action": log.action,
            "user_id": log.user_id,
            "user_name": log.user.full_name if log.user else None,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "details": log.details,
            "ip_address": log.ip_address,
            "created_at": log.created_at,
        }
        for log in logs
    ]


@router.get("/reranker/status")
def get_reranker_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("view_system_stats"))
):
    """Get current status of the adaptive reranker."""
    from app.services.reranker import get_reranker_status
    return get_reranker_status(db)


@router.post("/reranker/train")
def trigger_retraining(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("view_system_stats"))
):
    """Manually trigger reranker retraining."""
    from app.services.reranker import train_from_outcomes
    return train_from_outcomes(db)
