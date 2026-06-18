from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid
from ..models.document import DocumentStatus


class DocumentOut(BaseModel):
    id: uuid.UUID
    title: str
    filename: str
    file_size: Optional[int]
    file_type: Optional[str]
    page_count: int
    word_count: int
    is_scanned: bool
    ocr_enabled: bool
    status: DocumentStatus
    status_message: Optional[str]
    processing_progress: float
    topics: List[str]
    key_concepts: List[str]
    summary: Optional[str]
    study_guide: Optional[str]
    formula_sheet: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentList(BaseModel):
    documents: List[DocumentOut]
    total: int
