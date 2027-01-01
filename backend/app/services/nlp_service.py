from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
import re
import pymupdf
from PIL import Image
import pytesseract
import spacy

from app.core.config import get_settings

CLAUSE_SPLIT_RE = re.compile(r"\s*(?:;|,(?!\s*(?:and|or)\s+(?:right|left|bilateral))|\b(?:however|whereas|although|while|but)\b|\bwith\s+(?=no\b|normal\b|preserved\b|intact\b))\s*", re.IGNORECASE)

PRE_NEGATION_RE = re.compile(
    r"\b(no|without|absent|absence of|negative for|denies|free of|no evidence of|no significant|not\s+seen|not\s+identified|not\s+present|unremarkable|normal|intact|preserved|none|rules?\s+out)\b",
    re.IGNORECASE,
)

POST_NEGATION_RE = re.compile(
    r"\b(is\s+absent|are\s+absent|not\s+seen|not\s+identified|not\s+present|is\s+normal|are\s+normal|is\s+preserved|are\s+preserved|is\s+intact|are\s+intact|is\s+unremarkable|are\s+unremarkable)\b",
    re.IGNORECASE,
)

UNCERTAINTY_RE = re.compile(
    r"\b(possible|possibly|probable|probably|questionable|equivocal|uncertain|cannot\s+exclude|can\s*not\s+rule\s+out|rule\s+out|may\s+represent|borderline|suspected|suspicious\s+for|suggestive\s+of|mild\s+questionable|indeterminate|evaluate\s+for)\b",
    re.IGNORECASE,
)

INDICATION_ONLY_RE = re.compile(
    r"^\s*(?:indication|clinical\s+history|history|reason\s+for\s+(?:exam|study|mri)|clinical\s+information)\s*:",
    re.IGNORECASE,
)

SECTION_HEADER_RE = re.compile(
    r"^\s*(?:FINDINGS|IMPRESSION|CONCLUSION|TECHNIQUE|COMPARISON|INDICATION|CLINICAL\s+HISTORY|SUMMARY)\s*:",
    re.IGNORECASE,
)

