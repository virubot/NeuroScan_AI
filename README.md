# 🧠 NeuroScan AI

<div align="center">

<img src="assets/neuroscan-banner.png" alt="NeuroScan AI Banner" width="100%">

### Explainable AI-Powered Neurological Research & Cognitive Assessment Platform

**Bringing Deep Learning, Medical Imaging, Explainable AI and Cognitive Assessment together.**

<p>
<a href="https://github.com/virubot/NeuroScan_AI"><img src="https://img.shields.io/badge/Project-NeuroScan%20AI-00BFA6?style=for-the-badge&logo=github&logoColor=white"></a>
<img src="https://img.shields.io/badge/Python-3.12-blue?style=for-the-badge&logo=python&logoColor=white">
<img src="https://img.shields.io/badge/PyTorch-Deep%20Learning-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white">
<img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black">
<img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white">
</p>

<p>
<a href="#-overview">Overview</a> •
<a href="#-features">Features</a> •
<a href="#-architecture">Architecture</a> •
<a href="#-technology-stack">Tech Stack</a> •
<a href="#-installation">Installation</a> •
<a href="#-roadmap">Roadmap</a>
</p>

</div>

---

> ⚠️ **Medical Safety Notice**
>
> NeuroScan AI is an educational and research assistance platform, not a diagnostic medical device. AI predictions, NLP extractions, Grad-CAM heatmaps, classical ML outputs and cognitive scores are research outputs only. They must not be used for clinical diagnosis, treatment or medication decisions.

## 📌 Overview

NeuroScan AI is a full-stack neurological research platform designed to explore how Artificial Intelligence and Machine Learning can support brain MRI analysis and cognitive assessment.

The platform combines 3D Deep Learning architectures, classical Machine Learning, Explainable AI (XAI), medical report processing and patient-oriented research workflows into one application.

Rather than providing only a model prediction, NeuroScan AI aims to make AI-assisted research more understandable through visualization, historical tracking and explainability.

## ✨ Key Features

<table>
<tr>
<td width="50%" valign="top">

### 🧠 Deep Learning MRI Analysis

- 3D brain MRI processing
- Custom CNN architecture
- ResNet18 transfer learning
- DenseNet121 transfer learning
- MRI classification workflows

</td>
<td width="50%" valign="top">

### 🔍 Explainable AI

- Gradient-based Grad-CAM
- MRI attention visualization
- Model prediction interpretation
- Visual explanation of model outputs

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📊 Classical Machine Learning

- Logistic Regression
- Random Forest
- Support Vector Classifier
- Gradient Boosting
- Patient-level data splitting
- Imputation and feature scaling

</td>
<td width="50%" valign="top">

### 📄 Medical Report Intelligence

- PDF report extraction
- PyMuPDF text processing
- Tesseract OCR fallback
- spaCy-based text analysis
- Negation and uncertainty extraction

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🧪 Cognitive Assessment

- Cognitive assessment workflows
- Score-based assessment
- Patient-oriented assessment records

</td>
<td width="50%" valign="top">

### 👥 Patient Management

- Patient information management
- Historical prediction tracking
- Research-oriented patient records
- Progress monitoring workflows

</td>
</tr>
</table>

### 🤖 AI Research Assistant

Integrated Groq API-powered chatbot to support AI-assisted interactions and neurological research information.

### 📑 Research Report Generation

PDF generation using ReportLab for structured research outputs.

---

## 🖥️ Application Preview

<div align="center">

### Main Dashboard

<img src="assets/screenshots/dashboard.png" width="100%" alt="NeuroScan AI Dashboard">

*Main dashboard for neurological research and patient-oriented workflows.*

</div>

<details>
<summary><b>🧠 MRI Scan Analysis</b></summary>
<br>

<img src="assets/screenshots/mri-analysis.png" width="100%" alt="MRI Analysis">

MRI upload, processing, visualization and model prediction interface.

</details>

<details>
<summary><b>🔍 Explainable AI – Grad-CAM</b></summary>
<br>

