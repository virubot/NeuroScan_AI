"""
PyTorch CNN training, evaluation, comparison, and dataset pipeline for NeuroScan AI.

Supports:
- CustomNeuroScanCNN (lightweight baseline CNN)
- ResNet18TransferCNN (transfer learning architecture)
- DenseNet121TransferCNN (medical imaging dense transfer architecture)
- Dataset loaders for OASIS, ADNI, and Kaggle Alzheimer's MRI folder/CSV manifests
- Strict patient-level train/val/test splitting (prevents patient slice data leakage)
- Class-balanced loss, early stopping, checkpoint saving, model comparison, and evaluation plots
"""

import csv
from datetime import datetime, timezone
import json
from dataclasses import dataclass
from pathlib import Path
import random
import re
from typing import Any

import cv2
import nibabel as nib
import numpy as np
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
from sklearn.utils.class_weight import compute_class_weight
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import models

from app.services.plot_utils import (
    save_confusion_matrix_png,
    save_model_comparison_png,
    save_training_curves_png,
)

CLASS_LABELS = [
    "Non-demented",
    "Very mild dementia",
    "Mild dementia",
    "Moderate dementia",
]

LABEL_ALIASES = {
    "0": 0,
    "0.0": 0,
    "cn": 0,
    "nondemented": 0,
    "non_demented": 0,
    "non-demented": 0,
    "non demented": 0,
    "normal": 0,
    "0.5": 1,
    "verymilddemented": 1,
    "very_mild_dementia": 1,
    "very mild dementia": 1,
    "very mild demented": 1,
    "1": 2,
    "1.0": 2,
    "mci": 1,
    "milddemented": 2,
    "mild_dementia": 2,
    "mild dementia": 2,
    "mild demented": 2,
    "ad": 2,
    "2": 3,
    "2.0": 3,
    "moderatedemented": 3,
    "moderate_dementia": 3,
    "moderate dementia": 3,
    "moderate demented": 3,
}

DATASET_SOURCES = {
    "OASIS": {
        "name": "OASIS Brain Repository (OASIS-1 / OASIS-2 / OASIS-3)",
        "url": "https://sites.wustl.edu/oasisbrains/datasets/",
        "access": "Data Use Agreement registration required at oasis-brains.org / NITRC / XNAT Central",
        "expected_layout": "CSV manifest with columns: patient_id, image_path, label (or CDR)",
    },
    "ADNI": {
        "name": "Alzheimer's Disease Neuroimaging Initiative (ADNI)",
        "url": "https://adni.loni.usc.edu/",
        "access": "Institutional account, DUA acceptance, and committee approval required via LONI IDA",
        "expected_layout": "CSV manifest with columns: PTID (or patient_id), image_path, label (or CDGLOBAL/DX)",
    },
    "KAGGLE": {
        "name": "Kaggle Alzheimer's MRI Dataset (4-class)",
        "url": "https://www.kaggle.com/datasets",
        "access": "Kaggle account & API key (kaggle.json) required; use OAS1_XXXX patient-ID-preserving releases to prevent slice leakage",
        "expected_layout": "Directory with 4 class subfolders (NonDemented, VeryMildDemented, MildDemented, ModerateDemented)",
    },
}

SUBJECT_TOKEN_RE = re.compile(r"(OAS\d+_\d{4}|sub-[A-Za-z0-9]+|\d{3}_S_\d{4}|P_\d+_\d+)", re.IGNORECASE)