POSITIVE_FINDING_SPECS = [
    {
        "finding_key": "hippocampal_atrophy",
        "finding_name": "Hippocampal atrophy",
        "patterns": [
            re.compile(r"\bhippocamp(?:al|us|i)\s+(?:atrophy|volume\s+loss|shrinking|thinning|reduction)\b", re.IGNORECASE),
            re.compile(r"\b(?:atrophy|volume\s+loss)\s+(?:of|in|involving)\s+(?:the\s+)?(?:bilateral\s+|left\s+|right\s+)?hippocamp(?:al|us|i)\b", re.IGNORECASE),
            re.compile(r"\bhippocamp(?:al|us|i)\b", re.IGNORECASE),
            re.compile(r"\bMTA\s*(?:score|grade)\b", re.IGNORECASE),
        ],
        "explanation": {
            "present": "The report mentions changes or volume loss involving the hippocampus, a brain region important for memory.",
            "absent": "The report states no hippocampal atrophy or notes preserved hippocampal volume.",
            "uncertain": "The report mentions possible or uncertain hippocampal findings; discuss directly with your clinician.",
            "not_mentioned": "Hippocampal atrophy was not mentioned in the extracted report text.",
        },
    },
    {
        "finding_key": "cortical_atrophy",
        "finding_name": "Cortical atrophy",
        "patterns": [
            re.compile(r"\bcortical\s+(?:atrophy|thinning|volume\s+loss)\b", re.IGNORECASE),
            re.compile(r"\bgeneralized\s+(?:cerebral\s+)?atrophy\b", re.IGNORECASE),
            re.compile(r"\bsulcal\s+widening\b", re.IGNORECASE),
        ],
        "explanation": {
            "present": "The report notes thinning or volume reduction in the outer brain cortex or widened sulci.",
            "absent": "The report states no significant cortical atrophy or describes cortical volume as normal.",
            "uncertain": "The report notes possible or borderline cortical changes.",
            "not_mentioned": "Cortical atrophy was not mentioned in the extracted report text.",
        },
    },
    {
        "finding_key": "ventricular_enlargement",
        "finding_name": "Ventricular enlargement",
        "patterns": [
            re.compile(r"\bventric(?:ular|les?)\s+(?:enlargement|dilatation|dilation|prominence|megaly)\b", re.IGNORECASE),
            re.compile(r"\bventriculomegaly\b", re.IGNORECASE),
            re.compile(r"\bhydrocephalus\b", re.IGNORECASE),
            re.compile(r"\bventricular\s+system\b", re.IGNORECASE),
        ],
        "explanation": {
            "present": "The report describes enlargement or prominence of the fluid-filled brain ventricles.",
            "absent": "The report notes normal ventricular size or no ventricular enlargement.",
            "uncertain": "The report mentions borderline or uncertain ventricular enlargement.",
            "not_mentioned": "Ventricular enlargement was not mentioned in the extracted report text.",
        },
    },
    {
        "finding_key": "medial_temporal_lobe_atrophy",
        "finding_name": "Medial temporal lobe atrophy",
        "patterns": [
            re.compile(r"\bmedial\s+temporal\s+(?:lobe|atrophy|volume)\b", re.IGNORECASE),
            re.compile(r"\btemporal\s+horn\s+(?:enlargement|widening)\b", re.IGNORECASE),
            re.compile(r"\bparahippocampal\b", re.IGNORECASE),
        ],
        "explanation": {
            "present": "The report mentions volume loss or atrophy in the medial temporal lobe region.",
            "absent": "The report notes preserved medial temporal lobes or no medial temporal lobe atrophy.",
            "uncertain": "The report notes possible or uncertain medial temporal lobe changes.",
            "not_mentioned": "Medial temporal lobe atrophy was not mentioned in the extracted report text.",
        },
    },
    {
        "finding_key": "brain_volume_observations",
        "finding_name": "Brain volume observations",
        "patterns": [
            re.compile(r"\bbrain\s+(?:volume|parenchyma|parenchymal)\b", re.IGNORECASE),
            re.compile(r"\bcerebral\s+(?:volume|atrophy)\b", re.IGNORECASE),
            re.compile(r"\bglobal\s+volume\s+loss\b", re.IGNORECASE),
            re.compile(r"\bparenchymal\s+(?:volume|loss|atrophy)\b", re.IGNORECASE),
        ],
        "explanation": {
            "present": "The report includes radiologist observations about overall brain parenchyma or cerebral volume.",
            "absent": "The report describes overall brain volume and parenchyma as age-appropriate or normal.",
            "uncertain": "The report notes borderline or uncertain brain volume changes.",
            "not_mentioned": "General brain volume observations were not explicitly mentioned in the report.",
        },
    },
]

OTHER_ABNORMALITY_PATTERN = re.compile(
    r"\b(white\s+matter|microangiopathy|ischemic|infarct(?:ion)?|lacunar|lesion|gliosis|small\s+vessel|encephalomalacia|hemorrhage|mass|tumor|edema)\b",
    re.IGNORECASE,
)


@lru_cache
def _get_nlp():
    try:
        return spacy.load("en_core_web_sm")
    except Exception:
        nlp = spacy.blank("en")
        if "sentencizer" not in nlp.pipe_names:
            nlp.add_pipe("sentencizer")
        return nlp


@dataclass
class ExtractedFindingData:
    finding_name: str
    finding_key: str
    status: str
    original_sentence: str | None
    simplified_explanation: str
    source_page: int | None
    confidence: float | None
    extraction_method: str


@dataclass
class PdfExtractionResult:
    page_count: int
    is_scanned_pdf: bool
    ocr_applied: bool
    cleaned_text: str
    findings: list[ExtractedFindingData] = field(default_factory=list)


def _clean_text(raw: str) -> str:
    text = re.sub(r"[ \t]+", " ", raw)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _split_clauses_with_spans(sentence: str) -> list[tuple[int, int, str]]:
    clauses: list[tuple[int, int, str]] = []
    last = 0
    for m in CLAUSE_SPLIT_RE.finditer(sentence):
        if m.start() > last:
            clauses.append((last, m.start(), sentence[last:m.start()]))
        last = m.end()
    if last < len(sentence):
        clauses.append((last, len(sentence), sentence[last:]))
    return clauses or [(0, len(sentence), sentence)]


