import uuid
from datetime import date, datetime, timezone
from sqlalchemy import BigInteger, Boolean, CheckConstraint, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.utils.disclaimers import CNN_DISCLAIMER, GRADCAM_DISCLAIMER, RESEARCH_DISCLAIMER


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MriScan(Base):
    __tablename__ = "mri_scans"
    __table_args__ = (
        CheckConstraint(
            "status IN ('uploaded', 'processing', 'completed', 'model_unavailable', 'failed')",
            name="ck_mri_scans_status",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("patients.id", ondelete="CASCADE"), nullable=True, index=True)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    preview_image_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    modality: Mapped[str] = mapped_column(String(32), nullable=False, default="MRI")
    scan_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="uploaded", index=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    research_output: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    disclaimer_text: Mapped[str] = mapped_column(Text, nullable=False, default=RESEARCH_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="scans")
    patient: Mapped["Patient"] = relationship(back_populates="scans")
    prediction: Mapped["MriPrediction | None"] = relationship(back_populates="scan", uselist=False, cascade="all, delete-orphan")
    analysis_metadata: Mapped["MriAnalysisMetadata | None"] = relationship(back_populates="scan", uselist=False, cascade="all, delete-orphan")
    gradcam: Mapped["GradCamVisualization | None"] = relationship(back_populates="scan", uselist=False, cascade="all, delete-orphan")


class MriPrediction(Base):
    __tablename__ = "mri_predictions"
    __table_args__ = (
        CheckConstraint("confidence IS NULL OR (confidence >= 0.0 AND confidence <= 1.0)", name="ck_mri_pred_conf"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("mri_scans.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    predicted_class: Mapped[str | None] = mapped_column(String(64), nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    class_probabilities: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    model_name: Mapped[str] = mapped_column(String(128), nullable=False, default="NeuroScanCNN")
    model_version: Mapped[str] = mapped_column(String(64), nullable=False, default="untrained")
    checkpoint_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    inference_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    research_output: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    disclaimer_text: Mapped[str] = mapped_column(Text, nullable=False, default=CNN_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    scan: Mapped["MriScan"] = relationship(back_populates="prediction")


class MriAnalysisMetadata(Base):
    __tablename__ = "mri_analysis_metadata"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("mri_scans.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    image_width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    num_slices: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_volumetric: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    voxel_spacing: Mapped[list | None] = mapped_column(JSON, nullable=True)
    preprocessing_steps: Mapped[list | None] = mapped_column(JSON, nullable=True)
    mean_intensity: Mapped[float | None] = mapped_column(Float, nullable=True)
    std_intensity: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    scan: Mapped["MriScan"] = relationship(back_populates="analysis_metadata")


class GradCamVisualization(Base):
    __tablename__ = "grad_cam_visualizations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("mri_scans.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    prediction_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("mri_predictions.id", ondelete="SET NULL"), nullable=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    original_slice_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    heatmap_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    overlay_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    target_layer: Mapped[str | None] = mapped_column(String(128), nullable=True)
    predicted_class: Mapped[str | None] = mapped_column(String(64), nullable=True)
    model_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    limitation_note: Mapped[str] = mapped_column(Text, nullable=False, default=GRADCAM_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    scan: Mapped["MriScan"] = relationship(back_populates="gradcam")
