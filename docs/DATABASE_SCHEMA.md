# Database Schema — NeuroScan AI

Managed with SQLAlchemy ORM + Alembic migrations. PostgreSQL.

## 1. Entity Relationship Diagram (text)

```
users 1────────< patients (researcher/clinician owns patient records)
patients 1────────< scans
patients 1────────< assessments
patients 1────────< chat_messages
scans 1──────────< grad_cam_results (1:1)
scans 1──────────< nlp_findings (1:N)
```

## 2. Entities

### users
Authentication and authorization.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK, default gen_random_uuid() | |
| email | VARCHAR(255) | UNIQUE, NOT NULL, indexed | Login identifier |
| hashed_password | VARCHAR(255) | NOT NULL | bcrypt/Argon2 |
| role | VARCHAR(50) | NOT NULL, default 'patient' | patient \| clinician \| researcher |
| full_name | VARCHAR(255) | | |
| is_active | BOOLEAN | NOT NULL, default true | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

### patients
Patient demographic and consent records. Each patient is linked to the user who manages their record.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| user_id | UUID | FK → users.id, NOT NULL, indexed | Owner (clinician/researcher) |
| patient_id | VARCHAR(64) | UNIQUE, NOT NULL, indexed | Internal patient identifier |
| first_name | VARCHAR(100) | NOT NULL | |
| last_name | VARCHAR(100) | NOT NULL | |
| date_of_birth | DATE | | |
| gender | VARCHAR(20) | | |
| consent_given | BOOLEAN | NOT NULL, default false | Research/data processing consent |
| consent_date | TIMESTAMPTZ | | When consent was given |
| data_deletion_requested | BOOLEAN | NOT NULL, default false | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

### scans
MRI scan uploads and CNN classification results. All results marked as research outputs.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| patient_id | UUID | FK → patients.id, NOT NULL, indexed | |
| file_path | VARCHAR(512) | NOT NULL | Stored outside web root |
| file_name | VARCHAR(255) | NOT NULL | Original upload name |
| file_size | BIGINT | | Bytes |
| modality | VARCHAR(32) | | e.g. NIfTI (.nii/.nii.gz) |
| status | VARCHAR(32) | NOT NULL, default 'uploaded' | uploaded \| processing \| completed \| failed |
| cnn_prediction | VARCHAR(64) | | Research output label (e.g. CN / AD / MCI) |
| cnn_confidence | FLOAT | | 0–1 confidence |
| research_output | BOOLEAN | NOT NULL, default true | Always true; disclaimer attached |
| disclaimer_text | TEXT | | Standard research-only disclaimer |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

### grad_cam_results
Grad-CAM explainability heatmap metadata (1:1 with scans).

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| scan_id | UUID | FK → scans.id, NOT NULL, UNIQUE | |
| heatmap_path | VARCHAR(512) | NOT NULL | Generated overlay image path |
| overlay_path | VARCHAR(512) | | MRI + heatmap composite path |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |

### nlp_findings
Radiology report NLP extraction results (1:N with scans; one scan may have multiple extracted findings).

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| scan_id | UUID | FK → scans.id, NOT NULL, indexed | |
| finding_type | VARCHAR(64) | | e.g. atrophy, hippocampal, ventricles |
| finding_text | TEXT | | Extracted sentence/phrase |
| confidence | FLOAT | | Extraction confidence |
| source_page | INTEGER | | PDF page number |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |

### assessments
Cognitive assessment scores (MMSE, MoCA, CDR, AD8). Kept separate from scan findings; never combined into a diagnosis.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| patient_id | UUID | FK → patients.id, NOT NULL, indexed | |
| assessment_type | VARCHAR(32) | NOT NULL | MMSE \| MoCA \| CDR \| AD8 |
| score | FLOAT | NOT NULL | Raw score |
| max_score | FLOAT | NOT NULL | E.g. 30 for MMSE/MoCA |
| administered_date | DATE | NOT NULL | |
| administered_by | UUID | FK → users.id | Clinician who administered |
| notes | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |

### chat_messages
NeuroBot conversation history.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | UUID | PK | |
| patient_id | UUID | FK → patients.id, NOT NULL, indexed | |
| role | VARCHAR(16) | NOT NULL | user \| assistant |
| content | TEXT | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |

## 3. Indexes

- `users(email)` unique
- `patients(patient_id)` unique
- `patients(user_id)`
- `scans(patient_id)`
- `scans(status)`
- `grad_cam_results(scan_id)` unique
- `nlp_findings(scan_id)`
- `assessments(patient_id)`
- `chat_messages(patient_id)`
- `chat_messages(created_at)`

## 4. Constraints & Triggers

- `scans.cnn_confidence` CHECK between 0 and 1 when not null.
- `assessments.score` CHECK between 0 and `max_score`.
- `users.role` CHECK in (`patient`, `clinician`, `researcher`).
- `scans.status` CHECK in (`uploaded`, `processing`, `completed`, `failed`).
- `assessments.assessment_type` CHECK in (`MMSE`, `MoCA`, `CDR`, `AD8`).
- `updated_at` columns auto-updated via trigger on each row update.

## 5. Migrations

Alembic manages schema versioning. Initial migration creates all tables above. Future changes via `alembic revision --autogenerate` and `alembic upgrade head`.

## 6. Row-Level Security (future)

Enable PostgreSQL RLS on `patients`, `scans`, `assessments`, `chat_messages` so clinicians/researchers see only their own patients' data, and patients see only their own records. Policies keyed on `user_id` / `patient_id`.
