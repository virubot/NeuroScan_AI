import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.scan import MriScan
from app.models.assessment import CognitiveAssessment
from app.models.report import RadiologyReport
from app.models.chat import ChatMessage


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Patient(Base):
    __tablename__ = "patients"
    __table_args__ = ()

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    consent_given: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    data_deletion_requested: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="patients", foreign_keys=[user_id])
    scans: Mapped[list["MriScan"]] = relationship(back_populates="patient", cascade="all, delete-orphan", foreign_keys=[MriScan.patient_id])
    assessments: Mapped[list["CognitiveAssessment"]] = relationship(back_populates="patient", cascade="all, delete-orphan", foreign_keys=[CognitiveAssessment.patient_id])
    reports: Mapped[list["RadiologyReport"]] = relationship(back_populates="patient", cascade="all, delete-orphan", foreign_keys=[RadiologyReport.patient_id])
    chat_messages: Mapped[list["ChatMessage"]] = relationship(back_populates="patient", cascade="all, delete-orphan", foreign_keys=[ChatMessage.patient_id])