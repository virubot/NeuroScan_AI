from datetime import datetime
import uuid
from pydantic import BaseModel, Field


class PdfGenerateRequest(BaseModel):
    title: str = Field(default="My NeuroScan Personal Research Summary", max_length=255)
    patient_id: uuid.UUID | None = None
    scan_ids: list[uuid.UUID] | None = None
    report_ids: list[uuid.UUID] | None = None
    assessment_ids: list[uuid.UUID] | None = None
    ml_analysis_ids: list[uuid.UUID] | None = None


class GeneratedPdfReportOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    file_name: str
    file_size: int
    included_scan_ids: list[str]
    included_report_ids: list[str]
    included_assessment_ids: list[str]
    disclaimer_text: str
    created_at: datetime

    model_config = {"from_attributes": True}