def _find_containing_clause(sentence: str, match_start: int, match_end: int) -> tuple[str, int, int]:
    for c_start, c_end, c_text in _split_clauses_with_spans(sentence):
        if c_start <= match_start <= c_end:
            rel_start = max(0, match_start - c_start)
            rel_end = max(rel_start, match_end - c_start)
            return c_text, rel_start, rel_end
    return sentence, match_start, match_end


def _classify_clause_status(sentence: str, match_start: int, match_end: int, section: str) -> tuple[str, float]:
    clause, rel_start, rel_end = _find_containing_clause(sentence, match_start, match_end)
    pre_context = clause[max(0, rel_start - 70) : rel_start]
    post_context = clause[rel_end : min(len(clause), rel_end + 55)]

    has_pre_neg = bool(PRE_NEGATION_RE.search(pre_context))
    has_post_neg = bool(POST_NEGATION_RE.search(post_context))
    has_uncert = bool(UNCERTAINTY_RE.search(clause))

    if section == "INDICATION" or INDICATION_ONLY_RE.match(sentence):
        return "uncertain", 0.65

    if has_pre_neg or has_post_neg:
        if has_uncert and "rule out" not in pre_context.lower():
            return "uncertain", 0.72
        return "absent", 0.9

    if has_uncert:
        return "uncertain", 0.78

    return "present", 0.91


def _detect_section(line: str, current_section: str) -> str:
    upper = line.strip().upper()
    if upper.startswith(("IMPRESSION:", "CONCLUSION:", "SUMMARY:")):
        return "IMPRESSION"
    if upper.startswith("FINDINGS:"):
        return "FINDINGS"
    if upper.startswith(("INDICATION:", "CLINICAL HISTORY:", "HISTORY:", "REASON FOR EXAM:", "REASON FOR STUDY:")):
        return "INDICATION"
    return current_section


def _segment_pages_to_sentences(pages_text: list[tuple[int, str]]) -> list[tuple[int, str, str]]:
    nlp = _get_nlp()
    out: list[tuple[int, str, str]] = []
    current_section = "BODY"

    for p_num, p_text in pages_text:
        if not p_text:
            continue
        # Preserve line/header structure so section headers don't merge into findings sentences
        lines = [ln.strip() for ln in p_text.splitlines() if ln.strip()]
        buffered: list[str] = []

        def flush_buffer(sec: str) -> None:
            if not buffered:
                return
            block = " ".join(buffered)
            doc = nlp(block)
            for sent in doc.sents:
                s = sent.text.strip()
                if s:
                    out.append((p_num, s, sec))
            buffered.clear()

        for ln in lines:
            if SECTION_HEADER_RE.match(ln):
                flush_buffer(current_section)
                current_section = _detect_section(ln, current_section)
                # Strip pure standalone header if followed by content on same line
                after = SECTION_HEADER_RE.sub("", ln).strip()
                if after:
                    buffered.append(after)
            else:
                buffered.append(ln)
        flush_buffer(current_section)

    return out


