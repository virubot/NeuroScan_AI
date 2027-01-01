from datetime import date, datetime
import uuid
from pydantic import BaseModel, EmailStr, Field


class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=255)
    date_of_birth: date | None = None
    gender: str | None = Field(default=None, max_length=32)
    phone: str | None = Field(default=None, max_length=32)
    emergency_contact: str | None = Field(default=None, max_length=255)
    medical_notes: str | None = Field(default=None, max_length=4000)
    preferred_language: str | None = Field(default=None, max_length=16)


class UserProfileOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    date_of_birth: date | None = None
    gender: str | None = None
    phone: str | None = None
    emergency_contact: str | None = None
    medical_notes: str | None = None
    preferred_language: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class ConsentRequest(BaseModel):
    consent_type: str = Field(default="research_data_processing", max_length=64)
    accepted: bool
    version: str = Field(default="1.0", max_length=32)


class ConsentOut(BaseModel):
    id: uuid.UUID
    consent_type: str
    accepted: bool
    version: str
    accepted_at: datetime | None = None
    revoked_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AccountMeOut(BaseModel):
    id: uuid.UUID
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    profile: UserProfileOut | None = None
    latest_consent: ConsentOut | None = None
