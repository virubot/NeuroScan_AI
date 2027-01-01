from pathlib import Path
import uuid
import cv2
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_active_consent
from app.core.config import get_settings
from app.database.session import get_db
from app.models.ml_analysis import ClinicalMlAnalysis
from app.models.scan import MriScan
from app.models.user import User
from app.schemas.ml_analysis import ClinicalMlAnalysisOut, ClinicalMlAnalyzeRequest
from app.services.audit_service import record_activity, record_audit
from app.services.cnn_pipeline import DATASET_SOURCES
from app.services.file_service import ensure_safe_stored_path
from app.services.inference_service import get_model_status
from app.services.ml_pipeline import (
    extract_mri_radiomic_features,
    get_ml_model_status,
    load_verified_ml_bundle,
    run_classical_ml_inference,
)
from app.utils.disclaimers import RESEARCH_DISCLAIMER

router = APIRouter(prefix="/ml", tags=["machine-learning"])

ALLOWED_ARTIFACT_NAMES = {
    "cnn_confusion_matrix.png",
    "cnn_training_curves.png",
    "cnn_model_comparison.png",
    "ml_model_comparison.png",
    "ml_confusion_matrix.png",
    "ml_feature_importance.png",
}


@router.get("/status")
def get_all_ml_status(current_user: User = Depends(get_current_user)):
    return {
        "cnn": get_model_status(),
        "classical_ml": get_ml_model_status(),
        "official_datasets": DATASET_SOURCES,
    }


@router.get("/evaluation")
def get_model_evaluation(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    cnn_status = get_model_status()
    ml_status = get_ml_model_status()
    artifacts = [
        name for name in sorted(ALLOWED_ARTIFACT_NAMES) if (settings.ml_artifacts_dir / name).is_file()
    ]
    return {
        "cnn": cnn_status,
        "classical_ml": ml_status,
        "available_visualizations": artifacts,
        "dataset_sources": DATASET_SOURCES,
    }


@router.get("/artifacts/{filename}")
def get_evaluation_artifact(
    filename: str,
    current_user: User = Depends(get_current_user),
):
    if filename not in ALLOWED_ARTIFACT_NAMES:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evaluation visualization not found.")
    settings = get_settings()
    target = (settings.ml_artifacts_dir / filename).resolve()
    if not target.is_relative_to(settings.ml_artifacts_dir) or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visualization artifact has not been generated yet.")
    return FileResponse(path=str(target), media_type="image/png")


@router.post("/analyze", response_model=ClinicalMlAnalysisOut, status_code=status.HTTP_201_CREATED)
def run_ml_analysis(
    payload: ClinicalMlAnalyzeRequest,
    request: Request,
    current_user: User = Depends(require_active_consent),
    db: Session = Depends(get_db),
):
    bundle = load_verified_ml_bundle()
    extracted_features: dict = {}

    if payload.scan_id is not None:
        scan = db.query(MriScan).filter(MriScan.id == payload.scan_id, MriScan.user_id == current_user.id).first()
        if not scan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referenced MRI scan not found.")
        preview_p = ensure_safe_stored_path(scan.preview_image_path)
        if not preview_p:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="MRI preview image unavailable for feature extraction.")
        gray = cv2.imread(str(preview_p), cv2.IMREAD_GRAYSCALE)
        if gray is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Could not read MRI slice for feature extraction.")
        extracted_features = extract_mri_radiomic_features(gray)

    clinical_features = {
        k: v
        for k, v in {
            "age": payload.age,
            "sex": payload.sex,
            "educ": payload.educ,
            "ses": payload.ses,
            "etiv": payload.etiv,
            "nwbv": payload.nwbv,
            "asf": payload.asf,
            "mmse": payload.mmse,
        }.items()
        if v is not None
    }

    if not extracted_features and not clinical_features:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either a scan_id for MRI-derived features or at least one clinical/volumetric feature.",
        )

    bundle_mode = bundle.get("feature_mode") if bundle else None
    if bundle_mode == "imaging_radiomics":
        if not extracted_features:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The active classical ML bundle was trained on MRI imaging radiomics; select one of your uploaded MRI scans.",
            )
        features_to_use = extracted_features
        mode = "imaging_radiomics"
    elif bundle_mode == "clinical_volumetric":
        if not clinical_features:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The active classical ML bundle was trained on clinical/volumetric features; enter demographic/volumetric values.",
            )
        features_to_use = clinical_features
        mode = "clinical_volumetric"
    else:
        features_to_use = extracted_features if extracted_features else clinical_features
        mode = "imaging_radiomics" if extracted_features else "clinical_volumetric"

    res = run_classical_ml_inference(features_to_use, selected_model=payload.selected_model)

    record = ClinicalMlAnalysis(
        user_id=current_user.id,
        scan_id=payload.scan_id,
        model_name=res.model_name,
        model_version=res.model_version,
        feature_mode=res.feature_mode or mode,
        dataset_source=res.dataset_source,
        input_features=features_to_use,
        predicted_class=res.predicted_class,
        confidence=res.confidence,
        class_probabilities=res.class_probabilities,
        all_model_predictions=res.all_model_predictions,
        inference_available=res.inference_available,
        checkpoint_verified=res.checkpoint_verified,
        status_note=res.status_note,
        research_output=True,
        disclaimer_text=RESEARCH_DISCLAIMER,
    )
    db.add(record)
    db.flush()

    ip = request.client.host if request.client else None
    record_activity(
        db,
        current_user.id,
        "ml_analysis",
        "ml_analysis",
        str(record.id),
        f"Ran classical ML ({record.feature_mode}) — {record.predicted_class or 'model unavailable'}",
    )
    record_audit(db, "ML_ANALYZE", user_id=current_user.id, resource_type="ml_analysis", resource_id=str(record.id), ip_address=ip, status_code=201)
    db.commit()
    db.refresh(record)
    return record


@router.get("/analyses", response_model=list[ClinicalMlAnalysisOut])
def list_ml_analyses(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ClinicalMlAnalysis)
        .filter(ClinicalMlAnalysis.user_id == current_user.id)
        .order_by(ClinicalMlAnalysis.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


@router.delete("/analyses/{analysis_id}")
def delete_ml_analysis(
    analysis_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(ClinicalMlAnalysis)
        .filter(ClinicalMlAnalysis.id == analysis_id, ClinicalMlAnalysis.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ML analysis record not found.")
    db.delete(rec)
    db.commit()
    return {"detail": "Classical ML analysis record deleted."}
