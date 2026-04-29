from google import genai
from config import settings
from models import ProfileType, DifficultyLevel, Question, QuestionType, AnswerMode, EvaluationResult, TopicSuggestion
from typing import AsyncIterator, List
import json
import re
import uuid

class GeminiService:
    def __init__(self, api_key: str | None = None, model_name: str = "gemini-2.5-flash"):
        self.client = genai.Client(api_key=api_key or settings.GEMINI_API_KEY)
        self.model_name = model_name

    def _generate_text(self, prompt: str) -> str:
        response = self.client.models.generate_content(
            model=self.model_name,
            contents=prompt,
        )
        return (response.text or "").strip()

    def _build_chat_prompt(self, prompt: str, history: List[dict] | None = None) -> str:
        compact_history = []
        for item in (history or [])[-12:]:
            if not isinstance(item, dict):
                continue
            role = item.get("role")
            content = item.get("content")
            if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
                compact_history.append({"role": role, "content": content.strip()})

        history_text = "\n".join(
            [f'{item["role"]}: {item["content"]}' for item in compact_history]
        )

        system_prompt = """You are a friendly interview-prep assistant.
- Answer general knowledge and learning questions clearly.
- Keep responses practical, factual, and concise.
- If the user asks unrelated harmful content, refuse briefly and redirect safely.
- Prefer plain text.
"""
        return (
            f"{system_prompt}\n\nConversation so far:\n{history_text}\n\n"
            f"User question:\n{prompt}\n\nAssistant answer:"
        )

    async def chat_general(self, prompt: str, history: List[dict] | None = None) -> str:
        """General knowledge chatbot response using Gemini."""
        combined_prompt = self._build_chat_prompt(prompt, history)
        return self._generate_text(combined_prompt)

    async def chat_general_stream(
        self, prompt: str, history: List[dict] | None = None
    ) -> AsyncIterator[str]:
        """Stream chatbot response token chunks for general knowledge prompts."""
        combined_prompt = self._build_chat_prompt(prompt, history)
        stream = await self.client.aio.models.generate_content_stream(
            model=self.model_name,
            contents=combined_prompt,
        )
        async for chunk in stream:
            text = chunk.text or ""
            if text:
                yield text
    
    async def generate_interview_questions(
        self, 
        profile: ProfileType | str, 
        difficulty: DifficultyLevel | str,
        num_questions: int = 10
    ) -> List[Question]:
        """Generate interview questions based on profile and difficulty"""
        
        # Handle both enum and string inputs
        if isinstance(profile, str):
            profile_value = profile
        else:
            profile_value = profile.value
            
        if isinstance(difficulty, str):
            difficulty_value = difficulty
        else:
            difficulty_value = difficulty.value
        
        profile_descriptions = {
            "data_science": "Data Science (machine learning, statistics, data analysis, Python, pandas, numpy, scikit-learn)",
            "genai": "Generative AI (LLMs, prompt engineering, RAG, embeddings, transformers, fine-tuning)",
            "software_dev": "Software Development (algorithms, data structures, system design, OOP, design patterns)",
            "web_dev": "Web Development (HTML, CSS, JavaScript, React, Node.js, REST APIs, databases)",
            "cybersecurity": "Cybersecurity (network security, cryptography, penetration testing, security protocols, vulnerability assessment)"
        }
        
        prompt = f"""You are an expert technical interviewer. Generate exactly {num_questions} interview questions for a {profile_value} interview at {difficulty_value} difficulty level.

Profile: {profile_descriptions.get(profile_value, profile_value)}

Requirements:
- Generate EXACTLY {num_questions} questions
- Mix of technical concept questions and coding/practical questions
- For technical questions: test understanding, concepts, best practices
- For coding questions: include specific programming tasks
- Difficulty: {difficulty_value}
  - easy: Basic concepts, simple coding tasks
  - medium: Intermediate concepts, moderate complexity coding
  - hard: Advanced concepts, complex problem-solving

Return ONLY a JSON array with this exact format (no markdown, no extra text):
[
  {{
    "id": "uuid-string",
    "question_number": 1,
    "question_text": "Explain the bias-variance tradeoff in machine learning",
    "question_type": "technical",
    "expected_answer_mode": "text",
    "is_coding_question": false,
    "expected_topics": ["bias", "variance", "model complexity"],
    "difficulty": "{difficulty_value}"
  }},
  {{
    "id": "uuid-string",
    "question_number": 2,
    "question_text": "Write a Python function to implement binary search on a sorted array",
    "question_type": "coding",
    "expected_answer_mode": "text",
    "is_coding_question": true,
    "coding_language": "python",
    "expected_topics": ["binary search", "arrays", "complexity"],
    "difficulty": "{difficulty_value}"
  }}
]

Generate the questions now:"""

        try:
            response_text = self._generate_text(prompt)
            
            # Clean up response - remove markdown code blocks if present
            response_text = re.sub(r'^```json\s*', '', response_text)
            response_text = re.sub(r'\s*```$', '', response_text)
            response_text = response_text.strip()
            
            questions_data = json.loads(response_text)
            
            # Add UUIDs if not present
            for q_data in questions_data:
                if "id" not in q_data:
                    q_data["id"] = str(uuid.uuid4())
            
            return [Question(**q_data) for q_data in questions_data[:num_questions]]
            
        except Exception as e:
            print(f"Error generating questions: {e}")
            # Fallback to default questions
            return self._get_fallback_questions(profile_value, difficulty_value, num_questions)
    
    async def evaluate_answer(
        self,
        question: str,
        answer: str,
        expected_topics: List[str],
        difficulty: str,
        profile: str = None
    ) -> dict:
        """Evaluate a single answer"""
        
        prompt = f"""You are an expert technical interviewer. Evaluate this answer.

Question: {question}
Expected Topics: {', '.join(expected_topics)}
Difficulty Level: {difficulty}
Profile: {profile or 'General'}

Candidate's Answer:
{answer}

Provide evaluation with:
1. Score out of 10
2. Detailed feedback
3. What was good
4. What could be improved

Return ONLY a JSON object (no markdown):
{{
  "score": 7.5,
  "feedback": "Good explanation but missed some key points...",
  "strengths": ["Clear explanation", "Good examples"],
  "improvements": ["Add more depth", "Cover edge cases"]
}}

Evaluate now:"""

        try:
            response_text = self._generate_text(prompt)
            
            # Clean up response
            response_text = re.sub(r'^```json\s*', '', response_text)
            response_text = re.sub(r'\s*```$', '', response_text)
            response_text = response_text.strip()
            
            evaluation = json.loads(response_text)
            return evaluation
            
        except Exception as e:
            print(f"Error evaluating answer: {e}")
            return {
                "score": 5.0,
                "feedback": "Unable to evaluate properly due to technical error.",
                "strengths": [],
                "improvements": ["Please try again"]
            }
    
    async def generate_overall_feedback(
        self,
        profile: str,
        difficulty: str,
        answers: List[dict]
    ) -> dict:
        """Generate overall interview feedback"""
        
        prompt = f"""You are an expert technical interviewer providing final feedback for a {profile} interview at {difficulty} level.

Interview Performance:
{json.dumps(answers, indent=2)}

Provide comprehensive feedback with:
1. Overall strengths (what they did well across all answers)
2. Areas for improvement (patterns of weakness)
3. Suggested topics to study with specific reasons
4. Encouraging overall feedback

Return ONLY a JSON object (no markdown):
{{
  "strengths": ["Strong coding fundamentals", "Clear communication"],
  "areas_for_improvement": ["Time complexity analysis", "Edge case handling"],
  "suggested_topics": [
    {{
      "topic": "Algorithm Optimization",
      "reason": "Multiple answers lacked efficiency considerations",
      "resources": ["LeetCode patterns", "Algorithm design manual"]
    }}
  ],
  "overall_feedback": "Solid performance with room for growth in optimization..."
}}

Generate feedback now:"""

        try:
            response_text = self._generate_text(prompt)
            
            # Clean up response
            response_text = re.sub(r'^```json\s*', '', response_text)
            response_text = re.sub(r'\s*```$', '', response_text)
            response_text = response_text.strip()
            
            feedback = json.loads(response_text)
            return feedback
            
        except Exception as e:
            print(f"Error generating overall feedback: {e}")
            return {
                "strengths": ["Completed the interview"],
                "areas_for_improvement": ["Technical error prevented full evaluation"],
                "suggested_topics": [],
                "overall_feedback": "Please retake for complete evaluation."
            }
    
    async def evaluate_interview(
        self,
        session_id: str,
        profile: ProfileType | str,
        difficulty: DifficultyLevel | str,
        questions: List[Question],
        answers: List[dict]
    ) -> EvaluationResult:
        """Evaluate complete interview with all answers"""
        profile_value = profile if isinstance(profile, str) else profile.value
        difficulty_value = difficulty if isinstance(difficulty, str) else difficulty.value
        
        # Prepare Q&A pairs for evaluation
        qa_pairs = []
        for question in questions:
            answer_data = next(
                (a for a in answers if a["question_number"] == question.question_number),
                None
            )
            
            if answer_data and not answer_data.get("skipped", False):
                qa_pairs.append({
                    "question_number": question.question_number,
                    "question": question.question_text,
                    "question_type": question.question_type.value,
                    "is_coding": question.is_coding_question,
                    "answer": answer_data.get("code_answer") or answer_data.get("answer_text", ""),
                    "skipped": False
                })
            else:
                qa_pairs.append({
                    "question_number": question.question_number,
                    "question": question.question_text,
                    "question_type": question.question_type.value,
                    "is_coding": question.is_coding_question,
                    "answer": "",
                    "skipped": True
                })
        
        prompt = f"""You are an expert technical interviewer evaluating a {profile_value} interview at {difficulty_value} level.

Interview Questions and Answers:
{json.dumps(qa_pairs, indent=2)}

Evaluate this interview and provide:
1. Score for each question (0-10)
2. Overall score out of 10
3. Strengths (what they did well)
4. Weaknesses (areas to improve)
5. Specific topics to study with reasons
6. Overall constructive feedback
7. A concise ideal/relevant answer for each question

Return ONLY a JSON object (no markdown, no extra text):
{{
  "total_score": 7.5,
  "question_scores": [
    {{
      "question_number": 1,
      "score": 8,
      "feedback": "Good understanding of basics, but missed edge cases",
      "recommended_answer": "A strong answer should cover key concepts with one practical example..."
    }}
  ],
  "strengths": ["Strong coding skills", "Clear communication"],
  "weaknesses": ["Needs work on optimization", "Missed edge cases"],
  "suggested_topics": [
    {{
      "topic": "Time Complexity Analysis",
      "reason": "Several answers lacked complexity analysis",
      "resources": ["Big O notation tutorial", "LeetCode complexity problems"]
    }}
  ],
  "overall_feedback": "Solid performance overall. Focus on optimization and edge cases."
}}

Evaluate now:"""

        try:
            response_text = self._generate_text(prompt)
            
            # Clean up response
            response_text = re.sub(r'^```json\s*', '', response_text)
            response_text = re.sub(r'\s*```$', '', response_text)
            response_text = response_text.strip()
            
            eval_data = json.loads(response_text)

            # Normalize model output into our strict response schema.
            raw_scores = eval_data.get("question_scores", [])
            score_by_qnum = {
                item.get("question_number"): item for item in raw_scores if isinstance(item, dict)
            }

            answer_by_qnum = {
                a.get("question_number"): a for a in answers if isinstance(a, dict)
            }

            normalized_scores = []
            for q in questions:
                raw_item = score_by_qnum.get(q.question_number, {})
                answer_item = answer_by_qnum.get(q.question_number, {})
                normalized_scores.append(
                    {
                        "question_number": q.question_number,
                        "question_text": q.question_text,
                        "answer_text": answer_item.get("code_answer")
                        or answer_item.get("answer_text", ""),
                        "score": float(raw_item.get("score", 0.0)),
                        "feedback": raw_item.get("feedback", "No feedback available."),
                        "recommended_answer": raw_item.get(
                            "recommended_answer",
                            "Review this topic and provide a structured answer covering core concepts and a practical example.",
                        ),
                    }
                )

            if "total_score" in eval_data:
                total_score = float(eval_data["total_score"])
            else:
                total_score = (
                    sum(item["score"] for item in normalized_scores) / len(normalized_scores)
                    if normalized_scores
                    else 0.0
                )

            suggested_topics = [
                TopicSuggestion(**topic)
                for topic in eval_data.get("suggested_topics", [])
                if isinstance(topic, dict)
            ]

            evaluation = EvaluationResult(
                session_id=session_id,
                total_score=total_score,
                question_scores=normalized_scores,
                strengths=eval_data.get("strengths", []),
                weaknesses=eval_data.get("weaknesses", eval_data.get("areas_for_improvement", [])),
                suggested_topics=suggested_topics,
                overall_feedback=eval_data.get(
                    "overall_feedback", "Interview completed. Keep practicing."
                ),
            )
            
            return evaluation
            
        except Exception as e:
            print(f"Error evaluating interview: {e}")
            # Fallback evaluation
            return self._get_fallback_evaluation(session_id, questions, answers)
    
    def _get_fallback_questions(
        self, profile: str, difficulty: str, num_questions: int
    ) -> List[dict]:
        """Fallback questions if API fails"""
        return [
            {
                "id": str(uuid.uuid4()),
                "question_number": i+1,
                "question_text": f"Sample {profile} question {i+1} at {difficulty} level",
                "question_type": "technical" if i % 2 == 0 else "coding",
                "expected_answer_mode": "text",
                "is_coding_question": (i % 2 == 1),
                "coding_language": "python" if i % 2 == 1 else None,
                "expected_topics": [],
                "difficulty": difficulty
            }
            for i in range(num_questions)
        ]
    
    def _get_fallback_evaluation(
        self,
        session_id: str,
        questions: List[Question],
        answers: List[dict],
    ) -> EvaluationResult:
        """Fallback evaluation if API fails"""
        answer_by_qnum = {
            a.get("question_number"): a for a in answers if isinstance(a, dict)
        }

        question_scores = []
        for q in questions:
            a = answer_by_qnum.get(q.question_number, {})
            question_scores.append(
                {
                    "question_number": q.question_number,
                    "question_text": q.question_text,
                    "answer_text": a.get("code_answer") or a.get("answer_text", ""),
                    "score": 5.0,
                    "feedback": "Review needed",
                    "recommended_answer": "Provide a clear, structured answer with definitions, key points, and one practical example.",
                }
            )

        return EvaluationResult(
            session_id=session_id,
            total_score=5.0,
            question_scores=question_scores,
            strengths=["Attempted the interview"],
            weaknesses=["Unable to evaluate properly - API error"],
            suggested_topics=[
                TopicSuggestion(
                    topic="Review fundamentals",
                    reason="Complete evaluation unavailable",
                    resources=[]
                )
            ],
            overall_feedback="Please retake the interview for proper evaluation."
        )

gemini_service = GeminiService()
