import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Code2,
  Globe,
  Shield,
  ChevronRight,
  Zap,
  Target,
  Flame,
  MessageCircle,
  Send,
  X,
  Plus,
  Search,
} from 'lucide-react';
import { PROFILES, DIFFICULTIES } from '../lib/constants';
import {
  createChatSession,
  getChatSession,
  getChatSessions,
  startInterview,
  streamChatbotInSession,
  type ChatMessage,
  type ChatSessionSummary,
} from '../lib/api';
import type { Difficulty, InterviewProfile } from '../types';

const ICON_MAP: Record<string, React.ElementType> = {
  BarChart3,
  Bot,
  Code2,
  Globe,
  Shield,
};

export default function LandingPage() {
  const navigate = useNavigate();
  const chatSectionRef = useRef<HTMLDivElement | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<InterviewProfile | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSessionSummary[]>([]);
  const [activeChatSessionId, setActiveChatSessionId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [showCornerHistory, setShowCornerHistory] = useState(false);

  const canStart = selectedProfile !== null && selectedDifficulty !== null;
  const normalizedSearch = chatSearch.trim().toLowerCase();
  const filteredChatSessions = normalizedSearch
    ? chatSessions.filter((session) => {
        const title = (session.title || '').toLowerCase();
        const lastMessage = (session.last_message || '').toLowerCase();
        return title.includes(normalizedSearch) || lastMessage.includes(normalizedSearch);
      })
    : chatSessions;

  useEffect(() => {
    initializeChat();
  }, []);

  async function handleStart() {
    if (!canStart) return;
    setLoading(true);
    setError(null);

    try {
      const data = await startInterview(selectedProfile.id, selectedDifficulty);

      navigate('/interview', {
        state: {
          sessionId: data.session_id,
          profile: selectedProfile,
          difficulty: selectedDifficulty,
          questions: data.questions,
        },
      });
    } catch (err) {
      setError('Failed to start interview. Please make sure the backend is running and try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function refreshSessions(targetSessionId?: string) {
    const sessions = await getChatSessions();
    setChatSessions(sessions);
    if (targetSessionId) {
      setActiveChatSessionId(targetSessionId);
    } else if (sessions.length > 0 && !activeChatSessionId) {
      setActiveChatSessionId(sessions[0].session_id);
    }
  }

  async function openChatSession(sessionId: string) {
    setChatLoading(true);
    setChatError(null);
    try {
      const session = await getChatSession(sessionId);
      setActiveChatSessionId(sessionId);
      setChatMessages(session.messages || []);
    } catch (err) {
      console.error(err);
      setChatError('Unable to load this chat session right now.');
    } finally {
      setChatLoading(false);
    }
  }

  async function initializeChat() {
    setChatLoading(true);
    setChatError(null);
    try {
      const sessions = await getChatSessions();
      const created = await createChatSession();
      setActiveChatSessionId(created.session_id);
      setChatMessages([]);
      setChatSessions([created, ...sessions]);
    } catch (err) {
      console.error(err);
      setChatError('Could not initialize chat. Please check backend status.');
    } finally {
      setChatLoading(false);
    }
  }

  async function createNewChatSession() {
    setChatLoading(true);
    setChatError(null);
    try {
      const created = await createChatSession();
      setActiveChatSessionId(created.session_id);
      setChatMessages([]);
      await refreshSessions(created.session_id);
      chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      setChatError('Could not create a new chat session.');
    } finally {
      setChatLoading(false);
    }
  }

  async function ensureActiveSessionId(): Promise<string> {
    if (activeChatSessionId) {
      return activeChatSessionId;
    }
    const created = await createChatSession();
    setActiveChatSessionId(created.session_id);
    setChatSessions((prev) => [created, ...prev]);
    setChatMessages([]);
    return created.session_id;
  }

  async function handleSendChat() {
    const prompt = chatInput.trim();
    if (!prompt || chatLoading) return;
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const sessionId = await ensureActiveSessionId();
      const userMessage: ChatMessage = { role: 'user', content: prompt };
      const assistantPlaceholder: ChatMessage = { role: 'assistant', content: '' };
      setChatMessages((prev) => [...prev, userMessage, assistantPlaceholder]);

      const response = await streamChatbotInSession(sessionId, prompt, (token) => {
        setChatMessages((prev) => {
          if (prev.length === 0) {
            return [{ role: 'assistant', content: token }];
          }

          const next = [...prev];
          const lastIndex = next.length - 1;
          const lastMessage = next[lastIndex];

          if (lastMessage.role === 'assistant') {
            next[lastIndex] = {
              ...lastMessage,
              content: `${lastMessage.content || ''}${token}`,
            };
          } else {
            next.push({ role: 'assistant', content: token });
          }
          return next;
        });
      });

      setChatMessages(response.messages || []);
      setActiveChatSessionId(response.session_id);
      await refreshSessions(response.session_id);
    } catch (err) {
      console.error(err);
      setChatError('Chat is unavailable right now. Please try again.');
    } finally {
      setChatLoading(false);
    }
  }

  function openChatFromCorner() {
    chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setShowCornerHistory(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Subtle grid pattern overlay */}
      <div className="fixed inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMyMDI5M2EiIGZpbGwtb3BhY2l0eT0iMC4zIj48cGF0aCBkPSJNMzYgMzRoLTJ2LTJoMnYyem0wLTRoLTJ2LTJoMnYyem0tNC00aC0ydi0yaDJ2MnptLTQgMGgtMnYtMmgydjJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-40 pointer-events-none" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-6">
            <Zap className="w-4 h-4" />
            Proctor-ai
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight mb-4">
            Master Your Next
            <span className="block bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              Technical Interview
            </span>
          </h1>
          <p className="text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Practice with AI-generated questions tailored to your field. Get instant feedback and improve your skills.
          </p>
        </div>

        {/* Profile Selection */}
        <div className="mb-12">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-6 text-center">
            Choose Your Interview Track
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PROFILES.map((profile) => {
              const Icon = ICON_MAP[profile.icon] || Code2;
              const isSelected = selectedProfile?.id === profile.id;

              return (
                <button
                  key={profile.id}
                  onClick={() => setSelectedProfile(profile)}
                  className={`
                    group relative p-6 rounded-xl border text-left transition-all duration-300
                    ${isSelected
                      ? 'bg-blue-500/10 border-blue-500/40 shadow-lg shadow-blue-500/10 scale-[1.02]'
                      : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800/80 hover:border-slate-600/50 hover:shadow-lg hover:shadow-slate-900/50'
                    }
                  `}
                >
                  {isSelected && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  )}
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 transition-colors duration-300 ${
                    isSelected ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-700/50 text-slate-400 group-hover:bg-slate-700 group-hover:text-slate-300'
                  }`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className={`text-lg font-semibold mb-1 transition-colors duration-300 ${
                    isSelected ? 'text-white' : 'text-slate-300 group-hover:text-white'
                  }`}>
                    {profile.title}
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    {profile.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Selection */}
        <div className="mb-12">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-6 text-center">
            Select Difficulty Level
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            {DIFFICULTIES.map((diff) => {
              const isActive = selectedDifficulty === diff.value;
              const colorClasses: Record<string, { active: string; inactive: string; icon: string }> = {
                emerald: {
                  active: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-emerald-500/10',
                  inactive: 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:border-emerald-500/30 hover:text-emerald-400',
                  icon: 'text-emerald-400',
                },
                amber: {
                  active: 'bg-amber-500/15 border-amber-500/40 text-amber-400 shadow-amber-500/10',
                  inactive: 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:border-amber-500/30 hover:text-amber-400',
                  icon: 'text-amber-400',
                },
                rose: {
                  active: 'bg-rose-500/15 border-rose-500/40 text-rose-400 shadow-rose-500/10',
                  inactive: 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:border-rose-500/30 hover:text-rose-400',
                  icon: 'text-rose-400',
                },
              };
              const colors = colorClasses[diff.color];
              const Icon = diff.value === 'easy' ? Target : diff.value === 'medium' ? Zap : Flame;

              return (
                <button
                  key={diff.value}
                  onClick={() => setSelectedDifficulty(diff.value)}
                  className={`
                    flex items-center gap-3 px-6 py-3.5 rounded-xl border font-medium transition-all duration-300
                    ${isActive ? `${colors.active} shadow-lg` : colors.inactive}
                  `}
                >
                  <Icon className={`w-5 h-5 ${isActive ? colors.icon : ''}`} />
                  {diff.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ask AI */}
        <div ref={chatSectionRef} className="mb-12">
          <div className="max-w-3xl mx-auto bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 flex items-center justify-center">
                  <MessageCircle className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <p className="text-white font-semibold">Proctor-ai</p>
                  <p className="text-xs text-slate-500">Ask general knowledge questions before interview</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">{chatMessages.length} messages</span>
                <button
                  onClick={createNewChatSession}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:text-white hover:border-slate-600"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Chat
                </button>
              </div>
            </div>

            <div className="h-72 overflow-y-auto p-4 space-y-3 bg-slate-950/30">
              {activeChatSessionId && (
                <p className="text-[11px] text-slate-500">
                  Active Session: {activeChatSessionId.slice(0, 8)}...
                </p>
              )}
              {chatMessages.length === 0 && (
                <p className="text-sm text-slate-500">
                  Try: "What is GenAI?" or "Explain difference between supervised and unsupervised learning."
                </p>
              )}
              {chatMessages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`max-w-[85%] rounded-xl p-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'ml-auto bg-blue-500/15 border border-blue-500/30 text-blue-100'
                      : 'mr-auto bg-slate-800/70 border border-slate-700 text-slate-200'
                  }`}
                >
                  <p className="text-[10px] uppercase tracking-wider mb-1 opacity-70">
                    {msg.role === 'user' ? 'You' : 'Gemini'}
                  </p>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))}
              {chatLoading &&
                (chatMessages.length === 0 ||
                  chatMessages[chatMessages.length - 1].role !== 'assistant' ||
                  !chatMessages[chatMessages.length - 1].content) && (
                <div className="mr-auto bg-slate-800/70 border border-slate-700 rounded-xl p-3 text-sm text-slate-300">
                  Gemini is thinking...
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-800">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex gap-2"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask any general question..."
                  className="flex-1 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-cyan-600 text-white text-sm font-medium hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </form>
              {chatError && <p className="text-xs text-rose-400 mt-2">{chatError}</p>}
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="max-w-md mx-auto mb-6 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm text-center">
            {error}
          </div>
        )}

        {/* Start Button */}
        <div className="text-center">
          <button
            onClick={handleStart}
            disabled={!canStart || loading}
            className={`
              inline-flex items-center gap-2 px-8 py-4 rounded-xl text-lg font-semibold transition-all duration-300
              ${canStart && !loading
                ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98]'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }
            `}
          >
            {loading ? (
              <>
                <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Starting...
              </>
            ) : (
              <>
                Start Interview
                <ChevronRight className="w-5 h-5" />
              </>
            )}
          </button>
          {!canStart && (
            <p className="mt-3 text-sm text-slate-500">
              Select a track and difficulty to begin
            </p>
          )}
        </div>
      </div>

      {chatSessions.length > 0 && (
        <div className="fixed bottom-5 right-5 z-40">
          {showCornerHistory && (
            <div className="mb-3 w-80 max-h-96 rounded-2xl border border-slate-700 bg-slate-900/95 backdrop-blur-xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
                <p className="text-sm font-semibold text-white">Saved Chat Sessions</p>
                <button
                  onClick={() => setShowCornerHistory(false)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Close chat history"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-3 py-2 border-b border-slate-700">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/70 border border-slate-700">
                  <Search className="w-3.5 h-3.5 text-slate-500" />
                  <input
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="Search saved chats..."
                    className="w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto p-3 space-y-2">
                {filteredChatSessions.map((session) => (
                  <button
                    key={session.session_id}
                    onClick={async () => {
                      await openChatSession(session.session_id);
                      openChatFromCorner();
                    }}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors ${
                      activeChatSessionId === session.session_id
                        ? 'border-cyan-500/40 bg-cyan-500/10'
                        : 'border-slate-700 bg-slate-800/40 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-medium text-white truncate">{session.title || 'New Chat'}</p>
                    <p className="text-[11px] text-slate-400 mt-1 truncate">
                      {session.last_message || 'No messages yet'}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">
                      {new Date(session.updated_at).toLocaleString()}
                    </p>
                  </button>
                ))}
                {filteredChatSessions.length === 0 && (
                  <p className="text-xs text-slate-500 px-1 py-2">No chats found for this search.</p>
                )}
              </div>
              <div className="p-3 border-t border-slate-700 flex gap-2">
                <button
                  onClick={openChatFromCorner}
                  className="flex-1 rounded-lg bg-cyan-600 text-white text-sm font-medium py-2 hover:bg-cyan-500"
                >
                  Open Chat Panel
                </button>
                <button
                  onClick={createNewChatSession}
                  className="rounded-lg border border-slate-600 text-slate-200 text-sm font-medium px-3 hover:border-slate-500"
                >
                  New
                </button>
              </div>
            </div>
          )}

          <button
            onClick={() => setShowCornerHistory((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-full bg-cyan-600 text-white px-4 py-2.5 shadow-lg shadow-cyan-900/40 hover:bg-cyan-500"
          >
            <MessageCircle className="w-4 h-4" />
            Saved Chats ({chatSessions.length})
          </button>
        </div>
      )}
    </div>
  );
}
