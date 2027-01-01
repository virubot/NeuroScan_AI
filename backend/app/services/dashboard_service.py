from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.assessment import CognitiveAssessment
from app.models.audit import UserActivity
from app.models.ml_analysis import ClinicalMlAnalysis
from app.models.pdf_report import GeneratedPdfReport
from app.models.report import RadiologyReport
from app.models.scan import MriScan
from app.models.user import User
from app.schemas.dashboard import ActivityItemOut, AssessmentTrendPoint, DashboardSummaryOut
from app.schemas.scan import GradCamOut, MriScanOut
from app.services.inference_service import get_model_status
from app.services.ml_pipeline import get_ml_model_status
from app.utils.disclaimers import RESEARCH_DISCLAIMER


def serialize_scan(scan: MriScan) -> MriScanOut:
    gradcam_out = None
    if scan.gradcam:
        gradcam_out = GradCamOut(
            id=scan.gradcam.id,
            scan_id=scan.id,
            target_layer=scan.gradcam.target_layer,
            predicted_class=scan.gradcam.predicted_class,
            model_version=scan.gradcam.model_version,
            available=scan.gradcam.available,
            has_original=bool(scan.gradcam.original_slice_path),
            has_heatmap=bool(scan.gradcam.heatmap_path),
            has_overlay=bool(scan.gradcam.overlay_path),
            limitation_note=scan.gradcam.limitation_note,
            created_at=scan.gradcam.created_at,
        )
    return MriScanOut(
        id=scan.id,
        user_id=scan.user_id,
        patient_id=scan.patient_id,
        file_name=scan.file_name,
        file_size=scan.file_size,
        mime_type=scan.mime_type,
        modality=scan.modality,
        scan_date=scan.scan_date,
        status=scan.status,
        error_message=scan.error_message,
        research_output=scan.research_output,
        disclaimer_text=scan.disclaimer_text,
        has_preview=bool(scan.preview_image_path),
        created_at=scan.created_at,
        updated_at=scan.updated_at,
        prediction=scan.prediction,
        analysis_metadata=scan.analysis_metadata,
        gradcam=gradcam_out,
    )


def build_personal_dashboard(db: Session, user: User) -> DashboardSummaryOut:
    scans = db.query(MriScan).filter(MriScan.user_id == user.id).order_by(MriScan.created_at.desc()).all()
    reports_count = db.query(RadiologyReport).filter(RadiologyReport.user_id == user.id).count()
    assessments = (
        db.query(CognitiveAssessment)
        .filter(CognitiveAssessment.user_id == user.id)
        .order_by(CognitiveAssessment.administered_date.desc(), CognitiveAssessment.created_at.desc())
        .all()
    )
    pdf_count = db.query(GeneratedPdfReport).filter(GeneratedPdfReport.user_id == user.id).count()
    ml_runs = (
        db.query(ClinicalMlAnalysis)
        .filter(ClinicalMlAnalysis.user_id == user.id)
        .order_by(ClinicalMlAnalysis.created_at.desc())
        .all()
    )
    activities = (
        db.query(UserActivity)
        .filter(UserActivity.user_id == user.id)
        .order_by(UserActivity.created_at.desc())
        .limit(12)
        .all()
    )

    settings = get_settings()
    cnn_status = get_model_status()
    ml_status = get_ml_model_status()

    completed_analyses = sum(1 for s in scans if s.status == "completed")
    completed_assessments = [a for a in assessments if a.status == "completed" and a.score_record is not None]

    trends = [
        AssessmentTrendPoint(
            date=str(a.administered_date),
            assessment_type=a.assessment_type,
            score=a.score_record.total_score,
            max_score=a.score_record.max_score,
            percentage=a.score_record.percentage,
        )
        for a in reversed(completed_assessments[-12:])
        if a.score_record is not None
    ]

    return DashboardSummaryOut(
        welcome_name=user.full_name,
        email=user.email,
        role=user.role,
        total_mri_scans=len(scans),
        total_mri_analyses_completed=completed_analyses,
        total_reports_uploaded=reports_count,
        total_assessments_completed=len(completed_assessments),
        total_pdf_reports=pdf_count,
        total_ml_analyses=len(ml_runs),
        cnn_inference_available=bool(cnn_status["inference_available"]),
        ml_inference_available=bool(ml_status["inference_available"]),
        groq_configured=bool(settings.GROQ_API_KEY),
        latest_scan=serialize_scan(scans[0]) if scans else None,
        latest_ml_analysis=ml_runs[0] if ml_runs else None,
        recent_assessments=assessments[:5],
        assessment_trends=trends,
        recent_activity=[
            ActivityItemOut(
                id=str(act.id),
                activity_type=act.activity_type,
                resource_type=act.resource_type,
                resource_id=act.resource_id,
                summary=act.summary,
                created_at=act.created_at,
            )
            for act in activities
        ],
        research_disclaimer=RESEARCH_DISCLAIMER,
    )
