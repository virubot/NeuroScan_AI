from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.audit import UserActivity
from app.models.user import User
from app.schemas.dashboard import ActivityItemOut, DashboardSummaryOut
from app.services.dashboard_service import build_personal_dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return build_personal_dashboard(db, current_user)


@router.get("/activity", response_model=list[ActivityItemOut])
def get_recent_activity(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(UserActivity)
        .filter(UserActivity.user_id == current_user.id)
        .order_by(UserActivity.created_at.desc())
        .limit(min(limit, 100))
        .all()
    )
    return [
        ActivityItemOut(
            id=str(a.id),
            activity_type=a.activity_type,
            resource_type=a.resource_type,
            resource_id=a.resource_id,
            summary=a.summary,
            created_at=a.created_at,
        )
        for a in items
    ]
