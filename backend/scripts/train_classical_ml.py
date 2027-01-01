"""CLI entrypoint for training & comparing Scikit-learn classical ML models on clinical or MRI-derived features."""

import argparse
import json
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.services.cnn_pipeline import (  # noqa: E402
    _load_mri_slice_gray,
    load_kaggle_directory_dataset,
    load_manifest_csv_dataset,
)
from app.services.ml_pipeline import (  # noqa: E402
    extract_mri_radiomic_features,
    load_clinical_csv_dataset,
    train_and_compare_classical_ml,
)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Train & compare Logistic Regression, Random Forest, SVM, and Gradient Boosting."
    )
    parser.add_argument("--clinical-csv", type=Path, help="OASIS-1/2 or ADNI clinical/volumetric CSV file")
    parser.add_argument("--dataset-dir", type=Path, help="4-class MRI folder to extract imaging radiomic features from")
    parser.add_argument("--manifest-csv", type=Path, help="MRI CSV manifest to extract imaging radiomic features from")
    parser.add_argument("--image-root", type=Path, help="Base folder for relative image paths in --manifest-csv")
    parser.add_argument("--dataset-source", default="OASIS")
    parser.add_argument("--exclude-mmse", action="store_true", help="Exclude MMSE from clinical features (imaging+demographics only)")
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if not any([args.clinical_csv, args.dataset_dir, args.manifest_csv]):
        raise SystemExit("Provide --clinical-csv, --dataset-dir, or --manifest-csv.")

    settings = get_settings()

    if args.clinical_csv:
        rows, labels, patient_ids = load_clinical_csv_dataset(
            args.clinical_csv,
            include_mmse=not args.exclude_mmse,
        )
        feature_mode = "clinical_volumetric"
    else:
        records = (
            load_manifest_csv_dataset(args.manifest_csv, image_root=args.image_root)
            if args.manifest_csv
            else load_kaggle_directory_dataset(args.dataset_dir, require_patient_ids=False)
        )
        rows = [extract_mri_radiomic_features(_load_mri_slice_gray(r.image_path)) for r in records]
        labels = [r.label_idx for r in records]
        patient_ids = [r.patient_id for r in records]
        feature_mode = "imaging_radiomics"

    if not rows:
        raise SystemExit("No valid training rows found.")

    metadata = train_and_compare_classical_ml(
        rows=rows,
        labels=labels,
        patient_ids=patient_ids,
        bundle_path=Path(settings.ML_BUNDLE_PATH),
        metadata_path=Path(settings.ML_METADATA_PATH),
        feature_mode=feature_mode,
        include_mmse=not args.exclude_mmse,
        dataset_source=args.dataset_source,
        test_size=args.test_size,
        seed=args.seed,
    )
    print("Best classical ML model:", metadata["best_test_metrics"]["model_name"])
    print("Model comparison:")
    print(
        json.dumps(
            [
                {
                    "model": r["model_name"],
                    "accuracy": r["accuracy"],
                    "balanced_accuracy": r["balanced_accuracy"],
                    "f1_macro": r["f1_macro"],
                    "roc_auc_ovr": r["roc_auc_ovr"],
                }
                for r in metadata["model_comparison"]
            ],
            indent=2,
        )
    )


if __name__ == "__main__":
    main()

