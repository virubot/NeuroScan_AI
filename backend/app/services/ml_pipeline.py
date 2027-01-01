"""
Scikit-learn Classical Machine Learning Pipeline for NeuroScan AI.

Implements:
- Logistic Regression
- Random Forest
- Support Vector Machine (RBF kernel with calibrated probability estimates)
- Gradient Boosting

Supports two leakage-free feature modes:
1. 'clinical_volumetric': OASIS-1 / OASIS-2 / ADNI clinical + volumetric features
   (age, sex, educ, ses, etiv, nwbv, asf, optional mmse — CDR/Group excluded from inputs to prevent target leakage)
2. 'imaging_radiomics': Genuine MRI-derived intensity, edge, ventricular proxy, entropy, and asymmetry features
"""

import csv
from dataclasses import dataclass
from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any

import cv2
import joblib
import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC

from app.core.config import get_settings
from app.services.cnn_pipeline import CLASS_LABELS, LABEL_ALIASES
from app.services.plot_utils import (
    save_confusion_matrix_png,
    save_feature_importance_png,
    save_model_comparison_png,
)

CLINICAL_NUMERIC_FEATURES = ["age", "educ", "ses", "etiv", "nwbv", "asf", "mmse"]
CLINICAL_CATEGORICAL_FEATURES = ["sex"]

RADIOMIC_FEATURES = [
    "mean_intensity",
    "std_intensity",
    "p10_intensity",
    "p50_intensity",
    "p90_intensity",
    "iqr_intensity",
    "foreground_brain_ratio",
    "central_csf_dark_ratio",
    "cortical_edge_density",
    "hemispheric_asymmetry",
    "histogram_entropy",
]


