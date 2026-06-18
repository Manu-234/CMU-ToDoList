"""
FAISS vector store for semantic search over document chunks.
Each document gets its own FAISS index stored on disk.
"""
import json
import logging
import os
from pathlib import Path
from typing import List, Tuple

import numpy as np
from openai import OpenAI

from ..core.config import settings

logger = logging.getLogger(__name__)

_openai_client = OpenAI(api_key=settings.OPENAI_API_KEY)


def _get_index_dir(document_id: str) -> Path:
    path = Path(settings.FAISS_INDEX_DIR) / document_id
    path.mkdir(parents=True, exist_ok=True)
    return path


def _embed(texts: List[str]) -> np.ndarray:
    """Embed a list of strings using the configured OpenAI embedding model."""
    response = _openai_client.embeddings.create(
        model=settings.EMBEDDING_MODEL,
        input=texts,
    )
    vectors = [item.embedding for item in response.data]
    return np.array(vectors, dtype=np.float32)


def build_index(document_id: str, chunks: List[str]) -> None:
    """
    Build and persist a FAISS index for the given document chunks.
    Also saves the chunk texts for retrieval.
    """
    import faiss

    if not chunks:
        return

    index_dir = _get_index_dir(document_id)
    vectors = _embed(chunks)

    dimension = vectors.shape[1]
    index = faiss.IndexFlatL2(dimension)
    index.add(vectors)

    faiss.write_index(index, str(index_dir / "index.faiss"))
    with open(index_dir / "chunks.json", "w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False)

    logger.info(f"Built FAISS index for document {document_id}: {len(chunks)} chunks")


def search(document_id: str, query: str, top_k: int = 5) -> List[Tuple[str, float]]:
    """
    Semantic search over a document's FAISS index.
    Returns list of (chunk_text, distance) sorted by relevance.
    """
    import faiss

    index_dir = _get_index_dir(document_id)
    index_path = index_dir / "index.faiss"
    chunks_path = index_dir / "chunks.json"

    if not index_path.exists() or not chunks_path.exists():
        logger.warning(f"No FAISS index found for document {document_id}")
        return []

    index = faiss.read_index(str(index_path))
    with open(chunks_path, "r", encoding="utf-8") as f:
        chunks = json.load(f)

    query_vector = _embed([query])
    distances, indices = index.search(query_vector, min(top_k, len(chunks)))

    results = []
    for dist, idx in zip(distances[0], indices[0]):
        if idx >= 0 and idx < len(chunks):
            results.append((chunks[idx], float(dist)))

    return results


def delete_index(document_id: str) -> None:
    """Remove the FAISS index and chunk data for a document."""
    import shutil

    index_dir = _get_index_dir(document_id)
    if index_dir.exists():
        shutil.rmtree(index_dir)
        logger.info(f"Deleted FAISS index for document {document_id}")
