import csv
from app.services.ml_pipeline import load_clinical_csv_dataset, train_and_compare_classical_ml
from tests.conftest import make_grayscale_mri_png_bytes


def _auth_headers(client, email="ml_user@example.com"):
    client.post(
        "/api/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "ML Tester", "consent_accepted": True},
    )
    tok = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def test_classical_ml_untrained_honesty_and_trained_comparison(test_env):
    client = test_env["client"]
    tmp_path = test_env["tmp_path"]
    headers = _auth_headers(client)

    # Untrained ML status & inference must be honest
    st = client.get("/api/ml/status", headers=headers)
    assert st.status_code == 200
    assert st.json()["classical_ml"]["inference_available"] is False

    untrained_run = client.post(
        "/api/ml/analyze",
        headers=headers,
        json={"age": 74, "sex": "F", "educ": 16, "ses": 2, "etiv": 1480, "nwbv": 0.73, "asf": 1.19, "mmse": 27},
    )
    assert untrained_run.status_code == 201
    assert untrained_run.json()["inference_available"] is False
    assert untrained_run.json()["predicted_class"] is None

    # Train Scikit-learn models on synthetic OASIS-like clinical CSV fixture (unit test only)
    csv_path = tmp_path / "oasis_test.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["Subject ID", "M/F", "Age", "EDUC", "SES", "MMSE", "CDR", "eTIV", "nWBV", "ASF"])
        cdrs = [0, 0.5, 1, 2]
        for pid in range(24):
            cdr = cdrs[pid % 4]
            for visit in range(2):
                writer.writerow([
                    f"OAS2_{pid:04d}",
                    "F" if pid % 2 == 0 else "M",
                    65 + (pid % 20) + visit,
                    12 + (pid % 6),
                    1 + (pid % 4),
                    30 - int(cdr * 4),
                    cdr,
                    1400 + pid * 10,
                    round(0.80 - cdr * 0.05, 3),
                    round(1.25 - pid * 0.01, 3),
                ])

    rows, labels, pids = load_clinical_csv_dataset(csv_path, include_mmse=True)
    assert len(rows) == 48
    # Verify CDR target leakage excluded from input features
    assert "cdr" not in rows[0]

    meta = train_and_compare_classical_ml(
        rows=rows,
        labels=labels,
        patient_ids=pids,
        bundle_path=test_env["ml_bundle_file"],
        metadata_path=test_env["ml_meta_file"],
        feature_mode="clinical_volumetric",
        dataset_source="OASIS-test",
        seed=42,
    )
    assert meta["verified_trained"] is True
    assert meta["splits"]["patient_level_isolation"] is True
    assert {r["model_name"] for r in meta["model_comparison"]} == {
        "logistic_regression",
        "random_forest",
        "svm_rbf",
        "gradient_boosting",
    }

    # Evaluation endpoint & PNG visualization artifact
    ev = client.get("/api/ml/evaluation", headers=headers)
    assert ev.status_code == 200
    assert ev.json()["classical_ml"]["inference_available"] is True
    assert "ml_model_comparison.png" in ev.json()["available_visualizations"]

    art = client.get("/api/ml/artifacts/ml_model_comparison.png", headers=headers)
    assert art.status_code == 200
    assert art.headers["content-type"] == "image/png"

    # Run verified classical ML inference via API
    trained_run = client.post(
        "/api/ml/analyze",
        headers=headers,
        json={"selected_model": "random_forest", "age": 78, "sex": "M", "educ": 14, "ses": 2, "etiv": 1510, "nwbv": 0.69, "asf": 1.15, "mmse": 22},
    )
    assert trained_run.status_code == 201
    body = trained_run.json()
    assert body["inference_available"] is True
    assert body["checkpoint_verified"] is True
    assert body["predicted_class"] is not None
    assert len(body["all_model_predictions"]) == 4

    # Radiomics volume-info check on uploaded scan
    up = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("slice.png", make_grayscale_mri_png_bytes(seed=5), "image/png")},
    )
    assert up.status_code == 201
    vol_info = client.get(f"/api/scans/{up.json()['id']}/volume-info", headers=headers)
    assert vol_info.status_code == 200
    assert "hemispheric_asymmetry" in vol_info.json()["radiomic_features"]
