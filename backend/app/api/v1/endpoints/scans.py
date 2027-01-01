from datetime import date
from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_active_consent
from app.core.config import get_settings
from app.core.rate_limit import client_identifier, rate_limiter
from app.database.session import get_db
from app.models.patient import Patient
from app.models.scan import GradCamVisualization, MriAnalysisMetadata, MriPrediction, MriScan
from app.models.user import User
from app.schemas.scan import MriCompareOut, MriScanOut
from app.services.audit_service import record_activity, record_audit
from app.services.dashboard_service import serialize_scan
from app.services.file_service import (
    ensure_safe_stored_path,
    get_mri_extension,
    read_upload_limited,
    save_private_file,
    validate_mri_bytes,
)
from app.services.gradcam_service import generate_real_gradcam
from app.services.inference_service import get_model_status, run_mri_inference
from app.services.ml_pipeline import extract_mri_radiomic_features
from app.services.mri_service import get_nifti_plane_counts, preprocess_mri_file, render_nifti_slice_png
from app.utils.disclaimers import CNN_DISCLAIMER, GRADCAM_DISCLAIMER, RESEARCH_DISCLAIMER

router = APIRouter(prefix="/scans", tags=["scans"])


def _get_owned_scan(db: Session, scan_id: uuid.UUID, user: User) -> MriScan:
    scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == user.id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MRI scan not found.")
    return scan


def _run_analysis_pipeline(db: Session, scan: MriScan, user: User, ext: str) -> None:
    scan.status = "processing"
    db.flush()

    prep = preprocess_mri_file(Path(scan.file_path), ext, user.id)
    scan.preview_image_path = str(prep.preview_path)
    scan.modality = prep.modality

    if scan.analysis_metadata:
        meta = scan.analysis_metadata
        meta.image_width = prep.image_width
        meta.image_height = prep.image_height
        meta.num_slices = prep.num_slices
        meta.is_volumetric = prep.is_volumetric
        meta.voxel_spacing = prep.voxel_spacing
        meta.preprocessing_steps = prep.preprocessing_steps
        meta.mean_intensity = prep.mean_intensity
        meta.std_intensity = prep.std_intensity
    else:
        db.add(
            MriAnalysisMetadata(
                scan_id=scan.id,
                user_id=user.id,
                image_width=prep.image_width,
                image_height=prep.image_height,
                num_slices=prep.num_slices,
                is_volumetric=prep.is_volumetric,
                voxel_spacing=prep.voxel_spacing,
                preprocessing_steps=prep.preprocessing_steps,
                mean_intensity=prep.mean_intensity,
                std_intensity=prep.std_intensity,
            )
        )

    inf = run_mri_inference(prep.tensor_array)
    if scan.prediction:
        pred = scan.prediction
        pred.predicted_class = inf.predicted_class
        pred.confidence = inf.confidence
        pred.class_probabilities = inf.class_probabilities
        pred.model_name = inf.model_name
        pred.model_version = inf.model_version
        pred.checkpoint_verified = inf.checkpoint_verified
        pred.inference_available = inf.inference_available
        pred.status_note = inf.status_note
    else:
        pred = MriPrediction(
            scan_id=scan.id,
            user_id=user.id,
            predicted_class=inf.predicted_class,
            confidence=inf.confidence,
            class_probabilities=inf.class_probabilities,
            model_name=inf.model_name,
            model_version=inf.model_version,
            checkpoint_verified=inf.checkpoint_verified,
            inference_available=inf.inference_available,
            status_note=inf.status_note,
            research_output=True,
            disclaimer_text=CNN_DISCLAIMER,
        )
        db.add(pred)
        db.flush()

    gcam = generate_real_gradcam(prep.tensor_array, prep.preview_path, user.id)
    if scan.gradcam:
        gc = scan.gradcam
        gc.prediction_id = pred.id
        gc.original_slice_path = str(gcam.original_slice_path) if gcam.original_slice_path else None
        gc.heatmap_path = str(gcam.heatmap_path) if gcam.heatmap_path else None
        gc.overlay_path = str(gcam.overlay_path) if gcam.overlay_path else None
        gc.target_layer = gcam.target_layer
        gc.predicted_class = gcam.predicted_class
        gc.model_version = gcam.model_version
        gc.available = gcam.available
    else:
        db.add(
            GradCamVisualization(
                scan_id=scan.id,
                prediction_id=pred.id,
                user_id=user.id,
                original_slice_path=str(gcam.original_slice_path) if gcam.original_slice_path else None,
                heatmap_path=str(gcam.heatmap_path) if gcam.heatmap_path else None,
                overlay_path=str(gcam.overlay_path) if gcam.overlay_path else None,
                target_layer=gcam.target_layer,
                predicted_class=gcam.predicted_class,
                model_version=gcam.model_version,
                available=gcam.available,
                limitation_note=GRADCAM_DISCLAIMER,
            )
        )

    scan.status = "completed" if inf.inference_available else "model_unavailable"
    scan.error_message = None if inf.inference_available else inf.status_note


