from datetime import date, datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.patient import Patient
from app.models.scan import MriScan
from app.models.user import User
from app.schemas.patient import PatientOut, PatientUpdate, PatientCreate
from app.schemas.scan import MriScanOut
from app.services.patient_service import get_patient_service
from app.services.audit_service import record_activity, record_audit
from app.services.dashboard_service import serialize_scan

router = APIRouter(prefix="/patients", tags=["patients"])


def _get_owned_patient(db: Session, patient_id: uuid.UUID, user: User) -> Patient:
    patient = db.query(Patient).filter(Patient.id == patient_id, Patient.user_id == user.id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient record not found.")
    return patient


@router.get("/", response_model=list[PatientOut])
def list_patients(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = get_patient_service(db)
    return service["list_patients"](current_user)


@router.post("/", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = get_patient_service(db)
    existing = db.query(Patient).filter(Patient.user_id == current_user.id, Patient.patient_id == payload.patient_id).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient ID already exists for this user.")
    patient = service["create_patient"](current_user, payload)
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/{patient_id}", response_model=PatientOut)
def get_patient(
    patient_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _get_owned_patient(db, patient_id, current_user)
    return patient


@router.get("/{patient_id}/scans", response_model=list[MriScanOut])
def get_patient_scans(
    patient_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_owned_patient(db, patient_id, current_user)
    scans = (
        db.query(MriScan)
        .filter(MriScan.user_id == current_user.id, MriScan.patient_id == patient_id)
        .order_by(MriScan.created_at.desc())
        .all()
    )
    return [serialize_scan(s) for s in scans]


@router.patch("/{patient_id}", response_model=PatientOut)
def update_patient(
    patient_id: uuid.UUID,
    payload: PatientUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _get_owned_patient(db, patient_id, current_user)
    service = get_patient_service(db)
    patient = service["update_patient"](db, patient, payload)
    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/{patient_id}")
def delete_patient(
    patient_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _get_owned_patient(db, patient_id, current_user)
    service = get_patient_service(db)
    patient_name = f"{patient.first_name} {patient.last_name}"
    service["delete_patient"](db, patient)
    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "patient_deleted", "patient", str(patient_id), f"Deleted patient '{patient_name}'")
    record_audit(db, "PATIENT_DELETE", user_id=current_user.id, resource_type="patient", resource_id=str(patient_id), ip_address=ip, status_code=200)
    db.commit()
    return {"detail": "Patient deleted permanently."}