class CustomNeuroScanCNN(nn.Module):
    def __init__(self, num_classes: int = 4) -> None:
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=False),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=False),
            nn.MaxPool2d(2),
            nn.Conv2d(64, 128, kernel_size=3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(inplace=False),
            nn.MaxPool2d(2),
            nn.Conv2d(128, 256, kernel_size=3, padding=1),
            nn.BatchNorm2d(256),
            nn.ReLU(inplace=False),
        )
        self.pool = nn.AdaptiveAvgPool2d((1, 1))
        self.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(256, 128),
            nn.ReLU(inplace=False),
            nn.Dropout(0.2),
            nn.Linear(128, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.features(x)
        x = self.pool(x).flatten(1)
        return self.classifier(x)


class ResNet18TransferCNN(nn.Module):
    def __init__(self, num_classes: int = 4, pretrained: bool = False) -> None:
        super().__init__()
        weights = models.ResNet18_Weights.DEFAULT if pretrained else None
        backbone = models.resnet18(weights=weights)
        for mod in backbone.modules():
            if isinstance(mod, nn.ReLU):
                mod.inplace = False
        in_features = backbone.fc.in_features
        backbone.fc = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_features, num_classes),
        )
        self.backbone = backbone

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.backbone(x)


class DenseNet121TransferCNN(nn.Module):
    def __init__(self, num_classes: int = 4, pretrained: bool = False) -> None:
        super().__init__()
        weights = models.DenseNet121_Weights.DEFAULT if pretrained else None
        backbone = models.densenet121(weights=weights)
        for mod in backbone.modules():
            if isinstance(mod, nn.ReLU):
                mod.inplace = False
        in_features = backbone.classifier.in_features
        backbone.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_features, num_classes),
        )
        self.backbone = backbone

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.backbone(x)


def build_model(architecture: str = "custom_cnn", num_classes: int = 4, pretrained: bool = False) -> nn.Module:
    if architecture == "resnet18":
        return ResNet18TransferCNN(num_classes=num_classes, pretrained=pretrained)
    if architecture == "densenet121":
        return DenseNet121TransferCNN(num_classes=num_classes, pretrained=pretrained)
    return CustomNeuroScanCNN(num_classes=num_classes)


def get_target_gradcam_layer(model: nn.Module, architecture: str) -> tuple[nn.Module, str]:
    if architecture == "resnet18" and hasattr(model, "backbone"):
        return model.backbone.layer4[-1], "backbone.layer4[-1]"
    if architecture == "densenet121" and hasattr(model, "backbone"):
        return model.backbone.features[-1], "backbone.features[-1]"
    if hasattr(model, "features"):
        return model.features[-1], "features[-1]"
    raise ValueError(f"Unsupported architecture for Grad-CAM: {architecture}")


@dataclass
class SampleRecord:
    image_path: str
    label_idx: int
    patient_id: str


