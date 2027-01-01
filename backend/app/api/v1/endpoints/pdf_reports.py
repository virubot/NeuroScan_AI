import uuid
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.pdf_report import GeneratedPdfReport
from app.models.user import User
from app.schemas.pdf_report import GeneratedPdfReportOut, PdfGenerateRequest
from app.services.audit_service import record_activity, record_audit
from app.services.file_service import ensure_safe_stored_path
from app.services.pdf_service import generate_personal_pdf_report

router = APIRouter(prefix="/pdf-reports", tags=["pdf-reports"])


def _get_owned_pdf(db: Session, pdf_id: uuid.UUID, user: User) -> GeneratedPdfReport:
    rec = (
        db.query(GeneratedPdfReport)
        .filter(GeneratedPdfReport.id == pdf_id, GeneratedPdfReport.user_id == user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF report not found.")
    return rec


@router.post("/generate", response_model=GeneratedPdfReportOut, status_code=status.HTTP_201_CREATED)
def generate_pdf(
    payload: PdfGenerateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = generate_personal_pdf_report(
        db=db,
        user=current_user,
        title=payload.title,
        patient_id=payload.patient_id,
        scan_ids=payload.scan_ids,
        report_ids=payload.report_ids,
        assessment_ids=payload.assessment_ids,
        ml_analysis_ids=payload.ml_analysis_ids,
    )
    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "pdf_generated", "pdf_report", str(rec.id), f"Generated PDF report '{rec.title}'")
    record_audit(db, "PDF_GENERATE", user_id=current_user.id, resource_type="pdf_report", resource_id=str(rec.id), ip_address=ip, status_code=201)
    db.commit()
    db.refresh(rec)
    return rec


@router.get("/", response_model=list[GeneratedPdfReportOut])
def list_my_pdf_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(GeneratedPdfReport)
        .filter(GeneratedPdfReport.user_id == current_user.id)
        .order_by(GeneratedPdfReport.created_at.desc())
        .all()
    )


@router.get("/{pdf_id}", response_model=GeneratedPdfReportOut)
def get_pdf_metadata(
    pdf_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_pdf(db, pdf_id, current_user)


@router.get("/{pdf_id}/download")
def download_pdf_report(
    pdf_id: uuid.UUID,
    inline: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = _get_owned_pdf(db, pdf_id, current_user)
    p = ensure_safe_stored_path(rec.file_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF file missing from storage.")
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=str(p),
        filename=rec.file_name,
        media_type="application/pdf",
        content_disposition_type=disposition,
    )


@router.delete("/{pdf_id}")
def delete_pdf_report(
    pdf_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = _get_owned_pdf(db, pdf_id, current_user)
    p = ensure_safe_stored_path(rec.file_path)
    if p:
        p.unlink(missing_ok=True)
    db.delete(rec)
    db.commit()
    return {"detail": "Generated PDF report deleted."}
