from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_token_payload, get_current_user
from app.core.config import get_settings
from app.core.rate_limit import client_identifier, rate_limiter
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    PasswordChangeRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
)
from app.services.auth_service import (
    authenticate_user,
    change_password,
    confirm_password_reset,
    create_password_reset_token,
    ensure_workspace_session,
    logout_user,
    refresh_user_tokens,
    register_user,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "auth_register"), settings.RATE_LIMIT_AUTH_PER_MIN)
    ip = request.client.host if request.client else None
    user = register_user(
        db=db,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        consent_accepted=payload.consent_accepted,
        ip_address=ip,
    )
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "auth_login"), settings.RATE_LIMIT_AUTH_PER_MIN)
    ip = request.client.host if request.client else None
    access_token, refresh_token, _user = authenticate_user(
        db=db,
        email=payload.email,
        password=payload.password,
        ip_address=ip,
    )
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/session", response_model=TokenResponse)
def create_workspace_session(request: Request, db: Session = Depends(get_db)):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "auth_session"), settings.RATE_LIMIT_AUTH_PER_MIN)
    ip = request.client.host if request.client else None
    access_token, refresh_token, _user = ensure_workspace_session(db=db, ip_address=ip)
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    access_token, refresh_token = refresh_user_tokens(db, payload.refresh_token)
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/logout")
def logout(
    request: Request,
    token_payload: dict = Depends(get_current_token_payload),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    jti = token_payload.get("jti", "")
    logout_user(db, jti=jti, user_id=current_user.id, ip_address=ip)
    return {"detail": "Signed out successfully."}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/password-change")
def update_password(
    payload: PasswordChangeRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    change_password(db, current_user, payload.current_password, payload.new_password, ip_address=ip)
    return {"detail": "Password updated. Please sign in again with your new password."}


@router.post("/password-reset/request")
def request_password_reset(payload: PasswordResetRequest, request: Request, db: Session = Depends(get_db)):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "auth_reset"), settings.RATE_LIMIT_AUTH_PER_MIN)
    raw_token = create_password_reset_token(db, payload.email)
    resp = {"detail": "If an account exists for that email, a password reset link/token has been issued."}
    # Expose token only in non-production testing/dev environments when explicitly needed
    if settings.ENVIRONMENT == "development" and raw_token:
        resp["dev_reset_token"] = raw_token
    return resp


@router.post("/password-reset/confirm")
def confirm_reset(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    confirm_password_reset(db, payload.token, payload.new_password)
    return {"detail": "Password has been reset successfully."}
