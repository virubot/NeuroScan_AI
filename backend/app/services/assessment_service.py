from datetime import datetime, timezone
import uuid
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.assessment import AssessmentResponse, AssessmentScore, CognitiveAssessment
from app.schemas.assessment import AssessmentItemSchema, AssessmentResponseInput, AssessmentTypeInfo
from app.utils.disclaimers import ASSESSMENT_DISCLAIMER

ASSESSMENT_CATALOG: dict[str, AssessmentTypeInfo] = {
    "MMSE": AssessmentTypeInfo(
        assessment_type="MMSE",
        full_name="Mini-Mental State Examination (Domain Score Framework)",
        max_score=30.0,
        optional=False,
        requires_authorized_material=True,
        licensing_notice=(
            "MMSE is a copyrighted standardized instrument (PAR, Inc.). Restricted test items are NOT reproduced here. "
            "Use this module only to record domain scores from an authorized, licensed administration."
        ),
        instructions=(
            "Enter domain-level scores obtained from an authorized MMSE administration (total 0–30). "
            "Results are stored separately from MRI predictions."
        ),
        items=[
            AssessmentItemSchema(item_key="orientation_time", item_label="Orientation to Time (authorized domain score)", description="Score 0–5 from licensed administration", input_type="score", max_score=5.0),
            AssessmentItemSchema(item_key="orientation_place", item_label="Orientation to Place (authorized domain score)", description="Score 0–5 from licensed administration", input_type="score", max_score=5.0),
            AssessmentItemSchema(item_key="registration", item_label="Registration Domain (authorized domain score)", description="Score 0–3 from licensed administration", input_type="score", max_score=3.0),
            AssessmentItemSchema(item_key="attention_calc", item_label="Attention & Calculation Domain (authorized domain score)", description="Score 0–5 from licensed administration", input_type="score", max_score=5.0),
            AssessmentItemSchema(item_key="recall", item_label="Delayed Recall Domain (authorized domain score)", description="Score 0–3 from licensed administration", input_type="score", max_score=3.0),
            AssessmentItemSchema(item_key="language_praxis", item_label="Language, Comprehension & Construction Domain (authorized domain score)", description="Score 0–9 from licensed administration", input_type="score", max_score=9.0),
        ],
    ),
    "MoCA": AssessmentTypeInfo(
        assessment_type="MoCA",
        full_name="Montreal Cognitive Assessment (Domain Score Framework)",
        max_score=30.0,
        optional=False,
        requires_authorized_material=True,
        licensing_notice=(
            "MoCA is a copyrighted standardized instrument (MoCA Cognition). Restricted test prompts are NOT reproduced here. "
            "Record domain scores only from an authorized/certified administration."
        ),
        instructions=(
            "Enter domain-level scores from a certified MoCA administration (total 0–30, including education adjustment if applicable)."
        ),
        items=[
            AssessmentItemSchema(item_key="visuospatial_exec", item_label="Visuospatial / Executive Domain (authorized score)", description="Score 0–5 from authorized administration", input_type="score", max_score=5.0),
            AssessmentItemSchema(item_key="naming", item_label="Naming Domain (authorized score)", description="Score 0–3 from authorized administration", input_type="score", max_score=3.0),
            AssessmentItemSchema(item_key="attention", item_label="Attention Domain (authorized score)", description="Score 0–6 from authorized administration", input_type="score", max_score=6.0),
            AssessmentItemSchema(item_key="language", item_label="Language Domain (authorized score)", description="Score 0–3 from authorized administration", input_type="score", max_score=3.0),
            AssessmentItemSchema(item_key="abstraction", item_label="Abstraction Domain (authorized score)", description="Score 0–2 from authorized administration", input_type="score", max_score=2.0),
            AssessmentItemSchema(item_key="delayed_recall", item_label="Delayed Recall Domain (authorized score)", description="Score 0–5 from authorized administration", input_type="score", max_score=5.0),
            AssessmentItemSchema(item_key="orientation", item_label="Orientation Domain (authorized score)", description="Score 0–6 from authorized administration", input_type="score", max_score=6.0),
        ],
    ),
    "CDR": AssessmentTypeInfo(
        assessment_type="CDR",
        full_name="Clinical Dementia Rating (Clinician-Administered Score Record)",
        max_score=3.0,
        optional=False,
        requires_authorized_material=True,
        licensing_notice=(
            "CDR requires trained/authorized clinical administration. Enter the clinician-provided CDR Global Rating here for personal record tracking."
        ),
        instructions=(
            "Select the global CDR rating assigned during an authorized clinical evaluation (0, 0.5, 1, 2, or 3)."
        ),
        items=[
            AssessmentItemSchema(
                item_key="cdr_global",
                item_label="Clinician-Assigned Global CDR Rating",
                description="Standardized scale: 0 (None), 0.5 (Questionable/Very Mild), 1 (Mild), 2 (Moderate), 3 (Severe)",
                input_type="select",
                max_score=3.0,
                options=[
                    {"label": "0 — No impairment", "value": 0.0},
                    {"label": "0.5 — Questionable / Very mild", "value": 0.5},
                    {"label": "1 — Mild", "value": 1.0},
                    {"label": "2 — Moderate", "value": 2.0},
                    {"label": "3 — Severe", "value": 3.0},
                ],
            ),
        ],
    ),
    "AD8": AssessmentTypeInfo(
        assessment_type="AD8",
        full_name="AD8 Dementia Screening Interview (Optional Functional Change Tracker)",
        max_score=8.0,
        optional=True,
        requires_authorized_material=False,
        licensing_notice=(
            "AD8 is an optional 8-domain screening interview tracking perceived changes in memory and daily thinking. It is not a clinical diagnosis."
        ),
        instructions=(
            "Record whether a noticeable change (Yes = 1, No = 0) has occurred in each of the 8 functional domains compared to prior years."
        ),
        items=[
            AssessmentItemSchema(item_key="ad8_1", item_label="Problems with judgment (e.g., decisions, finances)", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_2", item_label="Less interest in hobbies or activities", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_3", item_label="Repeating the same things over and over", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_4", item_label="Trouble learning how to use tools, appliances, or gadgets", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_5", item_label="Forgetting correct month or year", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_6", item_label="Trouble handling complicated financial affairs", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_7", item_label="Trouble remembering appointments", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
            AssessmentItemSchema(item_key="ad8_8", item_label="Daily problems with thinking and/or memory", description="Noticeable change? (0=No, 1=Yes)", input_type="boolean", max_score=1.0),
        ],
    ),
}


def get_assessment_catalog() -> list[AssessmentTypeInfo]:
    return list(ASSESSMENT_CATALOG.values())


def _compute_band_label(assessment_type: str, total: float, max_score: float) -> str:
    if assessment_type == "CDR":
        if total == 0:
            return "CDR 0 — Recorded as no impairment (non-diagnostic record)"
        if total <= 0.5:
            return "CDR 0.5 — Questionable / very mild rating (clinician context required)"
        if total <= 1.0:
            return "CDR 1 — Mild rating (clinician context required)"
        if total <= 2.0:
            return "CDR 2 — Moderate rating (clinician context required)"
        return "CDR 3 — Severe rating (clinician context required)"
    if assessment_type == "AD8":
        if total >= 2:
            return "2+ reported changes — discuss with a clinician (screening only, not a diagnosis)"
        return "0–1 reported changes — screening summary (not a diagnosis)"
    pct = (total / max_score * 100.0) if max_score > 0 else 0.0
    if pct >= 85:
        return "Higher score range (non-diagnostic summary; clinician interpretation required)"
    if pct >= 65:
        return "Moderate score range (non-diagnostic summary; clinician interpretation required)"
    return "Lower score range (non-diagnostic summary; clinician interpretation required)"


def save_responses(
    db: Session,
    assessment: CognitiveAssessment,
    user_id: uuid.UUID,
    responses: list[AssessmentResponseInput],
) -> None:
    spec = ASSESSMENT_CATALOG[assessment.assessment_type]
    allowed_keys = {it.item_key: it.max_score for it in spec.items}

    existing = {r.item_key: r for r in assessment.responses}
    for item in responses:
        if item.item_key not in allowed_keys:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid item key '{item.item_key}' for {assessment.assessment_type}.")
        max_allowed = allowed_keys[item.item_key]
        if item.item_score > max_allowed:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Score for '{item.item_key}' cannot exceed {max_allowed}.")

        if item.item_key in existing:
            rec = existing[item.item_key]
            rec.item_label = item.item_label
            rec.response_value = item.response_value
            rec.item_score = item.item_score
            rec.max_item_score = max_allowed
        else:
            db.add(
                AssessmentResponse(
                    assessment_id=assessment.id,
                    user_id=user_id,
                    item_key=item.item_key,
                    item_label=item.item_label,
                    response_value=item.response_value,
                    item_score=item.item_score,
                    max_item_score=max_allowed,
                )
            )
    db.flush()


def complete_assessment(db: Session, assessment: CognitiveAssessment, user_id: uuid.UUID) -> AssessmentScore:
    spec = ASSESSMENT_CATALOG[assessment.assessment_type]
    db.refresh(assessment)
    total = round(sum(float(r.item_score) for r in assessment.responses), 2)
    max_score = spec.max_score
    if total > max_score:
        total = max_score
    percentage = round((total / max_score) * 100.0, 2) if max_score > 0 else 0.0
    band_label = _compute_band_label(assessment.assessment_type, total, max_score)

    if assessment.score_record:
        score_rec = assessment.score_record
        score_rec.total_score = total
        score_rec.max_score = max_score
        score_rec.percentage = percentage
        score_rec.band_label = band_label
    else:
        score_rec = AssessmentScore(
            assessment_id=assessment.id,
            user_id=user_id,
            total_score=total,
            max_score=max_score,
            percentage=percentage,
            band_label=band_label,
            separate_finding_notice=ASSESSMENT_DISCLAIMER,
        )
        db.add(score_rec)

    assessment.status = "completed"
    assessment.completed_at = datetime.now(timezone.utc)
    db.flush()
    return score_rec
