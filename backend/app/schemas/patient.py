from datetime import date, datetime
from uuid import UUID
from pydantic import BaseModel, Field


class PatientOut(BaseModel):
    id: UUID
    user_id: UUID
    patient_id: str
    first_name: str
    last_name: str
    date_of_birth: date | None = None
    gender: str | None = None
    consent_given: bool
    consent_date: date | None = None
    data_deletion_requested: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PatientCreate(BaseModel):
    patient_id: str = Field(..., min_length=1, max_length=64)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    date_of_birth: date | None = None
    gender: str | None = None
    consent_given: bool = False


class PatientUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    consent_given: bool | None = None
    consent_date: date | None = None
    data_deletion_requested: bool | None = None

    model_config = {"from_attributes": True}
