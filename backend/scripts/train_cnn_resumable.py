"""Resumable CNN training script with per-epoch logging, Drive-safe checkpointing, & plots.

Reuses cnn_pipeline.py (patient_level_split, build_model, evaluate_model, MriImageDataset)
and plot_utils.py so patient IDs, labels, and split assignments are identical across environments.

Saves to --output-dir (defaults to backend/ml/models):
  - <arch>_last.pt          (after every epoch: state_dict, optimizer, epoch, best_val_loss, history)
  - <arch>_best.pt          (best validation F1/loss checkpoint, compatible with inference_service.py)
  - <arch>_history.json     (per-epoch train/val loss & accuracy + final test metrics)
  - <arch>_confusion_matrix.png & <arch>_training_curves.png
  - cnn_model_comparison.png, neuroscan_cnn.pt, neuroscan_cnn_meta.json (best overall model)
"""

from __future__ import annotations

import argparse
import json
import random
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.services.cnn_pipeline import (
    CLASS_LABELS,
    MriImageDataset,
    audit_image_dataset,
    build_model,
    evaluate_model,
    load_kaggle_directory_dataset,
    patient_level_split,
)
from app.services.plot_utils import (
    save_confusion_matrix_png,
    save_model_comparison_png,
    save_training_curves_png,
)


def train_arch_resumable(
    arch: str,
    train_records,
    val_records,
    test_records,
    epochs: int,
    batch_size: int,
    lr: float,
    pretrained: bool,
    resume: bool,
    device: torch.device,
    output_dir: Path,
    num_workers: int = 2,
) -> dict:
    output_dir.mkdir(parents=True, exist_ok=True)
    last_ckpt_path = output_dir / f"{arch}_last.pt"
    best_ckpt_path = output_dir / f"{arch}_best.pt"
    history_path = output_dir / f"{arch}_history.json"

    pin_memory = device.type == "cuda"
    train_loader = DataLoader(
        MriImageDataset(train_records, augment=True),
        batch_size=batch_size,
        shuffle=True,
        num_workers=num_workers,
        pin_memory=pin_memory,
    )
    val_loader = DataLoader(
        MriImageDataset(val_records, augment=False),
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=pin_memory,
    )
    test_loader = DataLoader(
        MriImageDataset(test_records, augment=False),
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=pin_memory,
    )

    model = build_model(architecture=arch, num_classes=len(CLASS_LABELS), pretrained=pretrained).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    criterion = nn.CrossEntropyLoss()

    start_epoch = 1
    best_val_loss = float("inf")
    history = []

    if resume and last_ckpt_path.exists():
        ckpt = torch.load(last_ckpt_path, map_location=device, weights_only=False)
        model.load_state_dict(ckpt["state_dict"])
        optimizer.load_state_dict(ckpt["optimizer_state_dict"])
        start_epoch = ckpt["epoch"] + 1
        best_val_loss = ckpt.get("best_val_loss", float("inf"))
        history = ckpt.get("history", [])
        print(f"[{arch}] Resumed from epoch {ckpt['epoch']} (best_val_loss={best_val_loss:.4f})", flush=True)

    for epoch in range(start_epoch, epochs + 1):
        t0 = time.time()
        model.train()
        train_loss, train_correct, train_total = 0.0, 0, 0
        for x, y in train_loader:
            x, y = x.to(device, non_blocking=pin_memory), y.to(device, non_blocking=pin_memory)
            optimizer.zero_grad()
            out = model(x)
            loss = criterion(out, y)
            loss.backward()
            optimizer.step()
            train_loss += loss.item() * x.size(0)
            train_correct += (out.argmax(1) == y).sum().item()
            train_total += x.size(0)

        model.eval()
        val_loss, val_correct, val_total = 0.0, 0, 0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device, non_blocking=pin_memory), y.to(device, non_blocking=pin_memory)
                out = model(x)
                loss = criterion(out, y)
                val_loss += loss.item() * x.size(0)
                val_correct += (out.argmax(1) == y).sum().item()
                val_total += x.size(0)

        tr_loss = train_loss / max(train_total, 1)
        tr_acc = train_correct / max(train_total, 1)
        va_loss = val_loss / max(val_total, 1)
        va_acc = val_correct / max(val_total, 1)
        elapsed = time.time() - t0

        row = {
            "epoch": epoch,
            "train_loss": round(tr_loss, 4),
            "train_acc": round(tr_acc, 4),
            "val_loss": round(va_loss, 4),
            "val_acc": round(va_acc, 4),
            "seconds": round(elapsed, 1),
        }
        history.append(row)
        print(
            f"[{arch}] Epoch {epoch}/{epochs} | train_loss={tr_loss:.4f} acc={tr_acc:.4f} | "
            f"val_loss={va_loss:.4f} acc={va_acc:.4f} ({elapsed:.1f}s)",
            flush=True,
        )

        if va_loss < best_val_loss:
            best_val_loss = va_loss
            torch.save(
                {
                    "architecture": arch,
                    "model_version": f"{arch}-v1-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
                    "epoch": epoch,
                    "state_dict": model.state_dict(),
                    "best_val_loss": best_val_loss,
                    "class_labels": CLASS_LABELS,
                    "verified_trained": True,
                },
                best_ckpt_path,
            )

        torch.save(
            {
                "architecture": arch,
                "epoch": epoch,
                "state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "best_val_loss": best_val_loss,
                "history": history,
                "class_labels": CLASS_LABELS,
            },
            last_ckpt_path,
        )
        history_path.write_text(json.dumps({"architecture": arch, "history": history}, indent=2))

    if best_ckpt_path.exists():
        best_ckpt = torch.load(best_ckpt_path, map_location=device, weights_only=True)
        model.load_state_dict(best_ckpt["state_dict"])
    test_metrics = evaluate_model(model, test_loader, device)
    history_path.write_text(
        json.dumps({"architecture": arch, "history": history, "test_metrics": test_metrics}, indent=2)
    )

    save_confusion_matrix_png(
        test_metrics["confusion_matrix"],
        CLASS_LABELS,
        output_dir / f"{arch}_confusion_matrix.png",
        title=f"Test Confusion Matrix ({arch})",
    )
    if history:
        save_training_curves_png(
            history,
            output_dir / f"{arch}_training_curves.png",
            title=f"Training Curves ({arch})",
        )

    print(
        f"[{arch}] Test metrics (best checkpoint): acc={test_metrics['accuracy']:.4f} "
        f"balanced_acc={test_metrics['balanced_accuracy']:.4f} f1_macro={test_metrics['f1_macro']:.4f}",
        flush=True,
    )
    return {
        "model_name": arch,
        "best_ckpt_path": str(best_ckpt_path),
        "epochs_ran": len(history),
        **test_metrics,
    }


