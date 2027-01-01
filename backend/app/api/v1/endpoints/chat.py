import uuid
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import client_identifier, rate_limiter
from app.database.session import get_db
from app.models.chat import ChatConversation
from app.models.user import User
from app.schemas.chat import ChatConversationCreate, ChatConversationOut, ChatMessageCreate, ChatMessageOut
from app.services.audit_service import record_activity
from app.services.chat_service import SUGGESTED_QUESTIONS, generate_neurobot_reply

router = APIRouter(prefix="/chat", tags=["chat"])


@router.get("/suggestions")
def get_suggested_questions(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    return {
        "suggestions": SUGGESTED_QUESTIONS,
        "groq_configured": bool(settings.GROQ_API_KEY),
        "model": settings.GROQ_MODEL,
    }


@router.get("/conversations", response_model=list[ChatConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ChatConversation)
        .filter(ChatConversation.user_id == current_user.id)
        .order_by(ChatConversation.updated_at.desc())
        .all()
    )


@router.post("/conversations", response_model=ChatConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ChatConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = ChatConversation(
        user_id=current_user.id,
        title=payload.title.strip() or "New NeuroBot Conversation",
        include_personal_context=payload.include_personal_context,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.get("/conversations/{conv_id}", response_model=ChatConversationOut)
def get_conversation(
    conv_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conv_id, ChatConversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


@router.post("/message", response_model=ChatMessageOut)
def send_chat_message(
    payload: ChatMessageCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(client_identifier(request, "chat_message", str(current_user.id)), settings.RATE_LIMIT_CHAT_PER_MIN)

    if payload.conversation_id:
        conv = (
            db.query(ChatConversation)
            .filter(ChatConversation.id == payload.conversation_id, ChatConversation.user_id == current_user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    else:
        snippet = payload.message.strip()[:48]
        conv = ChatConversation(
            user_id=current_user.id,
            title=snippet + ("..." if len(payload.message.strip()) > 48 else ""),
            include_personal_context=payload.include_personal_context,
        )
        db.add(conv)
        db.flush()

    _user_msg, assistant_msg = generate_neurobot_reply(
        db=db,
        user=current_user,
        conversation=conv,
        user_message_text=payload.message,
        include_personal_context=payload.include_personal_context,
    )
    record_activity(db, current_user.id, "neurobot_chat", "chat", str(conv.id), "Asked NeuroBot an educational question")
    db.commit()
    db.refresh(assistant_msg)
    return assistant_msg


@router.delete("/conversations/{conv_id}")
def delete_conversation(
    conv_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conv_id, ChatConversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    db.delete(conv)
    db.commit()
    return {"detail": "Conversation deleted."}
