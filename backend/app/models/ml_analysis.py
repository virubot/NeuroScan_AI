import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.utils.disclaimers import RESEARCH_DISCLAIMER


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ClinicalMlAnalysis(Base):
    __tablename__ = "clinical_ml_analyses"
    __table_args__ = (
        CheckConstraint("confidence IS NULL OR (confidence >= 0.0 AND confidence <= 1.0)", name="ck_ml_conf"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scan_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("mri_scans.id", ondelete="SET NULL"), nullable=True, index=True)
    model_name: Mapped[str] = mapped_column(String(64), nullable=False, default="untrained")
    model_version: Mapped[str] = mapped_column(String(64), nullable=False, default="untrained")
    feature_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="clinical_volumetric")
    dataset_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    input_features: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    predicted_class: Mapped[str | None] = mapped_column(String(64), nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    class_probabilities: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    all_model_predictions: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    inference_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    checkpoint_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    research_output: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    disclaimer_text: Mapped[str] = mapped_column(Text, nullable=False, default=RESEARCH_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    user: Mapped["User"] = relationship(back_populates="ml_analyses")
