import uuid
from sqlalchemy.orm import Session
from app.models.audit import AuditLog, UserActivity


def record_activity(
    db: Session,
    user_id: uuid.UUID,
    activity_type: str,
    resource_type: str,
    resource_id: str | None,
    summary: str,
) -> UserActivity:
    item = UserActivity(
        user_id=user_id,
        activity_type=activity_type,
        resource_type=resource_type,
        resource_id=resource_id,
        summary=summary,
    )
    db.add(item)
    return item


def record_audit(
    db: Session,
    action: str,
    user_id: uuid.UUID | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    ip_address: str | None = None,
    status_code: int | None = None,
    details: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        ip_address=ip_address,
        status_code=status_code,
        details=details,
    )
    db.add(entry)
    return entry
