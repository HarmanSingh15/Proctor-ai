from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime
from enum import Enum


class DifficultyLevel(str, Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class ProfileType(str, Enum):
    DATA_SCIENCE = "data_science"
    GENAI = "genai"
    SOFTWARE_DEV = "software_dev"
    WEB_DEV = "web_dev"
    CYBERSECURITY = "cybersecurity"


class QuestionType(str, Enum):
    TECHNICAL = "technical"
    CODING = "coding"
    BEHAVIORAL = "behavioral"
    SYSTEM_DESIGN = "system_design"


class AnswerMode(str, Enum):
    TEXT = "text"
    VOICE = "voice"


# Request Models
class StartInterviewRequest(BaseModel):
    candidate_name: str
    profile: ProfileType
    difficulty: DifficultyLevel
    num_questions: int = Field(default=5, ge=3, le=10)


class Answer(BaseModel):
    question_number: int
    answer_text: str
    answer_mode: AnswerMode = AnswerMode.TEXT
    skipped: bool = False
    code_answer: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class SubmitAnswerRequest(BaseModel):
    answer: str
    answer_mode: AnswerMode = AnswerMode.TEXT


class SubmitInterviewRequest(BaseModel):
    session_id: str
    answers: List[Answer]


class SpeechToTextRequest(BaseModel):
    audio_base64: str  # Base64 encoded audio file


# Response Models
class Question(BaseModel):
    id: str
    question_number: int
    question_text: str
    question_type: QuestionType
    expected_answer_mode: AnswerMode = AnswerMode.TEXT
    is_coding_question: bool = False
    coding_language: Optional[str] = None
    expected_topics: List[str] = []
    difficulty: str = "medium"


class InterviewSession(BaseModel):
    session_id: str
    candidate_name: str
    profile: ProfileType
    difficulty: DifficultyLevel
    questions: List[Question]
    answers: List[Dict[str, Any]] = []
    current_question_index: int = 0
    status: str = "in_progress"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    submitted_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class TopicSuggestion(BaseModel):
    topic: str
    reason: str
    resources: List[str] = []


class Evaluation(BaseModel):
    score: float = Field(ge=0, le=10)
    feedback: str
    strengths: List[str] = []
    improvements: List[str] = []


class QuestionResult(BaseModel):
    question_number: int
    score: float
    feedback: str
    question_text: str = ""
    answer_text: str = ""
    recommended_answer: str = ""


class EvaluationResult(BaseModel):
    session_id: str
    total_score: float  # Out of 10
    question_scores: List[QuestionResult]
    strengths: List[str]
    weaknesses: List[str]
    suggested_topics: List[TopicSuggestion]
    overall_feedback: str


class InterviewResult(BaseModel):
    session_id: str
    candidate_name: str
    profile: ProfileType
    total_score: float
    question_results: List[Dict[str, Any]]
    strengths: List[str]
    areas_for_improvement: List[str]
    overall_feedback: str
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ProfileInfo(BaseModel):
    id: ProfileType
    name: str
    description: str
    icon: str


# Database Models
class InterviewSessionDB(BaseModel):
    session_id: str
    candidate_name: str
    profile: str
    difficulty: str
    questions: List[dict]
    answers: Optional[List[dict]] = None
    evaluation: Optional[dict] = None
    current_question_index: int = 0
    status: str = "in_progress"
    created_at: datetime
    submitted_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
