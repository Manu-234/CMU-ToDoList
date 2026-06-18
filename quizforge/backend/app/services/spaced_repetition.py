"""
SM-2 spaced repetition algorithm implementation.
Reference: https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method
"""
from datetime import datetime, timedelta
from dataclasses import dataclass
from typing import Optional


@dataclass
class SM2State:
    repetition: int = 0
    easiness_factor: float = 2.5
    interval_days: int = 1
    due_date: datetime = None

    def __post_init__(self):
        if self.due_date is None:
            self.due_date = datetime.utcnow()


def update_sm2(state: SM2State, quality: int) -> SM2State:
    """
    Update SM-2 state based on answer quality.

    quality: 0–5
      0 = complete blackout
      1 = incorrect, correct answer remembered on seeing
      2 = incorrect, easy to recall after hint
      3 = correct with significant difficulty
      4 = correct after hesitation
      5 = perfect response
    """
    quality = max(0, min(5, quality))

    if quality >= 3:
        if state.repetition == 0:
            interval = 1
        elif state.repetition == 1:
            interval = 6
        else:
            interval = round(state.interval_days * state.easiness_factor)

        new_ef = state.easiness_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        new_ef = max(1.3, new_ef)

        return SM2State(
            repetition=state.repetition + 1,
            easiness_factor=new_ef,
            interval_days=interval,
            due_date=datetime.utcnow() + timedelta(days=interval),
        )
    else:
        # Reset on failure — review tomorrow
        return SM2State(
            repetition=0,
            easiness_factor=max(1.3, state.easiness_factor - 0.2),
            interval_days=1,
            due_date=datetime.utcnow() + timedelta(days=1),
        )


def answer_quality_from_correctness(is_correct: bool, time_taken_seconds: Optional[int] = None) -> int:
    """Convert a simple correct/incorrect result to an SM-2 quality rating."""
    if not is_correct:
        return 1

    if time_taken_seconds is None:
        return 4

    # Reward fast correct answers with quality 5
    if time_taken_seconds < 10:
        return 5
    elif time_taken_seconds < 30:
        return 4
    else:
        return 3


def xp_for_performance(correct: int, total: int, difficulty: str) -> int:
    """Calculate XP earned from a quiz attempt."""
    base_xp = correct * 10
    difficulty_multiplier = {"easy": 1.0, "medium": 1.5, "hard": 2.0, "expert": 3.0}
    multiplier = difficulty_multiplier.get(difficulty, 1.0)
    bonus = 50 if correct == total else 0  # Perfect score bonus
    return int(base_xp * multiplier) + bonus


def level_from_xp(xp: int) -> int:
    """Calculate level from total XP. Level = floor(sqrt(xp / 100)) + 1"""
    import math
    return max(1, int(math.sqrt(xp / 100)) + 1)
