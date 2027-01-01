from datetime import datetime
import uuid
from pydantic import BaseModel, Field


class ChatConversationCreate(BaseModel):
    title: str = Field(default="New NeuroBot Conversation", max_length=255)
    include_personal_context: bool = False


class ChatMessageCreate(BaseModel):
    conversation_id: uuid.UUID | None = None
    message: str = Field(min_length=1, max_length=4000)
    include_personal_context: bool = False


class ChatMessageOut(BaseModel):
    id: uuid.UUID
    conversation_id: uuid.UUID
    role: str
    content: str
    model_used: str | None = None
    context_used: bool
    disclaimer_included: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatConversationOut(BaseModel):
    id: uuid.UUID
    title: str
    include_personal_context: bool
    created_at: datetime
    updated_at: datetime
    messages: list[ChatMessageOut] = []

    model_config = {"from_attributes": True}
