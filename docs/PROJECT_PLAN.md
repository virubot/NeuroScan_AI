# Project Plan — NeuroScan AI

## 1. Folder Structure

```
neuroscan-ai/
├── README.md
├── CLAUDE.md
├── docker-compose.yml            # optional: backend + postgres
├── docs/
│   ├── REQUIREMENTS_CHECKLIST.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   └── PROJECT_PLAN.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py               # FastAPI app factory
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   ├── config.py         # pydantic-settings, env vars
│   │   │   ├── security.py       # JWT, password hashing
│   │   │   └── logging.py
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── deps.py           # DB session, get_current_user
│   │   │   ├── v1/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── api.py        # router aggregation
│   │   │   │   ├── endpoints/
│   │   │   │   │   ├── __init__.py
│   │   │   │   │   ├── auth.py
│   │   │   │   │   ├── patients.py
│   │   │   │   │   ├── scans.py
│   │   │   │   │   ├── assessments.py
│   │   │   │   │   ├── chat.py
│   │   │   │   │   └── reports.py
│   │   │   │   └── deps.py
│   │   ├── crud/
│   │   │   ├── __init__.py
│   │   │   ├── base.py
│   │   │   ├── crud_user.py
│   │   │   ├── crud_patient.py
│   │   │   ├── crud_scan.py
│   │   │   ├── crud_assessment.py
│   │   │   ├── crud_chat.py
│   │   │   └── crud_report.py
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── base.py
│   │   │   ├── user.py
│   │   │   ├── patient.py
│   │   │   ├── scan.py
│   │   │   ├── grad_cam.py
│   │   │   ├── nlp_finding.py
│   │   │   ├── assessment.py
│   │   │   └── chat_message.py
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── token.py
│   │   │   ├── user.py
│   │   │   ├── patient.py
│   │   │   ├── scan.py
│   │   │   ├── grad_cam.py
│   │   │   ├── nlp_finding.py
│   │   │   ├── assessment.py
│   │   │   ├── chat.py
│   │   │   └── report.py
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── cnn_service.py          # PyTorch inference
│   │   │   ├── grad_cam_service.py     # Grad-CAM heatmaps
│   │   │   ├── nlp_service.py          # PyMuPDF + spaCy
│   │   │   ├── chat_service.py         # Groq client wrapper
│   │   │   ├── report_service.py       # ReportLab PDF
│   │   │   ├── file_service.py         # upload validation + storage
│   │   │   └── patient_service.py
│   │   └── ml/
│   │       └── models/                 # trained model weights (gitignored)
│   ├── tests/
│   │   ├── __init__.py
│   │   ├── conftest.py
│   │   ├── test_auth.py
│   │   ├── test_patients.py
│   │   ├── test_scans.py
│   │   ├── test_assessments.py
│   │   └── test_chat.py
│   └── uploads/                      # stored MRI/PDF files (gitignored)
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── .env.example
    ├── index.html
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    ├── src/
    │   ├── main.tsx
    │   ├── vite-env.d.ts
    │   ├── lib/
    │   │   ├── api.ts            # fetch client + auth helpers
    │   │   └── utils.ts
    │   ├── types/
    │   │   └── index.ts          # TS interfaces mirroring Pydantic schemas
    │   ├── hooks/
    │   │   ├── useAuth.ts
    │   │   ├── usePatients.ts
    │   │   └── useScans.ts
    │   ├── components/
    │   │   ├── ui/               # shadcn/ui primitives
    │   │   ├── layout/
    │   │   │   ├── Navbar.tsx
    │   │   │   └── Sidebar.tsx
    │   │   ├── common/
    │   │   │   ├── Button.tsx
    │   │   │   ├── FileUpload.tsx
    │   │   │   └── ResearchDisclaimer.tsx
    │   │   ├── scans/
    │   │   │   ├── ScanUpload.tsx
    │   │   │   ├── ScanViewer.tsx
    │   │   │   ├── GradCAMOverlay.tsx
    │   │   │   └── NLPFindings.tsx
    │   │   ├── assessments/
    │   │   │   ├── MMSEForm.tsx
    │   │   │   ├── MoCAForm.tsx
    │   │   │   ├── CDRForm.tsx
    │   │   │   └── AD8Form.tsx
    │   │   ├── chat/
    │   │   │   ├── ChatWindow.tsx
    │   │   │   └── ChatMessage.tsx
    │   │   └── reports/
    │   │       └── ReportDownload.tsx
    │   ├── pages/
    │   │   ├── Login.tsx
    │   │   ├── Register.tsx
    │   │   ├── Dashboard.tsx
    │   │   ├── PatientList.tsx
    │   │   ├── PatientDetail.tsx
    │   │   ├── ScanDetail.tsx
    │   │   ├── Assessments.tsx
    │   │   ├── Chat.tsx
    │   │   └── Reports.tsx
    │   ├── routes.tsx
    │   └── App.tsx
    └── tests/
```

## 2. Implementation Roadmap

### Phase 0 — Planning & Design (current)
- [x] Analyze PDF specification
- [x] Requirements checklist
- [x] Software architecture
- [x] Database schema
- [x] API specification
- [x] Folder structure
- [x] Roadmap, risks, medical safety limitations
- [ ] Stakeholder approval of Phase 1

