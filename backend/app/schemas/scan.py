from datetime import date, datetime
import uuid
from pydantic import BaseModel


class MriPredictionOut(BaseModel):
    id: uuid.UUID
    scan_id: uuid.UUID
    predicted_class: str | None = None
    confidence: float | None = None
    class_probabilities: dict[str, float] | None = None
    model_name: str
    model_version: str
    checkpoint_verified: bool
    inference_available: bool
    status_note: str | None = None
    research_output: bool
    disclaimer_text: str
    created_at: datetime

    model_config = {"from_attributes": True}


class MriAnalysisMetadataOut(BaseModel):
    id: uuid.UUID
    scan_id: uuid.UUID
    image_width: int | None = None
    image_height: int | None = None
    num_slices: int
    is_volumetric: bool
    voxel_spacing: list[float] | None = None
    preprocessing_steps: list[str] | None = None
    mean_intensity: float | None = None
    std_intensity: float | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class GradCamOut(BaseModel):
    id: uuid.UUID
    scan_id: uuid.UUID
    target_layer: str | None = None
    predicted_class: str | None = None
    model_version: str | None = None
    available: bool
    has_original: bool = False
    has_heatmap: bool = False
    has_overlay: bool = False
    limitation_note: str
    created_at: datetime


class MriScanOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    patient_id: uuid.UUID | None = None
    file_name: str
    file_size: int
    mime_type: str
    modality: str
    scan_date: date | None = None
    status: str
    error_message: str | None = None
    research_output: bool
    disclaimer_text: str
    has_preview: bool = False
    created_at: datetime
    updated_at: datetime
    prediction: MriPredictionOut | None = None
    analysis_metadata: MriAnalysisMetadataOut | None = None
    gradcam: GradCamOut | None = None


class MriCompareOut(BaseModel):
    scans: list[MriScanOut]
    comparison_note: str