def extract_mri_radiomic_features(gray_uint8: np.ndarray) -> dict[str, float]:
    """Extract deterministic quantitative imaging features from a 2D MRI slice."""
    resized = cv2.resize(gray_uint8, (224, 224), interpolation=cv2.INTER_AREA)
    arr = resized.astype(np.float32)

    # Foreground brain tissue mask (exclude dark background)
    fg_mask = resized > 15
    fg_vals = arr[fg_mask] if np.any(fg_mask) else arr.flatten()
    fg_ratio = float(np.mean(fg_mask))

    p10 = float(np.percentile(fg_vals, 10))
    p50 = float(np.percentile(fg_vals, 50))
    p90 = float(np.percentile(fg_vals, 90))
    iqr = float(np.percentile(fg_vals, 75) - np.percentile(fg_vals, 25))

    # Central region low-intensity proxy (ventricular area darkness)
    center = resized[64:160, 64:160]
    center_fg = center > 8
    central_csf_dark_ratio = float(np.mean((center < 60) & center_fg)) if np.any(center_fg) else 0.0

    # Cortical gradient/edge density via Sobel
    gx = cv2.Sobel(resized, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(resized, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = np.sqrt(gx * gx + gy * gy)
    cortical_edge_density = float(np.mean(grad_mag[fg_mask])) if np.any(fg_mask) else float(np.mean(grad_mag))

    # Left-right hemispheric intensity asymmetry
    left = arr[:, :112]
    right_flipped = np.fliplr(arr[:, 112:])
    asym_mask = (left > 15) | (right_flipped > 15)
    hemispheric_asymmetry = (
        float(np.mean(np.abs(left[asym_mask] - right_flipped[asym_mask])))
        if np.any(asym_mask)
        else 0.0
    )

    # Shannon entropy of foreground intensity distribution
    hist, _ = np.histogram(fg_vals, bins=32, range=(0, 256))
    probs = hist.astype(np.float64) / max(1, int(hist.sum()))
    probs = probs[probs > 0]
    entropy = float(-np.sum(probs * np.log2(probs)))

    return {
        "mean_intensity": round(float(np.mean(fg_vals)), 4),
        "std_intensity": round(float(np.std(fg_vals)), 4),
        "p10_intensity": round(p10, 4),
        "p50_intensity": round(p50, 4),
        "p90_intensity": round(p90, 4),
        "iqr_intensity": round(iqr, 4),
        "foreground_brain_ratio": round(fg_ratio, 4),
        "central_csf_dark_ratio": round(central_csf_dark_ratio, 4),
        "cortical_edge_density": round(cortical_edge_density, 4),
        "hemispheric_asymmetry": round(hemispheric_asymmetry, 4),
        "histogram_entropy": round(entropy, 4),
    }


def _to_float(val: str | float | int | None) -> float | None:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return None if np.isnan(val) else float(val)
    s = str(val).strip()
    if not s or s.lower() in {"na", "nan", "null", "none", "."}:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def load_clinical_csv_dataset(csv_path: Path, include_mmse: bool = True) -> tuple[list[dict[str, Any]], list[int], list[str]]:
    """
    Load OASIS-1, OASIS-2, or ADNI clinical/volumetric CSV rows.
    Strictly excludes CDR/Group target columns from input features to avoid target leakage.
    """
    rows: list[dict[str, Any]] = []
    labels: list[int] = []
    patient_ids: list[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for raw in reader:
            norm = {k.strip().lower(): (v.strip() if v is not None else "") for k, v in raw.items() if k}
            pid = (
                norm.get("subject id")
                or norm.get("patient_id")
                or norm.get("ptid")
                or norm.get("id")
                or norm.get("subject_id")
            )
            raw_lbl = norm.get("label") or norm.get("cdr") or norm.get("cdglobal")
            if not pid or not raw_lbl:
                continue
            lbl_idx = LABEL_ALIASES.get(raw_lbl.lower())
            if lbl_idx is None:
                continue

            feat = {
                "age": _to_float(norm.get("age")),
                "educ": _to_float(norm.get("educ") or norm.get("pteducat")),
                "ses": _to_float(norm.get("ses")),
                "etiv": _to_float(norm.get("etiv") or norm.get("icv")),
                "nwbv": _to_float(norm.get("nwbv") or norm.get("wholebrain")),
                "asf": _to_float(norm.get("asf")),
                "sex": (norm.get("m/f") or norm.get("sex") or norm.get("ptgender") or "").upper() or None,
            }
            if include_mmse:
                feat["mmse"] = _to_float(norm.get("mmse"))
            rows.append(feat)
            labels.append(lbl_idx)
            patient_ids.append(pid)

    return rows, labels, patient_ids


def _build_preprocessor(feature_mode: str, include_mmse: bool = True) -> tuple[ColumnTransformer, list[str]]:
    if feature_mode == "imaging_radiomics":
        cols = list(RADIOMIC_FEATURES)
        pre = ColumnTransformer(
            transformers=[
                ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), cols),
            ],
            remainder="drop",
        )
        return pre, cols

    num_cols = [c for c in CLINICAL_NUMERIC_FEATURES if include_mmse or c != "mmse"]
    cat_cols = list(CLINICAL_CATEGORICAL_FEATURES)
    pre = ColumnTransformer(
        transformers=[
            ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), num_cols),
            (
                "cat",
                Pipeline([
                    ("imp", SimpleImputer(strategy="most_frequent")),
                    ("ohe", OneHotEncoder(handle_unknown="ignore")),
                ]),
                cat_cols,
            ),
        ],
        remainder="drop",
    )
    return pre, num_cols + cat_cols


def _rows_to_matrix(rows: list[dict[str, Any]], feature_cols: list[str]) -> np.ndarray:
    """Convert list of dicts to object/float array compatible with ColumnTransformer by index."""
    mat: list[list[Any]] = []
    for r in rows:
        mat.append([r.get(c, np.nan) if r.get(c) is not None else np.nan for c in feature_cols])
    return np.array(mat, dtype=object)


