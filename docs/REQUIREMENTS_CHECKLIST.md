# Requirements Checklist — NeuroScan AI

Source: `NeuroScan_AI_Project_Context.pdf` (primary source of truth). All items below derive from the master prompt.

## 1. Main Objectives

| # | Feature | Module | Required | Demo data note |
|---|---------|--------|----------|----------------|
| 1 | MRI brain image classification using CNN | AI/ML | Yes | Only if clearly labelled as demo |
| 2 | MRI radiology report extraction using NLP | AI/ML | Yes | Only if clearly labelled as demo |
| 3 | Explainable AI using Grad-CAM | AI/ML | Yes | — |
| 4 | Cognitive assessment: MMSE | Clinical | Yes | Standardized content licensed; no reproduction without permission |
| 5 | Cognitive assessment: MoCA | Clinical | Yes | Standardized content licensed; no reproduction without permission |
| 6 | Cognitive assessment: CDR | Clinical | Yes | — |
| 7 | Cognitive assessment: optional AD8 | Clinical | Yes | — |
| 8 | AI chatbot "NeuroBot" using Groq API | Integration | Yes | API key never in frontend |
| 9 | Patient dashboard and history | Frontend | Yes | — |
| 10 | Authentication and secure patient data management | Backend/Auth | Yes | — |
| 11 | MRI viewer and comparison | Frontend | Yes | — |
| 12 | Automatic PDF report generation | Backend | Yes | ReportLab |

## 2. Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React.js, Vite | Build tool |
| Frontend | TypeScript | Type safety |
| Frontend | Tailwind CSS | Styling |
| Frontend | shadcn/ui | Component library |
| Frontend | Recharts | Charts |
| Frontend | React Router | Navigation |
| Backend | Python, FastAPI | API framework |
| Backend | Pydantic | Validation/serialization |
| Backend | SQLAlchemy | ORM |
| Backend | PostgreSQL | Database |
| Backend | Alembic | Migrations |
| AI/ML | PyTorch | CNN / transfer learning |
| AI/ML | OpenCV | Image processing |
| AI/ML | NiBabel | NIfTI MRI handling |
| AI/ML | Grad-CAM | Explainability |
| AI/ML | Scikit-learn | Metrics/utilities |
| NLP | PyMuPDF | PDF text extraction |
| NLP | spaCy | NLP processing |
| NLP | Transformers | When necessary |
| Other | Groq API | NeuroBot chatbot |
| Other | ReportLab | PDF report generation |
| Other | Pytest | Testing |
| Other | Docker | Containerization |

## 3. Development Rules

- [ ] Build in clearly defined phases, not one giant implementation
- [ ] Clean, modular, reusable code
- [ ] Proper naming conventions
- [ ] Frontend and backend kept separate
- [ ] Environment variables for all secrets
- [ ] API keys never exposed in frontend code
- [ ] Tests written for important features
- [ ] All uploaded files validated
- [ ] Loading, empty, error, and success states included
- [ ] Responsive design
- [ ] Consistent design across all pages
- [ ] Realistic demo data only, clearly labelled
- [ ] No invented AI model results or clinical findings
- [ ] Never claim untrained models are functional
- [ ] Never use placeholder predictions as real predictions

## 4. Medical Safety Requirements

- [ ] Platform labelled as educational/research assistance, not a diagnostic medical device
- [ ] All predictions labelled as research outputs
- [ ] Never claim Alzheimer's based only on CNN prediction
- [ ] MRI classification, radiology report findings, cognitive scores kept as separate findings
- [ ] No combined multimodal prediction without a properly matched, validated multimodal model
- [ ] Use properly licensed standardized assessment materials (MMSE/MoCA)
- [ ] No medication recommendations
- [ ] No clinical diagnoses generated
- [ ] Disclaimers included
- [ ] Consent included
- [ ] Data deletion included
- [ ] Access controls included
- [ ] Secure file handling included

## 5. Deliverables (this phase)

- [ ] README.md
- [ ] CLAUDE.md
- [ ] docs/PROJECT_PLAN.md
- [ ] docs/ARCHITECTURE.md
- [ ] docs/DATABASE_SCHEMA.md
- [ ] docs/API_SPECIFICATION.md
- [ ] docs/REQUIREMENTS_CHECKLIST.md

## 6. External Dependencies & Credentials

| Dependency | Purpose | Env var | Notes |
|------------|---------|---------|-------|
| PostgreSQL | Database | `DATABASE_URL` | Credentials via env |
| Groq API | NeuroBot chatbot | `GROQ_API_KEY` | Never in frontend |
| Python | Backend runtime | — | Managed package versions |
| Node.js/npm | Frontend runtime | — | Managed package versions |
| Docker | Containerization | — | Optional |

## 7. Phase 1 Deliverables Checklist

- [ ] Folder structure created
- [ ] Database entities and relationships defined
- [ ] All API endpoints defined
- [ ] Frontend pages and navigation defined
- [ ] External dependencies and API credentials identified
- [ ] Implementation roadmap defined
- [ ] Technical risks and medical safety limitations identified
