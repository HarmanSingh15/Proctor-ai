from datetime import datetime
from typing import Literal
import json
import uuid

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from services.database import CHAT_SESSIONS_COLLECTION, Database
from services.gemini_service import gemini_service


router = APIRouter(prefix="/api/chat", tags=["Chat"])


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime


class ChatSessionSummary(BaseModel):
    session_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int
    last_message: str | None = None


class ChatSessionResponse(ChatSessionSummary):
    messages: list[ChatMessage] = Field(default_factory=list)


class CreateChatSessionRequest(BaseModel):
    title: str | None = Field(default=None, max_length=120)


class ChatPromptRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=4000)


class ChatPromptResponse(BaseModel):
    session_id: str
    reply: str
    messages: list[ChatMessage] = Field(default_factory=list)


def _derive_title(session_data: dict) -> str:
    existing_title = (session_data.get("title") or "").strip()
    if existing_title:
        return existing_title

    for msg in session_data.get("messages", []):
        if msg.get("role") == "user" and isinstance(msg.get("content"), str):
            title = msg["content"].strip()
            if title:
                return title[:60]
    return "New Chat"


def _to_summary(session_data: dict) -> ChatSessionSummary:
    messages = session_data.get("messages", [])
    last_message = None
    if messages:
        content = messages[-1].get("content")
        if isinstance(content, str):
            last_message = content[:160]

    created_at = session_data.get("created_at") or datetime.utcnow()
    updated_at = session_data.get("updated_at") or created_at

    return ChatSessionSummary(
        session_id=session_data["session_id"],
        title=_derive_title(session_data),
        created_at=created_at,
        updated_at=updated_at,
        message_count=len(messages),
        last_message=last_message,
    )


def _to_response(session_data: dict) -> ChatSessionResponse:
    summary = _to_summary(session_data)
    safe_messages = []
    for msg in session_data.get("messages", []):
        role = msg.get("role")
        content = msg.get("content")
        if role not in {"user", "assistant"} or not isinstance(content, str):
            continue
        safe_messages.append(
            ChatMessage(
                role=role,
                content=content,
                created_at=msg.get("created_at") or datetime.utcnow(),
            )
        )

    return ChatSessionResponse(
        session_id=summary.session_id,
        title=summary.title,
        created_at=summary.created_at,
        updated_at=summary.updated_at,
        message_count=summary.message_count,
        last_message=summary.last_message,
        messages=safe_messages,
    )


def _build_chat_history(session_data: dict) -> list[dict]:
    history = []
    for msg in session_data.get("messages", []):
        role = msg.get("role")
        content = msg.get("content")
        if role in {"user", "assistant"} and isinstance(content, str):
            history.append({"role": role, "content": content})
    return history


async def _persist_exchange_and_get_response(
    collection, session_data: dict, prompt: str, reply: str
) -> ChatPromptResponse:
    now = datetime.utcnow()
    user_message = {"role": "user", "content": prompt, "created_at": now}
    assistant_message = {
        "role": "assistant",
        "content": reply,
        "created_at": datetime.utcnow(),
    }

    set_values = {"updated_at": assistant_message["created_at"]}
    current_title = (session_data.get("title") or "").strip()
    if not current_title or current_title == "New Chat":
        set_values["title"] = prompt[:60]

    await collection.update_one(
        {"session_id": session_data["session_id"]},
        {
            "$push": {"messages": {"$each": [user_message, assistant_message]}},
            "$set": set_values,
        },
    )

    updated_session = await collection.find_one(
        {"session_id": session_data["session_id"]}, {"_id": 0}
    )
    if not updated_session:
        raise HTTPException(status_code=500, detail="Failed to load updated session")

    response_session = _to_response(updated_session)
    return ChatPromptResponse(
        session_id=session_data["session_id"],
        reply=reply,
        messages=response_session.messages,
    )


@router.post("/sessions", response_model=ChatSessionSummary)
async def create_chat_session(request: CreateChatSessionRequest | None = None):
    """Create a new persistent chat session."""
    request = request or CreateChatSessionRequest()
    now = datetime.utcnow()
    session_data = {
        "session_id": str(uuid.uuid4()),
        "title": (request.title or "New Chat").strip() or "New Chat",
        "created_at": now,
        "updated_at": now,
        "messages": [],
    }
    collection = Database.get_collection(CHAT_SESSIONS_COLLECTION)
    await collection.insert_one(session_data)
    return _to_summary(session_data)


@router.get("/sessions", response_model=list[ChatSessionSummary])
async def list_chat_sessions():
    """Return all chat sessions, latest first."""
    collection = Database.get_collection(CHAT_SESSIONS_COLLECTION)
    sessions = (
        await collection.find({}, {"_id": 0})
        .sort("updated_at", -1)
        .to_list(length=200)
    )
    return [_to_summary(session_data) for session_data in sessions]


@router.get("/sessions/{session_id}", response_model=ChatSessionResponse)
async def get_chat_session(session_id: str):
    """Fetch a single chat session including all messages."""
    collection = Database.get_collection(CHAT_SESSIONS_COLLECTION)
    session_data = await collection.find_one({"session_id": session_id}, {"_id": 0})
    if not session_data:
        raise HTTPException(status_code=404, detail="Chat session not found")
    return _to_response(session_data)


@router.post("/sessions/{session_id}/ask", response_model=ChatPromptResponse)
async def ask_in_chat_session(session_id: str, request: ChatPromptRequest):
    """Ask Gemini inside an existing chat session and persist both prompt and reply."""
    prompt = request.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")

    collection = Database.get_collection(CHAT_SESSIONS_COLLECTION)
    session_data = await collection.find_one({"session_id": session_id}, {"_id": 0})
    if not session_data:
        raise HTTPException(status_code=404, detail="Chat session not found")

    history = _build_chat_history(session_data)

    try:
        reply = await gemini_service.chat_general(prompt=prompt, history=history)
    except Exception as e:
        print(f"Error generating chat response: {e}")
        raise HTTPException(status_code=500, detail=f"Chat request failed: {str(e)}")

    reply = reply.strip()
    if not reply:
        raise HTTPException(status_code=500, detail="Empty response from chat model")

    return await _persist_exchange_and_get_response(
        collection=collection,
        session_data=session_data,
        prompt=prompt,
        reply=reply,
    )


@router.post("/sessions/{session_id}/ask-stream")
async def ask_in_chat_session_stream(session_id: str, request: ChatPromptRequest):
    """Stream Gemini response chunks while persisting final exchange in MongoDB."""
    prompt = request.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")

    collection = Database.get_collection(CHAT_SESSIONS_COLLECTION)
    session_data = await collection.find_one({"session_id": session_id}, {"_id": 0})
    if not session_data:
        raise HTTPException(status_code=404, detail="Chat session not found")

    history = _build_chat_history(session_data)

    async def event_stream():
        assembled_reply = ""
        try:
            async for token in gemini_service.chat_general_stream(prompt=prompt, history=history):
                assembled_reply += token
                yield f"event: chunk\ndata: {json.dumps({'text': token})}\n\n"

            final_reply = assembled_reply.strip()
            if not final_reply:
                raise Exception("Empty response from chat model")

            response_payload = await _persist_exchange_and_get_response(
                collection=collection,
                session_data=session_data,
                prompt=prompt,
                reply=final_reply,
            )

            yield (
                "event: done\n"
                f"data: {json.dumps(response_payload.model_dump(mode='json'))}\n\n"
            )
        except Exception as e:
            print(f"Error in streamed chat endpoint: {e}")
            yield f"event: error\ndata: {json.dumps({'message': str(e)})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
