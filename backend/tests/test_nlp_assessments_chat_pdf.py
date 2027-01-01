from types import SimpleNamespace
from tests.conftest import make_radiology_pdf_bytes


def _auth_headers(client, email="full_flow@example.com"):
    client.post(
        "/api/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Personal User", "consent_accepted": True},
    )
    tok = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def test_nlp_assessments_chat_and_pdf_report(test_env, monkeypatch):
    client = test_env["client"]
    headers = _auth_headers(client)

    # 1. Radiology PDF NLP extraction
    pdf_bytes = make_radiology_pdf_bytes()
    rep_res = client.post(
        "/api/reports/",
        headers=headers,
        files={"file": ("radiology_brain.pdf", pdf_bytes, "application/pdf")},
    )
    assert rep_res.status_code == 201
    rep = rep_res.json()
    assert rep["status"] == "completed"
    findings_by_key = {f["finding_key"]: f for f in rep["findings"]}
    assert findings_by_key["hippocampal_atrophy"]["status"] == "present"
    assert findings_by_key["ventricular_enlargement"]["status"] == "absent"
    assert findings_by_key["cortical_atrophy"]["status"] == "uncertain"
    # Missing finding must be 'not_mentioned', never 'absent'
    assert findings_by_key["medial_temporal_lobe_atrophy"]["status"] == "not_mentioned"

    # Clause-level negation scoping test: one sentence with both positive and negated clauses
    import fitz
    doc = fitz.open()
    pg = doc.new_page()
    pg.insert_text(
        (50, 72),
        "INDICATION: Rule out cortical atrophy.\n"
        "FINDINGS: Mild hippocampal atrophy is present, with no ventricular enlargement.\n"
        "No cortical atrophy is identified.\n",
    )
    scoped_pdf = doc.tobytes()
    doc.close()
    scoped_res = client.post(
        "/api/reports/",
        headers=headers,
        files={"file": ("clause_test.pdf", scoped_pdf, "application/pdf")},
    )
    assert scoped_res.status_code == 201
    scoped_map = {f["finding_key"]: f for f in scoped_res.json()["findings"]}
    assert scoped_map["hippocampal_atrophy"]["status"] == "present"
    assert scoped_map["ventricular_enlargement"]["status"] == "absent"
    assert scoped_map["cortical_atrophy"]["status"] == "absent"

    # 2. Cognitive assessment (AD8 + MMSE framework)
    types_res = client.get("/api/assessments/types", headers=headers)
    assert types_res.status_code == 200
    assert {t["assessment_type"] for t in types_res.json()} == {"MMSE", "MoCA", "CDR", "AD8"}

    start_res = client.post(
        "/api/assessments/",
        headers=headers,
        json={"assessment_type": "AD8", "administration_mode": "self_screening"},
    )
    assert start_res.status_code == 201
    assess_id = start_res.json()["id"]

    complete_res = client.post(
        f"/api/assessments/{assess_id}/complete",
        headers=headers,
        json={
            "responses": [
                {"item_key": "ad8_1", "item_label": "Problems with judgment", "response_value": True, "item_score": 1.0, "max_item_score": 1.0},
                {"item_key": "ad8_2", "item_label": "Less interest in hobbies", "response_value": False, "item_score": 0.0, "max_item_score": 1.0},
                {"item_key": "ad8_3", "item_label": "Repeating things", "response_value": True, "item_score": 1.0, "max_item_score": 1.0},
            ]
        },
    )
    assert complete_res.status_code == 200
    comp_data = complete_res.json()
    assert comp_data["status"] == "completed"
    assert comp_data["score_record"]["total_score"] == 2.0
    assert comp_data["score_record"]["max_score"] == 8.0

    # 3. NeuroBot chat: unconfigured key returns honest setup message, configured key calls Groq backend-only
    chat_unconf = client.post(
        "/api/chat/message",
        headers=headers,
        json={"message": "What is hippocampal atrophy?"},
    )
    assert chat_unconf.status_code == 200
    assert "GROQ_API_KEY" in chat_unconf.json()["content"]

    # Mock Groq when key is configured
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_mock_key")
    from app.core.config import get_settings
    get_settings.cache_clear()

    class FakeCompletions:
        @staticmethod
        def create(**_kwargs):
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="Hippocampal atrophy refers to reduced volume in the hippocampus (NIA/NIH educational note)."))]
            )

    class FakeGroq:
        def __init__(self, api_key: str):
            assert api_key == "gsk_test_mock_key"
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr("app.services.chat_service.Groq", FakeGroq)
    chat_ok = client.post(
        "/api/chat/message",
        headers=headers,
        json={"conversation_id": chat_unconf.json()["conversation_id"], "message": "Explain hippocampal atrophy", "include_personal_context": True},
    )
    assert chat_ok.status_code == 200
    assert "Hippocampal atrophy refers to reduced volume" in chat_ok.json()["content"]
    assert chat_ok.json()["context_used"] is True
    assert chat_ok.json()["disclaimer_included"] is True

    # 4. Generate and download ReportLab PDF
    pdf_gen = client.post(
        "/api/pdf-reports/generate",
        headers=headers,
        json={"title": "My Full Personal Summary"},
    )
    assert pdf_gen.status_code == 201
    pdf_id = pdf_gen.json()["id"]
    dl = client.get(f"/api/pdf-reports/{pdf_id}/download", headers=headers)
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "application/pdf"
    assert dl.content.startswith(b"%PDF-")