<img src="assets/screenshots/gradcam.png" width="100%" alt="Grad-CAM Visualization">

Gradient-based visual explanations for understanding model attention regions.

</details>

<details>
<summary><b>📄 MRI Report Analysis</b></summary>
<br>

<img src="assets/screenshots/report-analysis.png" width="100%" alt="MRI Report Analysis">

Medical PDF extraction and NLP-based report analysis.

</details>

<details>
<summary><b>📊 Cognitive Assessment</b></summary>
<br>

<img src="assets/screenshots/cognitive-assessment.png" width="100%" alt="Cognitive Assessment">

Cognitive assessment interface and research-oriented scoring.

</details>

<details>
<summary><b>👥 Patient History</b></summary>
<br>

<img src="assets/screenshots/patient-history.png" width="100%" alt="Patient History">

Patient records and historical research results.

</details>

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    A["👤 User"] --> B["React 19 Frontend"]
    B --> C["FastAPI Backend"]

    C --> D["MRI Processing"]
    C --> E["Medical NLP"]
    C --> F["Cognitive Assessment"]
    C --> G["Patient Management"]

    D --> H["PyTorch Deep Learning"]
    D --> I["Classical ML"]

    H --> J["Grad-CAM XAI"]
    I --> K["Prediction Outputs"]

    E --> L["PDF Extraction + OCR + spaCy"]

    J --> M["Research Results"]
    K --> M
    L --> M
    F --> M
    G --> N["PostgreSQL / SQLite"]

    M --> C
    N --> C
    C --> B
```

### 🔄 Research Workflow

1. User selects a patient profile.
2. MRI scan or medical report is uploaded.
3. Backend validates and processes the input.
4. Deep Learning or NLP modules perform their respective research tasks.
5. Model outputs and visual explanations are generated where supported.
6. Results are presented through the dashboard and associated research records.

---

## 🧬 AI & Machine Learning Models

### Deep Learning Architectures

| Architecture | Purpose |
|---|---|
| CustomNeuroScanCNN | Custom CNN-based MRI classification |
| ResNet18TransferCNN | Transfer learning |
| DenseNet121TransferCNN | Transfer learning |

### Explainable AI

NeuroScan AI incorporates gradient-based Grad-CAM to visualize regions that contribute to model predictions.

The objective is to make model behavior more interpretable rather than treating predictions as unexplained outputs.

### Classical Machine Learning

Implemented model families:

- Logistic Regression
- Random Forest Classifier
- Support Vector Classifier
- Gradient Boosting Classifier

**Data validation methodology:**

- Patient-level GroupShuffleSplit
- Inside-fold imputation
- Inside-fold feature scaling
- Patient-level separation to reduce data leakage

---

## 🛠️ Technology Stack

<div align="center">

### Frontend

<img src="https://skillicons.dev/icons?i=react,vite,ts,tailwind" />

### Backend & Database

<img src="https://skillicons.dev/icons?i=python,fastapi,postgres,sqlite" />

### AI & Data Science

<img src="https://skillicons.dev/icons?i=pytorch,opencv,sklearn" />

### Tools

<img src="https://skillicons.dev/icons?i=git,github,vscode" />

</div>

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, TypeScript |
| UI | Tailwind CSS, Radix UI, shadcn/ui |
| Backend | Python 3.12, FastAPI, Pydantic v2 |
| Database | PostgreSQL, SQLite |
| ORM & Migrations | SQLAlchemy 2, Alembic |
| Deep Learning | PyTorch |
| Classical ML | Scikit-learn |
| Image Processing | OpenCV, NiBabel |
| Medical NLP | PyMuPDF, Tesseract, spaCy |
| AI Assistant | Groq API |
| Visualization | Recharts |
| PDF Generation | ReportLab |

---

## 📂 Project Structure

```text
NeuroScan_AI/
│
├── backend/
│   ├── app/
│   ├── scripts/
│   ├── alembic/
│   ├── tests/
│   └── .env.example
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .env.example
│
├── docs/
│   └── DATASET_AND_TRAINING_GUIDE.md
│
├── reference_projects/
│
├── start.sh
├── README.md
└── .gitignore
```

---

## ⚙️ Installation

### Prerequisites

- Python 3.12
- Node.js and npm
- Git
- PostgreSQL (optional for local SQLite development)

### 1. Clone Repository

```bash
git clone https://github.com/virubot/NeuroScan_AI.git

