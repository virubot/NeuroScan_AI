from datetime import datetime, timedelta, timezone
import hashlib
from pathlib import Path
import secrets
import uuid
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import ConsentRecord, PasswordResetToken, TokenSession, User, UserProfile
from app.services.audit_service import record_activity, record_audit


def register_user(
    db: Session,
    email: str,
    password: str,
    full_name: str,
    consent_accepted: bool = True,
    ip_address: str | None = None,
) -> User:
    normalized_email = email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        hashed_password=hash_password(password),
        full_name=full_name.strip(),
        role="USER",
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(user_id=user.id)
    db.add(profile)

    consent = ConsentRecord(
        user_id=user.id,
        consent_type="research_data_processing",
        accepted=consent_accepted,
        version="1.0",
        ip_address=ip_address,
        accepted_at=datetime.now(timezone.utc) if consent_accepted else None,
    )
    db.add(consent)

    record_activity(db, user.id, "account_created", "user", str(user.id), "Personal NeuroScan account created")
    record_audit(db, "USER_REGISTER", user_id=user.id, resource_type="user", resource_id=str(user.id), ip_address=ip_address, status_code=201)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(
    db: Session,
    email: str,
    password: str,
    ip_address: str | None = None,
) -> tuple[str, str, User]:
    normalized_email = email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email, User.is_active.is_(True), User.deleted_at.is_(None)).first()
    if not user or not verify_password(password, user.hashed_password):
        record_audit(db, "USER_LOGIN_FAILED", resource_type="user", ip_address=ip_address, status_code=401)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    access_token, access_jti, access_exp = create_access_token(str(user.id), user.role)
    refresh_token, refresh_jti, refresh_exp = create_refresh_token(str(user.id), user.role)

    db.add(TokenSession(user_id=user.id, jti=access_jti, token_type="access", expires_at=access_exp))
    db.add(TokenSession(user_id=user.id, jti=refresh_jti, token_type="refresh", expires_at=refresh_exp))
    record_activity(db, user.id, "login", "session", access_jti, "Signed in to NeuroScan AI")
    record_audit(db, "USER_LOGIN", user_id=user.id, resource_type="session", ip_address=ip_address, status_code=200)
    db.commit()
    return access_token, refresh_token, user


def ensure_workspace_session(
    db: Session,
    ip_address: str | None = None,
) -> tuple[str, str, User]:
    workspace_email = "workspace@neurocare.ai"
    user = (
        db.query(User)
        .filter(
            User.email == workspace_email,
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
        .first()
    )
    if not user:
        user = User(
            email=workspace_email,
            hashed_password=hash_password(secrets.token_urlsafe(32)),
            full_name="NeuroCare Clinician",
            role="USER",
            is_active=True,
        )
        db.add(user)
        db.flush()
        db.add(UserProfile(user_id=user.id))

    latest_consent = (
        db.query(ConsentRecord)
        .filter(
            ConsentRecord.user_id == user.id,
            ConsentRecord.consent_type == "research_data_processing",
        )
        .order_by(ConsentRecord.created_at.desc())
        .first()
    )
    if not latest_consent or not latest_consent.accepted:
        db.add(
            ConsentRecord(
                user_id=user.id,
                consent_type="research_data_processing",
                accepted=True,
                version="1.0",
                ip_address=ip_address,
                accepted_at=datetime.now(timezone.utc),
            )
        )

    access_token, access_jti, access_exp = create_access_token(str(user.id), user.role)
    refresh_token, refresh_jti, refresh_exp = create_refresh_token(str(user.id), user.role)
    db.add(TokenSession(user_id=user.id, jti=access_jti, token_type="access", expires_at=access_exp))
    db.add(TokenSession(user_id=user.id, jti=refresh_jti, token_type="refresh", expires_at=refresh_exp))
    record_audit(db, "USER_SESSION_BOOTSTRAP", user_id=user.id, resource_type="session", ip_address=ip_address, status_code=200)
    db.commit()
    return access_token, refresh_token, user


def refresh_user_tokens(db: Session, refresh_token: str) -> tuple[str, str]:
    try:
        payload = decode_token(refresh_token)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.") from exc

    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type.")

    jti = payload.get("jti")
    session = db.query(TokenSession).filter(TokenSession.jti == jti, TokenSession.revoked.is_(False)).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session revoked or expired.")

    user = db.query(User).filter(User.id == uuid.UUID(payload["sub"]), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    session.revoked = True
    access_token, access_jti, access_exp = create_access_token(str(user.id), user.role)
    new_refresh, new_refresh_jti, new_refresh_exp = create_refresh_token(str(user.id), user.role)
    db.add(TokenSession(user_id=user.id, jti=access_jti, token_type="access", expires_at=access_exp))
    db.add(TokenSession(user_id=user.id, jti=new_refresh_jti, token_type="refresh", expires_at=new_refresh_exp))
    db.commit()
    return access_token, new_refresh


def logout_user(db: Session, jti: str, user_id: uuid.UUID, ip_address: str | None = None) -> None:
    db.query(TokenSession).filter(TokenSession.user_id == user_id, TokenSession.jti == jti).update({"revoked": True})
    record_audit(db, "USER_LOGOUT", user_id=user_id, resource_type="session", resource_id=jti, ip_address=ip_address, status_code=200)
    db.commit()


def change_password(db: Session, user: User, current_password: str, new_password: str, ip_address: str | None = None) -> None:
    if not verify_password(current_password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    user.hashed_password = hash_password(new_password)
    db.query(TokenSession).filter(TokenSession.user_id == user.id).update({"revoked": True})
    record_activity(db, user.id, "password_changed", "user", str(user.id), "Account password updated")
    record_audit(db, "PASSWORD_CHANGE", user_id=user.id, resource_type="user", resource_id=str(user.id), ip_address=ip_address, status_code=200)
    db.commit()


def create_password_reset_token(db: Session, email: str) -> str | None:
    normalized_email = email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email, User.is_active.is_(True)).first()
    if not user:
        return None
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    reset = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
    )
    db.add(reset)
    record_audit(db, "PASSWORD_RESET_REQUESTED", user_id=user.id, resource_type="user", resource_id=str(user.id), status_code=200)
    db.commit()
    return raw_token


def confirm_password_reset(db: Session, raw_token: str, new_password: str) -> None:
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    reset = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash, PasswordResetToken.used.is_(False))
        .first()
    )
    if not reset:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")
    exp = reset.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user = db.query(User).filter(User.id == reset.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.hashed_password = hash_password(new_password)
    reset.used = True
    db.query(TokenSession).filter(TokenSession.user_id == user.id).update({"revoked": True})
    record_audit(db, "PASSWORD_RESET_COMPLETED", user_id=user.id, resource_type="user", resource_id=str(user.id), status_code=200)
    db.commit()


def delete_user_files(user: User) -> None:
    paths: list[str | None] = []
    for s in user.scans:
        paths.extend([s.file_path, s.preview_image_path])
        if s.gradcam:
            paths.extend([s.gradcam.original_slice_path, s.gradcam.heatmap_path, s.gradcam.overlay_path])
    for r in user.reports:
        paths.append(r.file_path)
    for p in user.pdf_reports:
        paths.append(p.file_path)
    for raw in paths:
        if raw:
            try:
                Path(raw).unlink(missing_ok=True)
            except OSError:
                pass