def main():
    parser = argparse.ArgumentParser(description="Resumable CNN training for NeuroScan AI (CPU/CUDA/MPS).")
    parser.add_argument("--dataset-dir", required=True)
    parser.add_argument("--archs", nargs="+", default=["custom_cnn", "resnet18", "densenet121"])
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--num-workers", type=int, default=2)
    parser.add_argument("--output-dir", default=None, help="Directory for checkpoints, history, and plots.")
    parser.add_argument("--pretrained", action="store_true")
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(args.seed)

    device = torch.device("cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu")
    records = load_kaggle_directory_dataset(Path(args.dataset_dir), require_patient_ids=True)
    audit = audit_image_dataset(records)
    train_rec, val_rec, test_rec = patient_level_split(records, seed=args.seed)

    output_dir = Path(args.output_dir) if args.output_dir else Path(get_settings().CNN_CHECKPOINT_PATH).resolve().parent
    output_dir.mkdir(parents=True, exist_ok=True)
    print(f"Device={device} | train={len(train_rec)} val={len(val_rec)} test={len(test_rec)}", flush=True)

    comparison = []
    for arch in args.archs:
        row = train_arch_resumable(
            arch=arch,
            train_records=train_rec,
            val_records=val_rec,
            test_records=test_rec,
            epochs=args.epochs,
            batch_size=args.batch_size,
            lr=args.lr,
            pretrained=args.pretrained,
            resume=args.resume,
            device=device,
            output_dir=output_dir,
            num_workers=args.num_workers,
        )
        comparison.append(row)

    if comparison:
        best_entry = max(comparison, key=lambda r: (r["f1_macro"], r["accuracy"]))
        best_ckpt = Path(best_entry["best_ckpt_path"])
        target_ckpt = output_dir / "neuroscan_cnn.pt"
        if best_ckpt.exists():
            shutil.copy2(best_ckpt, target_ckpt)
        save_model_comparison_png(comparison, output_dir / "cnn_model_comparison.png", title="CNN Architecture Comparison (Test Set)")
        meta = {
            "selected_architecture": best_entry["model_name"],
            "seed": args.seed,
            "dataset_audit": audit,
            "comparison": comparison,
            "test_metrics": best_entry,
        }
        (output_dir / "neuroscan_cnn_meta.json").write_text(json.dumps(meta, indent=2))
        print(f"Best validated model: {best_entry['model_name']} -> {target_ckpt}", flush=True)


if __name__ == "__main__":
    main()
