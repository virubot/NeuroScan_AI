"""Clean PNG visualization utilities for model evaluation (confusion matrix, ROC, comparison, training curves)."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def _font(size: int = 13):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def save_confusion_matrix_png(
    cm: list[list[int]] | np.ndarray,
    class_labels: list[str],
    out_path: Path,
    title: str = "Test Confusion Matrix",
) -> Path:
    arr = np.asarray(cm, dtype=np.int64)
    n = len(class_labels)
    cell = 92
    left_pad = 165
    top_pad = 72
    right_pad = 36
    bottom_pad = 115
    w = left_pad + n * cell + right_pad
    h = top_pad + n * cell + bottom_pad

    img = Image.new("RGB", (w, h), "#FFFFFF")
    draw = ImageDraw.Draw(img)
    f_title = _font(17)
    f_label = _font(12)
    f_val = _font(16)

    draw.text((24, 20), title, fill="#0F172A", font=f_title)
    max_v = max(1, int(arr.max())) if arr.size else 1

    for r in range(n):
        row_label = class_labels[r][:20]
        draw.text((16, top_pad + r * cell + cell // 2 - 8), row_label, fill="#334155", font=f_label)
        for c in range(n):
            v = int(arr[r, c]) if r < arr.shape[0] and c < arr.shape[1] else 0
            ratio = v / max_v
            # Medical blue shading
            red = int(241 - ratio * (241 - 15))
            green = int(245 - ratio * (245 - 76))
            blue = int(249 - ratio * (249 - 156))
            x0 = left_pad + c * cell
            y0 = top_pad + r * cell
            draw.rectangle([x0, y0, x0 + cell - 2, y0 + cell - 2], fill=(red, green, blue), outline="#CBD5E1", width=1)
            txt_color = "#FFFFFF" if ratio > 0.52 else "#0F172A"
            draw.text((x0 + cell // 2 - 10, y0 + cell // 2 - 10), str(v), fill=txt_color, font=f_val)

    for c in range(n):
        col_label = class_labels[c][:14]
        x0 = left_pad + c * cell + 8
        y0 = top_pad + n * cell + 12
        draw.text((x0, y0), col_label, fill="#334155", font=f_label)

    draw.text((left_pad + (n * cell) // 2 - 48, h - 42), "Predicted Label", fill="#0F172A", font=f_label)
    draw.text((16, top_pad - 24), "True \\ Pred", fill="#64748B", font=f_label)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path))
    return out_path


def save_model_comparison_png(
    comparison_rows: list[dict],
    out_path: Path,
    title: str = "Independent Test Set Model Comparison",
) -> Path:
    rows = comparison_rows[:8]
    w = 760
    bar_h = 22
    row_gap = 58
    top_pad = 78
    h = max(260, top_pad + len(rows) * row_gap + 50)

    img = Image.new("RGB", (w, h), "#FFFFFF")
    draw = ImageDraw.Draw(img)
    f_title = _font(17)
    f_lbl = _font(13)
    f_sm = _font(11)

    draw.text((24, 20), title, fill="#0F172A", font=f_title)
    draw.rectangle([24, 48, 38, 60], fill="#0B4F9C")
    draw.text((44, 47), "Accuracy", fill="#334155", font=f_sm)
    draw.rectangle([120, 48, 134, 60], fill="#0D9488")
    draw.text((140, 47), "Macro F1", fill="#334155", font=f_sm)

    x_start = 210
    bar_max_w = 460

    for idx, row in enumerate(rows):
        y = top_pad + idx * row_gap
        name = str(row.get("model_name", f"Model {idx + 1}"))[:24]
        acc = float(row.get("accuracy", 0.0) or 0.0)
        f1 = float(row.get("f1_macro", 0.0) or 0.0)
        draw.text((24, y + 10), name, fill="#0F172A", font=f_lbl)

        # Accuracy bar
        acc_w = max(2, int(acc * bar_max_w))
        draw.rectangle([x_start, y, x_start + bar_max_w, y + bar_h - 4], fill="#F1F5F9")
        draw.rectangle([x_start, y, x_start + acc_w, y + bar_h - 4], fill="#0B4F9C")
        draw.text((x_start + bar_max_w + 10, y + 1), f"{acc * 100:.1f}%", fill="#0B4F9C", font=f_sm)

        # Macro F1 bar
        y2 = y + bar_h
        f1_w = max(2, int(f1 * bar_max_w))
        draw.rectangle([x_start, y2, x_start + bar_max_w, y2 + bar_h - 4], fill="#F1F5F9")
        draw.rectangle([x_start, y2, x_start + f1_w, y2 + bar_h - 4], fill="#0D9488")
        draw.text((x_start + bar_max_w + 10, y2 + 1), f"{f1 * 100:.1f}%", fill="#0D9488", font=f_sm)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path))
    return out_path


def save_training_curves_png(
    history: list[dict],
    out_path: Path,
    title: str = "CNN Training & Validation Curves",
) -> Path:
    w, h = 760, 360
    img = Image.new("RGB", (w, h), "#FFFFFF")
    draw = ImageDraw.Draw(img)
    f_title = _font(17)
    f_lbl = _font(12)

    draw.text((24, 18), title, fill="#0F172A", font=f_title)
    if not history:
        draw.text((24, 80), "No epoch history recorded.", fill="#64748B", font=f_lbl)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        img.save(str(out_path))
        return out_path

    # Plot box
    px0, py0, px1, py1 = 70, 68, 700, 300
    draw.rectangle([px0, py0, px1, py1], outline="#CBD5E1", width=1)
    max_loss = max(
        0.5,
        max(max(float(e.get("train_loss", 0)), float(e.get("val_loss", 0))) for e in history) * 1.1,
    )

    n = len(history)
    def to_xy(idx: int, val: float, ymax: float) -> tuple[int, int]:
        x = px0 + int((idx / max(1, n - 1)) * (px1 - px0)) if n > 1 else (px0 + px1) // 2
        y = py1 - int(min(1.0, max(0.0, val / ymax)) * (py1 - py0))
        return x, y

    train_pts = [to_xy(i, float(e.get("train_loss", 0)), max_loss) for i, e in enumerate(history)]
    val_pts = [to_xy(i, float(e.get("val_loss", 0)), max_loss) for i, e in enumerate(history)]
    acc_pts = [to_xy(i, float(e.get("val_accuracy", 0)), 1.0) for i, e in enumerate(history)]

    if len(train_pts) > 1:
        draw.line(train_pts, fill="#0B4F9C", width=3)
        draw.line(val_pts, fill="#D97706", width=3)
        draw.line(acc_pts, fill="#0D9488", width=3)
    for pt in train_pts:
        draw.ellipse([pt[0] - 3, pt[1] - 3, pt[0] + 3, pt[1] + 3], fill="#0B4F9C")
    for pt in val_pts:
        draw.ellipse([pt[0] - 3, pt[1] - 3, pt[0] + 3, pt[1] + 3], fill="#D97706")
    for pt in acc_pts:
        draw.ellipse([pt[0] - 3, pt[1] - 3, pt[0] + 3, pt[1] + 3], fill="#0D9488")

    draw.text((px0, py1 + 14), f"Epochs: 1 .. {n}", fill="#334155", font=f_lbl)
    draw.text((280, 44), "Blue: Train Loss | Amber: Val Loss | Teal: Val Acc", fill="#334155", font=f_lbl)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path))
    return out_path


def save_feature_importance_png(
    importances: list[dict],
    out_path: Path,
    title: str = "Top Clinical / Imaging Feature Importances",
) -> Path:
    items = importances[:10]
    w = 720
    top_pad = 72
    row_h = 34
    h = max(240, top_pad + len(items) * row_h + 36)
    img = Image.new("RGB", (w, h), "#FFFFFF")
    draw = ImageDraw.Draw(img)
    f_title = _font(17)
    f_lbl = _font(12)

    draw.text((24, 20), title, fill="#0F172A", font=f_title)
    max_imp = max(1e-6, max((float(i.get("importance", 0)) for i in items), default=1.0))

    x_start = 230
    bar_max = 400
    for idx, item in enumerate(items):
        y = top_pad + idx * row_h
        name = str(item.get("feature", ""))[:26]
        imp = float(item.get("importance", 0))
        bw = max(2, int((imp / max_imp) * bar_max))
        draw.text((24, y + 3), name, fill="#0F172A", font=f_lbl)
        draw.rectangle([x_start, y + 2, x_start + bar_max, y + 20], fill="#F1F5F9")
        draw.rectangle([x_start, y + 2, x_start + bw, y + 20], fill="#0D9488")
        draw.text((x_start + bar_max + 10, y + 3), f"{imp:.4f}", fill="#334155", font=f_lbl)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path))
    return out_path