def _build_column_index_preprocessor(feature_mode: str, include_mmse: bool = True) -> tuple[ColumnTransformer, list[str]]:
    if feature_mode == "imaging_radiomics":
        cols = list(RADIOMIC_FEATURES)
        pre = ColumnTransformer(
            transformers=[
                ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), list(range(len(cols)))),
            ],
            remainder="drop",
        )
        return pre, cols

    num_cols = [c for c in CLINICAL_NUMERIC_FEATURES if include_mmse or c != "mmse"]
    cat_cols = list(CLINICAL_CATEGORICAL_FEATURES)
    all_cols = num_cols + cat_cols
    num_idx = list(range(len(num_cols)))
    cat_idx = list(range(len(num_cols), len(all_cols)))
    pre = ColumnTransformer(
        transformers=[
            ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), num_idx),
            (
                "cat",
                Pipeline([
                    ("imp", SimpleImputer(strategy="most_frequent")),
                    ("ohe", OneHotEncoder(handle_unknown="ignore")),
                ]),
                cat_idx,
            ),
        ],
        remainder="drop",
    )
    return pre, all_cols


def _extract_feature_importances(pipe: Pipeline, feature_cols: list[str]) -> list[dict[str, Any]]:
    clf = pipe.named_steps["clf"]
    pre: ColumnTransformer = pipe.named_steps["pre"]
    try:
        out_names = list(pre.get_feature_names_out(feature_cols))
    except Exception:
        out_names = list(feature_cols)

    vals: np.ndarray | None = None
    if hasattr(clf, "feature_importances_"):
        vals = np.asarray(clf.feature_importances_, dtype=float)
    elif hasattr(clf, "coef_"):
        vals = np.mean(np.abs(np.asarray(clf.coef_, dtype=float)), axis=0)

    if vals is None or len(vals) != len(out_names):
        return []

    pairs = [
        {"feature": str(name).replace("num__", "").replace("cat__", ""), "importance": round(float(val), 5)}
        for name, val in zip(out_names, vals)
    ]
    pairs.sort(key=lambda x: x["importance"], reverse=True)
    return pairs


