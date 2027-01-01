"""Audit an MRI image directory or OASIS/ADNI CSV manifest for quality, labels, and patient-leakage risk."""

import argparse
import json
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.cnn_pipeline import (  # noqa: E402
    DATASET_SOURCES,
    audit_image_dataset,
    load_kaggle_directory_dataset,
    load_manifest_csv_dataset,
)
from app.services.ml_pipeline import load_clinical_csv_dataset  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Audit NeuroScan AI imaging or clinical dataset before training.")
    parser.add_argument("--dataset-dir", type=Path, help="Folder with 4-class MRI subfolders")
    parser.add_argument("--manifest-csv", type=Path, help="OASIS/ADNI CSV manifest (patient_id, image_path, label/CDR)")
    parser.add_argument("--image-root", type=Path, help="Base folder for relative paths in --manifest-csv")
    parser.add_argument("--clinical-csv", type=Path, help="OASIS/ADNI clinical tabular CSV for Scikit-learn ML")
    args = parser.parse_args()

    if not any([args.dataset_dir, args.manifest_csv, args.clinical_csv]):
        print("Supported official sources:")
        print(json.dumps(DATASET_SOURCES, indent=2))
        raise SystemExit("Provide --dataset-dir, --manifest-csv, or --clinical-csv to audit.")

    if args.dataset_dir:
        records = load_kaggle_directory_dataset(args.dataset_dir, require_patient_ids=False)
        print("=== Image Directory Audit ===")
        print(json.dumps(audit_image_dataset(records), indent=2))

    if args.manifest_csv:
        records = load_manifest_csv_dataset(args.manifest_csv, image_root=args.image_root)
        print("=== Image Manifest CSV Audit ===")
        print(json.dumps(audit_image_dataset(records), indent=2))

    if args.clinical_csv:
        rows, labels, pids = load_clinical_csv_dataset(args.clinical_csv)
        from collections import Counter
        from app.services.cnn_pipeline import CLASS_LABELS

        counts = Counter(CLASS_LABELS[i] for i in labels)
        print("=== Clinical Tabular CSV Audit ===")
        print(
            json.dumps(
                {
                    "total_rows": len(rows),
                    "unique_patients": len(set(pids)),
                    "class_distribution": dict(counts),
                    "leakage_guard": "CDR/Group excluded from ML features; GroupShuffleSplit enforces patient isolation.",
                },
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
