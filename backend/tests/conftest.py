import io
from pathlib import Path
import sys
import cv2
import fitz
import nibabel as nib
import numpy as np
import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.core.rate_limit import rate_limiter  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.session import _build_engine  # noqa: E402
import app.models  # noqa: E402, F401
from app.main import create_app  # noqa: E402


@pytest.fixture()
def test_env(tmp_path, monkeypatch):
    db_file = tmp_path / "test_neuroscan.db"
    storage_dir = tmp_path / "storage"
    ckpt_file = tmp_path / "ml" / "neuroscan_cnn.pt"
    meta_file = tmp_path / "ml" / "neuroscan_cnn_meta.json"
    ml_bundle_file = tmp_path / "ml" / "neuroscan_ml_bundle.joblib"
    ml_meta_file = tmp_path / "ml" / "neuroscan_ml_meta.json"

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("STORAGE_ROOT", str(storage_dir))
    monkeypatch.setenv("CNN_CHECKPOINT_PATH", str(ckpt_file))
    monkeypatch.setenv("CNN_METADATA_PATH", str(meta_file))
    monkeypatch.setenv("ML_BUNDLE_PATH", str(ml_bundle_file))
    monkeypatch.setenv("ML_METADATA_PATH", str(ml_meta_file))
    monkeypatch.setenv("SECRET_KEY", "test-only-super-secret-signing-key-1234567890")
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("GROQ_API_KEY", "")
    get_settings.cache_clear()
    rate_limiter.reset()

    import app.database.session as db_session
    engine = _build_engine(f"sqlite:///{db_file}")
    db_session.engine = engine
    db_session.SessionLocal.configure(bind=engine)
    Base.metadata.create_all(bind=engine)

    app = create_app()
    with TestClient(app) as client:
        yield {
            "client": client,
            "tmp_path": tmp_path,
            "ckpt_file": ckpt_file,
            "meta_file": meta_file,
            "ml_bundle_file": ml_bundle_file,
            "ml_meta_file": ml_meta_file,
        }

    get_settings.cache_clear()
    rate_limiter.reset()


def make_grayscale_mri_png_bytes(seed: int = 1) -> bytes:
    rng = np.random.default_rng(seed)
    img = np.zeros((128, 128), dtype=np.uint8)
    cv2.ellipse(img, (64, 64), (44, 52), 0, 0, 360, 170, -1)
    cv2.ellipse(img, (64, 64), (16, 22), 0, 0, 360, 40, -1)
    noise = rng.integers(0, 25, size=(128, 128), dtype=np.uint8)
    img = cv2.add(img, noise)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def make_color_screenshot_png_bytes() -> bytes:
    img = np.zeros((128, 128, 3), dtype=np.uint8)
    img[:, :64] = (255, 0, 0)
    img[:, 64:] = (0, 255, 0)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def make_nifti_gz_bytes(tmp_dir: Path) -> bytes:
    vol = np.zeros((48, 48, 8), dtype=np.float32)
    vol[10:38, 10:38, 2:6] = 150.0
    vol[20:28, 20:28, 3:5] = 40.0
    nii = nib.Nifti1Image(vol, np.eye(4))
    p = tmp_dir / "sample_brain.nii.gz"
    nib.save(nii, str(p))
    return p.read_bytes()


def make_radiology_pdf_bytes() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (50, 72),
        "BRAIN MRI RADIOLOGY REPORT\n"
        "Findings:\n"
        "Mild bilateral hippocampal atrophy is present.\n"
        "There is no ventricular enlargement.\n"
        "Possible mild cortical thinning in the parietal region.\n"
        "Scattered nonspecific white matter ischemic foci noted.\n",
    )
    buf = io.BytesIO()
    doc.save(buf)
    doc.close()
    return buf.getvalue()