def train_and_compare_classical_ml(
    rows: list[dict[str, Any]],
    labels: list[int],
    patient_ids: list[str],
    bundle_path: Path,
    metadata_path: Path,
    feature_mode: str = "clinical_volumetric",
    include_mmse: bool = True,
    dataset_source: str = "OASIS",
    test_size: float = 0.2,
    seed: int = 42,
) -> dict[str, Any]:
    if len(rows) < 12 or len(set(patient_ids)) < 6:
        raise ValueError("At least 12 samples across >= 6 unique patients are required for leakage-free ML evaluation.")

    pre_proto, feature_cols = _build_column_index_preprocessor(feature_mode=feature_mode, include_mmse=include_mmse)
    X = _rows_to_matrix(rows, feature_cols)
    y = np.asarray(labels, dtype=int)
    groups = np.asarray(patient_ids)

    gss = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed)
    train_idx, test_idx = next(gss.split(X, y, groups))
    train_pids = set(groups[train_idx].tolist())
    test_pids = set(groups[test_idx].tolist())
    assert train_pids.isdisjoint(test_pids), "Patient data leakage between train and test splits!"

    X_train, y_train = X[train_idx], y[train_idx]
    X_test, y_test = X[test_idx], y[test_idx]

    present_train_classes = sorted(set(y_train.tolist()))
    if len(present_train_classes) < 2:
        raise ValueError("Training split must contain at least 2 classes.")

    estimators = {
        "logistic_regression": LogisticRegression(max_iter=2000, class_weight="balanced", random_state=seed),
        "random_forest": RandomForestClassifier(
            n_estimators=250, max_depth=10, class_weight="balanced_subsample", random_state=seed
        ),
        "svm_rbf": CalibratedClassifierCV(
            SVC(kernel="rbf", C=1.5, class_weight="balanced", random_state=seed),
            cv=3,
            ensemble=False,
        ),
        "gradient_boosting": GradientBoostingClassifier(
            n_estimators=150, learning_rate=0.05, max_depth=3, random_state=seed
        ),
    }

    trained_pipelines: dict[str, Pipeline] = {}
    comparison: list[dict[str, Any]] = []
    best_row: dict[str, Any] | None = None
    best_importances: list[dict[str, Any]] = []

    for model_key, clf in estimators.items():
        pre, _ = _build_column_index_preprocessor(feature_mode=feature_mode, include_mmse=include_mmse)
        pipe = Pipeline([("pre", pre), ("clf", clf)])
        pipe.fit(X_train, y_train)
        trained_pipelines[model_key] = pipe

        y_pred = pipe.predict(X_test)
        y_prob = pipe.predict_proba(X_test)
        pipe_classes = [int(c) for c in pipe.classes_]

        present_lbls = sorted(set(y_test.tolist()) | set(y_pred.tolist()))
        roc_auc = None
        try:
            if len(set(y_test.tolist())) == len(pipe_classes) and len(pipe_classes) >= 2:
                val = (
                    float(roc_auc_score(y_test, y_prob[:, 1]))
                    if len(pipe_classes) == 2
                    else float(roc_auc_score(y_test, y_prob, multi_class="ovr", labels=pipe_classes))
                )
                if not np.isnan(val):
                    roc_auc = val
        except ValueError:
            roc_auc = None

        cm = confusion_matrix(y_test, y_pred, labels=list(range(len(CLASS_LABELS)))).tolist()
        importances = _extract_feature_importances(pipe, feature_cols)
        row = {
            "model_name": model_key,
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "balanced_accuracy": round(float(balanced_accuracy_score(y_test, y_pred)), 4),
            "precision_macro": round(float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "recall_macro": round(float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "f1_macro": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "roc_auc_ovr": round(roc_auc, 4) if roc_auc is not None else None,
            "confusion_matrix": cm,
            "per_class": classification_report(
                y_test,
                y_pred,
                labels=present_lbls,
                target_names=[CLASS_LABELS[i] for i in present_lbls],
                output_dict=True,
                zero_division=0,
            ),
            "feature_importances": importances,
        }
        comparison.append(row)
        if best_row is None or (row["f1_macro"], row["accuracy"]) > (best_row["f1_macro"], best_row["accuracy"]):
            best_row = row
            best_importances = importances

    assert best_row is not None
    best_model_name = best_row["model_name"]
    model_version = f"sklearn-{best_model_name}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

    artifacts_dir = bundle_path.parent
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "verified_trained": True,
            "model_version": model_version,
            "best_model_name": best_model_name,
            "feature_mode": feature_mode,
            "feature_cols": feature_cols,
            "include_mmse": include_mmse,
            "dataset_source": dataset_source,
            "class_labels": CLASS_LABELS,
            "pipelines": trained_pipelines,
        },
        bundle_path,
    )

    cmp_plot = artifacts_dir / "ml_model_comparison.png"
    cm_plot = artifacts_dir / "ml_confusion_matrix.png"
    imp_plot = artifacts_dir / "ml_feature_importance.png"
    save_model_comparison_png(comparison, cmp_plot, title=f"Scikit-learn Model Comparison ({feature_mode})")
    save_confusion_matrix_png(best_row["confusion_matrix"], CLASS_LABELS, cm_plot, title=f"ML Test Confusion Matrix ({best_model_name})")
    if best_importances:
        save_feature_importance_png(best_importances, imp_plot, title=f"Feature Importances ({best_model_name})")

    metadata = {
        "verified_trained": True,
        "model_version": model_version,
        "best_model_name": best_model_name,
        "feature_mode": feature_mode,
        "feature_cols": feature_cols,
        "include_mmse": include_mmse,
        "dataset_source": dataset_source,
        "class_labels": CLASS_LABELS,
        "splits": {
            "train_samples": int(len(train_idx)),
            "test_samples": int(len(test_idx)),
            "train_patients": int(len(train_pids)),
            "test_patients": int(len(test_pids)),
            "patient_level_isolation": True,
        },
        "best_test_metrics": best_row,
        "model_comparison": comparison,
        "visualizations": {
            "model_comparison": cmp_plot.name,
            "confusion_matrix": cm_plot.name,
            "feature_importance": imp_plot.name if best_importances else None,
        },
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


@dataclass
class ClassicalMlResult:
    inference_available: bool
    checkpoint_verified: bool
    model_name: str
    model_version: str
    feature_mode: str | None
    dataset_source: str | None
    predicted_class: str | None
    confidence: float | None
    class_probabilities: dict[str, float] | None
    all_model_predictions: dict[str, dict[str, Any]] | None
    status_note: str


def load_verified_ml_bundle() -> dict[str, Any] | None:
    settings = get_settings()
    p = Path(settings.ML_BUNDLE_PATH)
    if not p.exists() or not p.is_file():
        return None
    try:
        bundle = joblib.load(p)
    except Exception:
        return None
    if not isinstance(bundle, dict) or not bundle.get("verified_trained") or "pipelines" not in bundle:
        return None
    return bundle


def get_ml_model_status() -> dict[str, Any]:
    settings = get_settings()
    bundle = load_verified_ml_bundle()
    meta_path = Path(settings.ML_METADATA_PATH)
    meta = None
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            meta = None

    return {
        "inference_available": bundle is not None,
        "checkpoint_verified": bundle is not None,
        "best_model_name": bundle.get("best_model_name") if bundle else None,
        "model_version": bundle.get("model_version") if bundle else "untrained",
        "feature_mode": bundle.get("feature_mode") if bundle else None,
        "feature_cols": bundle.get("feature_cols") if bundle else CLINICAL_NUMERIC_FEATURES + CLINICAL_CATEGORICAL_FEATURES,
        "available_models": list(bundle.get("pipelines", {}).keys()) if bundle else [
            "logistic_regression",
            "random_forest",
            "svm_rbf",
            "gradient_boosting",
        ],
        "class_labels": bundle.get("class_labels", CLASS_LABELS) if bundle else CLASS_LABELS,
        "training_metadata": meta,
        "note": (
            "Verified trained Scikit-learn classical ML model bundle loaded."
            if bundle
            else (
                "No verified trained Scikit-learn ML bundle is installed. "
                "Train on authorized OASIS/ADNI clinical or imaging-derived features via backend/scripts/train_classical_ml.py."
            )
        ),
    }


def run_classical_ml_inference(
    features: dict[str, Any],
    selected_model: str | None = None,
) -> ClassicalMlResult:
    bundle = load_verified_ml_bundle()
    if bundle is None:
        return ClassicalMlResult(
            inference_available=False,
            checkpoint_verified=False,
            model_name=selected_model or "untrained",
            model_version="untrained",
            feature_mode=None,
            dataset_source=None,
            predicted_class=None,
            confidence=None,
            class_probabilities=None,
            all_model_predictions=None,
            status_note=(
                "Classical ML inference unavailable: no verified trained Scikit-learn bundle is installed. "
                "No synthetic or random prediction was generated."
            ),
        )

    pipelines: dict[str, Pipeline] = bundle["pipelines"]
    feature_cols: list[str] = bundle["feature_cols"]
    class_labels: list[str] = bundle.get("class_labels", CLASS_LABELS)
    chosen = selected_model if selected_model in pipelines else bundle["best_model_name"]

    X = _rows_to_matrix([features], feature_cols)
    all_preds: dict[str, dict[str, Any]] = {}
    for m_name, pipe in pipelines.items():
        probs = pipe.predict_proba(X)[0]
        pipe_classes = [int(c) for c in pipe.classes_]
        prob_map = {class_labels[cls_i]: round(float(p), 4) for cls_i, p in zip(pipe_classes, probs)}
        best_pos = int(np.argmax(probs))
        best_cls_idx = pipe_classes[best_pos]
        all_preds[m_name] = {
            "predicted_class": class_labels[best_cls_idx],
            "confidence": round(float(probs[best_pos]), 4),
            "class_probabilities": prob_map,
        }

    chosen_out = all_preds[chosen]
    return ClassicalMlResult(
        inference_available=True,
        checkpoint_verified=True,
        model_name=chosen,
        model_version=str(bundle.get("model_version", "sklearn-v1")),
        feature_mode=bundle.get("feature_mode"),
        dataset_source=bundle.get("dataset_source"),
        predicted_class=chosen_out["predicted_class"],
        confidence=chosen_out["confidence"],
        class_probabilities=chosen_out["class_probabilities"],
        all_model_predictions=all_preds,
        status_note=f"Research pattern output computed by verified Scikit-learn '{chosen}' pipeline.",
    )
