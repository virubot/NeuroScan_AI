# Software Architecture — NeuroScan AI

## 1. High-Level Overview

NeuroScan AI is a full-stack web application with a clean separation between frontend and backend. The frontend is a React.js + Vite + TypeScript SPA styled with Tailwind CSS and shadcn/ui. The backend is a Python FastAPI service with SQLAlchemy (PostgreSQL) and Alembic migrations. AI/ML (CNN classification, Grad-CAM, NLP report extraction) runs in the backend container. NeuroBot (Groq-powered chatbot) calls the Groq API from the backend only — the key never reaches the browser.

```
┌─────────────────────────────────────────────────────────────┐
│                      Client (Browser)                       │
│  React SPA (Vite) · TypeScript · Tailwind · shadcn/ui       │
│  React Router (client-side navigation)                      │
│  Recharts (charts/dashboards)                               │
└──────────────────┬──────────────────────────────────────────┘
                   │ HTTPS / JSON (REST)
                   v
┌─────────────────────────────────────────────────────────────┐
│                     Backend (FastAPI)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐   │
│  │  API Router │  │   Services  │  │  AI/ML Pipeline  │   │
│  │ (endpoints) │  │ (business   │  │ CNN · Grad-CAM   │   │
│  │             │  │  logic)     │  │ NLP (PyMuPDF)    │   │
│  └──────┬──────┘  └──────┬──────┘  └────────┬─────────┘   │
│         │                │                   │             │
│         └────────────────┴───────────────────┘             │
│                    SQLAlchemy ORM                            │
└──────────────────┬──────────────────────────────────────────┘
                   │ SQL (psycopg2 / asyncpg)
                   v
┌─────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                        │
│  Alembic migrations                                           │
└─────────────────────────────────────────────────────────────┘

External:
  Groq API (NeuroBot, backend-only)
  ReportLab (PDF generation, backend)
```

## 2. Layer Responsibilities

### Presentation Layer (frontend)
- React components organized by feature/domain
- TypeScript interfaces for all API contracts
- Tailwind CSS + shadcn/ui for consistent UI
- React Router for page navigation
- Recharts for assessment/demographics charts
- File upload handling with validation (MRI NIfTI, PDF reports)

### API Layer (backend)
- FastAPI with Pydantic request/response schemas
- REST endpoints grouped by resource (patients, scans, assessments, reports, chat)
- JWT-based authentication
- Dependency injection for DB sessions and auth
- Centralized error handling → consistent error responses

### Service Layer (backend)
- Business logic separated from route handlers
- Patient service, scan service, assessment service, report service, chat service
- File validation + secure storage handling

### AI/ML Layer (backend)
- CNN model loader (PyTorch, transfer learning)
- Grad-CAM explainability generator
- NLP radiology report extractor (PyMuPDF + spaCy)
- Model results labelled strictly as research outputs

### Data Layer (backend)
- SQLAlchemy ORM models mapped to PostgreSQL tables
- Alembic for schema migrations
- Connection via `DATABASE_URL` env var

## 3. Directory Layout (logical)

```
neuroscan-ai/
├── backend/
│   ├── app/
│   │   ├── api/           # route handlers (endpoints)
│   │   ├── core/          # config, security, logging
│   │   ├── crud/          # data access
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # business logic + AI/ML
│   │   └── main.py        # FastAPI app factory
│   ├── alembic/           # migrations
│   ├── tests/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/    # shared + feature components
│   │   ├── pages/         # route pages
│   │   ├── hooks/         # custom React hooks
│   │   ├── lib/           # API client, utils
│   │   ├── types/         # TypeScript interfaces
│   │   └── main.tsx
│   ├── index.html
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── package.json
│   └── .env.example
├── docs/
├── README.md
├── CLAUDE.md
└── docker-compose.yml (optional)
```

## 4. Data Flow Examples

### MRI Upload → Classification → Grad-CAM
1. User uploads NIfTI MRI via frontend; file validated (extension, size, magic bytes).
2. Frontend POSTs file to `/api/scans/`.
3. Backend saves file, creates `Scan` record (status: `processing`).
4. AI/ML service runs CNN inference → classification + confidence.
5. Grad-CAM heatmap generated from the same model.
6. `Scan` updated with results; status `completed`. All results marked `research_output: true`.
7. Frontend polls `/api/scans/{id}` → displays classification + Grad-CAM overlay.

### Radiology Report NLP
1. User uploads PDF radiology report.
2. Backend extracts text with PyMuPDF, runs spaCy NLP.
3. Entities/findings stored separately from CNN results.
4. Frontend displays extracted findings as a separate finding block.

### Cognitive Assessment
1. User completes MMSE/MoCA/CDR/AD8 form (licensed content only).
2. Scores saved to `Assessment` record; never combined into a diagnosis.
3. Dashboard shows scores over time (Recharts).

### NeuroBot Chat
1. User message POSTed to `/api/chat/message`.
2. Backend calls Groq API with system prompt enforcing medical safety disclaimers.
3. Response returned; conversation history stored in `ChatMessage`.

### PDF Report Generation
1. User requests report for a patient.
2. Backend aggregates scan results, NLP findings, assessment scores.
3. ReportLab generates PDF; returned as download.
4. All sections carry research-only disclaimers.

## 5. Security & Medical Safety Architecture

- **Authentication**: JWT access tokens, hashed passwords (bcrypt/Argon2), refresh tokens.
- **Authorization**: role-based (patient, clinician, researcher); patients access only their own data.
- **File validation**: extension + magic-byte checks on uploads; scan files stored outside web root; NIfTI validated with NiBabel.
- **Secrets**: all keys via environment variables; `GROQ_API_KEY` used only in backend.
- **Medical safety**: every prediction carries `research_output: true` and a disclaimer; no diagnosis or medication recommendations generated; MMSE/MoCA content not reproduced without license; consent and data deletion flows implemented.

## 6. Deployment

- Backend: FastAPI + Uvicorn, containerized with Docker.
- Frontend: Vite build served statically (or via the same container behind a reverse proxy).
- Database: PostgreSQL, migrations via Alembic `upgrade head`.
- Environment: `.env` files (never committed), `.env.example` checked in without real values.

## 7. Cross-Cutting Concerns

| Concern | Implementation |
|---------|---------------|
| Error handling | Global FastAPI exception handler; standardized `{detail, code}` responses |
| Logging | Structured logging in backend; request IDs |
| Validation | Pydantic schemas on all request bodies; file validation on uploads |
| CORS | Configured to allow frontend origin only |
| Testing | Pytest for backend services/endpoints; frontend tests for key components |
