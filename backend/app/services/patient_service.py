from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import select, update as sql_update

from app.models.patient import Patient
from app.models.user import User
from app.schemas.patient import PatientOut, PatientUpdate, PatientCreate


def get_patient_service(db: Session):

    def list_patients(user: User):
        stmt = select(Patient).where(Patient.user_id == user.id)
        result = db.execute(stmt)
        return result.scalars().all()

    def create_patient(user: User, payload: PatientCreate) -> Patient:
        patient = Patient(
            user_id=user.id,
            patient_id=payload.patient_id,
            first_name=payload.first_name,
            last_name=payload.last_name,
            date_of_birth=payload.date_of_birth,
            gender=payload.gender,
            consent_given=payload.consent_given,
            consent_date=datetime.now(timezone.utc).date() if payload.consent_given else None,
        )
        db.add(patient)
        db.flush()
        return patient

    def update_patient(db: Session, patient: Patient, payload: PatientUpdate) -> Patient:
        update_data = payload.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(patient, field, value)
        if "consent_given" in update_data and "consent_date" not in update_data:
            patient.consent_date = datetime.now(timezone.utc).date() if update_data["consent_given"] else None
        patient.updated_at = datetime.now(timezone.utc)
        db.add(patient)
        return patient

    def delete_patient(db: Session, patient: Patient) -> None:
        db.delete(patient)

    return {
        "list_patients": list_patients,
        "create_patient": create_patient,
        "update_patient": update_patient,
        "delete_patient": delete_patient,
    }
