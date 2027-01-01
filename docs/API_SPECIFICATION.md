# API Specification — NeuroScan AI

Base path: `/api`
Auth: Bearer JWT (`Authorization: Bearer <access_token>`) — all protected routes require a valid access token and enforce strict per-user record isolation (`user_id == current_user.id`).
Error shape: `{ "detail": "human-readable message", "code": "ERROR_CODE" }`.

All AI prediction, NLP, Grad-CAM, classical ML, and cognitive assessment responses carry `research_output: true` and non-diagnostic disclaimers.

## 1. Health & Readiness
- `GET /api/health` — DB status, `cnn_inference_available`, `ml_inference_available`, `neurobot_groq_configured`.

## 2. Authentication (`/api/auth`)
- `POST /api/auth/register` — `{ email, password, full_name, consent_accepted }` (password >= 8 chars with letter + number).
- `POST /api/auth/login` — `{ email, password }` → `{ access_token, refresh_token, token_type }`.
- `POST /api/auth/refresh` — `{ refresh_token }` → rotates session tokens.
- `POST /api/auth/logout` — revokes active token session.
- `GET /api/auth/me` — current authenticated user profile.
- `POST /api/auth/password-change` — `{ current_password, new_password }`.
- `POST /api/auth/password-reset/request` & `POST /api/auth/password-reset/confirm`.

## 3. Profile, Consent & Privacy (`/api/profile`)
- `GET /api/profile/` — personal profile + latest consent status.
- `PUT /api/profile/` — update name, DOB, gender, phone, emergency/caregiver contact, medical notes.
- `POST /api/profile/consent` — accept or revoke `research_data_processing` consent (required for new uploads/ML runs).
- `GET /api/profile/consents` — full consent audit trail.
- `GET /api/profile/export` — export all personal records as JSON.
- `DELETE /api/profile/records` — permanently delete all scans, reports, assessments, ML analyses, chats, and PDFs.
- `DELETE /api/profile/account` — permanently delete account and files.

## 4. Personal Dashboard (`/api/dashboard`)
- `GET /api/dashboard/summary` — counts, system readiness, latest scan/ML run, assessment trends, activity feed.
- `GET /api/dashboard/activity` — paginated user activity log.

## 5. MRI Scans & Grad-CAM (`/api/scans`)
- `GET /api/scans/model-status` — PyTorch CNN checkpoint verification & training metadata.
- `POST /api/scans/` — multipart upload (`file`: `.jpg/.jpeg/.png/.nii/.nii.gz`, optional `scan_date`). Requires active consent.
- `GET /api/scans/` — list user's MRI scans.
- `GET /api/scans/{scan_id}` — scan details, metadata, prediction, Grad-CAM status.
- `GET /api/scans/{scan_id}/volume-info` — NIfTI plane slice counts (`axial`, `coronal`, `sagittal`) and radiomic features.
- `GET /api/scans/{scan_id}/slices/{slice_idx}?plane=axial|coronal|sagittal` — render PNG slice.
- `GET /api/scans/{scan_id}/preview` — preprocessed grayscale slice PNG.
- `GET /api/scans/{scan_id}/file` — download original MRI file.
- `POST /api/scans/{scan_id}/analyze` — re-run preprocessing + CNN + Grad-CAM.
- `GET /api/scans/compare?scan_ids=...&scan_ids=...` — side-by-side longitudinal scan comparison.
- `DELETE /api/scans/{scan_id}` — delete scan and stored image/heatmap files.
- `GET /api/scans/{scan_id}/grad-cam` | `POST /api/scans/{scan_id}/grad-cam` | `GET /api/scans/{scan_id}/grad-cam/image/{original|heatmap|overlay}`.

## 6. Classical ML & Benchmarks (`/api/ml`)
- `GET /api/ml/status` — readiness of PyTorch CNN, Scikit-learn ML models, and official dataset specs.
- `GET /api/ml/evaluation` — model comparison metrics, splits, and available PNG evaluation artifacts.
- `GET /api/ml/artifacts/{filename}` — authorized serving of confusion matrix, training curves, comparison, and feature importance PNGs.
- `POST /api/ml/analyze` — run Logistic Regression, Random Forest, SVM (RBF), or Gradient Boosting on MRI radiomics (`scan_id`) or clinical/volumetric inputs. Requires active consent.
- `GET /api/ml/analyses` — list user's saved classical ML runs.
- `DELETE /api/ml/analyses/{analysis_id}` — delete owned ML analysis.

## 7. Radiology Reports & NLP (`/api/reports`)
- `POST /api/reports/` — upload PDF (`file`, optional `scan_id`). Extracts text with PyMuPDF + Tesseract OCR fallback and clause-level negation/uncertainty NLP. Requires active consent.
- `GET /api/reports/` | `GET /api/reports/{report_id}` | `POST /api/reports/{report_id}/analyze` | `PATCH /api/reports/{report_id}/link-scan?scan_id=...` | `GET /api/reports/{report_id}/file` | `DELETE /api/reports/{report_id}`.

## 8. Cognitive Assessments (`/api/assessments`)
- `GET /api/assessments/types` — licensed domain specs for MMSE, MoCA, CDR, and optional AD8.
- `POST /api/assessments/` | `GET /api/assessments/` | `GET /api/assessments/{id}` | `PUT /api/assessments/{id}/responses` | `POST /api/assessments/{id}/complete` | `DELETE /api/assessments/{id}`.

## 9. NeuroBot AI Chatbot (`/api/chat`)
- `GET /api/chat/suggestions` — educational prompts & Groq readiness.
- `GET /api/chat/conversations` | `POST /api/chat/conversations` | `GET /api/chat/conversations/{conv_id}` | `DELETE /api/chat/conversations/{conv_id}`.
- `POST /api/chat/message` — `{ conversation_id?, message, include_personal_context }` (calls Groq backend-only).

## 10. PDF Reports (`/api/pdf-reports`)
- `POST /api/pdf-reports/generate` — `{ title, scan_ids?, report_ids?, assessment_ids?, ml_analysis_ids? }`.
- `GET /api/pdf-reports/` | `GET /api/pdf-reports/{pdf_id}` | `GET /api/pdf-reports/{pdf_id}/download?inline=true|false` | `DELETE /api/pdf-reports/{pdf_id}`.