@router.get("/model-status")
def model_status(current_user: User = Depends(get_current_user)):
    return get_model_status()


@router.get("/compare", response_model=MriCompareOut)
def compare_scans(
    scan_ids: list[uuid.UUID] = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scans = (
        db.query(MriScan)
        .filter(MriScan.user_id == current_user.id, MriScan.id.in_(scan_ids))
        .order_by(MriScan.scan_date.asc().nulls_last(), MriScan.created_at.asc())
        .all()
    )
    if len(scans) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Select at least 2 of your MRI scans to compare.")
    return MriCompareOut(
        scans=[serialize_scan(s) for s in scans],
        comparison_note=(
            "Side-by-side historical MRI comparison is for informational tracking only. "
            "Changes in automated model outputs alone do not establish clinical disease progression."
        ),
    )


@router.post("/", response_model=MriScanOut, status_code=status.HTTP_201_CREATED)
async def upload_mri_scan(
    request: Request,
    file: UploadFile = File(...),
    scan_date: date | None = Form(default=None),
    patient_id: uuid.UUID | None = Form(default=None),
    current_user: User = Depends(require_active_consent),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "upload_mri", str(current_user.id)), settings.RATE_LIMIT_UPLOAD_PER_MIN)

    if patient_id is not None:
        owned_patient = db.query(Patient).filter(Patient.id == patient_id, Patient.user_id == current_user.id).first()
        if not owned_patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient record not found.")

    raw_bytes = await read_upload_limited(file, settings.MAX_MRI_SIZE_MB)
    ext, mime_type = validate_mri_bytes(file.filename or "scan.png", raw_bytes)
    dest, file_hash = save_private_file(settings.uploads_mri_path, current_user.id, ext, raw_bytes)

    scan = MriScan(
        user_id=current_user.id,
        patient_id=patient_id,
        file_name=Path(file.filename or f"scan{ext}").name,
        file_path=str(dest),
        file_size=len(raw_bytes),
        file_hash=file_hash,
        mime_type=mime_type,
        scan_date=scan_date,
        status="uploaded",
        research_output=True,
        disclaimer_text=RESEARCH_DISCLAIMER,
    )
    db.add(scan)
    db.flush()

    try:
        _run_analysis_pipeline(db, scan, current_user, ext)
    except HTTPException:
        dest.unlink(missing_ok=True)
        db.rollback()
        raise
    except Exception as exc:
        scan.status = "failed"
        scan.error_message = str(exc)

    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "mri_uploaded", "scan", str(scan.id), f"Uploaded MRI scan '{scan.file_name}'")
    record_audit(db, "MRI_UPLOAD", user_id=current_user.id, resource_type="scan", resource_id=str(scan.id), ip_address=ip, status_code=201)
    db.commit()
    db.refresh(scan)
    return serialize_scan(scan)


