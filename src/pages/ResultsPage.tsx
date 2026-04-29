import { useNavigate, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  RotateCcw,
  Code2,
  FileText,
  ExternalLink,
  Trophy,
} from 'lucide-react';
import type { InterviewResult } from '../types';

export default function ResultsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const result = location.state?.result as InterviewResult | undefined;

  if (!result) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-300 mb-4">No results found.</p>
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

  const scorePercent = Math.round((result.total_score / (result.total_questions * 10)) * 100);
  const circumference = 2 * Math.PI * 54;
  const strokeDashoffset = circumference - (scorePercent / 100) * circumference;

  let scoreColor = 'text-rose-400';
  let ringColor = 'stroke-rose-500';
  let scoreLabel = 'Needs Work';
  if (scorePercent >= 80) {
    scoreColor = 'text-emerald-400';
    ringColor = 'stroke-emerald-500';
    scoreLabel = 'Excellent';
  } else if (scorePercent >= 60) {
    scoreColor = 'text-blue-400';
    ringColor = 'stroke-blue-500';
    scoreLabel = 'Good';
  } else if (scorePercent >= 40) {
    scoreColor = 'text-amber-400';
    ringColor = 'stroke-amber-500';
    scoreLabel = 'Fair';
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-6">
            <Trophy className="w-4 h-4" />
            Interview Complete
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Your Results</h1>
          <p className="text-slate-400">Review your performance and areas for growth</p>
        </div>

        {/* Score Circle */}
        <div className="flex justify-center mb-12">
          <div className="relative">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="54" fill="none" className="stroke-slate-800" strokeWidth="8" />
              <circle
                cx="60" cy="60" r="54" fill="none"
                className={ringColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 1s ease-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-4xl font-bold ${scoreColor}`}>{result.total_score}</span>
              <span className="text-sm text-slate-500">/ {result.total_questions * 10}</span>
            </div>
          </div>
        </div>

        <div className="text-center mb-12">
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${scoreColor} bg-slate-800/50 border border-slate-700`}>
            {scoreLabel}
          </span>
        </div>

        {/* Question Breakdown */}
        <div className="mb-12">
          <h2 className="text-lg font-semibold text-white mb-6">Question Breakdown</h2>
          <div className="space-y-3">
            {result.question_results.map((qr) => {
              const scoreOutOf10 = Math.round((qr.score / 10) * 10) / 10;
              let barColor = 'bg-rose-500';
              if (scoreOutOf10 >= 8) barColor = 'bg-emerald-500';
              else if (scoreOutOf10 >= 6) barColor = 'bg-blue-500';
              else if (scoreOutOf10 >= 4) barColor = 'bg-amber-500';

              return (
                <div
                  key={qr.question_id}
                  className="bg-slate-900/50 rounded-xl border border-slate-800 p-5"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-xs font-medium text-slate-500">Q{qr.question_number}</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                          qr.question_type === 'coding'
                            ? 'bg-cyan-500/10 text-cyan-400'
                            : 'bg-blue-500/10 text-blue-400'
                        }`}>
                          {qr.question_type === 'coding' ? (
                            <><Code2 className="w-3 h-3" /> Coding</>
                          ) : (
                            <><FileText className="w-3 h-3" /> Technical</>
                          )}
                        </span>
                        {qr.answer_status === 'skipped' && (
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400">
                            Skipped
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 line-clamp-2">{qr.question_text}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-lg font-bold ${scoreOutOf10 >= 6 ? 'text-emerald-400' : scoreOutOf10 >= 4 ? 'text-amber-400' : 'text-rose-400'}`}>
                        {qr.score}
                      </span>
                      <span className="text-xs text-slate-500">/10</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 mb-3">
                    <div
                      className={`h-1.5 rounded-full ${barColor} transition-all duration-500`}
                      style={{ width: `${(scoreOutOf10 / 10) * 100}%` }}
                    />
                  </div>
                  <p className="text-sm text-slate-400">{qr.feedback}</p>
                  {qr.recommended_answer && (
                    <div className="mt-3 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3">
                      <p className="text-[11px] uppercase tracking-wider text-cyan-300 mb-1">
                        Relevant Answer (LLM)
                      </p>
                      <p className="text-sm text-slate-200 whitespace-pre-wrap">
                        {qr.recommended_answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Strengths & Improvements */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Strengths */}
          <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-lg font-semibold text-white">Strengths</h3>
            </div>
            <ul className="space-y-3">
              {result.strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="text-sm text-slate-300 leading-relaxed">{s}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Areas for Improvement */}
          <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>
              <h3 className="text-lg font-semibold text-white">Areas for Improvement</h3>
            </div>
            <ul className="space-y-3">
              {result.areas_for_improvement.map((a, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="text-sm text-slate-300 leading-relaxed">{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Suggested Topics */}
        <div className="mb-12">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-lg bg-blue-500/15 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-blue-400" />
            </div>
            <h2 className="text-lg font-semibold text-white">Suggested Topics</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {result.suggested_topics.map((topic, i) => (
              <div
                key={i}
                className="bg-slate-900/50 rounded-xl border border-slate-800 p-5 hover:border-slate-700 transition-colors"
              >
                <h4 className="text-sm font-semibold text-white mb-2">{topic.name}</h4>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">{topic.reason}</p>
                {topic.resource_url && (
                  <a
                    href={topic.resource_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {topic.resource_label || 'View Resource'}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Overall Feedback */}
        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6 mb-12">
          <h2 className="text-lg font-semibold text-white mb-3">Overall Feedback</h2>
          <p className="text-slate-300 leading-relaxed">{result.overall_feedback}</p>
        </div>

        {/* Take Another Interview */}
        <div className="text-center">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-lg font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
          >
            <RotateCcw className="w-5 h-5" />
            Take Another Interview
          </button>
        </div>
      </div>
    </div>
  );
}
