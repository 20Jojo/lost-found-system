"""
Permission-based RBAC system.
Roles have sets of permissions; checks are done per-action not per-role.
"""

from fastapi import Depends, HTTPException, status
from app.models.user import User, UserRole
from app.core.security import get_current_user

# Permission definitions
PERMISSIONS = {
    UserRole.student: {
        "report_lost",
        "report_found",
        "view_own_reports",
        "submit_claim",
        "view_matches_own",
    },
    UserRole.security_officer: {
        "report_lost",
        "report_found",
        "view_own_reports",
        "submit_claim",
        "view_matches_own",
        "view_all_reports",
        "view_all_matches",
        "verify_found_device",
        "take_custody",
        "review_match",
        "confirm_return",
        "view_audit_logs",
    },
    UserRole.admin: {
        # All permissions
        "report_lost",
        "report_found",
        "view_own_reports",
        "submit_claim",
        "view_matches_own",
        "view_all_reports",
        "view_all_matches",
        "verify_found_device",
        "take_custody",
        "review_match",
        "confirm_return",
        "view_audit_logs",
        "manage_users",
        "change_roles",
        "create_invite",
        "view_system_stats",
        "delete_reports",
    },
}


def has_permission(user: User, permission: str) -> bool:
    return permission in PERMISSIONS.get(user.role, set())


def require_permission(permission: str):
    async def checker(current_user: User = Depends(get_current_user)) -> User:
        if not has_permission(current_user, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied: '{permission}' required"
            )
        return current_user
    return checker


def get_user_permissions(user: User) -> list:
    return sorted(list(PERMISSIONS.get(user.role, set())))
