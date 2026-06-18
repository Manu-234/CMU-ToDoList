"""
AI quiz generation service using OpenAI GPT-4o.
Generates diverse question types grounded in source document chunks.
"""
import json
import logging
import random
from typing import List, Optional

from openai import OpenAI

from ..core.config import settings
from ..models.quiz import DifficultyLevel, QuestionType, BloomLevel

logger = logging.getLogger(__name__)

_client = OpenAI(api_key=settings.OPENAI_API_KEY)

# ── Prompt templates ──────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are an expert educational assessment designer specializing in creating high-quality quiz questions. 

Your questions must:
1. Test UNDERSTANDING and APPLICATION, not mere memorization
2. Be grounded strictly in the provided source material
3. Include clear, accurate explanations
4. Cite the exact page number and section when provided
5. Avoid ambiguity and trick wording
6. Have distractors that are plausible but clearly incorrect

Always respond with valid JSON only — no markdown fences, no extra text."""


def _build_question_prompt(
    chunks: List[dict],
    num_questions: int,
    difficulty: DifficultyLevel,
    question_types: List[QuestionType],
    bloom_levels: Optional[List[BloomLevel]],
    topics: Optional[List[str]],
) -> str:
    difficulty_guidance = {
        DifficultyLevel.EASY: "Focus on factual recall and basic comprehension. Questions should be straightforward.",
        DifficultyLevel.MEDIUM: "Test understanding of concepts and ability to apply them. Include some analysis.",
        DifficultyLevel.HARD: "Require deep analysis, synthesis of multiple concepts, and critical evaluation.",
        DifficultyLevel.EXPERT: "Combine multiple concepts across the document. Require reasoning, inference, and evaluation. Include sophisticated distractors.",
    }

    bloom_guidance = {
        BloomLevel.REMEMBER: "recall facts and basic concepts",
        BloomLevel.UNDERSTAND: "explain ideas or concepts in own words",
        BloomLevel.APPLY: "use information in new situations",
        BloomLevel.ANALYZE: "draw connections among ideas",
        BloomLevel.EVALUATE: "justify a decision or course of action",
        BloomLevel.CREATE: "produce new or original work by combining elements",
    }

    qt_formats = {
        QuestionType.MULTIPLE_CHOICE: 'MULTIPLE_CHOICE: question_text, options (4 strings), correct_answer (exact option text)',
        QuestionType.TRUE_FALSE: 'TRUE_FALSE: question_text, correct_answer ("True" or "False")',
        QuestionType.FILL_BLANK: 'FILL_BLANK: question_text (use ___ for blank), correct_answer',
        QuestionType.SHORT_ANSWER: 'SHORT_ANSWER: question_text, correct_answer (1–3 sentences)',
        QuestionType.MATCH: 'MATCH: question_text, match_pairs ([{"left":"...","right":"..."}]×4), correct_answer (JSON of pairs)',
        QuestionType.SCENARIO: 'SCENARIO: question_text (describe scenario), options (4 strings), correct_answer',
    }

    context_sections = []
    for chunk in chunks:
        section = f"[Page {chunk['page']}, Section: {chunk.get('section', 'General')}]\n{chunk['content']}"
        context_sections.append(section)

    context = "\n\n---\n\n".join(context_sections)
    qt_names = [qt.value for qt in question_types]
    bloom_names = [b.value for b in (bloom_levels or [])]

    bloom_section = ""
    if bloom_levels:
        bloom_desc = ", ".join(bloom_guidance.get(b, b.value) for b in bloom_levels)
        bloom_section = f"\nBloom's Taxonomy levels to target: {bloom_desc}"

    topics_section = ""
    if topics:
        topics_section = f"\nPrioritize these topics if present in the material: {', '.join(topics)}"

    format_examples = "\n".join(
        f"  - {qt_formats[qt]}" for qt in question_types if qt in qt_formats
    )

    return f"""Generate exactly {num_questions} quiz questions from the source material below.

Difficulty: {difficulty.value} — {difficulty_guidance[difficulty]}{bloom_section}{topics_section}
Question types to use (distribute evenly): {', '.join(qt_names)}

