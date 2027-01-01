from groq import Groq
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.assessment import CognitiveAssessment
from app.models.chat import ChatConversation, ChatMessage
from app.models.report import RadiologyReport
from app.models.scan import MriScan
from app.models.user import User
from app.utils.disclaimers import NEUROBOT_DISCLAIMER

SYSTEM_PROMPT = """You are NeuroBot, an educational health information assistant inside NeuroScan AI.

STRICT SAFETY & ACCURACY RULES:
1. You provide educational information only about Alzheimer's disease, symptoms, risk factors, MRI terminology (such as hippocampal atrophy, cortical atrophy, ventricular enlargement, medial temporal lobe atrophy, brain volume), cognitive assessments (MMSE, MoCA, CDR, AD8), Grad-CAM explainability, classical ML feature models, AI limitations, and general caregiver guidance.
2. You MUST NOT diagnose Alzheimer's disease or any medical condition, even if the user asks directly.
3. You MUST NOT recommend, prescribe, start, stop, adjust, or suggest dosages for any medications or supplements.
4. You MUST NOT invent clinical findings or treat missing radiology findings as normal/absent.
5. Keep MRI classification results, radiology report NLP findings, classical ML outputs, and cognitive assessment scores clearly separated unless a validated clinical evaluation is performed by a physician.
6. Attribute general medical facts to trusted public sources when helpful (e.g., National Institute on Aging / NIH, Alzheimer's Association).
7. Keep responses structured, empathetic, accurate, and concise. End with a brief reminder that NeuroBot is educational and not a substitute for professional medical care.
"""

SUGGESTED_QUESTIONS = [
    "What does hippocampal atrophy mean on a brain MRI report?",
    "How does Grad-CAM explain an AI model's MRI prediction, and what are its limitations?",
    "What is the difference between MMSE, MoCA, CDR, and AD8?",
    "Why are MRI AI classifications kept separate from cognitive assessment scores?",
    "What are common early symptoms and modifiable risk factors related to cognitive decline?",
    "What general support strategies help caregivers of people with memory concerns?",
]


def _build_opted_in_user_context(db: Session, user: User) -> str:
    scans = (
        db.query(MriScan)
        .filter(MriScan.user_id == user.id)
        .order_by(MriScan.created_at.desc())
        .limit(3)
        .all()
    )
    reports = (
        db.query(RadiologyReport)
        .filter(RadiologyReport.user_id == user.id)
        .order_by(RadiologyReport.created_at.desc())
        .limit(2)
        .all()
    )
    assessments = (
        db.query(CognitiveAssessment)
        .filter(CognitiveAssessment.user_id == user.id, CognitiveAssessment.status == "completed")
        .order_by(CognitiveAssessment.administered_date.desc())
        .limit(4)
        .all()
    )

    lines = ["USER-AUTHORIZED SUMMARY CONTEXT (opted in explicitly by user; keep every modality separate):"]
    if scans:
        for s in scans:
            pred = (
                f"{s.prediction.predicted_class} ({round(s.prediction.confidence * 100, 1)}%)"
                if s.prediction and s.prediction.inference_available and s.prediction.confidence is not None
                else "No trained CNN prediction available"
            )
            lines.append(f"- MRI scan '{s.file_name}' ({s.status}): {pred}")
    else:
        lines.append("- No MRI scans uploaded.")

    if reports:
        for r in reports:
            present = [f.finding_name for f in r.findings if f.status == "present"]
            absent = [f.finding_name for f in r.findings if f.status == "absent"]
            lines.append(
                f"- Radiology report '{r.file_name}': present={present or ['none noted']}, "
                f"explicitly absent={absent or ['none noted']}"
            )
    else:
        lines.append("- No radiology reports uploaded.")

    if assessments:
        for a in assessments:
            sc = f"{a.score_record.total_score}/{a.score_record.max_score}" if a.score_record else "unscored"
            lines.append(f"- Assessment {a.assessment_type} ({a.administered_date}): {sc}")
    else:
        lines.append("- No completed cognitive assessments.")

    try:
        from app.models.ml_analysis import ClinicalMlAnalysis

        ml_runs = (
            db.query(ClinicalMlAnalysis)
            .filter(ClinicalMlAnalysis.user_id == user.id)
            .order_by(ClinicalMlAnalysis.created_at.desc())
            .limit(2)
            .all()
        )
        if ml_runs:
            for run in ml_runs:
                lines.append(
                    f"- Clinical ML ({run.model_name}, {run.dataset_source}): "
                    f"{run.predicted_class or 'unavailable'}"
                )
    except Exception:
        pass

    return "\n".join(lines)


