import uuid
import enum
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Float, Text, ForeignKey, Enum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from ..core.database import Base


class DifficultyLevel(str, enum.Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"
    EXPERT = "expert"


class QuestionType(str, enum.Enum):
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_BLANK = "fill_blank"
    SHORT_ANSWER = "short_answer"
    MATCH = "match"
    SCENARIO = "scenario"


class QuizMode(str, enum.Enum):
    PRACTICE = "practice"
    EXAM = "exam"
    FLASHCARD = "flashcard"
    RAPID_FIRE = "rapid_fire"
    REVISION = "revision"


class BloomLevel(str, enum.Enum):
    REMEMBER = "remember"
    UNDERSTAND = "understand"
    APPLY = "apply"
    ANALYZE = "analyze"
    EVALUATE = "evaluate"
    CREATE = "create"


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    document_id = Column(UUID(as_uuid=True), ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(500), nullable=False)
    description = Column(Text)
    difficulty = Column(Enum(DifficultyLevel), default=DifficultyLevel.MEDIUM)
    mode = Column(Enum(QuizMode), default=QuizMode.PRACTICE)
    bloom_levels = Column(JSONB, default=list)
    question_types = Column(JSONB, default=list)
    topics_covered = Column(JSONB, default=list)

    question_count = Column(Integer, default=10)
    time_limit_minutes = Column(Integer)   # null = unlimited
    is_adaptive = Column(Boolean, default=False)

    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="quizzes")
    document = relationship("Document", back_populates="quizzes")
    questions = relationship(
        "Question", back_populates="quiz",
        cascade="all, delete-orphan",
        order_by="Question.order_index",
    )
    attempts = relationship("QuizAttempt", back_populates="quiz", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    quiz_id = Column(UUID(as_uuid=True), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)

    order_index = Column(Integer, default=0)
    question_type = Column(Enum(QuestionType), nullable=False)
    bloom_level = Column(Enum(BloomLevel))
    difficulty = Column(Enum(DifficultyLevel), default=DifficultyLevel.MEDIUM)

    question_text = Column(Text, nullable=False)
    options = Column(JSONB)              # MCQ: ["A", "B", "C", "D"]
    correct_answer = Column(Text, nullable=False)
    explanation = Column(Text)

    # Citation
    source_page = Column(Integer)
    source_section = Column(String(500))

    # For match-the-following: [{"left": "...", "right": "..."}]
    match_pairs = Column(JSONB)

    created_at = Column(DateTime, default=datetime.utcnow)

    quiz = relationship("Quiz", back_populates="questions")
    revision_schedules = relationship("RevisionSchedule", back_populates="question")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    quiz_id = Column(UUID(as_uuid=True), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)

    score = Column(Float, default=0.0)             # percentage 0-100
    total_questions = Column(Integer, default=0)
    correct_answers = Column(Integer, default=0)
    time_taken_seconds = Column(Integer)

    # [{question_id, user_answer, correct_answer, is_correct, time_taken_seconds}]
    answers = Column(JSONB, default=list)

    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime)

    user = relationship("User", back_populates="attempts")
    quiz = relationship("Quiz", back_populates="attempts")
