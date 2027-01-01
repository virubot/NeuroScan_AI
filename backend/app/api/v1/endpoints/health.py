from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.services.inference_service import get_model_status
from app.services.ml_pipeline import get_ml_model_status

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    cnn_info = get_model_status()
    ml_info = get_ml_model_status()
    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": "connected" if db_ok else "error",
        "cnn_inference_available": cnn_info["inference_available"],
        "ml_inference_available": ml_info["inference_available"],
        "neurobot_groq_configured": bool(settings.GROQ_API_KEY),
    }
