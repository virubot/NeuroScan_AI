"""CLI entrypoint for training and comparing NeuroScan AI PyTorch CNN models on authorized datasets."""

import argparse
import json
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.services.cnn_pipeline import (  # noqa: E402
    DATASET_SOURCES,
    audit_image_dataset,
    load_kaggle_directory_dataset,
    load_manifest_csv_dataset,
    train_and_compare_cnn_models,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train & compare NeuroScan AI PyTorch CNN classifiers.")
    parser.add_argument("--dataset-dir", type=Path, help="Root folder containing 4-class MRI subfolders")
    parser.add_argument("--manifest-csv", type=Path, help="CSV manifest with patient_id, image_path, label/CDR")
    parser.add_argument("--image-root", type=Path, help="Optional root directory for relative image paths in CSV")
    parser.add_argument("--dataset-source", choices=list(DATASET_SOURCES.keys()), default="KAGGLE")
    parser.add_argument(
        "--archs",
        nargs="+",
        choices=["custom_cnn", "resnet18", "densenet121"],
        default=["custom_cnn", "resnet18"],
        help="One or more CNN architectures to train and compare on identical patient-level splits",
    )
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--patience", type=int, default=4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--pretrained", action="store_true", help="Initialize transfer backbones with ImageNet weights")
    parser.add_argument(
        "--require-patient-ids",
        action="store_true",
        help="Abort directory training if filenames lack explicit patient IDs (prevents slice leakage)",
    )
    args = parser.parse_args()

    if not args.dataset_dir and not args.manifest_csv:
        raise SystemExit("Provide either --dataset-dir or --manifest-csv.")

    settings = get_settings()
    if args.manifest_csv:
        records = load_manifest_csv_dataset(args.manifest_csv, image_root=args.image_root)
    else:
        records = load_kaggle_directory_dataset(args.dataset_dir, require_patient_ids=args.require_patient_ids)

    if not records:
        raise SystemExit("No valid labeled MRI samples found in the provided dataset path.")

    audit = audit_image_dataset(records)
    print("Dataset Audit:", json.dumps(audit, indent=2))

    metadata = train_and_compare_cnn_models(
        records=records,
        checkpoint_path=Path(settings.CNN_CHECKPOINT_PATH),
        metadata_path=Path(settings.CNN_METADATA_PATH),
        architectures=args.archs,
        epochs=args.epochs,
        batch_size=args.batch_size,
        lr=args.lr,
        patience=args.patience,
        seed=args.seed,
        dataset_source=args.dataset_source,
        pretrained=args.pretrained,
    )
    print("Best architecture:", metadata["architecture"])
    print("Model version:", metadata["model_version"])
    print("Test metrics:", json.dumps(metadata["test_metrics"], indent=2))
    print("Visualizations saved:", metadata["visualizations"])


if __name__ == "__main__":
    main()
