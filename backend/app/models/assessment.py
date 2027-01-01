import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, Float, ForeignKey, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.utils.disclaimers import ASSESSMENT_DISCLAIMER


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CognitiveAssessment(Base):
    __tablename__ = "cognitive_assessments"
    __table_args__ = (
        CheckConstraint("assessment_type IN ('MMSE', 'MoCA', 'CDR', 'AD8')", name="ck_assessment_type"),
        CheckConstraint("status IN ('in_progress', 'completed')", name="ck_assessment_status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("patients.id", ondelete="CASCADE"), nullable=True, index=True)
    assessment_type: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="in_progress")
    administered_date: Mapped[date] = mapped_column(Date, nullable=False, default=lambda: datetime.now(timezone.utc).date())
    administration_mode: Mapped[str] = mapped_column(String(64), nullable=False, default="educational_framework")
    is_authorized_entry: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    disclaimer_text: Mapped[str] = mapped_column(Text, nullable=False, default=ASSESSMENT_DISCLAIMER)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="assessments")
    patient: Mapped["Patient"] = relationship(back_populates="assessments")
    responses: Mapped[list["AssessmentResponse"]] = relationship(back_populates="assessment", cascade="all, delete-orphan")
    score_record: Mapped["AssessmentScore | None"] = relationship(back_populates="assessment", uselist=False, cascade="all, delete-orphan")


class AssessmentResponse(Base):
    __tablename__ = "assessment_responses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assessment_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("cognitive_assessments.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    item_key: Mapped[str] = mapped_column(String(64), nullable=False)
    item_label: Mapped[str] = mapped_column(String(255), nullable=False)
    response_value: Mapped[dict | str | int | float | bool | None] = mapped_column(JSON, nullable=True)
    item_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    max_item_score: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    assessment: Mapped["CognitiveAssessment"] = relationship(back_populates="responses")


class AssessmentScore(Base):
    __tablename__ = "assessment_scores"
    __table_args__ = (
        CheckConstraint("total_score >= 0 AND total_score <= max_score", name="ck_assessment_score_bounds"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assessment_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("cognitive_assessments.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    total_score: Mapped[float] = mapped_column(Float, nullable=False)
    max_score: Mapped[float] = mapped_column(Float, nullable=False)
    percentage: Mapped[float] = mapped_column(Float, nullable=False)
    band_label: Mapped[str] = mapped_column(String(128), nullable=False)
    separate_finding_notice: Mapped[str] = mapped_column(Text, nullable=False, default=ASSESSMENT_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    assessment: Mapped["CognitiveAssessment"] = relationship(back_populates="score_record")
