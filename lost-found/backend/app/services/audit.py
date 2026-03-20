"""
Audit log service — writes every sensitive action to the DB.
"""
from typing import Optional
from sqlalchemy.orm import Session
from app.models.report import AuditLog


def log_action(
    db: Session,
    action: str,
    user_id: Optional[int] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    details: Optional[dict] = None,
    ip_address: Optional[str] = None,
):
    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
        ip_address=ip_address,
    )
    db.add(entry)
    db.commit()


# Action constants
class Actions:
    # Auth
    USER_REGISTERED = "user.registered"
    USER_LOGIN = "user.login"
    USER_VERIFIED_EMAIL = "user.verified_email"
    USER_DEACTIVATED = "user.deactivated"
    USER_ACTIVATED = "user.activated"

    # Role management
    ROLE_CHANGED = "role.changed"
    INVITE_CREATED = "invite.created"
    INVITE_USED = "invite.used"

    # Reports
    LOST_REPORT_CREATED = "lost_report.created"
    LOST_REPORT_DELETED = "lost_report.deleted"
    FOUND_REPORT_CREATED = "found_report.created"
    CUSTODY_TAKEN = "found_report.custody_taken"

    # Matches
    MATCH_CREATED = "match.created"
    MATCH_APPROVED = "match.approved"
    MATCH_REJECTED = "match.rejected"
    MATCH_RETURNED = "match.returned"

    # Claims
    CLAIM_SUBMITTED = "claim.submitted"
    CLAIM_APPROVED = "claim.approved"
    CLAIM_REJECTED = "claim.rejected"