def _call_groq_with_fallback(client: Groq, primary_model: str, fallback_models: list[str], messages_payload: list[dict]) -> tuple[str, str]:
    candidates = [primary_model] + [m for m in fallback_models if m != primary_model]
    last_exc: Exception | None = None
    for model_id in candidates:
        try:
            completion = client.chat.completions.create(
                model=model_id,
                messages=messages_payload,
                temperature=0.3,
                max_tokens=850,
            )
            reply = (completion.choices[0].message.content or "").strip()
            return reply, model_id
        except Exception as exc:
            last_exc = exc
            err_str = str(exc).lower()
            # Retry fallback only when the error points to model unavailability/deprecation
            if any(tok in err_str for tok in ("decommissioned", "model", "not found", "does not exist")):
                continue
            raise
    if last_exc:
        raise last_exc
    raise RuntimeError("No Groq model candidates configured.")


def generate_neurobot_reply(
    db: Session,
    user: User,
    conversation: ChatConversation,
    user_message_text: str,
    include_personal_context: bool,
) -> tuple[ChatMessage, ChatMessage]:
    settings = get_settings()

    user_msg = ChatMessage(
        conversation_id=conversation.id,
        user_id=user.id,
        role="user",
        content=user_message_text.strip(),
        context_used=False,
        disclaimer_included=False,
    )
    db.add(user_msg)
    db.flush()

    use_context = bool(include_personal_context or conversation.include_personal_context)
    if not settings.GROQ_API_KEY:
        assistant_text = (
            "NeuroBot is currently unavailable because `GROQ_API_KEY` is not configured on the backend server. "
            "Your question was saved to your conversation history. Once an administrator sets `GROQ_API_KEY` in "
            "`backend/.env`, NeuroBot will respond using a Groq-hosted LLM.\n\n"
            f"Note: {NEUROBOT_DISCLAIMER}"
        )
        assistant_msg = ChatMessage(
            conversation_id=conversation.id,
            user_id=user.id,
            role="assistant",
            content=assistant_text,
            model_used="unconfigured",
            context_used=False,
            disclaimer_included=True,
        )
        db.add(assistant_msg)
        db.flush()
        return user_msg, assistant_msg

    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation.id)
        .order_by(ChatMessage.created_at.asc())
        .limit(16)
        .all()
    )

    messages_payload = [{"role": "system", "content": SYSTEM_PROMPT}]
    if use_context:
        messages_payload.append({"role": "system", "content": _build_opted_in_user_context(db, user)})
    for m in history:
        messages_payload.append({"role": m.role, "content": m.content})

    try:
        client = Groq(api_key=settings.GROQ_API_KEY)
        reply, model_used = _call_groq_with_fallback(
            client=client,
            primary_model=settings.GROQ_MODEL,
            fallback_models=settings.groq_fallback_model_list,
            messages_payload=messages_payload,
        )
        if not reply:
            reply = "I could not generate a response right now. Please try asking again."
        if "not a substitute" not in reply.lower() and "educational" not in reply.lower():
            reply = f"{reply}\n\n---\n{NEUROBOT_DISCLAIMER}"
    except Exception as exc:
        reply = (
            f"Unable to reach the Groq AI service right now ({type(exc).__name__}). "
            "Please verify your backend `GROQ_API_KEY`, `GROQ_MODEL`, and network connectivity.\n\n"
            f"Note: {NEUROBOT_DISCLAIMER}"
        )
        model_used = f"{settings.GROQ_MODEL}:error"

    assistant_msg = ChatMessage(
        conversation_id=conversation.id,
        user_id=user.id,
        role="assistant",
        content=reply,
        model_used=model_used,
        context_used=use_context,
        disclaimer_included=True,
    )
    db.add(assistant_msg)
    db.flush()
    return user_msg, assistant_msg
