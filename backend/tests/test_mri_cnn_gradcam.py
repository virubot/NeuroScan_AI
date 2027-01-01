import cv2
from app.services.cnn_pipeline import SampleRecord, train_cnn_pipeline
from tests.conftest import (
    make_color_screenshot_png_bytes,
    make_grayscale_mri_png_bytes,
    make_nifti_gz_bytes,
)


def _auth_headers(client, email="mri_user@example.com"):
    client.post(
        "/api/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "MRI Tester", "consent_accepted": True},
    )
    tok = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def test_mri_validation_and_untrained_honesty(test_env):
    client = test_env["client"]
    headers = _auth_headers(client)

    # Reject non-MRI file extension
    bad_ext = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("notes.txt", b"not an mri", "text/plain")},
    )
    assert bad_ext.status_code == 415

    # Reject colorful screenshot
    color_png = make_color_screenshot_png_bytes()
    bad_color = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("screenshot.png", color_png, "image/png")},
    )
    assert bad_color.status_code == 422

    # Valid NIfTI MRI upload without trained model -> status must be model_unavailable, never fake prediction
    nii_bytes = make_nifti_gz_bytes(test_env["tmp_path"])
    ok_nii = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("brain_vol.nii.gz", nii_bytes, "application/gzip")},
        data={"scan_date": "2026-11-01"},
    )
    assert ok_nii.status_code == 201
    body = ok_nii.json()
    assert body["status"] == "model_unavailable"
    assert body["prediction"]["inference_available"] is False
    assert body["prediction"]["predicted_class"] is None
    assert body["analysis_metadata"]["is_volumetric"] is True
    assert body["analysis_metadata"]["num_slices"] == 8

    # Slice viewer endpoint works for NIfTI
    slice_resp = client.get(f"/api/scans/{body['id']}/slices/4", headers=headers)
    assert slice_resp.status_code == 200
    assert slice_resp.headers["content-type"] == "image/png"


def test_cnn_training_inference_and_real_gradcam(test_env):
    client = test_env["client"]
    tmp_path = test_env["tmp_path"]
    headers = _auth_headers(client, email="trained_user@example.com")

    # Build a small synthetic dataset with distinct patient IDs to verify the PyTorch training pipeline
    records = []
    ds_dir = tmp_path / "synth_ds"
    ds_dir.mkdir()
    for cls_idx in range(4):
        for p_idx in range(4):
            img_path = ds_dir / f"c{cls_idx}_p{p_idx}.png"
            img_path.write_bytes(make_grayscale_mri_png_bytes(seed=cls_idx * 10 + p_idx))
            records.append(SampleRecord(image_path=str(img_path), label_idx=cls_idx, patient_id=f"P_{cls_idx}_{p_idx}"))

    meta = train_cnn_pipeline(
        records=records,
        checkpoint_path=test_env["ckpt_file"],
        metadata_path=test_env["meta_file"],
        architecture="custom_cnn",
        epochs=2,
        batch_size=4,
    )
    assert meta["verified_trained"] is True
    assert test_env["ckpt_file"].exists()

    # Upload two MRI slices from different dates and verify real inference + real Grad-CAM + compare
    s1 = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("scan_jan.png", make_grayscale_mri_png_bytes(seed=1), "image/png")},
        data={"scan_date": "2026-01-15"},
    )
    assert s1.status_code == 201
    d1 = s1.json()
    assert d1["status"] == "completed"
    assert d1["prediction"]["inference_available"] is True
    assert d1["prediction"]["checkpoint_verified"] is True
    assert d1["prediction"]["predicted_class"] in [
        "Non-demented",
        "Very mild dementia",
        "Mild dementia",
        "Moderate dementia",
    ]
    assert 0.0 <= d1["prediction"]["confidence"] <= 1.0
    assert d1["gradcam"]["available"] is True
    assert d1["gradcam"]["has_heatmap"] is True
    assert d1["gradcam"]["has_overlay"] is True

    heatmap_img = client.get(f"/api/scans/{d1['id']}/grad-cam/image/heatmap", headers=headers)
    assert heatmap_img.status_code == 200
    assert heatmap_img.headers["content-type"] == "image/png"

    s2 = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("scan_jun.png", make_grayscale_mri_png_bytes(seed=2), "image/png")},
        data={"scan_date": "2026-06-15"},
    )
    assert s2.status_code == 201
    d2 = s2.json()

    cmp_res = client.get(f"/api/scans/compare?scan_ids={d1['id']}&scan_ids={d2['id']}", headers=headers)
    assert cmp_res.status_code == 200
    assert len(cmp_res.json()["scans"]) == 2
