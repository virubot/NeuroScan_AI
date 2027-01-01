# Dataset Verification & AI/ML Training Guide — NeuroScan AI

NeuroScan AI never uses fabricated patient data or untrained models as real predictions. To enable CNN classification, Grad-CAM explainability, and Scikit-learn classical ML risk-pattern models, train checkpoints using authorized datasets from the official sources below.

## 1. Official Dataset Sources & Access Instructions

### A. OASIS (Open Access Series of Imaging Studies)
- **URL:** https://sites.wustl.edu/oasisbrains/datasets/
- **Content:** OASIS-1 (cross-sectional T1 MRI + clinical CSV), OASIS-2 (longitudinal T1 MRI + clinical CSV), OASIS-3 (multimodal MRI/PET + clinical/biomarker).
- **Access & Licensing:** Requires accepting the **OASIS Data Use Agreement (DUA)** via XNAT Central / NITRC (no re-identification, no facial reconstruction, no redistribution, mandatory citations).
- **Label Mapping:** `CDR = 0` → `Non-demented`, `0.5` → `Very mild dementia`, `1` → `Mild dementia`, `2` → `Moderate dementia`.

### B. ADNI (Alzheimer's Disease Neuroimaging Initiative)
- **URL:** https://adni.loni.usc.edu/
- **Content:** Multimodal MRI, PET, cognitive assessments, and biomarker tables.
- **Access & Licensing:** Requires creating a **LONI IDA** account with an institutional email, submitting a project application, accepting the ADNI DUA, and waiting ~1–2 weeks for Data Sharing & Publications Committee approval.

### C. Kaggle Alzheimer's MRI Datasets
- **URL:** https://www.kaggle.com/datasets
- **Access & Licensing:** Requires a Kaggle account, accepting the specific dataset license, and configuring `kaggle.json` (`KAGGLE_USERNAME` / `KAGGLE_KEY`).
- **CRITICAL DATA-LEAKAGE WARNING:**
  - Datasets that strip subject IDs (e.g., generic `tourist55` 4-class folders where slice filenames are `mildDem0.jpg`) distribute 20–60 sequential 2D slices per patient without grouping, causing **slice-level data leakage** if split randomly.
  - Prefer **subject-ID-preserving releases** such as `ninadaithal/imagesoasis` (which preserves `OAS1_XXXX` tokens in filenames) or build an OASIS/ADNI CSV manifest with `patient_id`.
  - `backend/scripts/train_cnn.py` supports `--require-patient-ids` to abort directory training if patient tokens are missing.

---

## 2. Step-by-Step Training Commands

### Step 1: Audit Dataset Quality & Patient Leakage Risk
```bash
cd backend
.venv/bin/python scripts/audit_dataset.py --dataset-dir /path/to/mri_dataset
# OR for OASIS/ADNI CSV manifests:
.venv/bin/python scripts/audit_dataset.py --manifest-csv /path/to/mri_manifest.csv --clinical-csv /path/to/oasis_longitudinal.csv
```

### Step 2: Train & Compare PyTorch CNN Models
Compares `custom_cnn`, `resnet18`, and `densenet121` on identical patient-level `GroupShuffleSplit` splits, saves the best checkpoint (`backend/ml/models/neuroscan_cnn.pt`), metadata JSON, and PNG plots (`cnn_confusion_matrix.png`, `cnn_training_curves.png`, `cnn_model_comparison.png`):
```bash
cd backend
.venv/bin/python scripts/train_cnn.py \
  --dataset-dir /path/to/mri_dataset \
  --dataset-source KAGGLE \
  --archs custom_cnn resnet18 densenet121 \
  --epochs 20 \
  --batch-size 16 \
  --pretrained \
  --require-patient-ids
```
Or with an OASIS/ADNI CSV manifest (`patient_id,image_path,label`):
```bash
.venv/bin/python scripts/train_cnn.py \
  --manifest-csv /path/to/oasis_manifest.csv \
  --image-root /path/to/oasis_images \
  --dataset-source OASIS \
  --archs custom_cnn resnet18
```

### Step 3: Train & Compare Scikit-learn Classical ML Models
Compares **Logistic Regression**, **Random Forest**, **SVM (RBF)**, and **Gradient Boosting** with patient-level `GroupShuffleSplit`, inside-fold median/mode imputation & scaling, and saves `backend/ml/models/neuroscan_ml_bundle.joblib`, metadata JSON, and PNG visualizations:

Option A — Clinical & Volumetric CSV (`oasis_cross-sectional.csv`, `oasis_longitudinal.csv`, or ADNI table; `CDR`/`Group` automatically excluded from inputs):
```bash
cd backend
.venv/bin/python scripts/train_classical_ml.py --clinical-csv /path/to/oasis_longitudinal.csv --dataset-source OASIS
```

Option B — Imaging-Derived Radiomic Features extracted directly from MRI slices/NIfTI:
```bash
cd backend
.venv/bin/python scripts/train_classical_ml.py --dataset-dir /path/to/mri_dataset --dataset-source KAGGLE
```
