from dataclasses import dataclass
from pathlib import Path
import uuid
import cv2
import numpy as np
import torch

from app.core.config import get_settings
from app.services.cnn_pipeline import get_target_gradcam_layer
from app.services.inference_service import load_verified_checkpoint


@dataclass
class GradCamOutput:
    available: bool
    original_slice_path: Path | None
    heatmap_path: Path | None
    overlay_path: Path | None
    target_layer: str | None
    predicted_class: str | None
    model_version: str | None


def generate_real_gradcam(
    tensor_array: np.ndarray,
    preview_image_path: Path,
    user_id: uuid.UUID,
) -> GradCamOutput:
    bundle = load_verified_checkpoint()
    if bundle is None:
        return GradCamOutput(
            available=False,
            original_slice_path=preview_image_path if preview_image_path.exists() else None,
            heatmap_path=None,
            overlay_path=None,
            target_layer=None,
            predicted_class=None,
            model_version="untrained",
        )

    model = bundle.model
    model.eval()
    target_layer, layer_name = get_target_gradcam_layer(model, bundle.architecture)

    activations: list[torch.Tensor] = []
    gradients: list[torch.Tensor] = []

    def fwd_hook(_module, _inp, output):
        activations.append(output.detach())

    def bwd_hook(_module, _grad_in, grad_out):
        gradients.append(grad_out[0].detach())

    handle_fwd = target_layer.register_forward_hook(fwd_hook)
    handle_bwd = target_layer.register_full_backward_hook(bwd_hook)

    try:
        x = torch.from_numpy(tensor_array).unsqueeze(0).float().requires_grad_(True)
        logits = model(x)
        pred_idx = int(torch.argmax(logits, dim=1).item())
        pred_class = bundle.class_labels[pred_idx]
        score = logits[0, pred_idx]
        model.zero_grad()
        score.backward()

        act = activations[0][0]  # (C, H, W)
        grad = gradients[0][0]   # (C, H, W)
        weights = torch.mean(grad, dim=(1, 2))  # GAP over spatial dims
        cam = torch.zeros(act.shape[1:], dtype=torch.float32)
        for idx, w in enumerate(weights):
            cam += w * act[idx]
        cam = torch.relu(cam).cpu().numpy()
        max_val = float(np.max(cam))
        if max_val > 1e-8:
            cam = cam / max_val
        else:
            cam = np.zeros_like(cam)
    finally:
        handle_fwd.remove()
        handle_bwd.remove()

    orig_gray = cv2.imread(str(preview_image_path), cv2.IMREAD_GRAYSCALE)
    if orig_gray is None:
        orig_gray = np.zeros((224, 224), dtype=np.uint8)
    orig_resized = cv2.resize(orig_gray, (224, 224), interpolation=cv2.INTER_AREA)
    orig_bgr = cv2.cvtColor(orig_resized, cv2.COLOR_GRAY2BGR)

    cam_resized = cv2.resize(cam, (224, 224), interpolation=cv2.INTER_CUBIC)
    heatmap_uint8 = np.uint8(np.clip(cam_resized * 255.0, 0, 255))
    heatmap_color = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
    overlay = cv2.addWeighted(orig_bgr, 0.58, heatmap_color, 0.42, 0)

    settings = get_settings()
    out_dir = settings.gradcam_path / str(user_id)
    out_dir.mkdir(parents=True, exist_ok=True)
    uid = str(uuid.uuid4())
    orig_out = out_dir / f"orig_{uid}.png"
    heatmap_out = out_dir / f"heatmap_{uid}.png"
    overlay_out = out_dir / f"overlay_{uid}.png"

    cv2.imwrite(str(orig_out), orig_bgr)
    cv2.imwrite(str(heatmap_out), heatmap_color)
    cv2.imwrite(str(overlay_out), overlay)

    return GradCamOutput(
        available=True,
        original_slice_path=orig_out,
        heatmap_path=heatmap_out,
        overlay_path=overlay_out,
        target_layer=layer_name,
        predicted_class=pred_class,
        model_version=bundle.model_version,
    )