def _load_mri_slice_gray(image_path: str) -> np.ndarray:
    p = Path(image_path)
    lower = p.name.lower()
    if lower.endswith(".nii") or lower.endswith(".nii.gz"):
        img = nib.load(str(p))
        data = img.get_fdata()
        while data.ndim > 3:
            data = data[..., 0]
        slice_2d = np.rot90(data[:, :, data.shape[2] // 2]) if data.ndim == 3 else np.rot90(data)
        arr = np.nan_to_num(np.asarray(slice_2d, dtype=np.float32), nan=0.0, posinf=0.0, neginf=0.0)
        mn, mx = float(arr.min()), float(arr.max())
        if mx - mn < 1e-6:
            return np.zeros(arr.shape, dtype=np.uint8)
        return np.clip((arr - mn) / (mx - mn) * 255.0, 0, 255).astype(np.uint8)

    img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise FileNotFoundError(f"Cannot read MRI image: {image_path}")
    return img


class MriImageDataset(Dataset):
    def __init__(self, records: list[SampleRecord], augment: bool = False) -> None:
        self.records = records
        self.augment = augment

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        rec = self.records[idx]
        img = _load_mri_slice_gray(rec.image_path)
        img = cv2.resize(img, (224, 224), interpolation=cv2.INTER_AREA)
        if self.augment and random.random() > 0.5:
            img = cv2.flip(img, 1)
        rgb = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB).astype(np.float32) / 255.0
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        norm = np.transpose((rgb - mean) / std, (2, 0, 1))
        return torch.from_numpy(norm), rec.label_idx


def patient_level_split(
    records: list[SampleRecord],
    test_size: float = 0.15,
    val_size: float = 0.15,
    seed: int = 42,
) -> tuple[list[SampleRecord], list[SampleRecord], list[SampleRecord]]:
    if len(records) < 6:
        raise ValueError("At least 6 sample records are required for patient-level train/val/test splitting.")
    unique_patients = {r.patient_id for r in records}
    if len(unique_patients) < 3:
        raise ValueError("At least 3 distinct patient IDs are required for train/val/test patient isolation.")

    groups = np.array([r.patient_id for r in records])
    labels = np.array([r.label_idx for r in records])

    gss_test = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed)
    train_val_idx, test_idx = next(gss_test.split(records, labels, groups))
    train_val_records = [records[i] for i in train_val_idx]
    test_records = [records[i] for i in test_idx]

    val_rel = val_size / max(1e-6, (1.0 - test_size))
    tv_groups = np.array([r.patient_id for r in train_val_records])
    tv_labels = np.array([r.label_idx for r in train_val_records])
    gss_val = GroupShuffleSplit(n_splits=1, test_size=val_rel, random_state=seed)
    train_idx, val_idx = next(gss_val.split(train_val_records, tv_labels, tv_groups))

    train_records = [train_val_records[i] for i in train_idx]
    val_records = [train_val_records[i] for i in val_idx]

    train_pids = {r.patient_id for r in train_records}
    val_pids = {r.patient_id for r in val_records}
    test_pids = {r.patient_id for r in test_records}
    assert train_pids.isdisjoint(val_pids), "Patient leakage detected between train and validation splits"
    assert train_pids.isdisjoint(test_pids), "Patient leakage detected between train and test splits"
    assert val_pids.isdisjoint(test_pids), "Patient leakage detected between validation and test splits"
    return train_records, val_records, test_records


def _extract_patient_token(file_stem: str) -> tuple[str, bool]:
    m = SUBJECT_TOKEN_RE.search(file_stem)
    if m:
        return m.group(1).upper(), True
    parts = file_stem.split("_")
    if len(parts) >= 2 and parts[0].upper().startswith(("OAS", "ADNI", "SUB", "PAT")):
        return "_".join(parts[:2]).upper(), True
    return file_stem, False


def load_kaggle_directory_dataset(
    root_dir: Path,
    require_patient_ids: bool = False,
) -> list[SampleRecord]:
    folder_map = {
        "nondemented": 0,
        "non_demented": 0,
        "non-demented": 0,
        "non demented": 0,
        "verymilddemented": 1,
        "very_mild_dementia": 1,
        "very mild dementia": 1,
        "very mild demented": 1,
        "milddemented": 2,
        "mild_dementia": 2,
        "mild dementia": 2,
        "mild demented": 2,
        "moderatedemented": 3,
        "moderate_dementia": 3,
        "moderate dementia": 3,
        "moderate demented": 3,
    }
    records: list[SampleRecord] = []
    explicit_pid_count = 0
    for sub in sorted(root_dir.iterdir()):
        if not sub.is_dir():
            continue
        key = sub.name.strip().lower()
        if key not in folder_map:
            continue
        label_idx = folder_map[key]
        for img_file in sorted(sub.iterdir()):
            if img_file.suffix.lower() in {".jpg", ".jpeg", ".png"}:
                pid, has_explicit = _extract_patient_token(img_file.stem)
                if has_explicit:
                    explicit_pid_count += 1
                records.append(SampleRecord(image_path=str(img_file), label_idx=label_idx, patient_id=pid))
    if require_patient_ids and records and explicit_pid_count == 0:
        raise ValueError(
            "Dataset filenames do not contain recognizable patient IDs (e.g., OAS1_0001). "
            "Training on ungrouped 2D slices risks severe slice-level data leakage. "
            "Use OASIS/ADNI manifests or a patient-ID-preserving dataset (such as ninadaithal/imagesoasis)."
        )
    return records