def extract_radiology_report(pdf_path: Path) -> PdfExtractionResult:
    settings = get_settings()
    if settings.TESSERACT_CMD:
        pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

    doc = pymupdf.open(str(pdf_path))
    page_count = len(doc)
    pages_text: list[tuple[int, str]] = []
    scanned_pages = 0
    ocr_applied = False

    try:
        for page_idx, page in enumerate(doc):
            page_num = page_idx + 1
            raw_text = (page.get_text("text") or "").strip()
            if len(raw_text) < 25 and len(page.get_images(full=True)) > 0:
                scanned_pages += 1
                try:
                    pix = page.get_pixmap(dpi=200)
                    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                    ocr_text = (pytesseract.image_to_string(img) or "").strip()
                    if ocr_text:
                        raw_text = ocr_text
                        ocr_applied = True
                except Exception:
                    pass
            elif len(raw_text) == 0:
                scanned_pages += 1
            pages_text.append((page_num, _clean_text(raw_text)))
    finally:
        doc.close()

    is_scanned_pdf = page_count > 0 and scanned_pages == page_count
    combined_text = "\n\n".join(f"[Page {p}] {t}" for p, t in pages_text if t).strip()

    sentences_with_meta = _segment_pages_to_sentences(pages_text)
    findings: list[ExtractedFindingData] = []
    method = "pymupdf_ocr_spacy_clause_negation" if ocr_applied else "pymupdf_spacy_clause_negation"

    section_priority = {"IMPRESSION": 3, "FINDINGS": 2, "BODY": 1, "INDICATION": 0}
    status_priority = {"present": 3, "absent": 2, "uncertain": 1}

    for spec in POSITIVE_FINDING_SPECS:
        candidates: list[tuple[int, int, int, str, str, float]] = []

        for p_num, sent, sec in sentences_with_meta:
            for pat in spec["patterns"]:
                m = pat.search(sent)
                if m:
                    status, conf = _classify_clause_status(sent, m.start(), m.end(), sec)
                    candidates.append(
                        (
                            section_priority.get(sec, 1),
                            status_priority.get(status, 0),
                            p_num,
                            sent,
                            status,
                            conf,
                        )
                    )
                    break

        if candidates:
            # Prefer FINDINGS/IMPRESSION over INDICATION, and definitive present/absent over uncertain
            candidates.sort(key=lambda item: (item[0], item[1]), reverse=True)
            best = candidates[0]
            best_status = best[4]
            best_conf = best[5]
            best_page = best[2]
            # Preserve unique supporting source sentences in order of priority (up to 3)
            unique_sents: list[str] = []
            for item in candidates:
                if item[3] not in unique_sents:
                    unique_sents.append(item[3])
                if len(unique_sents) >= 3:
                    break
            supporting = " | ".join(unique_sents) if len(unique_sents) > 1 else unique_sents[0]
        else:
            best_status = "not_mentioned"
            supporting = None
            best_page = None
            best_conf = None

        findings.append(
            ExtractedFindingData(
                finding_name=spec["finding_name"],
                finding_key=spec["finding_key"],
                status=best_status,
                original_sentence=supporting,
                simplified_explanation=spec["explanation"][best_status],
                source_page=best_page,
                confidence=best_conf,
                extraction_method=method,
            )
        )

    other_matches: list[ExtractedFindingData] = []
    seen_sentences: set[str] = set()
    for f in findings:
        if f.original_sentence:
            for part in f.original_sentence.split(" | "):
                seen_sentences.add(part)

    for p_num, sent, sec in sentences_with_meta:
        if sent in seen_sentences or sec == "INDICATION":
            continue
        m = OTHER_ABNORMALITY_PATTERN.search(sent)
        if m:
            status, conf = _classify_clause_status(sent, m.start(), m.end(), sec)
            other_matches.append(
                ExtractedFindingData(
                    finding_name=f"Other observation ({m.group(0).strip().lower()})",
                    finding_key="other_abnormality",
                    status=status,
                    original_sentence=sent,
                    simplified_explanation=(
                        "Additional radiologist observation noted in the report text. Review the supporting sentence with your clinician."
                        if status in ("present", "uncertain")
                        else "The report explicitly states this observation is absent or normal."
                    ),
                    source_page=p_num,
                    confidence=conf,
                    extraction_method=method,
                )
            )
            seen_sentences.add(sent)

    if other_matches:
        findings.extend(other_matches)
    else:
        findings.append(
            ExtractedFindingData(
                finding_name="Other radiologist-reported abnormalities",
                finding_key="other_abnormality",
                status="not_mentioned",
                original_sentence=None,
                simplified_explanation="No additional radiologist-reported abnormalities were identified in the extracted report text.",
                source_page=None,
                confidence=None,
                extraction_method=method,
            )
        )

    return PdfExtractionResult(
        page_count=page_count,
        is_scanned_pdf=is_scanned_pdf,
        ocr_applied=ocr_applied,
        cleaned_text=combined_text,
        findings=findings,
    )
