from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import datetime
import uuid
from ..models.quiz import DifficultyLevel, QuestionType, QuizMode, BloomLevel


class QuizGenerateRequest(BaseModel):
    document_id: uuid.UUID
    title: Optional[str] = None
    num_questions: int = 10
    difficulty: DifficultyLevel = DifficultyLevel.MEDIUM
    mode: QuizMode = QuizMode.PRACTICE
    question_types: List[QuestionType] = [QuestionType.MULTIPLE_CHOICE]
    bloom_levels: Optional[List[BloomLevel]] = None
    topics: Optional[List[str]] = None
    time_limit_minutes: Optional[int] = None
    is_adaptive: bool = False


class QuestionOut(BaseModel):
    id: uuid.UUID
    order_index: int
    question_type: QuestionType
    bloom_level: Optional[BloomLevel]
    difficulty: DifficultyLevel
    question_text: str
    options: Optional[List[str]]
    correct_answer: str
    explanation: Optional[str]
    source_page: Optional[int]
    source_section: Optional[str]
    match_pairs: Optional[List[Any]]

    model_config = {"from_attributes": True}


class QuestionOutWithAnswer(QuestionOut):
    """For practice mode: includes the answer."""
    pass


class QuestionOutExam(BaseModel):
    """For exam mode: hides the answer."""
    id: uuid.UUID
    order_index: int
    question_type: QuestionType
    difficulty: DifficultyLevel
    question_text: str
    options: Optional[List[str]]
    match_pairs: Optional[List[Any]]

    model_config = {"from_attributes": True}


class QuizOut(BaseModel):
    id: uuid.UUID
    title: str
    description: Optional[str]
    difficulty: DifficultyLevel
    mode: QuizMode
    question_count: int
    time_limit_minutes: Optional[int]
    topics_covered: List[str]
    bloom_levels: List[str]
    question_types: List[str]
    is_adaptive: bool
    questions: List[QuestionOut]
    created_at: datetime

    model_config = {"from_attributes": True}


class QuizSummary(BaseModel):
    id: uuid.UUID
    title: str
    difficulty: DifficultyLevel
    mode: QuizMode
    question_count: int
    topics_covered: List[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class AnswerSubmit(BaseModel):
    question_id: uuid.UUID
    answer: str
    time_taken_seconds: Optional[int] = None


class AttemptSubmit(BaseModel):
    quiz_id: uuid.UUID
    answers: List[AnswerSubmit]
    time_taken_seconds: Optional[int] = None


class QuestionFeedback(BaseModel):
    question_id: uuid.UUID
    question_text: str
    user_answer: str
    correct_answer: str
    is_correct: bool
    explanation: Optional[str]
    source_page: Optional[int]
    source_section: Optional[str]


class AttemptResult(BaseModel):
    attempt_id: uuid.UUID
    score: float
    total_questions: int
    correct_answers: int
    time_taken_seconds: Optional[int]
    feedback: List[QuestionFeedback]
    xp_earned: int
    performance_by_topic: Dict[str, float]
    weak_areas: List[str]


class TutorMessage(BaseModel):
    message: str
    document_id: Optional[uuid.UUID] = None


class TutorResponse(BaseModel):
    response: str
    sources: List[Dict[str, Any]] = []


class FlashcardOut(BaseModel):
    id: uuid.UUID
    front: str    # question
    back: str     # answer
    source_page: Optional[int]
    source_section: Optional[str]
