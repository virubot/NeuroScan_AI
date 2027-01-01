from fastapi import APIRouter
from app.api.v1.endpoints import (
    admin,
    assessments,
    auth,
    chat,
    dashboard,
    gradcam,
    health,
    ml,
    pdf_reports,
    profile,
    patients,
    reports,
    scans,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(profile.router)
api_router.include_router(dashboard.router)
api_router.include_router(scans.router)
api_router.include_router(gradcam.router)
api_router.include_router(reports.router)
api_router.include_router(assessments.router)
api_router.include_router(chat.router)
api_router.include_router(pdf_reports.router)
api_router.include_router(patients.router)
api_router.include_router(ml.router)
api_router.include_router(admin.router)
