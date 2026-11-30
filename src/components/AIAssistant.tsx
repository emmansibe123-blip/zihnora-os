import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Bot,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquareText,
  NotebookPen,
  Send,
  Sparkles,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import type { DigitalNote, FocusmateState } from '../types';

interface AIAssistantProps {
  state: FocusmateState;
  onSaveToNotebook: (note: Omit<DigitalNote, 'id' | 'updatedAt'>) => void;
}

type AssistantMode = 'chat' | 'explain' | 'notes' | 'mcq' | 'strategy';

interface GeneratedMCQ {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  saved?: boolean;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function cleanMathText(raw: string): string {
  return raw
    .replace(/\$\$/g, '')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\eta/g, 'η')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\theta/g, 'θ')
    .replace(/\\pi/g, 'π')
    .replace(/\\omega/g, 'ω')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\approx/g, '≈')
    .replace(/\\neq/g, '≠')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³');
}

function renderInlineBold(text: string): React.ReactNode {
  const cleaned = cleanMathText(text);
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold" style={{ color: 'var(--fm-text)' }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAIText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        if (/^---+$/.test(trimmed)) {
          return <hr key={i} className="my-2 border-0 border-t" style={{ borderColor: 'var(--fm-line)' }} />;
        }
        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          return (
            <div key={i} className="font-extrabold text-xs sm:text-sm pt-1" style={{ color: 'var(--fm-cyan)' }}>
              {renderInlineBold(headingMatch[1])}
            </div>
          );
        }
        const bulletMatch = trimmed.match(/^[*-]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span style={{ color: 'var(--fm-accent)' }}>•</span>
              <span className="flex-1">{renderInlineBold(bulletMatch[1])}</span>
            </div>
          );
        }
        return <div key={i}>{renderInlineBold(trimmed)}</div>;
      })}
    </div>
  );
}

