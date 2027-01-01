from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.scan import GradCamVisualization, MriScan
from app.models.user import User
from app.schemas.scan import GradCamOut
from app.services.file_service import ensure_safe_stored_path, get_mri_extension
from app.services.gradcam_service import generate_real_gradcam
from app.services.mri_service import preprocess_mri_file
from app.utils.disclaimers import GRADCAM_DISCLAIMER

router = APIRouter(prefix="/scans", tags=["gradcam"])


def _serialize_gradcam(gc: GradCamVisualization, scan_id: uuid.UUID) -> GradCamOut:
    return GradCamOut(
        id=gc.id,
        scan_id=scan_id,
        target_layer=gc.target_layer,
        predicted_class=gc.predicted_class,
        model_version=gc.model_version,
        available=gc.available,
        has_original=bool(gc.original_slice_path),
        has_heatmap=bool(gc.heatmap_path),
        has_overlay=bool(gc.overlay_path),
        limitation_note=gc.limitation_note,
        created_at=gc.created_at,
    )


@router.get("/{scan_id}/grad-cam", response_model=GradCamOut)
def get_gradcam_metadata(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == current_user.id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MRI scan not found.")
    if not scan.gradcam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grad-CAM visualization not found for this scan.")
    return _serialize_gradcam(scan.gradcam, scan.id)


@router.post("/{scan_id}/grad-cam", response_model=GradCamOut)
def regenerate_gradcam(
    scan_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == current_user.id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MRI scan not found.")
    ext = get_mri_extension(scan.file_name)
    prep = preprocess_mri_file(Path(scan.file_path), ext, current_user.id)
    out = generate_real_gradcam(prep.tensor_array, prep.preview_path, current_user.id)

    if scan.gradcam:
        gc = scan.gradcam
        gc.original_slice_path = str(out.original_slice_path) if out.original_slice_path else None
        gc.heatmap_path = str(out.heatmap_path) if out.heatmap_path else None
        gc.overlay_path = str(out.overlay_path) if out.overlay_path else None
        gc.target_layer = out.target_layer
        gc.predicted_class = out.predicted_class
        gc.model_version = out.model_version
        gc.available = out.available
    else:
        gc = GradCamVisualization(
            scan_id=scan.id,
            prediction_id=scan.prediction.id if scan.prediction else None,
            user_id=current_user.id,
            original_slice_path=str(out.original_slice_path) if out.original_slice_path else None,
            heatmap_path=str(out.heatmap_path) if out.heatmap_path else None,
            overlay_path=str(out.overlay_path) if out.overlay_path else None,
            target_layer=out.target_layer,
            predicted_class=out.predicted_class,
            model_version=out.model_version,
            available=out.available,
            limitation_note=GRADCAM_DISCLAIMER,
        )
        db.add(gc)
    db.commit()
    db.refresh(gc)
    return _serialize_gradcam(gc, scan.id)


@router.get("/{scan_id}/grad-cam/{kind}")
def get_gradcam_image(
    scan_id: uuid.UUID,
    kind: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if kind not in {"original", "heatmap", "overlay"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image kind. Must be original, heatmap, or overlay.")
    scan = db.query(MriScan).filter(MriScan.id == scan_id, MriScan.user_id == current_user.id).first()
    if not scan or not scan.gradcam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grad-CAM visualization not found.")

    raw_path = {
        "original": scan.gradcam.original_slice_path or scan.preview_image_path,
        "heatmap": scan.gradcam.heatmap_path,
        "overlay": scan.gradcam.overlay_path,
    }[kind]
    p = ensure_safe_stored_path(raw_path)
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requested Grad-CAM image is unavailable (requires a trained model checkpoint).")
    return FileResponse(path=str(p), media_type="image/png")
