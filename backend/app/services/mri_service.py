from dataclasses import dataclass
from pathlib import Path
import struct
import uuid
import cv2
import nibabel as nib
import numpy as np
from fastapi import HTTPException, status

from app.core.config import get_settings


@dataclass
class PreprocessedMri:
    preview_path: Path
    tensor_array: np.ndarray  # shape (3, 224, 224), float32 normalized
    image_width: int
    image_height: int
    num_slices: int
    is_volumetric: bool
    voxel_spacing: list[float] | None
    preprocessing_steps: list[str]
    mean_intensity: float
    std_intensity: float
    modality: str


def _normalize_slice_to_uint8(arr: np.ndarray) -> np.ndarray:
    arr = np.asarray(arr, dtype=np.float32)
    arr = np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0)
    min_val = float(arr.min())
    max_val = float(arr.max())
    if max_val - min_val < 1e-6:
        return np.zeros(arr.shape, dtype=np.uint8)
    scaled = (arr - min_val) / (max_val - min_val) * 255.0
    return np.clip(scaled, 0, 255).astype(np.uint8)


def _validate_2d_mri_characteristics(img_bgr: np.ndarray) -> None:
    if img_bgr is None or img_bgr.size == 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Could not decode image file.")

    h, w = img_bgr.shape[:2]
    if h < 64 or w < 64:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Image resolution is too small (<64x64) for a valid MRI slice.",
        )

    # Reject colorful arbitrary photos or screenshots: brain MRIs are grayscale or near-grayscale
    b, g, r = cv2.split(img_bgr)
    channel_diff = np.maximum(np.abs(r.astype(np.int16) - g.astype(np.int16)), np.abs(g.astype(np.int16) - b.astype(np.int16)))
    mean_chroma = float(np.mean(channel_diff))
    if mean_chroma > 18.0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                "Uploaded image appears to be a color photograph or screenshot rather than a grayscale brain MRI scan. "
                "Please upload a valid grayscale MRI image (.jpg, .jpeg, .png) or NIfTI volume (.nii, .nii.gz)."
            ),
        )

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    if float(np.std(gray)) < 5.0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Image lacks structural contrast expected in an MRI brain scan.",
        )


