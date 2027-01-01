from datetime import datetime
from pydantic import BaseModel
from app.schemas.assessment import CognitiveAssessmentOut
from app.schemas.ml_analysis import ClinicalMlAnalysisOut
from app.schemas.scan import MriScanOut


class ActivityItemOut(BaseModel):
    id: str
    activity_type: str
    resource_type: str
    resource_id: str | None = None
    summary: str
    created_at: datetime


class AssessmentTrendPoint(BaseModel):
    date: str
    assessment_type: str
    score: float
    max_score: float
    percentage: float


class DashboardSummaryOut(BaseModel):
    welcome_name: str
    email: str
    role: str
    total_mri_scans: int
    total_mri_analyses_completed: int
    total_reports_uploaded: int
    total_assessments_completed: int
    total_pdf_reports: int
    total_ml_analyses: int = 0
    cnn_inference_available: bool = False
    ml_inference_available: bool = False
    groq_configured: bool = False
    latest_scan: MriScanOut | None = None
    latest_ml_analysis: ClinicalMlAnalysisOut | None = None
    recent_assessments: list[CognitiveAssessmentOut] = []
    assessment_trends: list[AssessmentTrendPoint] = []
    recent_activity: list[ActivityItemOut] = []
    research_disclaimer: str
