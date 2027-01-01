from datetime import datetime, timezone
from html import escape
from pathlib import Path
import uuid
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Image as RLImage, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.assessment import CognitiveAssessment
from app.models.ml_analysis import ClinicalMlAnalysis
from app.models.patient import Patient
from app.models.pdf_report import GeneratedPdfReport
from app.models.report import RadiologyReport
from app.models.scan import MriScan
from app.models.user import User
from app.utils.disclaimers import (
    ASSESSMENT_DISCLAIMER,
    CNN_DISCLAIMER,
    GRADCAM_DISCLAIMER,
    NLP_DISCLAIMER,
    RESEARCH_DISCLAIMER,
)


def generate_personal_pdf_report(
    db: Session,
    user: User,
    title: str,
    patient_id: uuid.UUID | None = None,
    scan_ids: list[uuid.UUID] | None = None,
    report_ids: list[uuid.UUID] | None = None,
    assessment_ids: list[uuid.UUID] | None = None,
    ml_analysis_ids: list[uuid.UUID] | None = None,
) -> GeneratedPdfReport:
    settings = get_settings()
    out_dir = settings.pdf_reports_path / str(user.id)
    out_dir.mkdir(parents=True, exist_ok=True)
    file_name = f"neuroscan_summary_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.pdf"
    out_path = out_dir / f"{uuid.uuid4()}.pdf"

    patient = None
    if patient_id is not None:
        patient = db.query(Patient).filter(Patient.id == patient_id, Patient.user_id == user.id).first()

    scans_q = db.query(MriScan).filter(MriScan.user_id == user.id)
    if scan_ids is not None:
        scans_q = scans_q.filter(MriScan.id.in_(scan_ids)) if scan_ids else scans_q.filter(False)
    elif patient is not None:
        scans_q = scans_q.filter(MriScan.patient_id == patient.id)
    scans = scans_q.order_by(MriScan.created_at.desc()).all()

    reports_q = db.query(RadiologyReport).filter(RadiologyReport.user_id == user.id)
    if report_ids is not None:
        reports_q = reports_q.filter(RadiologyReport.id.in_(report_ids)) if report_ids else reports_q.filter(False)
    elif patient is not None:
        reports_q = reports_q.filter(RadiologyReport.patient_id == patient.id)
    reports = reports_q.order_by(RadiologyReport.created_at.desc()).all()

    assess_q = db.query(CognitiveAssessment).filter(CognitiveAssessment.user_id == user.id)
    if assessment_ids is not None:
        assess_q = assess_q.filter(CognitiveAssessment.id.in_(assessment_ids)) if assessment_ids else assess_q.filter(False)
    elif patient is not None:
        assess_q = assess_q.filter(CognitiveAssessment.patient_id == patient.id)
    assessments = assess_q.order_by(CognitiveAssessment.administered_date.desc()).all()

    ml_q = db.query(ClinicalMlAnalysis).filter(ClinicalMlAnalysis.user_id == user.id)
    if ml_analysis_ids is not None:
        ml_q = ml_q.filter(ClinicalMlAnalysis.id.in_(ml_analysis_ids)) if ml_analysis_ids else ml_q.filter(False)
    ml_runs = ml_q.order_by(ClinicalMlAnalysis.created_at.desc()).all()

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("NSTitle", parent=styles["Title"], textColor=colors.HexColor("#06337E"), fontSize=20, spaceAfter=6)
    h2_style = ParagraphStyle("NSH2", parent=styles["Heading2"], textColor=colors.HexColor("#0B3B68"), spaceBefore=12, spaceAfter=6)
    body_style = ParagraphStyle("NSBody", parent=styles["BodyText"], fontSize=9.5, leading=13)
    disclaimer_style = ParagraphStyle(
        "NSDisclaimer",
        parent=styles["BodyText"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#7C2D12"),
        backColor=colors.HexColor("#FFFBEB"),
        borderPadding=8,
    )

    story = []
    story.append(Paragraph("NeuroScan AI — Personal Research & Cognitive Summary", title_style))
    story.append(Paragraph(f"<b>Report Title:</b> {escape(title)}", body_style))
    story.append(Paragraph(f"<b>Account Holder:</b> {escape(user.full_name)} (Account ID: {str(user.id)[:8]}...)", body_style))
    if patient is not None:
        dob_str = patient.date_of_birth.isoformat() if patient.date_of_birth else "N/A"
        consent_str = f"Yes ({patient.consent_date.isoformat()})" if (patient.consent_given and patient.consent_date) else ("Yes" if patient.consent_given else "No")
        story.append(Paragraph(
            f"<b>Patient:</b> {escape(patient.first_name)} {escape(patient.last_name)} "
            f"(ID: {escape(patient.patient_id)}, DOB: {dob_str}, Gender: {escape(patient.gender or 'N/A')}, Consent: {consent_str})",
            body_style,
        ))
    story.append(Paragraph(f"<b>Generated At (UTC):</b> {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}", body_style))
    story.append(Spacer(1, 0.14 * inch))
    story.append(Paragraph(f"<b>MEDICAL & RESEARCH DISCLAIMER:</b> {escape(RESEARCH_DISCLAIMER)}", disclaimer_style))

    # User-entered profile/medical notes
    if user.profile and user.profile.medical_notes:
        story.append(Paragraph("1. User-Entered Personal Information", h2_style))
        story.append(Paragraph(f"<i>Source: User-entered record</i> — {escape(user.profile.medical_notes)}", body_style))

    # MRI Scans & CNN + Grad-CAM
    story.append(Paragraph("2. MRI Scan Records & AI Research Classification", h2_style))
    if not scans:
        story.append(Paragraph("No MRI scans available in this report.", body_style))
    else:
        story.append(Paragraph(f"<i>Limitations:</i> {CNN_DISCLAIMER}", body_style))
        story.append(Spacer(1, 0.08 * inch))
        for s in scans:
            pred = s.prediction
            pred_label = pred.predicted_class if (pred and pred.inference_available and pred.predicted_class) else "Unavailable (no verified trained model)"
            conf_str = f"{round(pred.confidence * 100, 1)}%" if (pred and pred.confidence is not None) else "N/A"
            ver_str = pred.model_version if pred else "untrained"
            table_data = [
                ["Scan File", s.file_name],
                ["Modality / Status", f"{s.modality} / {s.status}"],
                ["AI Research Classification", f"{pred_label} (Confidence: {conf_str})"],
                ["Model Version", ver_str],
            ]
            t = Table(table_data, colWidths=[2.0 * inch, 4.5 * inch])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EFF6FF")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            story.append(t)
            story.append(Spacer(1, 0.08 * inch))

            if s.gradcam and s.gradcam.available and s.gradcam.overlay_path and Path(s.gradcam.overlay_path).exists():
                story.append(Paragraph(f"<b>Grad-CAM Explainability Visualization</b> ({s.gradcam.target_layer}): {GRADCAM_DISCLAIMER}", body_style))
                story.append(Spacer(1, 0.05 * inch))
                story.append(RLImage(s.gradcam.overlay_path, width=2.4 * inch, height=2.4 * inch))
                story.append(Spacer(1, 0.1 * inch))

    # Radiology Reports & NLP Findings
    story.append(Paragraph("3. Radiology Report NLP Findings (Radiologist Text Extraction)", h2_style))
    if not reports:
        story.append(Paragraph("No radiology reports uploaded.", body_style))
    else:
        story.append(Paragraph(f"<i>Limitations:</i> {NLP_DISCLAIMER}", body_style))
        story.append(Spacer(1, 0.08 * inch))
        for r in reports:
            story.append(Paragraph(f"<b>Document:</b> {escape(r.file_name)} ({r.page_count} page(s), OCR applied: {'Yes' if r.ocr_applied else 'No'})", body_style))
            rows = [[Paragraph("<b>Finding</b>", body_style), Paragraph("<b>Status</b>", body_style), Paragraph("<b>Supporting Text / Page</b>", body_style)]]
            for f in r.findings:
                src = f"{f.original_sentence or '—'}"
                if f.source_page:
                    src += f" (p.{f.source_page})"
                rows.append([
                    Paragraph(escape(f.finding_name), body_style),
                    Paragraph(escape(f.status), body_style),
                    Paragraph(escape(src[:240]), body_style),
                ])
            t = Table(rows, colWidths=[1.8 * inch, 1.0 * inch, 3.7 * inch])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#CCFBF1")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            story.append(t)
            story.append(Spacer(1, 0.1 * inch))

    # Cognitive Assessments
    story.append(Paragraph("4. Cognitive Assessment Records (Separate Findings)", h2_style))
    if not assessments:
        story.append(Paragraph("No cognitive assessments recorded.", body_style))
    else:
        story.append(Paragraph(f"<i>Limitations:</i> {ASSESSMENT_DISCLAIMER}", body_style))
        story.append(Spacer(1, 0.08 * inch))
        completed_scores = [a.score_record.percentage for a in assessments if a.score_record]
        total_correct = 0.0
        total_questions = 0.0
        total_duration = 0
        for a in assessments:
            resp = a.responses[0] if a.responses else None
            val = resp.response_value if resp and isinstance(resp.response_value, dict) else {}
            total_correct += float(val.get("correct_answers", resp.item_score if resp else (a.score_record.total_score if a.score_record else 0)))
            total_questions += float(val.get("total_questions", resp.max_item_score if resp else (a.score_record.max_score if a.score_record else 0)))
            total_duration += int(val.get("duration_seconds", 0) or 0)
        if completed_scores:
            overall_pct = round(sum(completed_scores) / len(completed_scores), 1)
            dur_str = f"{total_duration // 60}m {total_duration % 60}s" if total_duration >= 60 else (f"{total_duration}s" if total_duration > 0 else "N/A")
            story.append(Paragraph(
                f"<b>Overall Cognitive Score:</b> {overall_pct}% | <b>Completed Tests:</b> {len(completed_scores)} | "
                f"<b>Correct Answers:</b> {round(total_correct, 1)}/{round(total_questions, 1)} | <b>Time Spent:</b> {dur_str}",
                body_style,
            ))
            story.append(Spacer(1, 0.06 * inch))
        rows = [[
            Paragraph("<b>Domain</b>", body_style),
            Paragraph("<b>Test Name</b>", body_style),
            Paragraph("<b>Score</b>", body_style),
            Paragraph("<b>Time / Date</b>", body_style),
        ]]
        for a in assessments:
            resp = a.responses[0] if a.responses else None
            val = resp.response_value if resp and isinstance(resp.response_value, dict) else {}
            domain = str(val.get("domain") or (a.notes.split("(")[1].rstrip(")") if a.notes and "(" in a.notes else a.assessment_type))
            test_name = resp.item_label if resp else a.assessment_type
            score_str = f"{a.score_record.total_score}/{a.score_record.max_score} ({a.score_record.percentage:.1f}%)" if a.score_record else "In Progress"
            dur = int(val.get("duration_seconds", 0) or 0)
            dur_s = f"{dur // 60}m {dur % 60}s" if dur >= 60 else (f"{dur}s" if dur > 0 else "—")
            rows.append([
                Paragraph(escape(domain), body_style),
                Paragraph(escape(test_name), body_style),
                Paragraph(score_str, body_style),
                Paragraph(f"{dur_s} ({a.administered_date.isoformat()})", body_style),
            ])
        t = Table(rows, colWidths=[1.4 * inch, 1.8 * inch, 1.6 * inch, 1.7 * inch])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EFF6FF")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(t)
        story.append(Spacer(1, 0.1 * inch))

    # Classical ML Analyses (Separate)
    story.append(Paragraph("5. Clinical & Imaging-Derived Classical ML Analyses (Separate Findings)", h2_style))
    if not ml_runs:
        story.append(Paragraph("No classical ML feature analyses recorded.", body_style))
    else:
        rows = [["Model / Mode", "Output Class", "Confidence", "Date"]]
        for m in ml_runs:
            lbl = m.predicted_class if (m.inference_available and m.predicted_class) else "Unavailable (untrained)"
            c_str = f"{round(m.confidence * 100, 1)}%" if m.confidence is not None else "N/A"
            rows.append([f"{m.model_name} ({m.feature_mode})", lbl, c_str, m.created_at.strftime("%Y-%m-%d")])
        t = Table(rows, colWidths=[2.2 * inch, 2.0 * inch, 1.0 * inch, 1.3 * inch])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(t)

    doc = SimpleDocTemplate(str(out_path), pagesize=letter, title=title)
    doc.build(story)

    pdf_record = GeneratedPdfReport(
        user_id=user.id,
        title=title,
        file_name=file_name,
        file_path=str(out_path),
        file_size=out_path.stat().st_size,
        included_scan_ids=[str(s.id) for s in scans],
        included_report_ids=[str(r.id) for r in reports],
        included_assessment_ids=[str(a.id) for a in assessments],
        disclaimer_text=RESEARCH_DISCLAIMER,
    )
    db.add(pdf_record)
    db.flush()
    return pdf_record
