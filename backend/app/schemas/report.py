from datetime import datetime
import uuid
from pydantic import BaseModel


class ExtractedFindingOut(BaseModel):
    id: uuid.UUID
    report_id: uuid.UUID
    finding_name: str
    finding_key: str
    status: str
    original_sentence: str | None = None
    simplified_explanation: str
    source_page: int | None = None
    confidence: float | None = None
    extraction_method: str
    created_at: datetime

    model_config = {"from_attributes": True}


class RadiologyReportOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    patient_id: uuid.UUID | None = None
    scan_id: uuid.UUID | None = None
    file_name: str
    file_size: int
    page_count: int
    is_scanned_pdf: bool
    ocr_applied: bool
    extracted_text: str | None = None
    status: str
    disclaimer_text: str
    created_at: datetime
    updated_at: datetime
    findings: list[ExtractedFindingOut] = []

    model_config = {"from_attributes": True}
