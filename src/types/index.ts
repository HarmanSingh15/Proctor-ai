export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'coding' | 'technical';
export type AnswerStatus = 'unanswered' | 'answered' | 'skipped';

export interface InterviewProfile {
  id: string;
  icon: string;
  title: string;
  description: string;
  topics: string[];
}

export interface Question {
  id: string;
  question_number: number;
  question_type: QuestionType;
  question_text: string;
}

export interface Answer {
  question_id: string;
  text_answer?: string;
  code_answer?: string;
  audio_base64?: string;
  status: AnswerStatus;
}

export interface InterviewSession {
  id: string;
  profile: InterviewProfile;
  difficulty: Difficulty;
  questions: Question[];
  answers: Record<string, Answer>;
  started_at: string;
}

export interface QuestionResult {
  question_id: string;
  question_number: number;
  question_text: string;
  question_type: QuestionType;
  score: number;
  feedback: string;
  recommended_answer?: string;
  answer_status: AnswerStatus;
}

export interface InterviewResult {
  session_id: string;
  total_score: number;
  total_questions: number;
  question_results: QuestionResult[];
  strengths: string[];
  areas_for_improvement: string[];
  suggested_topics: SuggestedTopic[];
  overall_feedback: string;
}

export interface SuggestedTopic {
  name: string;
  reason: string;
  resource_url?: string;
  resource_label?: string;
}
