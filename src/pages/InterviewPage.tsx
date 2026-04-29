import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ChevronLeft,
  ChevronRight,
  SkipForward,
  Code2,
  FileText,
  Mic,
  Square,
  Send,
  AlertCircle,
} from 'lucide-react';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { speechToText, submitInterview } from '../lib/api';
import type { Answer, AnswerStatus, Question } from '../types';

interface LocationState {
  sessionId: string;
  profile: { id: string; title: string; icon: string };
  difficulty: string;
  questions: Question[];
}

export default function InterviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [textAnswer, setTextAnswer] = useState('');
  const [codeAnswer, setCodeAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcribedText, setTranscribedText] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const { isRecording, audioBase64, startRecording, stopRecording, clearRecording } = useAudioRecorder();

  if (!state) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-4" />
          <p className="text-slate-300 mb-4">No interview session found.</p>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const { sessionId, profile, difficulty, questions } = state;
  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (!audioBase64) return;

    let active = true;
    const transcribe = async () => {
      setIsTranscribing(true);
      setTranscribeError(null);
      try {
        const text = await speechToText(audioBase64);
        if (!active) return;

        setTranscribedText(text);
        if (text.trim()) {
          setTextAnswer((prev) => (prev.trim() ? `${prev}\n${text}` : text));
        }
      } catch (err) {
        if (!active) return;
        console.error(err);
        setTranscribeError('Could not transcribe this recording. You can still type your answer.');
      } finally {
        if (active) setIsTranscribing(false);
      }
    };

    transcribe();
    return () => {
      active = false;
    };
  }, [audioBase64]);

  function getAnswerStatus(qId: string): AnswerStatus {
    const a = answers[qId];
    if (!a) return 'unanswered';
    return a.status;
  }

  function saveCurrentAnswer(status: AnswerStatus) {
    const answer: Answer = {
      question_id: currentQuestion.id,
      status,
    };

    if (currentQuestion.question_type === 'coding') {
      answer.code_answer = codeAnswer;
      if (status === 'answered' && !codeAnswer.trim()) return;
    } else {
      answer.text_answer = textAnswer;
      answer.audio_base64 = audioBase64 || undefined;
      if (status === 'answered' && !textAnswer.trim() && !audioBase64) return;
    }

    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: answer }));
  }

  function navigateTo(index: number) {
    const currentStatus = getAnswerStatus(currentQuestion.id);
    if (currentStatus === 'unanswered') {
      const hasContent =
        currentQuestion.question_type === 'coding'
          ? codeAnswer.trim()
          : textAnswer.trim() || audioBase64;
      if (hasContent) {
        saveCurrentAnswer('answered');
      }
    }

    const targetQuestion = questions[index];
    const targetAnswer = answers[targetQuestion.id];
    if (targetAnswer) {
      if (targetQuestion.question_type === 'coding') {
        setCodeAnswer(targetAnswer.code_answer || '');
        setTextAnswer('');
      } else {
        setTextAnswer(targetAnswer.text_answer || '');
        setCodeAnswer('');
      }
    } else {
      setTextAnswer('');
      setCodeAnswer('');
    }

    setCurrentIndex(index);
    clearRecording();
    setTranscribedText('');
    setTranscribeError(null);
    setError(null);
  }

  function handlePrevious() {
    if (currentIndex > 0) navigateTo(currentIndex - 1);
  }

  function handleNext() {
    if (currentIndex < questions.length - 1) navigateTo(currentIndex + 1);
  }

  function handleSkip() {
    saveCurrentAnswer('skipped');
    if (currentIndex < questions.length - 1) {
      navigateTo(currentIndex + 1);
    }
  }

  function handleDotClick(index: number) {
    navigateTo(index);
  }

  async function handleRecordingToggle() {
    if (isRecording) {
      stopRecording();
      return;
    }

    setTranscribedText('');
    setTranscribeError(null);
    await startRecording();
  }

  async function handleSubmit() {
    saveCurrentAnswer('answered');

    setSubmitting(true);
    setError(null);

    try {
      const allAnswers = { ...answers };
      if (!allAnswers[currentQuestion.id]) {
        const answer: Answer = {
          question_id: currentQuestion.id,
          status: codeAnswer.trim() || textAnswer.trim() || audioBase64 ? 'answered' : 'skipped',
        };
        if (currentQuestion.question_type === 'coding') {
          answer.code_answer = codeAnswer;
        } else {
          answer.text_answer = textAnswer;
          answer.audio_base64 = audioBase64 || undefined;
        }
        allAnswers[currentQuestion.id] = answer;
      }

      const result = await submitInterview(sessionId, allAnswers, questions);

      navigate('/results', { state: { result } });
    } catch (err) {
      console.error(err);
      setError('Failed to submit interview. Please make sure the backend is running and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const answeredCount = Object.values(answers).filter((a) => a.status === 'answered').length;
  const isLastQuestion = currentIndex === questions.length - 1;

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900/80 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Code2 className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{profile.title} Interview</p>
              <p className="text-xs text-slate-500 capitalize">{difficulty} difficulty</p>
            </div>
          </div>
          <div className="text-sm text-slate-400">
            {answeredCount}/{questions.length} answered
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2 mb-8 flex-wrap">
          {questions.map((q, i) => {
            const status = getAnswerStatus(q.id);
            let dotClass = 'bg-slate-800 border-slate-600 text-slate-500';
            if (i === currentIndex) {
              dotClass = 'bg-blue-500/20 border-blue-500 text-blue-400 ring-2 ring-blue-500/30';
            } else if (status === 'answered') {
              dotClass = 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400';
            } else if (status === 'skipped') {
              dotClass = 'bg-amber-500/20 border-amber-500/50 text-amber-400';
            }

            return (
              <button
                key={q.id}
                onClick={() => handleDotClick(i)}
                className={`w-9 h-9 rounded-full border text-xs font-semibold transition-all duration-200 ${dotClass}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {/* Question Display */}
        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-sm font-medium text-slate-400">
              Question {currentQuestion.question_number} of {questions.length}
            </span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              currentQuestion.question_type === 'coding'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
            }`}>
              {currentQuestion.question_type === 'coding' ? (
                <><Code2 className="w-3 h-3" /> Coding</>
              ) : (
                <><FileText className="w-3 h-3" /> Technical</>
              )}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl text-white leading-relaxed">
            {currentQuestion.question_text}
          </h2>
        </div>

        {/* Answer Input */}
        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6 sm:p-8 mb-6">
          {currentQuestion.question_type === 'coding' ? (
            <div className="rounded-xl overflow-hidden border border-slate-700">
              <Editor
                height="350px"
                language="python"
                theme="vs-dark"
                value={codeAnswer}
                onChange={(val) => setCodeAnswer(val || '')}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 16 },
                }}
              />
            </div>
          ) : (
            <div>
              <textarea
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                placeholder="Type your answer here..."
                className="w-full h-48 bg-slate-800/50 border border-slate-700 rounded-xl p-4 text-white placeholder-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all"
              />
              <div className="mt-4 flex items-center gap-3">
                <button
                  onClick={handleRecordingToggle}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 ${
                    isRecording
                      ? 'bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500/25'
                      : 'bg-slate-800/50 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-600'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-4 h-4" />
                      Stop Recording
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Record Answer
                    </>
                  )}
                </button>
                {audioBase64 && (
                  <span className="text-sm text-emerald-400 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Audio recorded
                  </span>
                )}
              </div>
              {(isTranscribing || transcribedText || transcribeError) && (
                <div className="mt-4 p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                  <p className="text-xs uppercase tracking-wider text-slate-500 mb-1">Transcription</p>
                  {isTranscribing && <p className="text-sm text-slate-300">Transcribing your audio...</p>}
                  {!isTranscribing && transcribedText && (
                    <p className="text-sm text-emerald-300 whitespace-pre-wrap">{transcribedText}</p>
                  )}
                  {!isTranscribing && transcribeError && (
                    <p className="text-sm text-rose-400">{transcribeError}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
              currentIndex === 0
                ? 'bg-slate-800/30 text-slate-600 cursor-not-allowed'
                : 'bg-slate-800/50 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <button
            onClick={handleSkip}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium bg-slate-800/50 border border-slate-700 text-slate-400 hover:text-amber-400 hover:border-amber-500/30 transition-all duration-200"
          >
            <SkipForward className="w-4 h-4" />
            Skip
          </button>

          {isLastQuestion ? (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Interview
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium bg-slate-800/50 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 transition-all duration-200"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
