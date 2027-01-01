import uuid
from datetime import datetime, timezone
from sqlalchemy import BigInteger, DateTime, ForeignKey, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.utils.disclaimers import RESEARCH_DISCLAIMER


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class GeneratedPdfReport(Base):
    __tablename__ = "generated_pdf_reports"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    included_scan_ids: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    included_report_ids: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    included_assessment_ids: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    disclaimer_text: Mapped[str] = mapped_column(Text, nullable=False, default=RESEARCH_DISCLAIMER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    user: Mapped["User"] = relationship(back_populates="pdf_reports")
