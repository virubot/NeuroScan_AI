import hashlib
from pathlib import Path
import uuid
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

MRI_ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".nii", ".nii.gz", ".dcm"}
PDF_ALLOWED_EXTENSIONS = {".pdf"}

JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
GZIP_MAGIC = b"\x1f\x8b"
PDF_MAGIC = b"%PDF-"


def _safe_filename(original_name: str) -> str:
    return Path(original_name or "upload").name


def get_mri_extension(filename: str) -> str:
    lower = _safe_filename(filename).lower()
    if lower.endswith(".nii.gz"):
        return ".nii.gz"
    return Path(lower).suffix


def validate_mri_bytes(filename: str, data: bytes) -> tuple[str, str]:
    settings = get_settings()
    max_bytes = settings.MAX_MRI_SIZE_MB * 1024 * 1024
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded MRI file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"MRI file exceeds maximum size of {settings.MAX_MRI_SIZE_MB} MB.",
        )

    ext = get_mri_extension(filename)
    if ext not in MRI_ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported MRI format. Allowed formats: .jpg, .jpeg, .png, .nii, .nii.gz, .dcm",
        )

    if ext in {".jpg", ".jpeg"}:
        if not data.startswith(JPEG_MAGIC):
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid JPEG file signature.")
        return ext, "image/jpeg"
    if ext == ".png":
        if not data.startswith(PNG_MAGIC):
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid PNG file signature.")
        return ext, "image/png"
    if ext == ".nii.gz":
        if not data.startswith(GZIP_MAGIC):
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid gzipped NIfTI signature.")
        return ext, "application/gzip"
    if ext == ".dcm":
        if len(data) < 132 or data[128:132] != b"DICM":
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid DICOM file signature.")
        return ext, "application/dicom"
    # .nii NIfTI-1 header size (348) or NIfTI-2 header size (540), little or big endian
    if len(data) < 348:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid NIfTI file header.")
    hdr_le = int.from_bytes(data[:4], "little")
    hdr_be = int.from_bytes(data[:4], "big")
    if hdr_le not in (348, 540) and hdr_be not in (348, 540):
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="File is not a valid NIfTI MRI volume.")
    return ext, "application/octet-stream"


def validate_pdf_bytes(filename: str, data: bytes) -> None:
    settings = get_settings()
    max_bytes = settings.MAX_REPORT_SIZE_MB * 1024 * 1024
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded PDF file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"PDF file exceeds maximum size of {settings.MAX_REPORT_SIZE_MB} MB.",
        )
    if Path(_safe_filename(filename)).suffix.lower() not in PDF_ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Only .pdf files are supported.")
    if not data.lstrip().startswith(PDF_MAGIC):
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Invalid PDF file signature.")


async def read_upload_limited(upload: UploadFile, max_mb: int) -> bytes:
    max_bytes = max_mb * 1024 * 1024
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum size of {max_mb} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def save_private_file(base_dir: Path, user_id: uuid.UUID, ext: str, data: bytes) -> tuple[Path, str]:
    user_dir = (base_dir / str(user_id)).resolve()
    if not user_dir.is_relative_to(base_dir.resolve()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid storage path.")
    user_dir.mkdir(parents=True, exist_ok=True)
    file_id = str(uuid.uuid4())
    dest = (user_dir / f"{file_id}{ext}").resolve()
    if not dest.is_relative_to(user_dir):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid storage destination.")
    dest.write_bytes(data)
    sha256 = hashlib.sha256(data).hexdigest()
    return dest, sha256


def ensure_safe_stored_path(path_str: str | None) -> Path | None:
    if not path_str:
        return None
    settings = get_settings()
    p = Path(path_str).resolve()
    if not p.is_relative_to(settings.storage_path):
        return None
    if not p.exists() or not p.is_file():
        return None
    return p
