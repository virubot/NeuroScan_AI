from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.assessment import CognitiveAssessment
from app.models.chat import ChatConversation
from app.models.ml_analysis import ClinicalMlAnalysis
from app.models.pdf_report import GeneratedPdfReport
from app.models.report import RadiologyReport
from app.models.scan import MriScan
from app.models.user import ConsentRecord, User, UserProfile
from app.schemas.profile import AccountMeOut, ConsentOut, ConsentRequest, UserProfileOut, UserProfileUpdate
from app.services.audit_service import record_activity, record_audit
from app.services.auth_service import delete_user_files

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/", response_model=AccountMeOut)
def get_my_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    latest_consent = (
        db.query(ConsentRecord)
        .filter(ConsentRecord.user_id == current_user.id)
        .order_by(ConsentRecord.created_at.desc())
        .first()
    )
    return AccountMeOut(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        profile=profile,
        latest_consent=latest_consent,
    )


@router.put("/", response_model=AccountMeOut)
def update_my_profile(
    payload: UserProfileUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)

    if payload.date_of_birth is not None:
        profile.date_of_birth = payload.date_of_birth
    if payload.gender is not None:
        profile.gender = payload.gender
    if payload.phone is not None:
        profile.phone = payload.phone
    if payload.emergency_contact is not None:
        profile.emergency_contact = payload.emergency_contact
    if payload.medical_notes is not None:
        profile.medical_notes = payload.medical_notes
    if payload.preferred_language is not None:
        profile.preferred_language = payload.preferred_language

    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "profile_updated", "profile", str(current_user.id), "Updated personal profile & medical information")
    record_audit(db, "PROFILE_UPDATE", user_id=current_user.id, resource_type="profile", ip_address=ip, status_code=200)
    db.commit()
    db.refresh(current_user)
    db.refresh(profile)

    latest_consent = (
        db.query(ConsentRecord)
        .filter(ConsentRecord.user_id == current_user.id)
        .order_by(ConsentRecord.created_at.desc())
        .first()
    )
    return AccountMeOut(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        profile=UserProfileOut.model_validate(profile),
        latest_consent=ConsentOut.model_validate(latest_consent) if latest_consent else None,
    )


@router.post("/consent", response_model=ConsentOut)
def update_consent(
    payload: ConsentRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    now = datetime.now(timezone.utc)
    rec = ConsentRecord(
        user_id=current_user.id,
        consent_type=payload.consent_type,
        accepted=payload.accepted,
        version=payload.version,
        ip_address=ip,
        accepted_at=now if payload.accepted else None,
        revoked_at=now if not payload.accepted else None,
    )
    db.add(rec)
    record_activity(
        db,
        current_user.id,
        "consent_updated",
        "consent",
        None,
        f"Data processing consent {'accepted' if payload.accepted else 'revoked'}",
    )
    record_audit(db, "CONSENT_UPDATE", user_id=current_user.id, resource_type="consent", ip_address=ip, status_code=200)
    db.commit()
    db.refresh(rec)
    return rec


@router.get("/consents", response_model=list[ConsentOut])
def list_consent_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ConsentRecord)
        .filter(ConsentRecord.user_id == current_user.id)
        .order_by(ConsentRecord.created_at.desc())
        .all()
    )


@router.get("/export")
def export_my_data(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    scans = db.query(MriScan).filter(MriScan.user_id == current_user.id).all()
    reports = db.query(RadiologyReport).filter(RadiologyReport.user_id == current_user.id).all()
    assessments = db.query(CognitiveAssessment).filter(CognitiveAssessment.user_id == current_user.id).all()
    conversations = db.query(ChatConversation).filter(ChatConversation.user_id == current_user.id).all()
    ml_runs = db.query(ClinicalMlAnalysis).filter(ClinicalMlAnalysis.user_id == current_user.id).all()
    pdfs = db.query(GeneratedPdfReport).filter(GeneratedPdfReport.user_id == current_user.id).all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "account": {
            "id": str(current_user.id),
            "email": current_user.email,
            "full_name": current_user.full_name,
            "role": current_user.role,
        },
        "profile": {
            "date_of_birth": str(current_user.profile.date_of_birth) if current_user.profile and current_user.profile.date_of_birth else None,
            "gender": current_user.profile.gender if current_user.profile else None,
            "medical_notes": current_user.profile.medical_notes if current_user.profile else None,
        },
        "scans": [
            {
                "id": str(s.id),
                "file_name": s.file_name,
                "status": s.status,
                "prediction": s.prediction.predicted_class if s.prediction else None,
                "confidence": s.prediction.confidence if s.prediction else None,
                "created_at": s.created_at.isoformat(),
            }
            for s in scans
        ],
        "radiology_reports": [
            {
                "id": str(r.id),
                "file_name": r.file_name,
                "status": r.status,
                "findings": [
                    {
                        "finding_name": f.finding_name,
                        "status": f.status,
                        "original_sentence": f.original_sentence,
                        "source_page": f.source_page,
                    }
                    for f in r.findings
                ],
                "created_at": r.created_at.isoformat(),
            }
            for r in reports
        ],
        "cognitive_assessments": [
            {
                "id": str(a.id),
                "assessment_type": a.assessment_type,
                "administered_date": str(a.administered_date),
                "status": a.status,
                "score": a.score_record.total_score if a.score_record else None,
                "max_score": a.score_record.max_score if a.score_record else None,
            }
            for a in assessments
        ],
        "chat_conversations": [
            {
                "id": str(c.id),
                "title": c.title,
                "messages": [{"role": m.role, "content": m.content, "created_at": m.created_at.isoformat()} for m in c.messages],
            }
            for c in conversations
        ],
        "ml_analyses": [
            {
                "id": str(m.id),
                "model_name": m.model_name,
                "feature_mode": m.feature_mode,
                "predicted_class": m.predicted_class,
                "confidence": m.confidence,
                "created_at": m.created_at.isoformat(),
            }
            for m in ml_runs
        ],
        "pdf_reports": [{"id": str(p.id), "title": p.title, "file_name": p.file_name} for p in pdfs],
    }


@router.delete("/records")
def delete_my_medical_records(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    delete_user_files(current_user)
    db.query(MriScan).filter(MriScan.user_id == current_user.id).delete()
    db.query(RadiologyReport).filter(RadiologyReport.user_id == current_user.id).delete()
    db.query(CognitiveAssessment).filter(CognitiveAssessment.user_id == current_user.id).delete()
    db.query(ChatConversation).filter(ChatConversation.user_id == current_user.id).delete()
    db.query(ClinicalMlAnalysis).filter(ClinicalMlAnalysis.user_id == current_user.id).delete()
    db.query(GeneratedPdfReport).filter(GeneratedPdfReport.user_id == current_user.id).delete()
    if current_user.profile:
        current_user.profile.medical_notes = None

    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "records_deleted", "user", str(current_user.id), "Deleted all uploaded medical records and assessments")
    record_audit(db, "USER_RECORDS_DELETED", user_id=current_user.id, resource_type="user", ip_address=ip, status_code=200)
    db.commit()
    return {"detail": "All uploaded MRI scans, radiology reports, assessments, chats, and generated PDFs have been permanently deleted."}


@router.delete("/account")
def delete_my_account(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    delete_user_files(current_user)
    record_audit(db, "USER_ACCOUNT_DELETED", user_id=None, resource_type="user", resource_id=str(current_user.id), ip_address=ip, status_code=200)
    db.delete(current_user)
    db.commit()
    return {"detail": "Your account and all associated health records have been permanently deleted."}