### Phase 1 — Backend Foundation
- [ ] Scaffold FastAPI project + Alembic + PostgreSQL
- [ ] User model + auth (register/login/JWT, password hashing)
- [ ] Core config (pydantic-settings, env vars)
- [ ] CRUD base + user/patient CRUD
- [ ] Auth middleware + role-based access control
- [ ] File upload service (validation, secure storage)
- [ ] Pytest setup + auth/patient tests
- [ ] `docker-compose.yml` for backend + postgres

### Phase 2 — MRI Scans + AI/ML
- [ ] Scan CRUD + upload endpoint (NIfTI validation via NiBabel)
- [ ] CNN model loader (PyTorch, transfer learning)
- [ ] Classification endpoint + `research_output` flag
- [ ] Grad-CAM service + heatmap endpoints
- [ ] Scan status state machine (uploaded → processing → completed/failed)
- [ ] Tests for scan upload + inference

### Phase 3 — NLP Radiology Reports
- [ ] PDF upload endpoint (PyMuPDF)
- [ ] NLP extraction service (spaCy)
- [ ] NLP findings CRUD + endpoints
- [ ] Tests for NLP extraction

### Phase 4 — Cognitive Assessments
- [ ] Assessment model + CRUD (MMSE, MoCA, CDR, AD8)
- [ ] Frontend assessment forms (licensed content only)
- [ ] Assessment listing + history
- [ ] Tests for assessments

### Phase 5 — Patient Dashboard & Frontend
- [ ] React + Vite + TypeScript + Tailwind + shadcn/ui scaffold
- [ ] Auth pages (login/register)
- [ ] Protected routes + role-based navigation
- [ ] Patient dashboard with charts (Recharts)
- [ ] Scan viewer + Grad-CAM overlay + MRI comparison
- [ ] Assessment forms
- [ ] Responsive layout, consistent design
- [ ] Loading/empty/error/success states

### Phase 6 — NeuroBot Chat
- [ ] Groq service wrapper (backend-only, env var key)
- [ ] Chat endpoints + history
- [ ] Frontend chat UI
- [ ] Medical-safety system prompt + disclaimers
- [ ] Tests for chat service

### Phase 7 — PDF Reports
- [ ] ReportLab report generator (aggregates scans, NLP, assessments)
- [ ] Report endpoints (generate + download)
- [ ] Frontend report download
- [ ] Research disclaimers in PDF

### Phase 8 — Hardening & Testing
- [ ] File validation hardening (magic bytes, size limits)
- [ ] Rate limiting on auth/upload/chat
- [ ] Row-level security policies (PostgreSQL)
- [ ] Full test suite (backend Pytest + frontend key component tests)
- [ ] Docker build + deploy verification
- [ ] Security review of secrets handling

### Phase 9 — Launch Prep
- [ ] Consent flow + data deletion endpoint
- [ ] Medical disclaimers on all prediction pages
- [ ] Demo data clearly labelled (if any)
- [ ] Final medical-safety review
- [ ] Deploy

## 3. External Dependencies & API Credentials

| Dependency | Purpose | Env var | Where used |
|------------|---------|---------|------------|
| PostgreSQL | Database | `DATABASE_URL` | Backend |
| Groq API | NeuroBot chatbot | `GROQ_API_KEY` | Backend `chat_service.py` only |
| Python 3.11+ | Backend runtime | — | — |
| Node.js 20+ / npm | Frontend runtime | — | — |
| Docker | Containerization | — | Optional |

`GROQ_API_KEY` and `DATABASE_URL` must never be committed. `.env.example` lists keys without values; real `.env` is gitignored.

## 4. Technical Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| Untrained CNN returns meaningless predictions | High | Never claim model is functional; label results research-only; gate predictions behind trained-model check |
| MMSE/MoCA content licensing | High | Use only properly licensed standardized materials; do not reproduce without permission |
| Groq API key exposure | High | Backend-only calls; key in env var; never in frontend bundle |
| Large MRI file uploads / storage | Medium | Size limits, magic-byte validation, storage outside web root |
| NIfTI parsing failures | Medium | NiBabel validation; graceful error state |
| PostgreSQL availability | Medium | Docker compose for local dev; connection retry |
| Frontend/backend contract drift | Medium | Shared TypeScript/Pydantic schemas; API spec as source of truth |
| Grad-CAM quality on poor models | Low | Label as research output; no diagnostic claims |

## 5. Medical Safety Limitations

- Platform is educational/research assistance, **not** a diagnostic medical device.
- All CNN predictions labelled `research_output: true` with disclaimer.
- Never claim Alzheimer's based on CNN prediction alone.
- MRI classification, NLP findings, and cognitive scores remain **separate findings** — never combined into a diagnosis unless a validated multimodal model exists.
- No medication recommendations or clinical diagnoses generated.
- MMSE/MoCA standardized content used only with proper licensing.
- Disclaimers, consent, data deletion, access controls, and secure file handling implemented throughout.

## 6. Success Criteria (end of planning)

- README.md, CLAUDE.md, and all six docs files present and consistent.
- Folder structure matches `docs/PROJECT_PLAN.md`.
- API endpoints match `docs/API_SPECIFICATION.md`.
- Database entities match `docs/DATABASE_SCHEMA.md`.
- All medical-safety rules from the PDF are reflected in the design.
- User approves Phase 1 before any implementation begins.
