from tests.conftest import make_grayscale_mri_png_bytes


def _register_and_login(client, email: str, full_name: str, password: str = "StrongPass123!"):
    r = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name, "consent_accepted": True},
    )
    assert r.status_code == 201
    assert r.json()["role"] == "USER"

    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    tokens = login.json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}, tokens


def test_unauthenticated_requests_rejected_and_consent_enforced(test_env):
    client = test_env["client"]

    # Every protected endpoint must reject unauthenticated callers with 401
    for path in ["/api/auth/me", "/api/dashboard/summary", "/api/scans/", "/api/reports/", "/api/assessments/", "/api/ml/status"]:
        assert client.get(path).status_code == 401

    # Weak password rejected
    weak = client.post(
        "/api/auth/register",
        json={"email": "weak@example.com", "password": "onlyletters", "full_name": "Weak User", "consent_accepted": True},
    )
    assert weak.status_code == 422

    headers, _ = _register_and_login(client, "consent_user@example.com", "Consent Tester")
    # Revoke consent -> uploads blocked with 403
    rev = client.post("/api/profile/consent", headers=headers, json={"accepted": False})
    assert rev.status_code == 200
    blocked = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("brain.png", make_grayscale_mri_png_bytes(seed=3), "image/png")},
    )
    assert blocked.status_code == 403

    # Re-accept consent -> upload allowed & consent history recorded
    acc = client.post("/api/profile/consent", headers=headers, json={"accepted": True})
    assert acc.status_code == 200
    hist = client.get("/api/profile/consents", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) >= 3

    allowed = client.post(
        "/api/scans/",
        headers=headers,
        files={"file": ("brain.png", make_grayscale_mri_png_bytes(seed=4), "image/png")},
    )
    assert allowed.status_code == 201


def test_auth_lifecycle_and_password_reset(test_env):
    client = test_env["client"]
    headers, tokens = _register_and_login(client, "alice@example.com", "Alice Personal")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"
    assert me.json()["role"] == "USER"

    # Admin route must forbid regular USER
    admin_res = client.get("/api/admin/system-status", headers=headers)
    assert admin_res.status_code == 403

    # Refresh token flow
    ref = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert ref.status_code == 200
    new_headers = {"Authorization": f"Bearer {ref.json()['access_token']}"}

    # Logout invalidates token
    out = client.post("/api/auth/logout", headers=new_headers)
    assert out.status_code == 200
    after_logout = client.get("/api/auth/me", headers=new_headers)
    assert after_logout.status_code == 401

    # Password reset flow
    reset_req = client.post("/api/auth/password-reset/request", json={"email": "alice@example.com"})
    assert reset_req.status_code == 200
    raw_tok = reset_req.json()["dev_reset_token"]
    confirm = client.post(
        "/api/auth/password-reset/confirm",
        json={"token": raw_tok, "new_password": "NewStrongPass456!"},
    )
    assert confirm.status_code == 200
    relogin = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "NewStrongPass456!"})
    assert relogin.status_code == 200


def test_user_record_isolation_and_deletion(test_env):
    client = test_env["client"]
    alice_headers, _ = _register_and_login(client, "alice2@example.com", "Alice Two")
    bob_headers, _ = _register_and_login(client, "bob@example.com", "Bob User")

    # Alice uploads an MRI scan
    mri_bytes = make_grayscale_mri_png_bytes(seed=7)
    upload = client.post(
        "/api/scans/",
        headers=alice_headers,
        files={"file": ("brain_slice.png", mri_bytes, "image/png")},
    )
    assert upload.status_code == 201
    scan_id = upload.json()["id"]

    # Bob cannot read, download, preview, or delete Alice's scan
    assert client.get(f"/api/scans/{scan_id}", headers=bob_headers).status_code == 404
    assert client.get(f"/api/scans/{scan_id}/preview", headers=bob_headers).status_code == 404
    assert client.get(f"/api/scans/{scan_id}/file", headers=bob_headers).status_code == 404
    assert client.delete(f"/api/scans/{scan_id}", headers=bob_headers).status_code == 404

    # Alice sees her scan in her personal dashboard
    dash = client.get("/api/dashboard/summary", headers=alice_headers)
    assert dash.status_code == 200
    assert dash.json()["total_mri_scans"] == 1

    # Bob sees 0 scans
    bob_dash = client.get("/api/dashboard/summary", headers=bob_headers)
    assert bob_dash.status_code == 200
    assert bob_dash.json()["total_mri_scans"] == 0

    # Alice updates profile & deletes her records
    prof = client.put("/api/profile/", headers=alice_headers, json={"gender": "Female", "medical_notes": "Personal note"})
    assert prof.status_code == 200
    assert prof.json()["profile"]["medical_notes"] == "Personal note"

    del_recs = client.delete("/api/profile/records", headers=alice_headers)
    assert del_recs.status_code == 200
    assert client.get("/api/scans/", headers=alice_headers).json() == []

    # Account deletion
    del_acc = client.delete("/api/profile/account", headers=alice_headers)
    assert del_acc.status_code == 200
    assert client.get("/api/auth/me", headers=alice_headers).status_code == 401