Format for each type:
{format_examples}

SOURCE MATERIAL:
{context}

Return a JSON array of exactly {num_questions} objects. Each object must have:
{{
  "question_type": "<type>",
  "bloom_level": "<level or null>",
  "difficulty": "{difficulty.value}",
  "question_text": "<text>",
  "options": [<list or null>],
  "correct_answer": "<answer>",
  "explanation": "<why this is correct and why distractors are wrong>",
  "source_page": <int or null>,
  "source_section": "<string or null>",
  "match_pairs": [<list or null>]
}}"""


# ── Core generation function ──────────────────────────────────────────────────

def generate_questions(
    chunks: List[dict],
    num_questions: int = 10,
    difficulty: DifficultyLevel = DifficultyLevel.MEDIUM,
    question_types: Optional[List[QuestionType]] = None,
    bloom_levels: Optional[List[BloomLevel]] = None,
    topics: Optional[List[str]] = None,
) -> List[dict]:
    """
    Generate quiz questions from document chunks using GPT-4o.

    Each chunk dict: {content, page, section (optional)}
    Returns list of raw question dicts matching the Question model fields.
    """
    if question_types is None:
        question_types = [QuestionType.MULTIPLE_CHOICE]

    # Sample chunks intelligently — spread across the document
    if len(chunks) > 12:
        step = len(chunks) // 12
        sampled = chunks[::step][:12]
    else:
        sampled = chunks

    prompt = _build_question_prompt(
        sampled, num_questions, difficulty, question_types, bloom_levels, topics
    )

    try:
        response = _client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.7,
            response_format={"type": "json_object"},
        )
        raw = response.choices[0].message.content

        # The model returns {"questions": [...]} or just [...]
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            questions = parsed
        elif isinstance(parsed, dict):
            questions = parsed.get("questions", list(parsed.values())[0] if parsed else [])
        else:
            questions = []

        return questions[:num_questions]

    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse quiz JSON: {e}")
        return []
    except Exception as e:
        logger.error(f"Quiz generation error: {e}")
        raise


# ── Study material generation ─────────────────────────────────────────────────

def generate_study_materials(full_text: str) -> dict:
    """
    Generate summary, key concepts, formula sheet, and study guide
    from the full document text.
    """
    prompt = f"""Analyze this academic document and produce study materials.

DOCUMENT:
{full_text[:8000]}

Return a JSON object with these keys:
{{
  "summary": "<2–3 paragraph summary of the document>",
  "key_concepts": ["<concept 1>", "<concept 2>", ...],
  "topics": ["<topic 1>", "<topic 2>", ...],
  "formula_sheet": "<all formulas/equations found, in plain text. Empty string if none.>",
  "study_guide": "<structured study guide with headings and bullet points>"
}}"""

    try:
        response = _client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": "You are an expert study guide creator. Respond only with valid JSON."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        logger.error(f"Study materials generation error: {e}")
        return {
            "summary": "",
            "key_concepts": [],
            "topics": [],
            "formula_sheet": "",
            "study_guide": "",
        }


# ── AI Tutor ──────────────────────────────────────────────────────────────────

def tutor_chat(
    user_message: str,
    context_chunks: List[str],
    conversation_history: Optional[List[dict]] = None,
) -> str:
    """Answer a tutoring question using retrieved document context."""
    context = "\n\n---\n\n".join(context_chunks[:5])

    system = f"""You are an expert AI tutor. Answer questions using the provided document context when relevant.
Be clear, pedagogical, and encouraging. Use simple language. Give examples when helpful.
If the answer is not in the context, use your general knowledge but say so clearly.

DOCUMENT CONTEXT:
{context}"""

    messages = [{"role": "system", "content": system}]
    if conversation_history:
        messages.extend(conversation_history[-6:])  # last 3 exchanges
    messages.append({"role": "user", "content": user_message})

    response = _client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=messages,
        temperature=0.5,
        max_tokens=1000,
        stream=False,
    )
    return response.choices[0].message.content
