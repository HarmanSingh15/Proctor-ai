import axios from 'axios';
import type { Answer, Difficulty, InterviewResult, Question } from '../types';
import { API_BASE_URL } from './constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

export async function startInterview(
  profileId: string,
  difficulty: Difficulty
): Promise<{ session_id: string; questions: Question[] }> {
  const profileMap: Record<string, string> = {
    'data-science': 'data_science',
    'generative-ai': 'genai',
    'software-development': 'software_dev',
    'web-development': 'web_dev',
    cybersecurity: 'cybersecurity',
  };

  const { data } = await api.post('/interview/start', {
    candidate_name: 'Candidate',
    profile: profileMap[profileId] || profileId,
    difficulty,
    num_questions: 10,
  });
  return data;
}

export async function submitInterview(
  sessionId: string,
  answers: Record<string, Answer>,
  questions: Question[]
): Promise<InterviewResult> {
  const questionNumberById = new Map<string, number>(
    questions.map((q) => [q.id, q.question_number]),
  );

  const formattedAnswers = Object.entries(answers).map(([questionId, ans]) => ({
    question_number: questionNumberById.get(questionId),
    answer_text: ans.text_answer || '',
    answer_mode: ans.audio_base64 ? 'voice' : 'text',
    skipped: ans.status === 'skipped',
    code_answer: ans.code_answer,
  }));

  const { data } = await api.post('/interview/submit', {
    session_id: sessionId,
    answers: formattedAnswers,
  });

  const questionByNumber = new Map<number, Question>(
    questions.map((q) => [q.question_number, q]),
  );

  const questionResults = (data.question_scores || []).map((item: any) => {
    const q = questionByNumber.get(item.question_number);
    return {
      question_id: q?.id || `q-${item.question_number}`,
      question_number: item.question_number,
      question_text: item.question_text || q?.question_text || '',
      question_type: q?.question_type || 'technical',
      score: item.score ?? 0,
      feedback: item.feedback || '',
      recommended_answer: item.recommended_answer || '',
      answer_status: answers[q?.id || '']?.status || 'unanswered',
    };
  });

  const normalized: InterviewResult = {
    session_id: data.session_id,
    total_score: data.total_score,
    total_questions: questionResults.length,
    question_results: questionResults,
    strengths: data.strengths || [],
    areas_for_improvement: data.weaknesses || [],
    suggested_topics: (data.suggested_topics || []).map((t: any) => ({
      name: t.topic || 'Suggested topic',
      reason: t.reason || '',
      resource_label: t.resources?.[0] || undefined,
      resource_url: undefined,
    })),
    overall_feedback: data.overall_feedback || '',
  };

  return normalized;
}

export async function speechToText(audioBase64: string): Promise<string> {
  const { data } = await api.post('/speech-to-text', {
    audio_base64: audioBase64,
  });
  return data.transcribed_text || '';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

export interface ChatSessionSummary {
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message?: string | null;
}

export interface ChatSessionDetail extends ChatSessionSummary {
  messages: ChatMessage[];
}

export interface ChatAskResponse {
  session_id: string;
  reply: string;
  messages: ChatMessage[];
}

export async function createChatSession(title?: string): Promise<ChatSessionSummary> {
  const { data } = await api.post('/chat/sessions', { title });
  return data;
}

export async function getChatSessions(): Promise<ChatSessionSummary[]> {
  const { data } = await api.get('/chat/sessions');
  return data || [];
}

export async function getChatSession(sessionId: string): Promise<ChatSessionDetail> {
  const { data } = await api.get(`/chat/sessions/${sessionId}`);
  return data;
}

export async function askChatbotInSession(
  sessionId: string,
  prompt: string,
): Promise<ChatAskResponse> {
  const { data } = await api.post(`/chat/sessions/${sessionId}/ask`, { prompt });
  return data;
}

export async function streamChatbotInSession(
  sessionId: string,
  prompt: string,
  onChunk: (text: string) => void,
): Promise<ChatAskResponse> {
  const response = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}/ask-stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Stream request failed with ${response.status}`);
  }

  if (!response.body) {
    throw new Error('Streaming is not supported by this browser/environment.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let donePayload: ChatAskResponse | null = null;

  const processEventBlock = (rawBlock: string) => {
    const lines = rawBlock.split('\n');
    let eventType = 'message';
    let dataText = '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventType = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataText += line.slice(5).trim();
      }
    }

    if (!dataText) return;
    const payload = JSON.parse(dataText);

    if (eventType === 'chunk') {
      const chunkText = payload.text || '';
      if (chunkText) onChunk(chunkText);
      return;
    }

    if (eventType === 'done') {
      donePayload = payload as ChatAskResponse;
      return;
    }

    if (eventType === 'error') {
      throw new Error(payload.message || 'Streaming failed');
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    let splitIndex = buffer.indexOf('\n\n');
    while (splitIndex !== -1) {
      const block = buffer.slice(0, splitIndex).trim();
      buffer = buffer.slice(splitIndex + 2);
      if (block) processEventBlock(block);
      splitIndex = buffer.indexOf('\n\n');
    }
  }

  if (!donePayload) {
    throw new Error('Stream ended before completion.');
  }

  return donePayload;
}
