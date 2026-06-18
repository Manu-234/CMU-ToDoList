import asyncio
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.database import get_db
from ..models.document import Document, DocumentStatus
from ..models.user import User
from ..schemas.quiz import TutorMessage, TutorResponse
from ..services import vector_store, quiz_generator
from .deps import get_current_user

router = APIRouter(prefix="/tutor", tags=["AI Tutor"])

# In-memory conversation history per user session (resets on restart)
# In production, persist this to Redis or DB
_conversation_store: dict[str, list] = {}


@router.post("/chat", response_model=TutorResponse)
async def chat(
    data: TutorMessage,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session_key = str(current_user.id)

    # Retrieve relevant document chunks via semantic search
    context_chunks = []
    if data.document_id:
        result = await db.execute(
            select(Document).where(
                Document.id == data.document_id,
                Document.owner_id == current_user.id,
            )
        )
        doc = result.scalar_one_or_none()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        if doc.status != DocumentStatus.READY:
            raise HTTPException(status_code=400, detail="Document is still processing")

        search_results = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: vector_store.search(str(data.document_id), data.message, top_k=5),
        )
        context_chunks = [chunk for chunk, _ in search_results]

    history = _conversation_store.get(session_key, [])

    response_text = await asyncio.get_event_loop().run_in_executor(
        None,
        lambda: quiz_generator.tutor_chat(data.message, context_chunks, history),
    )

    # Update conversation history
    history.append({"role": "user", "content": data.message})
    history.append({"role": "assistant", "content": response_text})
    _conversation_store[session_key] = history[-12:]  # keep last 6 exchanges

    sources = []
    if context_chunks:
        sources = [{"excerpt": c[:200] + "..."} for c in context_chunks[:3]]

    return TutorResponse(response=response_text, sources=sources)


@router.delete("/chat/history")
async def clear_history(current_user: User = Depends(get_current_user)):
    """Clear conversation history for the current user."""
    _conversation_store.pop(str(current_user.id), None)
    return {"message": "Conversation history cleared"}