export const AIAssistant: React.FC<AIAssistantProps> = ({ state, onSaveToNotebook }) => {
  const isBn = state.settings.language === 'bn';
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [subject, setSubject] = useState(state.customSubjects[0] ?? 'Biology');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState<string | null>(null);
  const [mcqs, setMcqs] = useState<GeneratedMCQ[]>([]);
  const [pickedMcq, setPickedMcq] = useState<Record<number, number>>({});
  const [savedToNotes, setSavedToNotes] = useState(false);

  // Interactive Multi-Turn Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const [serverStatus, setServerStatus] = useState<{
    checked: boolean;
    reachable: boolean;
    aiConfigured: boolean;
  }>({ checked: false, reachable: false, aiConfigured: false });

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/health`)
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('offline');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setServerStatus({
          checked: true,
          reachable: Boolean(data?.ok),
          aiConfigured: Boolean(data?.aiConfigured),
        });
      })
      .catch(() => {
        if (!active) return;
        setServerStatus({ checked: true, reachable: false, aiConfigured: false });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (chatMessages.length > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages.length, loading]);

  const buildStudyContext = () => {
    const weakChapters = state.chapters
      .filter((c) => c.progressPercent < 50)
      .slice(0, 6)
      .map((c) => `${c.subject}: ${c.chapterName} (${c.progressPercent}%)`);
    const unresolvedMistakes = state.mistakes
      .filter((m) => !m.resolved)
      .slice(0, 5)
      .map((m) => `${m.subject} (${m.topic}): ${m.mistakeReason}`);
    return [
      `Academic Mode: ${state.settings.academicMode.toUpperCase()}`,
      weakChapters.length > 0 ? `Weak chapters (<50%): ${weakChapters.join('; ')}` : '',
      unresolvedMistakes.length > 0
        ? `Unresolved mistakes: ${unresolvedMistakes.join('; ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const formatApiError = (rawError: unknown, status?: number): string => {
    const raw = typeof rawError === 'string' ? rawError : '';
    if (
      status === 503 ||
      raw.includes('503') ||
      raw.includes('UNAVAILABLE') ||
      raw.toLowerCase().includes('high demand')
    ) {
      return isBn
        ? 'Gemini সার্ভারে এই মুহূর্তে সাময়িকভাবে চাপ বেশি (503 High Demand) — কয়েক সেকেন্ড পর আবার "AI উত্তর পান" চাপুন।'
        : 'Gemini servers are temporarily busy (high demand). Please wait a few seconds and try again.';
    }
    if (status === 429 || raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
      return isBn
        ? 'ফ্রি API লিমিট সাময়িকভাবে পূর্ণ হয়েছে — ৩০-৬০ সেকেন্ড অপেক্ষা করে আবার চেষ্টা করুন।'
        : 'Free Gemini quota rate limit reached temporarily. Please wait 30–60 seconds and try again.';
    }
    return (
      raw ||
      (isBn ? 'AI সার্ভার থেকে উত্তর পাওয়া যায়নি।' : 'AI server could not process this request.')
    );
  };

  const staticHostWarning = isBn
    ? 'Netlify-এ স্থায়ীভাবে AI চালু রাখতে শুধু dist ফোল্ডার আপলোড না করে পুরো প্রজেক্ট (netlify.toml + netlify/functions সহ) GitHub/CLI দিয়ে ডিপ্লয় করুন এবং Netlify Dashboard > Environment variables-এ GEMINI_API_KEY যোগ করুন। অথবা সরাসরি AI Studio লাইভ সার্ভার লিংক থেকে ওপেন করুন।'
    : 'To run Gemini AI permanently on Netlify, deploy the full repo (with netlify.toml + netlify/functions) instead of static dist-only upload, add GEMINI_API_KEY in Netlify Environment variables, and redeploy—or open ZIHNORA via the live AI Studio server URL.';

  const nonJsonFailureMsg = (status?: number) => {
    if (serverStatus.reachable || status === 502 || status === 504) {
      return isBn
        ? 'AI সার্ভার থেকে উত্তর আসতে সময় বেশি লেগেছে (Timeout / সাময়িক চাপ) — অনুগ্রহ করে কয়েক সেকেন্ড পর আবার পাঠান।'
        : 'AI request timed out or server is temporarily busy. Please try again in a few seconds.';
    }
    return staticHostWarning;
  };

  const handleSendChat = async (textOverride?: string) => {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: msg };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!textOverride) setChatInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: state.settings.language,
          subject,
          message: msg,
          history: chatMessages.map((m) => ({ role: m.role, text: m.text })),
          contextSummary: buildStudyContext(),
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMsg(nonJsonFailureMsg(res.status));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(formatApiError(data?.error, res.status));
        return;
      }

      const replyText = String(data?.reply || '').trim();
      if (replyText) {
        setChatMessages((prev) => [
          ...prev,
          { id: `m-${Date.now()}`, role: 'model', text: replyText },
        ]);
      }
    } catch {
      setErrorMsg(nonJsonFailureMsg());
    } finally {
      setLoading(false);
    }
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectivePrompt =
      prompt.trim() ||
      (mode === 'strategy'
        ? 'Analyze my weak chapters and unresolved mistakes, and build a focused 7-day study recovery plan.'
        : '');
    if (!effectivePrompt) return;

    setLoading(true);
    setErrorMsg(null);
    setAnswerText(null);
    setMcqs([]);
    setPickedMcq({});
    setSavedToNotes(false);

    try {
      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          language: state.settings.language,
          subject,
          prompt: effectivePrompt,
          contextSummary: mode === 'strategy' ? buildStudyContext() : undefined,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMsg(nonJsonFailureMsg(res.status));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(formatApiError(data?.error, res.status));
        return;
      }

      const mcqList = Array.isArray(data?.questions)
        ? data.questions
        : Array.isArray(data?.mcqs)
          ? data.mcqs
          : null;

      if (mode === 'mcq' && mcqList) {
        setMcqs(mcqList);
      } else {
        setAnswerText(String(data?.text || ''));
      }
    } catch {
      setErrorMsg(nonJsonFailureMsg());
    } finally {
      setLoading(false);
    }
  };

  const quickChatPrompts = isBn
    ? [
        'এই বিষয়ের সবচেয়ে কঠিন টপিকটি সহজ উদাহরণসহ বোঝাও',
        'মেডিকেল ও HSC বোর্ডের জন্য গুরুত্বপূর্ণ সূত্র ও ট্রিকস দাও',
        'আমার দুর্বল অধ্যায় অনুযায়ী আজকের পড়াশোনার প্ল্যান সাজিয়ে দাও',
      ]
    : [
        'Explain the hardest concept in this subject step by step',
        'Give high-yield formulas & Medical/HSC MCQ traps',
        'Build a focused study plan from my weak chapters',
      ];

  return (
    <div className="space-y-6">
      <section className="fm-hero p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'ZIHNORA এআই স্টাডি টিউটর' : 'ZIHNORA AI Study Tutor'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'সরাসরি Gemini AI চ্যাটবট, বাংলা/ইংরেজি টপিক ব্যাখ্যা, লেকচার নোট, MCQ জেনারেটর ও দুর্বলতা কোচ'
              : 'Interactive Gemini AI Chatbot, Bangla/English concept explainer, notes, MCQ generator & coach'}
          </p>
        </div>

        <div className="text-xs font-bold">
          {!serverStatus.checked ? (
            <span style={{ color: 'var(--fm-muted)' }}>Checking AI endpoint...</span>
          ) : serverStatus.aiConfigured ? (
            <span className="flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{isBn ? 'Gemini AI সার্ভার প্রস্তুত' : 'Gemini AI Server Ready'}</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
              <AlertCircle className="w-4 h-4" />
              <span>
                {serverStatus.reachable
                  ? isBn
                    ? 'সার্ভারে GEMINI_API_KEY সেট করা নেই'
                    : 'Server GEMINI_API_KEY not configured'
                  : isBn
                    ? 'অফলাইন / স্ট্যাটিক হোস্ট (সার্ভার সংযুক্ত নয়)'
                    : 'Static / Offline Host (No AI Server)'}
              </span>
            </span>
          )}
        </div>
      </section>

      {serverStatus.checked && !serverStatus.aiConfigured && (
        <div
          className="p-4 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5"
          style={{
            background: 'rgba(232, 201, 138, 0.08)',
            borderColor: 'var(--fm-gold)',
            color: 'var(--fm-text)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fm-gold)' }} />
          <div>
            <div className="font-bold" style={{ color: 'var(--fm-gold)' }}>
              {serverStatus.reachable
                ? isBn
                  ? 'সার্ভার সংযুক্ত হয়েছে — এখন শুধু GEMINI_API_KEY সেট করা বাকি'
                  : 'Server Connected — Add GEMINI_API_KEY to Activate AI'
                : isBn
                  ? 'Netlify ও সার্ভারে স্থায়ীভাবে AI চালু করার সমাধান'
                  : 'Permanent AI Setup for Netlify & Live Hosting'}
            </div>
            <p className="mt-1" style={{ color: 'var(--fm-muted)' }}>
              {serverStatus.reachable
                ? isBn
                  ? 'Netlify Site configuration > Environment variables (অথবা AI Studio Secrets)-এ GEMINI_API_KEY যোগ করে Redeploy করুন।'
                  : 'Add GEMINI_API_KEY in Netlify Site configuration > Environment variables (or AI Studio Secrets) and redeploy.'
                : staticHostWarning}
            </p>
          </div>
        </div>
      )}

      <section className="fm-card p-6 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {(
            [
              { id: 'chat' as const, label: isBn ? 'AI চ্যাট টিউটর' : 'AI Tutor Chat', icon: <MessageSquareText className="w-4 h-4" /> },
              { id: 'explain' as const, label: isBn ? 'টপিক ব্যাখ্যা' : 'Topic Explainer', icon: <BookMarked className="w-4 h-4" /> },
              { id: 'notes' as const, label: isBn ? 'লেকচার → নোটস' : 'Lecture → Notes', icon: <NotebookPen className="w-4 h-4" /> },
              { id: 'mcq' as const, label: isBn ? 'MCQ তৈরি' : 'MCQ Generator', icon: <ClipboardList className="w-4 h-4" /> },
              { id: 'strategy' as const, label: isBn ? 'দুর্বলতা কোচ' : 'Weakness Coach', icon: <Target className="w-4 h-4" /> },
            ]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
                setErrorMsg(null);
              }}
              className="p-3 rounded-xl border text-xs font-extrabold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              style={{
                background: mode === item.id ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                borderColor: mode === item.id ? 'var(--fm-accent)' : 'var(--fm-line)',
                color: mode === item.id ? 'var(--fm-accent)' : 'var(--fm-text)',
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* MODE 1: INTERACTIVE MULTI-TURN CHATBOT */}
        {mode === 'chat' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বিষয়:' : 'Subject:'}
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="fm-input px-3 py-1.5 text-xs font-semibold"
                >
                  {['Biology', 'Physics', 'Chemistry', 'Higher Mathematics', 'English', 'ICT', 'General Knowledge', ...state.customSubjects].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setChatMessages([])}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--fm-muted)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isBn ? 'চ্যাট ক্লিয়ার' : 'Clear Chat'}</span>
                </button>
              )}
            </div>

            {/* Quick Prompt Suggestions */}
            <div className="flex flex-wrap gap-2">
              {quickChatPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => handleSendChat(qp)}
                  disabled={loading}
                  className="fm-btn-secondary px-3 py-1.5 text-[11px] font-semibold cursor-pointer text-left"
                >
                  {qp}
                </button>
              ))}
            </div>

            {/* Conversation History */}
            <div
              className="p-4 rounded-2xl border space-y-3 min-h-[260px] max-h-[440px] overflow-y-auto"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              {chatMessages.length === 0 ? (
                <div className="h-[220px] flex flex-col items-center justify-center text-center px-4 space-y-2">
                  <Bot className="w-9 h-9" style={{ color: 'var(--fm-cyan)' }} />
                  <div className="text-sm font-bold">
                    {isBn
                      ? 'ZIHNORA Gemini AI টিউটর প্রস্তুত'
                      : 'ZIHNORA Gemini AI Study Tutor Ready'}
                  </div>
                  <p className="text-xs max-w-md" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'HSC, মেডিকেল বা যেকোনো কঠিন টপিক নিয়ে বাংলায় বা ইংরেজিতে প্রশ্ন করুন — ধাপে ধাপে ব্যাখ্যা ও উদাহরণ পাবেন।'
                      : 'Ask any HSC, Medical, or concept question in Bangla or English for step-by-step explanations and follow-up dialogue.'}
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'model' && (
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-cyan)' }}
                      >
                        <Bot className="w-4 h-4" />
                      </div>
                    )}
                    <div
                      className="max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed border"
                      style={{
                        background:
                          msg.role === 'user' ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                        borderColor:
                          msg.role === 'user' ? 'var(--fm-accent)' : 'var(--fm-line)',
                      }}
                    >
                      {msg.role === 'model' ? (
                        <FormattedAIText text={msg.text} />
                      ) : (
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      )}
                      {msg.role === 'model' && (
                        <div className="mt-2 pt-2 border-t flex justify-end" style={{ borderColor: 'var(--fm-line)' }}>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveToNotebook({
                                title: `${subject} AI Tutor Note`,
                                subject,
                                chapter: 'AI Chat Tutor',
                                content: msg.text,
                                bookmarked: true,
                              });
                              setChatMessages((prev) =>
                                prev.map((m) => (m.id === msg.id ? { ...m, saved: true } : m))
                              );
                            }}
                            className="text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            style={{ color: msg.saved ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                          >
                            <NotebookPen className="w-3 h-3" />
                            <span>
                              {msg.saved
                                ? isBn ? 'নোটবুকে সেভ হয়েছে' : 'Saved to Notebook'
                                : isBn ? 'নোটবুকে সেভ' : 'Save Note'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                    {msg.role === 'user' && (
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-accent)' }}
                      >
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))
              )}
              {loading && (
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isBn ? 'AI টিউটর ভাবছে...' : 'AI Tutor is thinking...'}</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  isBn
                    ? `${subject} নিয়ে যেকোনো প্রশ্ন লিখুন...`
                    : `Ask anything about ${subject}...`
                }
                className="fm-input flex-1 px-4 py-2.5 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !chatInput.trim()}
                className="fm-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isBn ? 'পাঠান' : 'Send'}</span>
              </button>
            </form>
          </div>
        ) : (
          /* MODES 2-5: TOPIC EXPLAINER / NOTES / MCQ / WEAKNESS COACH */
          <>
            <form onSubmit={handleAskAI} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="fm-input px-3 py-2.5 text-xs"
                >
                  {['Physics', 'Chemistry', 'Biology', 'Higher Mathematics', 'English', 'ICT', 'General Knowledge', ...state.customSubjects].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    mode === 'explain'
                      ? isBn ? 'টপিক লিখুন (যেমন: কার্নো ইঞ্জিন / ক্রেবস চক্র)...' : 'Enter topic (e.g., Krebs Cycle, Gauss Law)...'
                      : mode === 'notes'
                        ? isBn ? 'লেকচারের মূল অংশ বা টপিক পেস্ট করুন...' : 'Paste raw lecture text or chapter summary...'
                        : mode === 'mcq'
                          ? isBn ? 'কোন অধ্যায়ের উপর ৫টি MCQ চান?' : 'Which topic for 5 practice MCQs?'
                          : isBn ? 'বিশেষ লক্ষ্য লিখুন (অথবা খালি রাখুন)...' : 'Optional focus goal (or leave blank for auto-analysis)...'
                  }
                  className="fm-input sm:col-span-2 px-3.5 py-2.5 text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="fm-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{loading ? (isBn ? 'তৈরি হচ্ছে...' : 'Generating...') : (isBn ? 'AI উত্তর পান' : 'Ask ZIHNORA AI')}</span>
                </button>
              </div>
            </form>

            {answerText && (
              <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                    {subject} · {mode.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToNotebook({
                        title: prompt.trim() || `${subject} AI Summary`,
                        subject,
                        chapter: 'AI Assistant',
                        content: answerText,
                        bookmarked: true,
                      });
                      setSavedToNotes(true);
                    }}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    style={{ color: savedToNotes ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                  >
                    <NotebookPen className="w-3.5 h-3.5" />
                    <span>{savedToNotes ? (isBn ? 'নোটবুকে সেভ হয়েছে' : 'Saved to Notebook') : (isBn ? 'নোটবুকে সেভ করুন' : 'Save to Digital Notebook')}</span>
                  </button>
                </div>
                <div className="text-xs sm:text-sm leading-relaxed">
                  <FormattedAIText text={answerText} />
                </div>
              </div>
            )}

            {mcqs.length > 0 && (
              <div className="space-y-3">
                {mcqs.map((q, idx) => {
                  const chosen = pickedMcq[idx];
                  const answered = chosen !== undefined;
                  return (
                    <div key={idx} className="p-4 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                      <div className="text-xs font-bold">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = oIdx === q.correctIndex;
                          const isPicked = chosen === oIdx;
                          let border = 'var(--fm-line)';
                          if (answered) {
                            if (isCorrect) border = 'var(--fm-green)';
                            else if (isPicked) border = 'var(--fm-red)';
                          }
                          return (
                            <button
                              key={`${idx}-${oIdx}-${opt}`}
                              type="button"
                              disabled={answered}
                              onClick={() => setPickedMcq((p) => ({ ...p, [idx]: oIdx }))}
                              className="px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer"
                              style={{ background: 'var(--fm-surface)', borderColor: border }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div className="text-[11px]" style={{ color: chosen === q.correctIndex ? 'var(--fm-green)' : 'var(--fm-gold)' }}>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl border text-xs font-semibold" style={{ background: 'rgba(255,146,155,0.08)', borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}>
            {errorMsg}
          </div>
        )}
      </section>
    </div>
  );
};
