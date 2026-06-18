import asyncio
import logging
import os
import uuid
from pathlib import Path
from typing import List

import aiofiles
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.config import settings
from ..core.database import get_db
from ..models.document import Document, DocumentChunk, DocumentStatus
from ..models.user import User
from ..schemas.document import DocumentOut, DocumentList
from ..services import pdf_processor, vector_store, quiz_generator
from .deps import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_TYPES = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}


async def _process_document(doc_id: uuid.UUID, file_path: str, file_type: str, db_url: str):
    """
    Background task: extract text → build FAISS index → generate study materials.
    Uses its own DB session to avoid event loop issues.
    """
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

    engine = create_async_engine(db_url)
    SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with SessionLocal() as db:
        try:
            result = await db.execute(select(Document).where(Document.id == doc_id))
            doc = result.scalar_one_or_none()
            if not doc:
                return

            # ── Step 1: Extract text ──────────────────────────────────────────
            doc.status = DocumentStatus.PROCESSING
            doc.status_message = "Extracting text from document..."
            doc.processing_progress = 10.0
            await db.commit()

            pages, is_scanned = await asyncio.get_event_loop().run_in_executor(
                None, pdf_processor.extract_pages, file_path, file_type
            )

            doc.page_count = len(pages)
            doc.word_count = pdf_processor.count_words(pages)
            doc.is_scanned = is_scanned
            doc.ocr_enabled = is_scanned
            doc.processing_progress = 35.0

            if is_scanned:
                doc.status = DocumentStatus.OCR_PROCESSING
                doc.status_message = "Scanned PDF detected — OCR processing enabled."
            else:
                doc.status = DocumentStatus.EXTRACTING
                doc.status_message = "Extracting knowledge from document..."

            await db.commit()

            # ── Step 2: Chunk and store ───────────────────────────────────────
            chunks = pdf_processor.chunk_pages(pages)
            db_chunks = []
            for i, chunk in enumerate(chunks):
                db_chunk = DocumentChunk(
                    document_id=doc.id,
                    content=chunk.content,
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    section_title=chunk.section_title,
                    embedding_index=i,
                )
                db.add(db_chunk)
                db_chunks.append(db_chunk)

            doc.processing_progress = 55.0
            await db.commit()

            # ── Step 3: Build FAISS embeddings ────────────────────────────────
            doc.status = DocumentStatus.EMBEDDING
            doc.status_message = "Building semantic search index..."
            await db.commit()

            chunk_texts = [c.content for c in chunks]
            await asyncio.get_event_loop().run_in_executor(
                None, vector_store.build_index, str(doc.id), chunk_texts
            )

            doc.processing_progress = 75.0
            await db.commit()

            # ── Step 4: Generate study materials ──────────────────────────────
            doc.status_message = "Generating AI study materials..."
            await db.commit()

            full_text = "\n\n".join(p.text for p in pages)
            materials = await asyncio.get_event_loop().run_in_executor(
                None, quiz_generator.generate_study_materials, full_text
            )

            doc.summary = materials.get("summary", "")
            doc.key_concepts = materials.get("key_concepts", [])
            doc.topics = materials.get("topics", [])
            doc.formula_sheet = materials.get("formula_sheet", "")
            doc.study_guide = materials.get("study_guide", "")
            doc.processing_progress = 100.0
            doc.status = DocumentStatus.READY
            doc.status_message = "Document is ready."
            await db.commit()

        except Exception as e:
            logger.exception(f"Document processing failed for {doc_id}: {e}")
            result = await db.execute(select(Document).where(Document.id == doc_id))
            doc = result.scalar_one_or_none()
            if doc:
                doc.status = DocumentStatus.FAILED
                doc.status_message = f"Processing failed: {str(e)[:200]}"
                await db.commit()
        finally:
            await engine.dispose()


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Validate file type
    content_type = file.content_type or ""
    file_type = ALLOWED_TYPES.get(content_type)
    if not file_type:
        # Try by extension
        ext = Path(file.filename or "").suffix.lower()
        if ext == ".pdf":
            file_type = "pdf"
        elif ext == ".docx":
            file_type = "docx"
        else:
            raise HTTPException(
                status_code=415,
                detail="Unsupported file type. Upload PDF or DOCX.",
            )

    # Validate file size
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > settings.MAX_FILE_SIZE_MB:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Maximum size is {settings.MAX_FILE_SIZE_MB} MB.",
        )

    # Save file to disk
    doc_id = uuid.uuid4()
    upload_path = Path(settings.UPLOAD_DIR) / str(current_user.id)
    upload_path.mkdir(parents=True, exist_ok=True)
    file_name = f"{doc_id}.{file_type}"
    file_path = upload_path / file_name

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    # Create DB record
    doc = Document(
        id=doc_id,
        owner_id=current_user.id,
        title=Path(file.filename or "Untitled").stem,
        filename=file.filename or file_name,
        file_path=str(file_path),
        file_size=len(content),
        file_type=file_type,
        status=DocumentStatus.UPLOADING,
        status_message="File uploaded. Starting processing...",
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    # Kick off background processing
    asyncio.create_task(
        _process_document(doc_id, str(file_path), file_type, settings.DATABASE_URL)
    )

    return doc


@router.get("/", response_model=DocumentList)
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document)
        .where(Document.owner_id == current_user.id)
        .order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()
    return {"documents": docs, "total": len(docs)}


@router.get("/{doc_id}", response_model=DocumentOut)
async def get_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.owner_id == current_user.id)
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.owner_id == current_user.id)
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Remove file and FAISS index
    try:
        if os.path.exists(doc.file_path):
            os.remove(doc.file_path)
        vector_store.delete_index(str(doc_id))
    except Exception as e:
        logger.warning(f"Could not clean up files for {doc_id}: {e}")

    await db.delete(doc)
    await db.commit()