def load_manifest_csv_dataset(
    csv_path: Path,
    image_root: Path | None = None,
) -> list[SampleRecord]:
    records: list[SampleRecord] = []
    base = image_root or csv_path.parent
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            norm = {k.strip().lower(): (v.strip() if v is not None else "") for k, v in row.items() if k}
            pid = norm.get("patient_id") or norm.get("ptid") or norm.get("subject_id") or norm.get("subject id") or norm.get("id")
            raw_img = norm.get("image_path") or norm.get("file_path") or norm.get("mri_path") or norm.get("path")
            raw_lbl = norm.get("label") or norm.get("cdr") or norm.get("cdglobal") or norm.get("dx") or norm.get("group")
            if not pid or not raw_img or not raw_lbl:
                continue
            lbl_idx = LABEL_ALIASES.get(raw_lbl.strip().lower())
            if lbl_idx is None:
                continue
            img_p = Path(raw_img)
            if not img_p.is_absolute():
                img_p = (base / img_p).resolve()
            if img_p.exists():
                records.append(SampleRecord(image_path=str(img_p), label_idx=lbl_idx, patient_id=pid))
    return records


def audit_image_dataset(records: list[SampleRecord]) -> dict[str, Any]:
    class_counts = {lbl: 0 for lbl in CLASS_LABELS}
    patients_per_class: dict[str, set[str]] = {lbl: set() for lbl in CLASS_LABELS}
    all_patients: set[str] = set()
    explicit_tokens = 0
    for r in records:
        lbl = CLASS_LABELS[r.label_idx]
        class_counts[lbl] += 1
        patients_per_class[lbl].add(r.patient_id)
        all_patients.add(r.patient_id)
        if SUBJECT_TOKEN_RE.search(r.patient_id) or "_" in r.patient_id:
            explicit_tokens += 1

    return {
        "total_images": len(records),
        "unique_patients": len(all_patients),
        "images_per_patient_avg": round(len(records) / max(1, len(all_patients)), 2),
        "class_distribution": class_counts,
        "patients_per_class": {k: len(v) for k, v in patients_per_class.items()},
        "patient_id_coverage_pct": round(100.0 * explicit_tokens / max(1, len(records)), 1),
        "leakage_risk_warning": (
            None
            if explicit_tokens > 0
            else "No structured patient IDs detected in filenames; ensure each unique patient appears in only one file or provide a CSV manifest with patient_id."
        ),
    }


def evaluate_model(model: nn.Module, loader: DataLoader, device: torch.device) -> dict[str, Any]:
    model.eval()
    y_true: list[int] = []
    y_pred: list[int] = []
    y_probs: list[list[float]] = []

    with torch.no_grad():
        for xb, yb in loader:
            xb = xb.to(device)
            logits = model(xb)
            probs = torch.softmax(logits, dim=1).cpu().numpy()
            preds = np.argmax(probs, axis=1)
            y_true.extend(yb.numpy().tolist())
            y_pred.extend(preds.tolist())
            y_probs.extend(probs.tolist())

    present_labels = sorted(set(y_true) | set(y_pred))
    metrics: dict[str, Any] = {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
        "precision_macro": float(precision_score(y_true, y_pred, average="macro", zero_division=0)),
        "recall_macro": float(recall_score(y_true, y_pred, average="macro", zero_division=0)),
        "f1_macro": float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=list(range(len(CLASS_LABELS)))).tolist(),
        "per_class": classification_report(
            y_true,
            y_pred,
            labels=present_labels,
            target_names=[CLASS_LABELS[i] for i in present_labels],
            output_dict=True,
            zero_division=0,
        ),
    }
    try:
        if len(set(y_true)) == len(CLASS_LABELS):
            metrics["roc_auc_ovr"] = float(roc_auc_score(y_true, np.array(y_probs), multi_class="ovr"))
        else:
            metrics["roc_auc_ovr"] = None
    except ValueError:
        metrics["roc_auc_ovr"] = None
    return metrics


