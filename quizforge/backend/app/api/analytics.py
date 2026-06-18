import uuid
from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.database import get_db
from ..models.quiz import QuizAttempt, Quiz, Question
from ..models.analytics import Achievement, RevisionSchedule
from ..models.user import User
from .deps import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/dashboard")
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Overall attempts
    result = await db.execute(
        select(QuizAttempt).where(QuizAttempt.user_id == current_user.id)
    )
    attempts = result.scalars().all()

    total_attempts = len(attempts)
    avg_score = sum(a.score for a in attempts) / total_attempts if attempts else 0
    total_time_minutes = sum((a.time_taken_seconds or 0) for a in attempts) // 60
    total_correct = sum(a.correct_answers for a in attempts)
    total_questions_answered = sum(a.total_questions for a in attempts)

    # Last 7 days performance
    week_ago = datetime.utcnow() - timedelta(days=7)
    weekly = [a for a in attempts if a.started_at >= week_ago]
    weekly_scores = [{"date": a.started_at.strftime("%Y-%m-%d"), "score": a.score} for a in weekly]

    # Quiz history (last 10)
    result = await db.execute(
        select(QuizAttempt, Quiz)
        .join(Quiz, QuizAttempt.quiz_id == Quiz.id)
        .where(QuizAttempt.user_id == current_user.id)
        .order_by(QuizAttempt.started_at.desc())
        .limit(10)
    )
    history = [
        {
            "attempt_id": str(row.QuizAttempt.id),
            "quiz_title": row.Quiz.title,
            "score": row.QuizAttempt.score,
            "correct": row.QuizAttempt.correct_answers,
            "total": row.QuizAttempt.total_questions,
            "date": row.QuizAttempt.started_at.isoformat(),
            "difficulty": row.Quiz.difficulty.value,
        }
        for row in result
    ]

    # Due for revision
    result = await db.execute(
        select(func.count()).where(
            RevisionSchedule.user_id == current_user.id,
            RevisionSchedule.due_date <= datetime.utcnow(),
        )
    )
    due_for_revision = result.scalar() or 0

    # Achievements
    result = await db.execute(
        select(Achievement).where(Achievement.user_id == current_user.id)
    )
    achievements = result.scalars().all()

    return {
        "user": {
            "username": current_user.username,
            "xp_points": current_user.xp_points,
            "level": current_user.level,
            "streak_days": current_user.streak_days,
        },
        "overview": {
            "total_attempts": total_attempts,
            "avg_score": round(avg_score, 1),
            "total_time_minutes": total_time_minutes,
            "total_correct": total_correct,
            "total_questions_answered": total_questions_answered,
            "accuracy": round(total_correct / total_questions_answered * 100, 1) if total_questions_answered > 0 else 0,
            "due_for_revision": due_for_revision,
        },
        "weekly_scores": weekly_scores,
        "history": history,
        "achievements": [
            {
                "name": a.name,
                "description": a.description,
                "icon": a.icon,
                "earned_at": a.earned_at.isoformat(),
            }
            for a in achievements
        ],
    }


@router.get("/revision-queue")
async def get_revision_queue(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Questions due for spaced repetition review."""
    result = await db.execute(
        select(RevisionSchedule, Question)
        .join(Question, RevisionSchedule.question_id == Question.id)
        .where(
            RevisionSchedule.user_id == current_user.id,
            RevisionSchedule.due_date <= datetime.utcnow(),
        )
        .limit(20)
    )
    rows = result.all()

    return [
        {
            "schedule_id": str(row.RevisionSchedule.id),
            "question_id": str(row.Question.id),
            "question_text": row.Question.question_text,
            "question_type": row.Question.question_type.value,
            "options": row.Question.options,
            "correct_answer": row.Question.correct_answer,
            "explanation": row.Question.explanation,
            "source_page": row.Question.source_page,
            "times_incorrect": row.RevisionSchedule.times_incorrect,
            "due_date": row.RevisionSchedule.due_date.isoformat(),
        }
        for row in rows
    ]