def _prepare_cnn_tensor(gray_uint8: np.ndarray) -> np.ndarray:
    resized = cv2.resize(gray_uint8, (224, 224), interpolation=cv2.INTER_AREA)
    rgb = cv2.cvtColor(resized, cv2.COLOR_GRAY2RGB).astype(np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    norm = (rgb - mean) / std
    return np.transpose(norm, (2, 0, 1))


def _load_dicom_array(file_path: Path) -> np.ndarray:
    """Load pixel array from a DICOM (.dcm) file (pydicom if available, else raw Little-Endian parser)."""
    try:
        import pydicom  # type: ignore
        ds = pydicom.dcmread(str(file_path))
        arr = ds.pixel_array.astype(np.float32)
        if arr.ndim == 3:
            # (frames, H, W) -> (H, W, frames)
            arr = np.transpose(arr, (1, 2, 0))
        return arr
    except ImportError:
        pass

    data = file_path.read_bytes()
    if len(data) < 136 or data[128:132] != b"DICM":
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Invalid DICOM file.")

    pos = 132
    rows = cols = bits_alloc = 0
    pixel_rep = 0
    num_frames = 1
    pixel_bytes: bytes | None = None
    explicit_vr = True
    long_vrs = {b"OB", b"OD", b"OF", b"OL", b"OW", b"SQ", b"UC", b"UN", b"UR", b"UT"}

    while pos + 8 <= len(data):
        group, elem = struct.unpack_from("<HH", data, pos)
        pos += 4
        if group == 0xFFFE:
            length = struct.unpack_from("<I", data, pos)[0]
            pos += 4
            if length != 0xFFFFFFFF:
                pos += length
            continue

        vr = data[pos : pos + 2]
        if explicit_vr and vr.isalpha() and vr.isupper():
            pos += 2
            if vr in long_vrs:
                pos += 2  # reserved
                length = struct.unpack_from("<I", data, pos)[0]
                pos += 4
            else:
                length = struct.unpack_from("<H", data, pos)[0]
                pos += 2
        else:
            explicit_vr = False
            length = struct.unpack_from("<I", data, pos)[0]
            pos += 4

        if length == 0xFFFFFFFF:
            continue
        val = data[pos : pos + length]
        pos += length

        if (group, elem) == (0x0028, 0x0010) and len(val) >= 2:
            rows = struct.unpack_from("<H", val, 0)[0]
        elif (group, elem) == (0x0028, 0x0011) and len(val) >= 2:
            cols = struct.unpack_from("<H", val, 0)[0]
        elif (group, elem) == (0x0028, 0x0100) and len(val) >= 2:
            bits_alloc = struct.unpack_from("<H", val, 0)[0]
        elif (group, elem) == (0x0028, 0x0103) and len(val) >= 2:
            pixel_rep = struct.unpack_from("<H", val, 0)[0]
        elif (group, elem) == (0x0028, 0x0008):
            try:
                num_frames = max(1, int(val.decode("ascii", errors="ignore").strip()))
            except ValueError:
                num_frames = 1
        elif (group, elem) == (0x7FE0, 0x0010):
            pixel_bytes = val
            break

    if not pixel_bytes or rows <= 0 or cols <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Could not extract uncompressed DICOM pixel data.")

    if bits_alloc == 16:
        dtype = np.int16 if pixel_rep == 1 else np.uint16
    else:
        dtype = np.uint8

    expected = rows * cols * num_frames
    arr = np.frombuffer(pixel_bytes, dtype=dtype, count=expected).astype(np.float32)
    if num_frames > 1:
        return np.transpose(arr.reshape((num_frames, rows, cols)), (1, 2, 0))
    return arr.reshape((rows, cols))


def preprocess_mri_file(file_path: Path, ext: str, user_id: uuid.UUID) -> PreprocessedMri:
    settings = get_settings()
    preview_dir = settings.gradcam_path / str(user_id)
    preview_dir.mkdir(parents=True, exist_ok=True)
    preview_path = preview_dir / f"preview_{uuid.uuid4()}.png"

    if ext in {".nii", ".nii.gz"}:
        try:
            img = nib.load(str(file_path))
            data = img.get_fdata()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Failed to parse NIfTI MRI volume: {exc}",
            ) from exc

        if data.ndim < 2:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="NIfTI volume must be at least 2D.")
        while data.ndim > 3:
            data = data[..., 0]

        if data.ndim == 3:
            num_slices = int(data.shape[2])
            mid_idx = num_slices // 2
            slice_2d = np.rot90(data[:, :, mid_idx])
            is_volumetric = True
        else:
            num_slices = 1
            slice_2d = np.rot90(data)
            is_volumetric = False

        gray = _normalize_slice_to_uint8(slice_2d)
        h, w = gray.shape
        if h < 32 or w < 32:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="NIfTI slice dimensions are too small.")

        cv2.imwrite(str(preview_path), gray)
        zooms = [float(z) for z in img.header.get_zooms()[:3]]
        tensor = _prepare_cnn_tensor(gray)
        return PreprocessedMri(
            preview_path=preview_path,
            tensor_array=tensor,
            image_width=int(w),
            image_height=int(h),
            num_slices=num_slices,
            is_volumetric=is_volumetric,
            voxel_spacing=zooms,
            preprocessing_steps=[
                "nibabel_load",
                "middle_axial_slice_extraction",
                "min_max_intensity_normalization",
                "resize_224x224",
                "imagenet_standardization",
            ],
            mean_intensity=float(np.mean(gray)),
            std_intensity=float(np.std(gray)),
            modality="NIfTI MRI",
        )

    if ext == ".dcm":
        data = _load_dicom_array(file_path)
        if data.ndim == 3:
            num_slices = int(data.shape[2])
            slice_2d = data[:, :, num_slices // 2]
            is_volumetric = True
        else:
            num_slices = 1
            slice_2d = data
            is_volumetric = False
        gray = _normalize_slice_to_uint8(slice_2d)
        h, w = gray.shape
        if h < 32 or w < 32:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="DICOM slice dimensions are too small.")
        cv2.imwrite(str(preview_path), gray)
        tensor = _prepare_cnn_tensor(gray)
        return PreprocessedMri(
            preview_path=preview_path,
            tensor_array=tensor,
            image_width=int(w),
            image_height=int(h),
            num_slices=num_slices,
            is_volumetric=is_volumetric,
            voxel_spacing=None,
            preprocessing_steps=[
                "dicom_decode",
                "min_max_intensity_normalization",
                "resize_224x224",
                "imagenet_standardization",
            ],
            mean_intensity=float(np.mean(gray)),
            std_intensity=float(np.std(gray)),
            modality="DICOM MRI",
        )

    # 2D Image (JPG/JPEG/PNG)
    img_bgr = cv2.imread(str(file_path), cv2.IMREAD_COLOR)
    _validate_2d_mri_characteristics(img_bgr)
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    cv2.imwrite(str(preview_path), gray)
    tensor = _prepare_cnn_tensor(gray)
    return PreprocessedMri(
        preview_path=preview_path,
        tensor_array=tensor,
        image_width=int(w),
        image_height=int(h),
        num_slices=1,
        is_volumetric=False,
        voxel_spacing=None,
        preprocessing_steps=[
            "opencv_decode",
            "mri_grayscale_chroma_validation",
            "resize_224x224",
            "imagenet_standardization",
        ],
        mean_intensity=float(np.mean(gray)),
        std_intensity=float(np.std(gray)),
        modality="2D MRI Slice",
    )


def render_nifti_slice_png(file_path: Path, slice_index: int, plane: str = "axial") -> bytes:
    if file_path.suffix.lower() == ".dcm":
        data = _load_dicom_array(file_path)
    else:
        img = nib.load(str(file_path))
        data = img.get_fdata()
    while data.ndim > 3:
        data = data[..., 0]
    if data.ndim == 2:
        gray = _normalize_slice_to_uint8(np.rot90(data))
    else:
        plane_norm = plane.strip().lower()
        if plane_norm == "coronal":
            idx = max(0, min(slice_index, data.shape[1] - 1))
            gray = _normalize_slice_to_uint8(np.rot90(data[:, idx, :]))
        elif plane_norm == "sagittal":
            idx = max(0, min(slice_index, data.shape[0] - 1))
            gray = _normalize_slice_to_uint8(np.rot90(data[idx, :, :]))
        else:
            idx = max(0, min(slice_index, data.shape[2] - 1))
            gray = _normalize_slice_to_uint8(np.rot90(data[:, :, idx]))
    ok, buf = cv2.imencode(".png", gray)
    if not ok:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to encode MRI slice.")
    return buf.tobytes()


def get_nifti_plane_counts(file_path: Path) -> dict[str, int]:
    if file_path.suffix.lower() == ".dcm":
        data = _load_dicom_array(file_path)
        shape = data.shape
    else:
        img = nib.load(str(file_path))
        shape = img.shape
    if len(shape) >= 3:
        return {"axial": int(shape[2]), "coronal": int(shape[1]), "sagittal": int(shape[0])}
    return {"axial": 1, "coronal": 1, "sagittal": 1}