def _train_single_cnn(
    train_recs: list[SampleRecord],
    val_recs: list[SampleRecord],
    test_recs: list[SampleRecord],
    architecture: str,
    epochs: int,
    batch_size: int,
    lr: float,
    patience: int,
    pretrained: bool,
    device: torch.device,
) -> tuple[nn.Module, list[dict[str, float]], dict[str, Any]]:
    train_loader = DataLoader(MriImageDataset(train_recs, augment=True), batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(MriImageDataset(val_recs, augment=False), batch_size=batch_size, shuffle=False)
    test_loader = DataLoader(MriImageDataset(test_recs, augment=False), batch_size=batch_size, shuffle=False)

    model = build_model(architecture=architecture, num_classes=len(CLASS_LABELS), pretrained=pretrained).to(device)
    train_labels = np.array([r.label_idx for r in train_recs])
    unique_classes = np.unique(train_labels)
    weights = np.ones(len(CLASS_LABELS), dtype=np.float32)
    computed = compute_class_weight(class_weight="balanced", classes=unique_classes, y=train_labels)
    for cls_idx, w in zip(unique_classes, computed):
        weights[int(cls_idx)] = float(w)

    criterion = nn.CrossEntropyLoss(weight=torch.tensor(weights, device=device))
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)

    best_val_loss = float("inf")
    epochs_no_improve = 0
    best_state = None
    history: list[dict[str, float]] = []

    for epoch in range(1, epochs + 1):
        model.train()
        train_loss = 0.0
        train_batches = 0
        for xb, yb in train_loader:
            xb, yb = xb.to(device), yb.to(device)
            optimizer.zero_grad()
            loss = criterion(model(xb), yb)
            loss.backward()
            optimizer.step()
            train_loss += float(loss.item())
            train_batches += 1

        model.eval()
        val_loss = 0.0
        val_batches = 0
        val_true: list[int] = []
        val_pred: list[int] = []
        with torch.no_grad():
            for xb, yb in val_loader:
                xb, yb = xb.to(device), yb.to(device)
                logits = model(xb)
                val_loss += float(criterion(logits, yb).item())
                val_batches += 1
                val_true.extend(yb.cpu().numpy().tolist())
                val_pred.extend(torch.argmax(logits, dim=1).cpu().numpy().tolist())

        avg_train = train_loss / max(1, train_batches)
        avg_val = val_loss / max(1, val_batches)
        val_acc = float(accuracy_score(val_true, val_pred)) if val_true else 0.0
        history.append(
            {
                "epoch": epoch,
                "train_loss": round(avg_train, 4),
                "val_loss": round(avg_val, 4),
                "val_accuracy": round(val_acc, 4),
            }
        )

        if avg_val < best_val_loss:
            best_val_loss = avg_val
            epochs_no_improve = 0
            best_state = {k: v.cpu() for k, v in model.state_dict().items()}
        else:
            epochs_no_improve += 1
            if epochs_no_improve >= patience:
                break

    if best_state is not None:
        model.load_state_dict(best_state)
    test_metrics = evaluate_model(model, test_loader, device)
    return model, history, test_metrics


def train_cnn_pipeline(
    records: list[SampleRecord],
    checkpoint_path: Path,
    metadata_path: Path,
    architecture: str = "custom_cnn",
    epochs: int = 15,
    batch_size: int = 16,
    lr: float = 1e-3,
    patience: int = 4,
    seed: int = 42,
    dataset_source: str = "custom",
    pretrained: bool = False,
) -> dict[str, Any]:
    return train_and_compare_cnn_models(
        records=records,
        checkpoint_path=checkpoint_path,
        metadata_path=metadata_path,
        architectures=[architecture],
        epochs=epochs,
        batch_size=batch_size,
        lr=lr,
        patience=patience,
        seed=seed,
        dataset_source=dataset_source,
        pretrained=pretrained,
    )


