import random

from models import (
    InterviewResult,
    Question,
    QuestionResult,
    QuestionType,
    SuggestedTopic,
    SubmitAnswer,
)


def evaluate_interview(
    session_id: str,
    questions: list[Question],
    answers: dict[str, SubmitAnswer],
) -> InterviewResult:
    question_results: list[QuestionResult] = []

    for q in questions:
        ans = answers.get(q.id)
        is_answered = ans is not None and _has_content(ans, q)

        score = 0
        feedback = "No answer provided."

        if is_answered:
            content_length = _content_length(ans, q)
            if content_length > 500:
                score = random.randint(8, 9)
                feedback = "Excellent answer! You demonstrated strong understanding and provided comprehensive details."
            elif content_length > 200:
                score = random.randint(6, 8)
                feedback = "Good answer with solid understanding. Consider adding more depth and examples."
            elif content_length > 50:
                score = random.randint(4, 6)
                feedback = "Adequate answer but could benefit from more detail and specific examples."
            else:
                score = random.randint(2, 4)
                feedback = "Brief answer. Try to elaborate more on the key concepts."

        answer_status = "answered" if is_answered else "skipped" if ans else "unanswered"

        question_results.append(
            QuestionResult(
                question_id=q.id,
                question_number=q.question_number,
                question_text=q.question_text,
                question_type=q.question_type,
                score=score,
                feedback=feedback,
                answer_status=answer_status,
            )
        )

    answered = [r for r in question_results if r.answer_status == "answered"]
    total_score = sum(r.score for r in answered)
    avg_score = total_score / len(answered) if answered else 0

    strengths: list[str] = []
    improvements: list[str] = []

    if avg_score >= 7:
        strengths.append("Strong overall technical knowledge demonstrated")
        strengths.append("Good ability to articulate complex concepts")
    if avg_score >= 5:
        strengths.append("Solid foundational understanding of key topics")

    coding_answered = [r for r in answered if r.question_type == QuestionType.coding]
    tech_answered = [r for r in answered if r.question_type == QuestionType.technical]

    if coding_answered:
        avg_coding = sum(r.score for r in coding_answered) / len(coding_answered)
        if avg_coding >= 7:
            strengths.append("Strong coding and implementation skills")
        else:
            improvements.append("Practice more coding problems to improve implementation speed")

    if tech_answered:
        avg_tech = sum(r.score for r in tech_answered) / len(tech_answered)
        if avg_tech >= 7:
            strengths.append("Excellent conceptual understanding and communication")
        else:
            improvements.append("Work on articulating technical concepts more clearly")

    if avg_score < 5:
        improvements.append("Review fundamental concepts before your next interview")
        improvements.append("Practice with more hands-on exercises")

    skipped = [r for r in question_results if r.answer_status == "skipped"]
    if len(skipped) > 2:
        improvements.append("Try to attempt all questions - partial answers are better than skipping")

    if not strengths:
        strengths.append("Willingness to practice and improve")
    if not improvements:
        improvements.append("Continue practicing to maintain your edge")

    suggested_topics = [
        SuggestedTopic(
            name="System Design Fundamentals",
            reason="Understanding system design is crucial for senior-level interviews",
            resource_url="https://github.com/donnemartin/system-design-primer",
            resource_label="System Design Primer",
        ),
        SuggestedTopic(
            name="Algorithm Practice",
            reason="Regular algorithm practice improves problem-solving speed",
            resource_url="https://leetcode.com",
            resource_label="LeetCode",
        ),
        SuggestedTopic(
            name="Behavioral Interview Prep",
            reason="Communication skills complement technical knowledge",
            resource_url="https://www.amazon.com/Cracking-Coding-Interview-Programming-Questions/dp/0984782850",
            resource_label="Cracking the Coding Interview",
        ),
    ]

    if avg_score >= 8:
        overall = "Outstanding performance! You demonstrated excellent technical knowledge and problem-solving skills. Keep up the great work and consider tackling harder difficulty levels."
    elif avg_score >= 6:
        overall = "Good job! You have a solid foundation. Focus on the areas for improvement and practice regularly to strengthen your weaker topics."
    elif avg_score >= 4:
        overall = "You're on the right track but need more practice. Focus on understanding core concepts deeply and work through more practice problems."
    else:
        overall = "This is a learning opportunity. Review the fundamentals, practice with easier questions, and gradually work your way up to more challenging problems."

    return InterviewResult(
        session_id=session_id,
        total_score=total_score,
        total_questions=len(questions),
        question_results=question_results,
        strengths=strengths,
        areas_for_improvement=improvements,
        suggested_topics=suggested_topics,
        overall_feedback=overall,
    )


def _has_content(ans: SubmitAnswer, q: Question) -> bool:
    if q.question_type == QuestionType.coding:
        return bool(ans.code_answer and ans.code_answer.strip())
    return bool((ans.text_answer and ans.text_answer.strip()) or ans.audio_base64)


def _content_length(ans: SubmitAnswer, q: Question) -> int:
    if q.question_type == QuestionType.coding:
        return len(ans.code_answer or "")
    return len(ans.text_answer or "") + (200 if ans.audio_base64 else 0)
