"""
OCR service using Tesseract (primary) with graceful fallback.
PaddleOCR can be added as a secondary option if installed.
"""
import io
import logging
from typing import Optional
from PIL import Image

logger = logging.getLogger(__name__)


def _try_tesseract(image: Image.Image) -> Optional[str]:
    try:
        import pytesseract
        text = pytesseract.image_to_string(image, config="--oem 3 --psm 6")
        return text.strip()
    except Exception as e:
        logger.warning(f"Tesseract OCR failed: {e}")
        return None


def _try_paddle(image: Image.Image) -> Optional[str]:
    try:
        from paddleocr import PaddleOCR
        ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
        result = ocr.ocr(image, cls=True)
        if not result or not result[0]:
            return None
        lines = [line[1][0] for block in result for line in block]
        return "\n".join(lines)
    except Exception as e:
        logger.warning(f"PaddleOCR failed: {e}")
        return None


def extract_text_from_image(image: Image.Image) -> str:
    """Try Tesseract first, then PaddleOCR, return empty string if both fail."""
    text = _try_tesseract(image)
    if text:
        return text

    logger.info("Falling back to PaddleOCR...")
    text = _try_paddle(image)
    if text:
        return text

    return ""


def is_image_based_page(page_text: str, min_chars: int = 50) -> bool:
    """Return True if a PDF page is likely scanned (very little selectable text)."""
    cleaned = page_text.strip()
    return len(cleaned) < min_chars
