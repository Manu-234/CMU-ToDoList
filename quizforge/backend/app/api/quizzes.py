import asyncio
import logging
import uuid
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..core.database import get_db
from ..models.document import Document, DocumentChunk, DocumentStatus
from ..models.quiz import Quiz, Question, QuizAttempt, DifficultyLevel, QuestionType, BloomLevel
from ..models.analytics import RevisionSchedule
from ..models.user import User
from ..schemas.quiz import (
    QuizGenerateRequest, QuizOut, QuizSummary,
    AttemptSubmit, AttemptResult, QuestionFeedback, FlashcardOut,
)
from ..services import quiz_generator, vector_store, spaced_repetition
from .deps import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/quizzes", tags=["Quizzes"])


@router.post("/generate", response_model=QuizOut, status_code=status.HTTP_201_CREATED)
async def generate_quiz(
    req: QuizGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Fetch document
    result = await db.execute(
        select(Document).where(
            Document.id == req.document_id,
            Document.owner_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.status != DocumentStatus.READY:
        raise HTTPException(status_code=400, detail=f"Document is not ready (status: {doc.status})")

    # Load chunks
    result = await db.execute(
        select(DocumentChunk)
        .where(DocumentChunk.document_id == req.document_id)
        .order_by(DocumentChunk.chunk_index)
    )
    chunks = result.scalars().all()
    if not chunks:
        raise HTTPException(status_code=400, detail="No content found in document")

    chunk_dicts = [
        {
            "content": c.content,
            "page": c.page_number or 1,
            "section": c.section_title or "General",
        }
        for c in chunks
    ]

    # Generate questions via AI
    bloom = [BloomLevel(b) for b in (req.bloom_levels or [])]
    raw_questions = await asyncio.get_event_loop().run_in_executor(
        None,
        lambda: quiz_generator.generate_questions(
            chunk_dicts,
            num_questions=req.num_questions,
            difficulty=req.difficulty,
            question_types=req.question_types,
            bloom_levels=bloom or None,
            topics=req.topics,
        ),
    )

    if not raw_questions:
        raise HTTPException(status_code=500, detail="AI failed to generate questions. Try again.")

    # Create Quiz record
    quiz = Quiz(
        owner_id=current_user.id,
        document_id=req.document_id,
        title=req.title or f"Quiz: {doc.title}",
        description=f"Auto-generated {req.difficulty.value} quiz from {doc.title}",
        difficulty=req.difficulty,
        mode=req.mode,
        question_count=len(raw_questions),
        time_limit_minutes=req.time_limit_minutes,
        is_adaptive=req.is_adaptive,
        topics_covered=doc.topics or [],
        bloom_levels=[b.value for b in bloom] if bloom else [],
        question_types=[qt.value for qt in req.question_types],
    )
    db.add(quiz)
    await db.flush()

    # Create Question records
    for i, q in enumerate(raw_questions):
        try:
            qt = QuestionType(q.get("question_type", "multiple_choice"))
        except ValueError:
            qt = QuestionType.MULTIPLE_CHOICE

        try:
            bl = BloomLevel(q.get("bloom_level")) if q.get("bloom_level") else None
        except ValueError:
            bl = None

        try:
            diff = DifficultyLevel(q.get("difficulty", req.difficulty.value))
        except ValueError:
            diff = req.difficulty

        question = Question(
            quiz_id=quiz.id,
            order_index=i,
            question_type=qt,
            bloom_level=bl,
            difficulty=diff,
            question_text=q.get("question_text", ""),
            options=q.get("options"),
            correct_answer=q.get("correct_answer", ""),
            explanation=q.get("explanation"),
            source_page=q.get("source_page"),
            source_section=q.get("source_section"),
            match_pairs=q.get("match_pairs"),
        )
        db.add(question)

    await db.commit()

    # Re-fetch with questions loaded
    result = await db.execute(
        select(Quiz)
        .where(Quiz.id == quiz.id)
        .options(selectinload(Quiz.questions))
    )
    return result.scalar_one()


@router.get("/", response_model=List[QuizSummary])
async def list_quizzes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Quiz)
        .where(Quiz.owner_id == current_user.id)
        .order_by(Quiz.created_at.desc())
    )
    return result.scalars().all()


@router.get("/{quiz_id}", response_model=QuizOut)
async def get_quiz(
    quiz_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Quiz)
        .where(Quiz.id == quiz_id, Quiz.owner_id == current_user.id)
        .options(selectinload(Quiz.questions))
    )
    quiz = result.scalar_one_or_none()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return quiz


