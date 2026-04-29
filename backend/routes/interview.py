from fastapi import APIRouter, HTTPException
from models import (
    StartInterviewRequest, 
    SubmitInterviewRequest, 
    InterviewSession, 
    ProfileInfo,
    ProfileType,
    DifficultyLevel,
    EvaluationResult,
    InterviewSessionDB
)
from services.database import Database, INTERVIEW_SESSIONS_COLLECTION
from services.gemini_service import gemini_service
from typing import List
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/interview", tags=["Interview"])

@router.get("/profiles", response_model=List[ProfileInfo])
async def get_profiles():
    """Get all available interview profiles"""
    profiles = [
        ProfileInfo(
            id=ProfileType.DATA_SCIENCE,
            name="Data Science",
            description="Machine learning, statistics, data analysis, and Python libraries",
            icon="📊"
        ),
        ProfileInfo(
            id=ProfileType.GENAI,
            name="Generative AI",
            description="LLMs, prompt engineering, RAG, embeddings, and transformers",
            icon="🤖"
        ),
        ProfileInfo(
            id=ProfileType.SOFTWARE_DEV,
            name="Software Development",
            description="Algorithms, data structures, system design, and design patterns",
            icon="💻"
        ),
        ProfileInfo(
            id=ProfileType.WEB_DEV,
            name="Web Development",
            description="Frontend, backend, databases, and modern web frameworks",
            icon="🌐"
        ),
        ProfileInfo(
            id=ProfileType.CYBERSECURITY,
            name="Cybersecurity",
            description="Network security, cryptography, penetration testing, and protocols",
            icon="🔒"
        )
    ]
    return profiles

@router.post("/start", response_model=InterviewSession)
async def start_interview(request: StartInterviewRequest):
    """Start a new interview session"""
    try:
        # Generate session ID
        session_id = str(uuid.uuid4())
        
        # Generate questions using Gemini
        questions = await gemini_service.generate_interview_questions(
            profile=request.profile,
            difficulty=request.difficulty,
            num_questions=request.num_questions,
        )
        
        # Create interview session
        session = InterviewSession(
            session_id=session_id,
            candidate_name=request.candidate_name,
            profile=request.profile,
            difficulty=request.difficulty,
            questions=questions,
            created_at=datetime.utcnow()
        )
        
        # Save to database
        collection = Database.get_collection(INTERVIEW_SESSIONS_COLLECTION)
        session_db = InterviewSessionDB(
            session_id=session_id,
            candidate_name=request.candidate_name,
            profile=request.profile.value,
            difficulty=request.difficulty.value,
            questions=[q.model_dump() for q in questions],
            created_at=session.created_at
        )
        
        await collection.insert_one(session_db.model_dump())
        
        return session
        
    except Exception as e:
        print(f"Error starting interview: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to start interview: {str(e)}")

@router.get("/{session_id}", response_model=InterviewSession)
async def get_interview(session_id: str):
    """Get interview session by ID"""
    try:
        collection = Database.get_collection(INTERVIEW_SESSIONS_COLLECTION)
        session_data = await collection.find_one({"session_id": session_id})
        
        if not session_data:
            raise HTTPException(status_code=404, detail="Interview session not found")
        
        # Convert back to InterviewSession
        from models import Question, QuestionType, AnswerMode
        
        questions = [
            Question(
                id=q.get("id", str(uuid.uuid4())),
                question_number=q["question_number"],
                question_text=q["question_text"],
                question_type=QuestionType(q["question_type"]),
                expected_answer_mode=AnswerMode(q.get("expected_answer_mode", "text")),
                is_coding_question=q.get("is_coding_question", False),
                coding_language=q.get("coding_language")
            )
            for q in session_data["questions"]
        ]
        
        session = InterviewSession(
            session_id=session_data["session_id"],
            candidate_name=session_data.get("candidate_name", "Candidate"),
            profile=ProfileType(session_data["profile"]),
            difficulty=DifficultyLevel(session_data["difficulty"]),
            questions=questions,
            created_at=session_data["created_at"]
        )
        
        return session
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching interview: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch interview: {str(e)}")

@router.post("/submit", response_model=EvaluationResult)
async def submit_interview(request: SubmitInterviewRequest):
    """Submit interview answers for evaluation"""
    try:
        # Get interview session
        collection = Database.get_collection(INTERVIEW_SESSIONS_COLLECTION)
        session_data = await collection.find_one({"session_id": request.session_id})
        
        if not session_data:
            raise HTTPException(status_code=404, detail="Interview session not found")
        
        # Check if already submitted
        if session_data.get("submitted_at"):
            raise HTTPException(status_code=400, detail="Interview already submitted")
        
        # Convert questions back to Question objects
        from models import Question, QuestionType, AnswerMode
        
        questions = [
            Question(
                id=q.get("id", str(uuid.uuid4())),
                question_number=q["question_number"],
                question_text=q["question_text"],
                question_type=QuestionType(q["question_type"]),
                expected_answer_mode=AnswerMode(q.get("expected_answer_mode", "text")),
                is_coding_question=q.get("is_coding_question", False),
                coding_language=q.get("coding_language")
            )
            for q in session_data["questions"]
        ]
        
        # Evaluate using Gemini
        evaluation = await gemini_service.evaluate_interview(
            session_id=request.session_id,
            profile=ProfileType(session_data["profile"]),
            difficulty=session_data["difficulty"],
            questions=questions,
            answers=[answer.model_dump() for answer in request.answers]
        )
        
        # Update session with answers and evaluation
        await collection.update_one(
            {"session_id": request.session_id},
            {
                "$set": {
                    "answers": [answer.model_dump() for answer in request.answers],
                    "evaluation": evaluation.model_dump(),
                    "submitted_at": datetime.utcnow()
                }
            }
        )
        
        return evaluation
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error submitting interview: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to submit interview: {str(e)}")

@router.get("/evaluation/{session_id}", response_model=EvaluationResult)
async def get_evaluation(session_id: str):
    """Get evaluation results for a submitted interview"""
    try:
        collection = Database.get_collection(INTERVIEW_SESSIONS_COLLECTION)
        session_data = await collection.find_one({"session_id": session_id})
        
        if not session_data:
            raise HTTPException(status_code=404, detail="Interview session not found")
        
        if not session_data.get("evaluation"):
            raise HTTPException(status_code=400, detail="Interview not yet evaluated")
        
        # Convert evaluation data back to EvaluationResult
        from models import TopicSuggestion
        
        eval_data = session_data["evaluation"]
        suggested_topics = [
            TopicSuggestion(**topic) for topic in eval_data.get("suggested_topics", [])
        ]
        
        evaluation = EvaluationResult(
            session_id=eval_data["session_id"],
            total_score=eval_data["total_score"],
            question_scores=eval_data["question_scores"],
            strengths=eval_data["strengths"],
            weaknesses=eval_data["weaknesses"],
            suggested_topics=suggested_topics,
            overall_feedback=eval_data["overall_feedback"]
        )
        
        return evaluation
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching evaluation: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch evaluation: {str(e)}")
