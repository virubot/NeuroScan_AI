# NeuroScan AI

Personal Explainable AI-Powered Neurological Research & Cognitive Assessment Platform.

> **Medical Safety Notice:** NeuroScan AI is an educational and research assistance platform, **not** a diagnostic medical device. All AI predictions, NLP extractions, Grad-CAM heatmaps, classical ML outputs, and cognitive scores are research outputs only and must not be used for clinical diagnosis or medication decisions.

## Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, Radix / shadcn/ui, Recharts, React Router (`frontend/`)
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic (`backend/`)
- **Database:** PostgreSQL (`DATABASE_URL`) with SQLite local development fallback
- **Deep Learning & XAI:** PyTorch (`CustomNeuroScanCNN`, `ResNet18TransferCNN`, `DenseNet121TransferCNN`), OpenCV, NiBabel, real gradient-based Grad-CAM
- **Classical ML:** Scikit-learn (`LogisticRegression`, `RandomForestClassifier`, `SVC`, `GradientBoostingClassifier`) with patient-level `GroupShuffleSplit` & inside-fold imputation/scaling
- **Medical NLP:** PyMuPDF, Tesseract OCR fallback (`pytesseract`), spaCy clause-level negation & uncertainty extraction
- **Chatbot:** Groq API (`GROQ_API_KEY`, backend-only)
- **PDF Generation:** ReportLab

## Local Setup & Execution

### 1. Backend
```bash
cd backend
cp .env.example .env          # set SECRET_KEY, DATABASE_URL, GROQ_API_KEY
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env          # VITE_API_URL=http://localhost:8000/api
npm install
npm run dev -- --port 5173
```

### 3. Run Automated Tests
```bash
cd backend
.venv/bin/pytest -v
```

### 4. Dataset Verification & AI Model Training
See [docs/DATASET_AND_TRAINING_GUIDE.md](docs/DATASET_AND_TRAINING_GUIDE.md) for OASIS, ADNI, and Kaggle access instructions, leakage prevention checks, and CLI commands:
```bash
cd backend
.venv/bin/python scripts/audit_dataset.py --dataset-dir /path/to/mri_dataset
.venv/bin/python scripts/train_cnn.py --dataset-dir /path/to/mri_dataset --archs custom_cnn resnet18 --epochs 20 --require-patient-ids
.venv/bin/python scripts/train_classical_ml.py --clinical-csv /path/to/oasis_longitudinal.csv --dataset-source OASIS
```