@router.get("/", response_model=list[MriScanOut])
def list_my_scans(
    patient_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(MriScan).filter(MriScan.user_id == current_user.id)
    if patient_id is not None:
        q = q.filter(MriScan.patient_id == patient_id)
    scans = (
        q.order_by(MriScan.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [serialize_scan(s) for s in scans]


@router.get("/{scan_id}", response_model=MriScanOut)
def get_scan_detail(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    return serialize_scan(scan)


@router.post("/{scan_id}/analyze", response_model=MriScanOut)
def reanalyze_scan(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    ext = get_mri_extension(scan.file_name)
    _run_analysis_pipeline(db, scan, current_user, ext)
    record_activity(db, current_user.id, "mri_analyzed", "scan", str(scan.id), f"Re-ran MRI analysis for '{scan.file_name}'")
    db.commit()
    db.refresh(scan)
    return serialize_scan(scan)


@router.get("/{scan_id}/preview")
def get_scan_preview(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    p = ensure_safe_stored_path(scan.preview_image_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preview image not available.")
    return FileResponse(path=str(p), media_type="image/png")


@router.get("/{scan_id}/slices/{slice_idx}")
def get_nifti_slice(
    scan_id: uuid.UUID,
    slice_idx: int,
    plane: str = Query(default="axial", pattern="^(axial|coronal|sagittal)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    p = ensure_safe_stored_path(scan.file_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MRI file not found.")
    ext = get_mri_extension(scan.file_name)
    if ext not in {".nii", ".nii.gz", ".dcm"}:
        preview = ensure_safe_stored_path(scan.preview_image_path)
        if not preview:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Slice image not available.")
        return FileResponse(path=str(preview), media_type="image/png")
    png_bytes = render_nifti_slice_png(p, slice_idx, plane=plane)
    return Response(content=png_bytes, media_type="image/png")


@router.get("/{scan_id}/volume-info")
def get_scan_volume_info(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    import cv2

    scan = _get_owned_scan(db, scan_id, current_user)
    ext = get_mri_extension(scan.file_name)
    plane_counts = {"axial": 1, "coronal": 1, "sagittal": 1}
    if ext in {".nii", ".nii.gz", ".dcm"}:
        p = ensure_safe_stored_path(scan.file_path)
        if p:
            plane_counts = get_nifti_plane_counts(p)

    radiomics = None
    prev_p = ensure_safe_stored_path(scan.preview_image_path)
    if prev_p:
        gray = cv2.imread(str(prev_p), cv2.IMREAD_GRAYSCALE)
        if gray is not None:
            radiomics = extract_mri_radiomic_features(gray)

    return {
        "scan_id": str(scan.id),
        "is_volumetric": bool(scan.analysis_metadata.is_volumetric) if scan.analysis_metadata else False,
        "planes": plane_counts,
        "radiomic_features": radiomics,
    }


@router.get("/{scan_id}/file")
def download_scan_file(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    p = ensure_safe_stored_path(scan.file_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored MRI file not found.")
    return FileResponse(path=str(p), filename=scan.file_name, media_type=scan.mime_type)


@router.delete("/{scan_id}")
def delete_scan(
    scan_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    for raw in [
        scan.file_path,
        scan.preview_image_path,
        scan.gradcam.original_slice_path if scan.gradcam else None,
        scan.gradcam.heatmap_path if scan.gradcam else None,
        scan.gradcam.overlay_path if scan.gradcam else None,
    ]:
        safe = ensure_safe_stored_path(raw)
        if safe:
            safe.unlink(missing_ok=True)
    name = scan.file_name
    db.delete(scan)
    ip = request.client.host if request.client else None
    record_activity(db, current_user.id, "mri_deleted", "scan", str(scan_id), f"Deleted MRI scan '{name}'")
    record_audit(db, "MRI_DELETE", user_id=current_user.id, resource_type="scan", resource_id=str(scan_id), ip_address=ip, status_code=200)
    db.commit()
    return {"detail": "MRI scan deleted permanently."}
