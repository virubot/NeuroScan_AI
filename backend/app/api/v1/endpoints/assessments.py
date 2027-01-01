from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.assessment import CognitiveAssessment
from app.models.patient import Patient
from app.models.user import User
from app.schemas.assessment import (
    AssessmentCompleteRequest,
    AssessmentSaveResponsesRequest,
    AssessmentStartRequest,
    AssessmentTypeInfo,
    CognitiveAssessmentOut,
)
from app.services.assessment_service import complete_assessment, get_assessment_catalog, save_responses
from app.services.audit_service import record_activity, record_audit
from app.utils.disclaimers import ASSESSMENT_DISCLAIMER

router = APIRouter(prefix="/assessments", tags=["assessments"])


def _get_owned_assessment(db: Session, assessment_id: uuid.UUID, user: User) -> CognitiveAssessment:
    rec = (
        db.query(CognitiveAssessment)
        .filter(CognitiveAssessment.id == assessment_id, CognitiveAssessment.user_id == user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cognitive assessment not found.")
    return rec


@router.get("/types", response_model=list[AssessmentTypeInfo])
def list_assessment_types(current_user: User = Depends(get_current_user)):
    return get_assessment_catalog()


@router.post("/", response_model=CognitiveAssessmentOut, status_code=status.HTTP_201_CREATED)
def start_assessment(
    payload: AssessmentStartRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.patient_id is not None:
        owned_patient = db.query(Patient).filter(Patient.id == payload.patient_id, Patient.user_id == current_user.id).first()
        if not owned_patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient record not found.")

    assessment = CognitiveAssessment(
        user_id=current_user.id,
        patient_id=payload.patient_id,
        assessment_type=payload.assessment_type,
        status="in_progress",
        administered_date=payload.administered_date or datetime.now(timezone.utc).date(),
        administration_mode=payload.administration_mode,
        is_authorized_entry=payload.is_authorized_entry,
        notes=payload.notes,
        disclaimer_text=ASSESSMENT_DISCLAIMER,
    )
    db.add(assessment)
    db.flush()
    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "assessment_started", "assessment", str(assessment.id), f"Started {payload.assessment_type} assessment session")
    record_audit(db, "ASSESSMENT_START", user_id=current_user.id, resource_type="assessment", resource_id=str(assessment.id), ip_address=ip, status_code=201)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.get("/", response_model=list[CognitiveAssessmentOut])
def list_my_assessments(
    assessment_type: str | None = Query(default=None),
    patient_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(CognitiveAssessment).filter(CognitiveAssessment.user_id == current_user.id)
    if assessment_type:
        q = q.filter(CognitiveAssessment.assessment_type == assessment_type)
    if patient_id is not None:
        q = q.filter(CognitiveAssessment.patient_id == patient_id)
    return (
        q.order_by(CognitiveAssessment.administered_date.desc(), CognitiveAssessment.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


@router.get("/{assessment_id}", response_model=CognitiveAssessmentOut)
def get_assessment(
    assessment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_assessment(db, assessment_id, current_user)


@router.put("/{assessment_id}/responses", response_model=CognitiveAssessmentOut)
def update_assessment_responses(
    assessment_id: uuid.UUID,
    payload: AssessmentSaveResponsesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assessment = _get_owned_assessment(db, assessment_id, current_user)
    save_responses(db, assessment, current_user.id, payload.responses)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.post("/{assessment_id}/complete", response_model=CognitiveAssessmentOut)
def finalize_assessment(
    assessment_id: uuid.UUID,
    payload: AssessmentCompleteRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assessment = _get_owned_assessment(db, assessment_id, current_user)
    if payload.responses:
        save_responses(db, assessment, current_user.id, payload.responses)
    if payload.notes is not None:
        assessment.notes = payload.notes
    score_rec = complete_assessment(db, assessment, current_user.id)
    ip = request.client.host if request.client else None
    record_activity(
        db,
        current_user.id,
        "assessment_completed",
        "assessment",
        str(assessment.id),
        f"Completed {assessment.assessment_type} ({score_rec.total_score}/{score_rec.max_score})",
    )
    record_audit(db, "ASSESSMENT_COMPLETE", user_id=current_user.id, resource_type="assessment", resource_id=str(assessment.id), ip_address=ip, status_code=200)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.delete("/{assessment_id}")
def delete_assessment(
    assessment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assessment = _get_owned_assessment(db, assessment_id, current_user)
    db.delete(assessment)
    db.commit()
    return {"detail": "Assessment record deleted."}
