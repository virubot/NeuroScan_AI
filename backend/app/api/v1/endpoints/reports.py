from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_active_consent
from app.core.config import get_settings
from app.core.rate_limit import client_identifier, rate_limiter
from app.database.session import get_db
from app.models.patient import Patient
from app.models.report import ExtractedReportFinding, RadiologyReport
from app.models.scan import MriScan
from app.models.user import User
from app.schemas.report import RadiologyReportOut
from app.services.audit_service import record_activity, record_audit
from app.services.file_service import (
    ensure_safe_stored_path,
    read_upload_limited,
    save_private_file,
    validate_pdf_bytes,
)
from app.services.nlp_service import extract_radiology_report
from app.utils.disclaimers import NLP_DISCLAIMER

router = APIRouter(prefix="/reports", tags=["reports"])


def _get_owned_report(db: Session, report_id: uuid.UUID, user: User) -> RadiologyReport:
    rep = db.query(RadiologyReport).filter(RadiologyReport.id == report_id, RadiologyReport.user_id == user.id).first()
    if not rep:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Radiology report not found.")
    return rep


def _run_nlp(db: Session, report: RadiologyReport, user: User) -> None:
    report.status = "processing"
    db.flush()
    res = extract_radiology_report(Path(report.file_path))
    report.page_count = res.page_count
    report.is_scanned_pdf = res.is_scanned_pdf
    report.ocr_applied = res.ocr_applied
    report.extracted_text = res.cleaned_text

    db.query(ExtractedReportFinding).filter(ExtractedReportFinding.report_id == report.id).delete()
    for f in res.findings:
        db.add(
            ExtractedReportFinding(
                report_id=report.id,
                user_id=user.id,
                finding_name=f.finding_name,
                finding_key=f.finding_key,
                status=f.status,
                original_sentence=f.original_sentence,
                simplified_explanation=f.simplified_explanation,
                source_page=f.source_page,
                confidence=f.confidence,
                extraction_method=f.extraction_method,
            )
        )
    report.status = "completed"


@router.post("/", response_model=RadiologyReportOut, status_code=status.HTTP_201_CREATED)
async def upload_radiology_report(
    request: Request,
    file: UploadFile = File(...),
    scan_id: uuid.UUID | None = Form(default=None),
    patient_id: uuid.UUID | None = Form(default=None),
    current_user: User = Depends(require_active_consent),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "upload_report", str(current_user.id)), settings.RATE_LIMIT_UPLOAD_PER_MIN)

    if patient_id is not None:
        owned_patient = db.query(Patient).filter(Patient.id == patient_id, Patient.user_id == current_user.id).first()
        if not owned_patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient record not found.")

    if scan_id is not None:
        owned_scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == current_user.id).first()
        if not owned_scan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked MRI scan not found.")

    raw_bytes = await read_upload_limited(file, settings.MAX_REPORT_SIZE_MB)
    validate_pdf_bytes(file.filename or "report.pdf", raw_bytes)
    dest, file_hash = save_private_file(settings.uploads_reports_path, current_user.id, ".pdf", raw_bytes)

    report = RadiologyReport(
        user_id=current_user.id,
        patient_id=patient_id,
        scan_id=scan_id,
        file_name=Path(file.filename or "report.pdf").name,
        file_path=str(dest),
        file_size=len(raw_bytes),
        file_hash=file_hash,
        status="uploaded",
        disclaimer_text=NLP_DISCLAIMER,
    )
    db.add(report)
    db.flush()

    try:
        _run_nlp(db, report, current_user)
    except Exception as exc:
        report.status = "failed"
        db.commit()
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"Failed to parse PDF report: {exc}") from exc

    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "report_uploaded", "report", str(report.id), f"Uploaded & extracted findings from '{report.file_name}'")
    record_audit(db, "REPORT_UPLOAD", user_id=current_user.id, resource_type="report", resource_id=str(report.id), ip_address=ip, status_code=201)
    db.commit()
    db.refresh(report)
    return report


@router.get("/", response_model=list[RadiologyReportOut])
def list_my_reports(
    patient_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(RadiologyReport).filter(RadiologyReport.user_id == current_user.id)
    if patient_id is not None:
        q = q.filter(RadiologyReport.patient_id == patient_id)
    return (
        q.order_by(RadiologyReport.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


@router.get("/{report_id}", response_model=RadiologyReportOut)
def get_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_report(db, report_id, current_user)


@router.post("/{report_id}/analyze", response_model=RadiologyReportOut)
def reanalyze_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = _get_owned_report(db, report_id, current_user)
    _run_nlp(db, report, current_user)
    record_activity(db, current_user.id, "report_analyzed", "report", str(report.id), f"Re-ran NLP extraction on '{report.file_name}'")
    db.commit()
    db.refresh(report)
    return report


@router.patch("/{report_id}/link-scan", response_model=RadiologyReportOut)
def link_report_to_scan(
    report_id: uuid.UUID,
    scan_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = _get_owned_report(db, report_id, current_user)
    if scan_id is not None:
        owned_scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == current_user.id).first()
        if not owned_scan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked MRI scan not found.")
    report.scan_id = scan_id
    db.commit()
    db.refresh(report)
    return report


@router.get("/{report_id}/file")
def download_original_report_pdf(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = _get_owned_report(db, report_id, current_user)
    p = ensure_safe_stored_path(report.file_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Original PDF report file not found.")
    return FileResponse(path=str(p), filename=report.file_name, media_type="application/pdf")


@router.delete("/{report_id}")
def delete_report(
    report_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = _get_owned_report(db, report_id, current_user)
    p = ensure_safe_stored_path(report.file_path)
    if p:
        p.unlink(missing_ok=True)
    name = report.file_name
    db.delete(report)
    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "report_deleted", "report", str(report_id), f"Deleted radiology report '{name}'")
    record_audit(db, "REPORT_DELETE", user_id=current_user.id, resource_type="report", resource_id=str(report_id), ip_address=ip, status_code=200)
    db.commit()
    return {"detail": "Radiology report deleted permanently."}