cd NeuroScan_AI
```

### 2. Backend Setup

```bash
cd backend

python3.12 -m venv .venv

source .venv/bin/activate

cp .env.example .env
```

Configure your environment variables:

```env
SECRET_KEY=your_secret_key
DATABASE_URL=sqlite:///./neuroscan.db
GROQ_API_KEY=your_groq_api_key
```

Install the backend dependencies using the project's dependency manifest, then run:

```bash
.venv/bin/alembic upgrade head

.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend

cp .env.example .env

npm install

npm run dev -- --port 5173
```

Configure the frontend API URL:

```env
VITE_API_URL=http://localhost:8000/api
```

### 4. Run Automated Tests

```bash
cd backend

.venv/bin/pytest -v
```

---

## 🧪 Dataset & Model Training

NeuroScan AI supports research workflows involving MRI datasets and clinical tabular data.

Refer to the dataset and training guide:

📖 [Dataset & Training Guide](docs/DATASET_AND_TRAINING_GUIDE.md)

### Dataset Verification

```bash
cd backend

.venv/bin/python scripts/audit_dataset.py \
  --dataset-dir /path/to/mri_dataset
```

### Train CNN Models

```bash
.venv/bin/python scripts/train_cnn.py \
  --dataset-dir /path/to/mri_dataset \
  --archs custom_cnn resnet18 \
  --epochs 20 \
  --require-patient-ids
```

### Train Classical ML Models

```bash
.venv/bin/python scripts/train_classical_ml.py \
  --clinical-csv /path/to/oasis_longitudinal.csv \
  --dataset-source OASIS
```

---

## 📈 Model Evaluation

Model performance is an ongoing research and optimization area.

Evaluation should consider:

- Accuracy
- Precision
- Recall
- F1-score
- ROC-AUC
- Confusion matrix
- Patient-level generalization

**Current development focus:**

- Improving model accuracy and generalization.
- Reducing overfitting.
- Improving prediction reliability.
- Evaluating model behavior across patient-level splits.

No experimental metric should be interpreted as evidence of clinical validity.

---

## 🗺️ Roadmap

- [x] Full-stack React and FastAPI architecture
- [x] PyTorch deep learning model architectures
- [x] Classical ML model workflows
- [x] Patient-level dataset splitting methodology
- [x] Medical NLP processing components
- [x] Gradient-based Grad-CAM implementation
- [ ] Further MRI model optimization
- [ ] Expanded cognitive assessment workflows
- [ ] Enhanced historical comparison and analytics
- [ ] More comprehensive model evaluation
- [ ] Improved research report generation

---

## 🔐 Privacy & Medical Safety

NeuroScan AI is intended for educational and research purposes.

- AI outputs are not medical diagnoses.
- Grad-CAM visualizations are not definitive lesion localization.
- Cognitive scores are not standalone diagnostic evidence.
- Medical report extraction may contain errors.
- Never use research predictions to make treatment or medication decisions.
- Handle MRI scans and patient information responsibly.

---

## 🤝 Contributing

Contributions, suggestions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Open a Pull Request.

---

## 👨‍💻 Developer

**Viren**

AI / ML & Software Development Enthusiast

🔗 GitHub: [@virubot](https://github.com/virubot)

🔗 Project Repository: [NeuroScan AI](https://github.com/virubot/NeuroScan_AI)

---

<div align="center">

### ⭐ If you find this project interesting, consider giving it a star!

**NeuroScan AI — Exploring the intersection of AI, neuroscience and medical imaging.**

<sub>Built with curiosity, research and a passion for Artificial Intelligence.</sub>

</div>
