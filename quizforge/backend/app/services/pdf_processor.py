"""
PDF processing pipeline:
  1. Extract text (PyMuPDF + pdfplumber fallback)
  2. Detect scanned pages → run OCR if needed
  3. Split into overlapping chunks
  4. Return structured page/chunk data
"""
import io
import logging
import re
from pathlib import Path
from typing import List, Optional, Tuple
from dataclasses import dataclass

from PIL import Image

from .ocr_service import extract_text_from_image, is_image_based_page

logger = logging.getLogger(__name__)

CHUNK_SIZE = 600       # target words per chunk
CHUNK_OVERLAP = 80     # overlap words between chunks


@dataclass
class PageData:
    page_number: int
    text: str
    section_title: Optional[str]
    used_ocr: bool


@dataclass
class ChunkData:
    content: str
    chunk_index: int
    page_number: int
    section_title: Optional[str]


def _extract_section_title(text: str) -> Optional[str]:
    """Heuristically extract the first heading-like line from a block of text."""
    lines = text.strip().splitlines()
    for line in lines[:6]:
        stripped = line.strip()
        if 2 < len(stripped) < 120 and stripped[0].isupper():
            return stripped
    return None


# ── PyMuPDF extraction ──────────────────────────────────────────────────────

def _extract_with_pymupdf(file_path: str) -> Tuple[List[PageData], int]:
    import fitz  # PyMuPDF

    doc = fitz.open(file_path)
    pages: List[PageData] = []
    scanned_count = 0

    for page_num, page in enumerate(doc, start=1):
        text = page.get_text("text")
        used_ocr = False

        if is_image_based_page(text):
            scanned_count += 1
            # Render page to image and run OCR
            pix = page.get_pixmap(dpi=200)
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            text = extract_text_from_image(img)
            used_ocr = True

        section_title = _extract_section_title(text)
        pages.append(PageData(
            page_number=page_num,
            text=text,
            section_title=section_title,
            used_ocr=used_ocr,
        ))

    doc.close()
    return pages, scanned_count


def _extract_with_pdfplumber(file_path: str) -> Tuple[List[PageData], int]:
    import pdfplumber

    pages: List[PageData] = []
    scanned_count = 0

    with pdfplumber.open(file_path) as pdf:
        for page_num, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            used_ocr = False

            if is_image_based_page(text):
                scanned_count += 1
                pil_img = page.to_image(resolution=200).original
                text = extract_text_from_image(pil_img)
                used_ocr = True

            section_title = _extract_section_title(text)
            pages.append(PageData(
                page_number=page_num,
                text=text,
                section_title=section_title,
                used_ocr=used_ocr,
            ))

    return pages, scanned_count


# ── DOCX extraction ──────────────────────────────────────────────────────────

def _extract_docx(file_path: str) -> Tuple[List[PageData], int]:
    from docx import Document as DocxDocument

    doc = DocxDocument(file_path)
    combined = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    # Treat as a single "page" for chunking purposes
    return [PageData(page_number=1, text=combined, section_title=None, used_ocr=False)], 0


# ── Public interface ─────────────────────────────────────────────────────────

def extract_pages(file_path: str, file_type: str = "pdf") -> Tuple[List[PageData], bool]:
    """
    Extract text from a document file.
    Returns (pages, is_scanned).
    """
    if file_type == "docx":
        pages, scanned_count = _extract_docx(file_path)
        return pages, False

    # Try PyMuPDF first, fall back to pdfplumber
    try:
        pages, scanned_count = _extract_with_pymupdf(file_path)
    except Exception as e:
        logger.warning(f"PyMuPDF failed ({e}), trying pdfplumber...")
        try:
            pages, scanned_count = _extract_with_pdfplumber(file_path)
        except Exception as e2:
            logger.error(f"pdfplumber also failed: {e2}")
            raise RuntimeError(f"Could not extract text from PDF: {e2}")

    is_scanned = scanned_count > len(pages) * 0.5  # majority of pages are scanned
    return pages, is_scanned


def chunk_pages(pages: List[PageData]) -> List[ChunkData]:
    """Split extracted pages into overlapping word-level chunks."""
    chunks: List[ChunkData] = []
    chunk_index = 0

    for page in pages:
        words = page.text.split()
        if not words:
            continue

        start = 0
        while start < len(words):
            end = min(start + CHUNK_SIZE, len(words))
            chunk_text = " ".join(words[start:end])
            chunks.append(ChunkData(
                content=chunk_text,
                chunk_index=chunk_index,
                page_number=page.page_number,
                section_title=page.section_title,
            ))
            chunk_index += 1
            if end == len(words):
                break
            start = end - CHUNK_OVERLAP  # overlapping window

    return chunks


def count_words(pages: List[PageData]) -> int:
    return sum(len(p.text.split()) for p in pages)