def train_and_compare_cnn_models(
    records: list[SampleRecord],
    checkpoint_path: Path,
    metadata_path: Path,
    architectures: list[str] | None = None,
    epochs: int = 15,
    batch_size: int = 16,
    lr: float = 1e-3,
    patience: int = 4,
    seed: int = 42,
    dataset_source: str = "custom",
    pretrained: bool = False,
) -> dict[str, Any]:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)

    archs = architectures or ["custom_cnn", "resnet18"]
    train_recs, val_recs, test_recs = patient_level_split(records, seed=seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    comparison: list[dict[str, Any]] = []
    best_entry: dict[str, Any] | None = None
    best_model: nn.Module | None = None
    best_history: list[dict[str, float]] = []

    for arch in archs:
        model, history, test_metrics = _train_single_cnn(
            train_recs=train_recs,
            val_recs=val_recs,
            test_recs=test_recs,
            architecture=arch,
            epochs=epochs,
            batch_size=batch_size,
            lr=lr,
            patience=patience,
            pretrained=pretrained,
            device=device,
        )
        row = {
            "model_name": arch,
            "accuracy": test_metrics["accuracy"],
            "balanced_accuracy": test_metrics["balanced_accuracy"],
            "precision_macro": test_metrics["precision_macro"],
            "recall_macro": test_metrics["recall_macro"],
            "f1_macro": test_metrics["f1_macro"],
            "roc_auc_ovr": test_metrics.get("roc_auc_ovr"),
            "confusion_matrix": test_metrics["confusion_matrix"],
            "per_class": test_metrics["per_class"],
            "epochs_ran": len(history),
        }
        comparison.append(row)
        if best_entry is None or (row["f1_macro"], row["accuracy"]) > (best_entry["f1_macro"], best_entry["accuracy"]):
            best_entry = row
            best_model = model
            best_history = history

    assert best_model is not None and best_entry is not None
    best_arch = best_entry["model_name"]
    model_version = f"{best_arch}-v1-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

    artifacts_dir = checkpoint_path.parent
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "architecture": best_arch,
            "model_version": model_version,
            "class_labels": CLASS_LABELS,
            "verified_trained": True,
            "state_dict": best_model.state_dict(),
        },
        checkpoint_path,
    )

    cm_plot = artifacts_dir / "cnn_confusion_matrix.png"
    curves_plot = artifacts_dir / "cnn_training_curves.png"
    cmp_plot = artifacts_dir / "cnn_model_comparison.png"
    save_confusion_matrix_png(best_entry["confusion_matrix"], CLASS_LABELS, cm_plot, title=f"CNN Test Confusion Matrix ({best_arch})")
    save_training_curves_png(best_history, curves_plot, title=f"CNN Training Curves ({best_arch})")
    save_model_comparison_png(comparison, cmp_plot, title="CNN Architecture Comparison (Test Set)")

    metadata = {
        "model_name": "NeuroScanCNN",
        "architecture": best_arch,
        "model_version": model_version,
        "dataset_source": dataset_source,
        "verified_trained": True,
        "class_labels": CLASS_LABELS,
        "splits": {
            "train_samples": len(train_recs),
            "val_samples": len(val_recs),
            "test_samples": len(test_recs),
            "train_patients": len({r.patient_id for r in train_recs}),
            "val_patients": len({r.patient_id for r in val_recs}),
            "test_patients": len({r.patient_id for r in test_recs}),
            "patient_level_isolation": True,
        },
        "test_metrics": {
            "accuracy": best_entry["accuracy"],
            "balanced_accuracy": best_entry["balanced_accuracy"],
            "precision_macro": best_entry["precision_macro"],
            "recall_macro": best_entry["recall_macro"],
            "f1_macro": best_entry["f1_macro"],
            "roc_auc_ovr": best_entry["roc_auc_ovr"],
            "confusion_matrix": best_entry["confusion_matrix"],
            "per_class": best_entry["per_class"],
        },
        "training_history": best_history,
        "model_comparison": comparison,
        "visualizations": {
            "confusion_matrix": cm_plot.name,
            "training_curves": curves_plot.name,
            "model_comparison": cmp_plot.name,
        },
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata
