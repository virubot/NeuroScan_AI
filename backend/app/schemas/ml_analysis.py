from datetime import datetime
import uuid
from pydantic import BaseModel, Field


class ClinicalMlAnalyzeRequest(BaseModel):
    scan_id: uuid.UUID | None = None
    selected_model: str | None = Field(
        default=None,
        pattern="^(logistic_regression|random_forest|svm_rbf|gradient_boosting)$",
    )
    age: float | None = Field(default=None, ge=18, le=120)
    sex: str | None = Field(default=None, max_length=16)
    educ: float | None = Field(default=None, ge=0, le=30)
    ses: float | None = Field(default=None, ge=1, le=5)
    etiv: float | None = Field(default=None, ge=500, le=3000)
    nwbv: float | None = Field(default=None, ge=0.3, le=1.0)
    asf: float | None = Field(default=None, ge=0.5, le=2.0)
    mmse: float | None = Field(default=None, ge=0, le=30)


class ClinicalMlAnalysisOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    scan_id: uuid.UUID | None = None
    model_name: str
    model_version: str
    feature_mode: str
    dataset_source: str | None = None
    input_features: dict
    predicted_class: str | None = None
    confidence: float | None = None
    class_probabilities: dict[str, float] | None = None
    all_model_predictions: dict | None = None
    inference_available: bool
    checkpoint_verified: bool
    status_note: str | None = None
    research_output: bool
    disclaimer_text: str
    created_at: datetime

    model_config = {"from_attributes": True}
