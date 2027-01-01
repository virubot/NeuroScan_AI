from datetime import date, datetime
import uuid
from pydantic import BaseModel, Field


class AssessmentItemSchema(BaseModel):
    item_key: str
    item_label: str
    description: str
    input_type: str
    max_score: float
    options: list[dict] | None = None


class AssessmentTypeInfo(BaseModel):
    assessment_type: str
    full_name: str
    max_score: float
    optional: bool = False
    requires_authorized_material: bool = False
    licensing_notice: str
    instructions: str
    items: list[AssessmentItemSchema]


class AssessmentStartRequest(BaseModel):
    assessment_type: str = Field(pattern="^(MMSE|MoCA|CDR|AD8)$")
    patient_id: uuid.UUID | None = None
    administered_date: date | None = None
    administration_mode: str = Field(default="educational_framework", max_length=64)
    is_authorized_entry: bool = False
    notes: str | None = Field(default=None, max_length=2000)


class AssessmentResponseInput(BaseModel):
    item_key: str = Field(max_length=64)
    item_label: str = Field(max_length=255)
    response_value: dict | str | int | float | bool | None = None
    item_score: float = Field(ge=0.0)
    max_item_score: float = Field(gt=0.0)


class AssessmentSaveResponsesRequest(BaseModel):
    responses: list[AssessmentResponseInput]


class AssessmentCompleteRequest(BaseModel):
    responses: list[AssessmentResponseInput] | None = None
    notes: str | None = Field(default=None, max_length=2000)


class AssessmentResponseOut(BaseModel):
    id: uuid.UUID
    item_key: str
    item_label: str
    response_value: dict | str | int | float | bool | None = None
    item_score: float
    max_item_score: float
    created_at: datetime

    model_config = {"from_attributes": True}


class AssessmentScoreOut(BaseModel):
    id: uuid.UUID
    total_score: float
    max_score: float
    percentage: float
    band_label: str
    separate_finding_notice: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CognitiveAssessmentOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    patient_id: uuid.UUID | None = None
    assessment_type: str
    status: str
    administered_date: date
    administration_mode: str
    is_authorized_entry: bool
    notes: str | None = None
    disclaimer_text: str
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    responses: list[AssessmentResponseOut] = []
    score_record: AssessmentScoreOut | None = None

    model_config = {"from_attributes": True}
