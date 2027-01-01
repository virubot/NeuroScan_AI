# NeuroScan AI — CLAUDE.md

Project context for Claude Code when working on this repository.

## Project

NeuroScan AI — an explainable AI-powered Alzheimer's disease prediction and cognitive assessment system. Educational/research platform, not a diagnostic medical device.

## Stack

- Frontend: React.js, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts, React Router (`frontend/`)
- Backend: Python, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic (`backend/`)
- AI/ML: PyTorch CNN, OpenCV, NiBabel, Grad-CAM, scikit-learn
- NLP: PyMuPDF, spaCy, Transformers (when necessary)
- Other: Groq API (NeuroBot, backend-only), ReportLab (PDF), Pytest, Docker

## Key Directories

- `docs/` — requirements, architecture, DB schema, API spec, project plan (source of truth for design)
- `backend/app/` — FastAPI app (api/, core/, crud/, models/, schemas/, services/)
- `frontend/src/` — React SPA (components/, pages/, hooks/, lib/, types/, routes.tsx)

## Medical Safety Rules (from project context)

- All predictions labelled as research outputs — never a clinical diagnosis.
- Never claim Alzheimer's based on CNN prediction alone.
- MRI classification, NLP findings, and cognitive scores stay as separate findings.
- No combined multimodal prediction without a validated multimodal model.
- No medication recommendations.
- MMSE/MoCA standardized content only with proper licensing.
- `GROQ_API_KEY` is backend-only — never in frontend code.
- Demo data only when clearly labelled.

## Development Rules

- Work in phases (see `docs/PROJECT_PLAN.md` roadmap).
- Keep frontend and backend separate.
- Use environment variables for all secrets.
- Write tests for important features (Pytest backend; frontend key components).
- Validate all uploaded files.
- Include loading, empty, error, and success states.
- Responsive, consistent design across pages.
- Never invent AI model results or claim untrained models are functional.

## Useful Commands

Backend:
```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
pytest
```

Frontend:
```bash
cd frontend
npm install
npm run dev
npm run build
```

## When to Ask

Before implementing any phase, confirm the design docs in `docs/` are still current and that the user wants to proceed to that phase.
