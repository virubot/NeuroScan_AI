from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.database.session import get_db
from app.models.audit import AuditLog
from app.models.scan import MriScan
from app.models.user import User
from app.services.inference_service import get_model_status

router = APIRouter(prefix="/admin", tags=["admin-maintenance"])


@router.get("/system-status")
def get_system_maintenance_status(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Restricted technical maintenance metrics only (no patient/user clinical records exposed)."""
    return {
        "total_accounts": db.query(User).count(),
        "total_scans_stored": db.query(MriScan).count(),
        "audit_events_count": db.query(AuditLog).count(),
        "model_status": get_model_status(),
    }
