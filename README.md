# NeuroScan AI

**An explainable, full-stack neurological research and cognitive assessment platform.**

NeuroScan AI combines a React dashboard, FastAPI backend, PyTorch MRI analysis, scikit-learn models, medical report NLP, Grad-CAM visualization, patient tracking, and an AI research assistant.

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?logo=pytorch&logoColor=white)](https://pytorch.org/)
[![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)](#license)

> [!WARNING]
> NeuroScan AI is for educational and research use only. It is not a medical device and must not be used for diagnosis, treatment, medication decisions, or other clinical decisions. MRI predictions, report extraction, cognitive scores, and Grad-CAM outputs are research results, not validated clinical findings.

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Training and Data](#training-and-data)
- [Testing](#testing)
- [Documentation](#documentation)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)

## Features

- **MRI analysis** - Upload and process MRI inputs through trained PyTorch architectures.
- **Explainable AI** - Generate Grad-CAM visualizations for supported PyTorch models.
- **Classical ML** - Train and compare logistic regression, random forest, SVM, and gradient boosting models.
- **Report analysis** - Extract text from PDFs, use OCR fallback, and inspect findings with NLP processing.
- **Cognitive assessment** - Collect and track research-oriented cognitive assessment results.
- **Patient management** - Maintain patient records and review historical predictions and reports.
- **NeuroBot** - Provide an optional Groq-powered research assistant through the backend API.
- **Report generation** - Generate structured PDF reports with ReportLab.
- **Authentication** - Use JWT-backed backend authentication for protected workflows.

## Architecture

```mermaid
flowchart LR
    Browser[React 19 SPA] -->|REST / JSON| API[FastAPI]
    API --> Auth[JWT Authentication]
    API --> DB[(SQLAlchemy Database)]
    API --> MRI[MRI Processing]
    API --> NLP[PDF, OCR, and NLP]
    API --> ML[PyTorch and scikit-learn]
    API --> Groq[Optional Groq API]
    DB --> PostgreSQL[PostgreSQL]
    DB --> SQLite[SQLite fallback]
    MRI --> GradCAM[Grad-CAM]
    MRI --> Results[Research Results]
    ML --> Results
    NLP --> Results
    GradCAM --> Browser
    Results --> Browser
```

The frontend runs separately from the backend and communicates through `VITE_API_URL`.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, Radix UI, Recharts |
| Backend | Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic |
| Database | PostgreSQL with SQLite supported for local development |
| Deep learning | PyTorch, torchvision |
| Classical ML | scikit-learn, NumPy |
| Imaging | OpenCV, NiBabel, Pillow |
| Medical report NLP | PyMuPDF, Tesseract OCR, spaCy |
| AI assistant | Groq API |
| Reports | ReportLab |
| Testing | Pytest, pytest-asyncio |

## Quick Start

### Prerequisites

- Python 3.12
- Node.js 20+
- npm
- PostgreSQL for the recommended database setup, or SQLite for local development
- Tesseract OCR, if OCR fallback is required

### Automated setup

The start script creates environment files, installs dependencies, runs migrations, and launches both services:

```bash
chmod +x start.sh
./start.sh
```

The application is available at:

- Frontend: http://localhost:5173
- Backend: http://127.0.0.1:8000
- Interactive API docs: http://127.0.0.1:8000/docs
- Health endpoint: http://127.0.0.1:8000/health

Stop both services with `Ctrl+C`.

### Manual setup

#### 1. Configure the backend

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

For a SQLite-only local setup, set this in `backend/.env`:

```env
DATABASE_URL=sqlite:///./neuroscan.db
```

#### 2. Configure the frontend

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev -- --port 5173
```

## Configuration

Copy `backend/.env.example` and `frontend/.env.example`, then customize only the values needed by your environment.

### Backend

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL or SQLite SQLAlchemy connection URL |
| `SECRET_KEY` | JWT signing secret; use a strong random value outside development |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access-token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh-token lifetime |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `STORAGE_ROOT` | Directory for uploaded and generated files |
| `MAX_MRI_SIZE_MB` | Maximum MRI upload size |
| `MAX_REPORT_SIZE_MB` | Maximum report upload size |
| `CNN_CHECKPOINT_PATH` | PyTorch checkpoint used for inference |
| `ML_BUNDLE_PATH` | scikit-learn model bundle used for inference |
| `GROQ_API_KEY` | Optional Groq API credential |
| `GROQ_MODEL` | Groq model for NeuroBot |
| `TESSERACT_CMD` | Optional explicit Tesseract executable path |

`GROQ_API_KEY` must remain in the backend environment. Never place it in a `VITE_*` variable or frontend source file.

### Frontend

```env
VITE_API_URL=http://127.0.0.1:8000/api
```

## Training and Data

No model should be presented as clinically validated unless it has been trained and independently evaluated on suitable authorized data.

Before training:

1. Obtain properly licensed datasets and subject identifiers.
2. Audit the dataset for missing groups and patient-level leakage.
3. Use subject/group-aware splits rather than random slice-level splits.
4. Keep imputation and feature scaling inside each training fold.
5. Inspect aggregate metrics and individual model artifacts before deployment.

Use the repository guide for dataset verification and supported training commands:

- [Dataset and Training Guide](docs/DATASET_AND_TRAINING_GUIDE.md)
- [Project Plan](docs/PROJECT_PLAN.md)

Example MRI dataset audit:

```bash
cd backend
.venv/bin/python scripts/audit_dataset.py \
  --dataset-dir /path/to/mri_dataset
```

Example patient-level CNN training:

```bash
cd backend
.venv/bin/python scripts/train_cnn.py \
  --dataset-dir /path/to/mri_dataset \
  --dataset-source KAGGLE \
  --archs custom_cnn resnet18 densenet121 \
  --epochs 20 \
  --require-patient-ids
```

Example classical ML training:

```bash
cd backend
.venv/bin/python scripts/train_classical_ml.py \
  --clinical-csv /path/to/clinical.csv \
  --dataset-source OASIS
```

## Testing

Run backend tests from the repository root:

```bash
cd backend
source .venv/bin/activate
pytest -v
```

Build the frontend:

```bash
cd frontend
npm run build
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Dataset and Training Guide](docs/DATASET_AND_TRAINING_GUIDE.md)
- [Requirements Checklist](docs/REQUIREMENTS_CHECKLIST.md)
- [Project Plan](docs/PROJECT_PLAN.md)

## Project Structure

```text
NeuroScan_AI/
├── backend/
│   ├── app/                 # FastAPI application, routes, models, and services
│   ├── ml/                  # Model checkpoints and model metadata
│   ├── migrations/          # Alembic migrations
│   ├── scripts/             # Dataset and model-training utilities
│   └── tests/               # Backend test suite
├── frontend/
│   └── src/                 # React pages, components, context, and routing
├── docs/                    # Architecture and project documentation
├── start.sh                 # Local development launcher
└── README.md
```

## Contributing

1. Fork the repository.
2. Create a focused branch.
3. Add or update backend tests for behavior changes.
4. Run `pytest -v` and `npm run build`.
5. Open a pull request with setup details, test evidence, and any data or model limitations.

Never commit datasets containing protected health information, API keys, model credentials, or generated secrets.

## License

No license file is currently included. All rights are reserved by the repository owner unless a license is added later. Do not reuse or redistribute the project as open-source software until an appropriate license is provided.

## Safety and Privacy

- Do not upload identifiable patient data without appropriate authorization and safeguards.
- Treat all generated findings as experimental research outputs.
- Keep MRI, NLP, cognitive, and classical ML findings separate; do not present a combined result as a validated multimodal diagnosis.
- Do not use standardized assessment content unless you have the required license.
- Remove local uploads and generated reports according to a documented retention policy.

## Author

**Viren** - [@virubot](https://github.com/virubot)