@router.post("/attempt", response_model=AttemptResult)
async def submit_attempt(
    data: AttemptSubmit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Load quiz + questions
    result = await db.execute(
        select(Quiz)
        .where(Quiz.id == data.quiz_id, Quiz.owner_id == current_user.id)
        .options(selectinload(Quiz.questions))
    )
    quiz = result.scalar_one_or_none()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    question_map = {q.id: q for q in quiz.questions}
    feedback: List[QuestionFeedback] = []
    correct_count = 0
    answers_json = []
    topic_results: dict = {}

    for ans in data.answers:
        question = question_map.get(ans.question_id)
        if not question:
            continue

        is_correct = ans.answer.strip().lower() == question.correct_answer.strip().lower()
        if is_correct:
            correct_count += 1

        # Track per-topic performance
        section = question.source_section or "General"
        if section not in topic_results:
            topic_results[section] = {"correct": 0, "total": 0}
        topic_results[section]["total"] += 1
        if is_correct:
            topic_results[section]["correct"] += 1

        feedback.append(QuestionFeedback(
            question_id=question.id,
            question_text=question.question_text,
            user_answer=ans.answer,
            correct_answer=question.correct_answer,
            is_correct=is_correct,
            explanation=question.explanation,
            source_page=question.source_page,
            source_section=question.source_section,
        ))

        answers_json.append({
            "question_id": str(question.id),
            "user_answer": ans.answer,
            "correct_answer": question.correct_answer,
            "is_correct": is_correct,
            "time_taken_seconds": ans.time_taken_seconds,
        })

        # Update spaced repetition
        existing = await db.execute(
            select(RevisionSchedule).where(
                RevisionSchedule.user_id == current_user.id,
                RevisionSchedule.question_id == question.id,
            )
        )
        rev = existing.scalar_one_or_none()
        quality = spaced_repetition.answer_quality_from_correctness(is_correct, ans.time_taken_seconds)

        if rev:
            sm2 = spaced_repetition.SM2State(
                repetition=rev.repetition,
                easiness_factor=rev.easiness_factor,
                interval_days=rev.interval_days,
                due_date=rev.due_date,
            )
            updated = spaced_repetition.update_sm2(sm2, quality)
            rev.repetition = updated.repetition
            rev.easiness_factor = updated.easiness_factor
            rev.interval_days = updated.interval_days
            rev.due_date = updated.due_date
            rev.last_reviewed = datetime.utcnow()
            if is_correct:
                rev.times_correct += 1
            else:
                rev.times_incorrect += 1
        else:
            db.add(RevisionSchedule(
                user_id=current_user.id,
                question_id=question.id,
                last_reviewed=datetime.utcnow(),
                times_correct=1 if is_correct else 0,
                times_incorrect=0 if is_correct else 1,
            ))

    total = len(data.answers)
    score = (correct_count / total * 100) if total > 0 else 0.0
    xp = spaced_repetition.xp_for_performance(correct_count, total, quiz.difficulty.value)

    # Save attempt
    attempt = QuizAttempt(
        user_id=current_user.id,
        quiz_id=quiz.id,
        score=score,
        total_questions=total,
        correct_answers=correct_count,
        time_taken_seconds=data.time_taken_seconds,
        answers=answers_json,
        completed_at=datetime.utcnow(),
    )
    db.add(attempt)

    # Award XP
    current_user.xp_points += xp
    current_user.level = spaced_repetition.level_from_xp(current_user.xp_points)
    await db.commit()
    await db.refresh(attempt)

    # Performance by topic
    perf_by_topic = {
        k: round(v["correct"] / v["total"] * 100, 1) if v["total"] > 0 else 0.0
        for k, v in topic_results.items()
    }
    weak_areas = [k for k, v in perf_by_topic.items() if v < 60]

    return AttemptResult(
        attempt_id=attempt.id,
        score=score,
        total_questions=total,
        correct_answers=correct_count,
        time_taken_seconds=data.time_taken_seconds,
        feedback=feedback,
        xp_earned=xp,
        performance_by_topic=perf_by_topic,
        weak_areas=weak_areas,
    )


@router.get("/{quiz_id}/flashcards", response_model=List[FlashcardOut])
async def get_flashcards(
    quiz_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Quiz)
        .where(Quiz.id == quiz_id, Quiz.owner_id == current_user.id)
        .options(selectinload(Quiz.questions))
    )
    quiz = result.scalar_one_or_none()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    return [
        FlashcardOut(
            id=q.id,
            front=q.question_text,
            back=q.correct_answer,
            source_page=q.source_page,
            source_section=q.source_section,
        )
        for q in quiz.questions
    ]


@router.delete("/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_quiz(
    quiz_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Quiz).where(Quiz.id == quiz_id, Quiz.owner_id == current_user.id)
    )
    quiz = result.scalar_one_or_none()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    await db.delete(quiz)
    await db.commit()
