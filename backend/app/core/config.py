from pathlib import Path
import secrets
from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "NeuroScan AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    DATABASE_URL: str = f"sqlite:///{BACKEND_DIR / 'neuroscan.db'}"

    SECRET_KEY: str = secrets.token_urlsafe(48)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    STORAGE_ROOT: str = str(BACKEND_DIR / "storage")
    MAX_MRI_SIZE_MB: int = 50
    MAX_REPORT_SIZE_MB: int = 20

    CNN_CHECKPOINT_PATH: str = str(BACKEND_DIR / "ml" / "models" / "neuroscan_cnn.pt")
    CNN_METADATA_PATH: str = str(BACKEND_DIR / "ml" / "models" / "neuroscan_cnn_meta.json")
    ML_BUNDLE_PATH: str = str(BACKEND_DIR / "ml" / "models" / "neuroscan_ml_bundle.joblib")
    ML_METADATA_PATH: str = str(BACKEND_DIR / "ml" / "models" / "neuroscan_ml_meta.json")

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GROQ_FALLBACK_MODELS: str = "openai/gpt-oss-120b,llama-3.1-8b-instant,qwen/qwen3.8-27b"

    TESSERACT_CMD: str = ""

    RATE_LIMIT_AUTH_PER_MIN: int = 20
    RATE_LIMIT_UPLOAD_PER_MIN: int = 20
    RATE_LIMIT_CHAT_PER_MIN: int = 30

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: object) -> bool:
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            return v.strip().lower() in {"1", "true", "yes", "on"}
        return False

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def normalize_cors(cls, v: str) -> str:
        return v or "http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def groq_fallback_model_list(self) -> list[str]:
        return [m.strip() for m in self.GROQ_FALLBACK_MODELS.split(",") if m.strip()]

    @property
    def ml_artifacts_dir(self) -> Path:
        return Path(self.CNN_CHECKPOINT_PATH).resolve().parent

    @property
    def storage_path(self) -> Path:
        return Path(self.STORAGE_ROOT).resolve()

    @property
    def uploads_mri_path(self) -> Path:
        return self.storage_path / "mri"

    @property
    def uploads_reports_path(self) -> Path:
        return self.storage_path / "reports"

    @property
    def gradcam_path(self) -> Path:
        return self.storage_path / "gradcam"

    @property
    def pdf_reports_path(self) -> Path:
        return self.storage_path / "pdf_reports"


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    for p in (
        s.storage_path,
        s.uploads_mri_path,
        s.uploads_reports_path,
        s.gradcam_path,
        s.pdf_reports_path,
        Path(s.CNN_CHECKPOINT_PATH).parent,
    ):
        p.mkdir(parents=True, exist_ok=True)
    return s
