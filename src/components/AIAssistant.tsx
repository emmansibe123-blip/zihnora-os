import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  BookMarked,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ImagePlus,
  Loader2,
  MessageSquareText,
  NotebookPen,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { AcademicLevel, DigitalNote, FocusmateState } from '../types';
import { compressStudyImageForAI } from '../utils/storage';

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
  hasImage?: boolean;
  saved?: boolean;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const CHAT_STORAGE_KEY = 'zihnora-ai-chat-v1';

const SUBSCRIPT_DIGITS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function cleanMathText(raw: string): string {
  return raw
    .replace(/\$\$/g, '')
    .replace(/\\\[|\\\]|\\\(|\\\)/g, '')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(/\\left\s*([([{|])/g, '$1')
    .replace(/\\right\s*([)\]}|])/g, '$1')
    .replace(/\\frac\{1\}\{2\}/g, '½')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\(?:text|mathrm|mathbf)\{([^{}]+)\}/g, '$1')
    .replace(/\\(ln|log|sin|cos|tan|cot|sec|csc)\b/g, '$1')
    .replace(/\\eta/g, 'η')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\theta/g, 'θ')
    .replace(/\\pi/g, 'π')
    .replace(/\\omega/g, 'ω')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\rho/g, 'ρ')
    .replace(/\\phi/g, 'φ')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\\infty/g, '∞')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\div/g, '÷')
    .replace(/\\pm/g, '±')
    .replace(/\\approx/g, '≈')
    .replace(/\\neq/g, '≠')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\rightarrow|\\to\b/g, '→')
    .replace(/\\Rightarrow|\\implies/g, '⇒')
    .replace(/\^\{?-1\}?/g, '⁻¹')
    .replace(/\^\{?2\}?/g, '²')
    .replace(/\^\{?3\}?/g, '³')
    .replace(/\^\{?γ\}?/g, 'ᵞ')
    .replace(/ \* /g, ' · ')
    .replace(/([A-Za-z])_\{?([0-9])\}?/g, (_, ch: string, d: string) => `${ch}${SUBSCRIPT_DIGITS[d] ?? d}`);
}

function FormattedAIText({ text }: { text: string }) {
  const cleaned = cleanMathText(text);
  return (
    <div className="space-y-2 leading-relaxed text-xs sm:text-sm">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h2 className="text-sm sm:text-base font-extrabold mt-3 mb-1" style={{ color: 'var(--fm-cyan)' }}>
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="text-xs sm:text-sm font-extrabold mt-3 mb-1" style={{ color: 'var(--fm-cyan)' }}>
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-xs sm:text-sm font-extrabold mt-2.5 mb-1" style={{ color: 'var(--fm-cyan)' }}>
              {children}
            </h4>
          ),
          h4: ({ children }) => (
            <h5 className="text-xs font-bold mt-2 mb-0.5" style={{ color: 'var(--fm-gold)' }}>
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="my-1 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1 my-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1.5 my-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold" style={{ color: 'var(--fm-text)' }}>
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic" style={{ color: 'var(--fm-muted)' }}>
              {children}
            </em>
          ),
          hr: () => <hr className="my-2.5 border-0 border-t" style={{ borderColor: 'var(--fm-line)' }} />,
          blockquote: ({ children }) => (
            <blockquote
              className="border-l-2 pl-3 py-1 my-2 rounded-r-lg"
              style={{ borderColor: 'var(--fm-cyan)', background: 'var(--fm-input)' }}
            >
              {children}
            </blockquote>
          ),
          code: ({ children, className }) => {
            const isBlock = Boolean(className);
            return isBlock ? (
              <code className="block font-mono text-[11px] sm:text-xs whitespace-pre-wrap">{children}</code>
            ) : (
              <code
                className="px-1.5 py-0.5 rounded font-mono text-[11px]"
                style={{ background: 'var(--fm-input)', color: 'var(--fm-gold)' }}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre
              className="p-3 rounded-xl border my-2 overflow-x-auto"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2 rounded-xl border" style={{ borderColor: 'var(--fm-line)' }}>
              <table className="w-full text-left border-collapse text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead style={{ background: 'var(--fm-input)', color: 'var(--fm-cyan)' }}>{children}</thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-bold border-b" style={{ borderColor: 'var(--fm-line)' }}>
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
              {children}
            </td>
          ),
        }}
      >
        {cleaned}
      </ReactMarkdown>
    </div>
  );
}

export const AIAssistant: React.FC<AIAssistantProps> = ({ state, onSaveToNotebook }) => {
  const isBn = state.settings.language === 'bn';
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [subject, setSubject] = useState(state.customSubjects[0] ?? 'Biology');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(state.settings.academicLevel || 'hsc');
  const [mcqCount, setMcqCount] = useState<5 | 10 | 20>(10);
  const [prompt, setPrompt] = useState('');
  const [imageAttachment, setImageAttachment] = useState<{
    mimeType: string;
    data: string;
    previewUrl: string;
  } | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState<string | null>(null);
  const [mcqs, setMcqs] = useState<GeneratedMCQ[]>([]);
  const [pickedMcq, setPickedMcq] = useState<Record<number, number>>({});
  const [savedToNotes, setSavedToNotes] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedMcqSet, setSavedMcqSet] = useState(false);

  const handleAttachImageFile = async (file: Blob | null | undefined) => {
    if (!file) return;
    setImageBusy(true);
    setErrorMsg(null);
    try {
      const compressed = await compressStudyImageForAI(file);
      setImageAttachment(compressed);
    } catch {
      setErrorMsg(isBn ? 'ছবিটি প্রসেস করা যায়নি।' : 'Could not process the selected image.');
    } finally {
      setImageBusy(false);
    }
  };

  const handlePasteImage = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          void handleAttachImageFile(blob);
          break;
        }
      }
    }
  };

  // Interactive Multi-Turn Chat State (persisted across tab switches)
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.slice(-30);
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const [serverStatus, setServerStatus] = useState<{
    checked: boolean;
    reachable: boolean;
    aiConfigured: boolean;
  }>({ checked: false, reachable: false, aiConfigured: false });

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatMessages.slice(-30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages]);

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

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(cleanMathText(text));
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const buildStudyContext = () => {
    const studentName =
      state.studentProfile?.fullName?.trim() || state.settings.ownerName?.trim() || '';
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayMinutes = state.days[todayKey]?.focusMinutes ?? 0;
    const upcomingExams = state.exams
      .map((ex) => {
        const diffDays = Math.ceil(
          (new Date(ex.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );
        return { title: ex.title, subject: ex.subject, diffDays };
      })
      .filter((ex) => Number.isFinite(ex.diffDays) && ex.diffDays >= 0)
      .sort((a, b) => a.diffDays - b.diffDays)
      .slice(0, 3)
      .map((ex) => `${ex.title} (${ex.subject}, ${ex.diffDays}d left)`);
    const weakChapters = state.chapters
      .filter((c) => c.progressPercent < 50)
      .slice(0, 6)
      .map((c) => `${c.subject}: ${c.chapterName} (${c.progressPercent}%)`);
    const unresolvedMistakes = state.mistakes
      .filter((m) => !m.resolved)
      .slice(0, 5)
      .map((m) => `${m.subject} (${m.topic}): ${m.mistakeReason}`);
    return [
      studentName ? `Student Name: ${studentName}` : '',
      `Academic Mode: ${state.settings.academicMode.toUpperCase()}`,
      `Today Focus: ${todayMinutes} / ${state.settings.dailyTarget} min`,
      upcomingExams.length > 0 ? `Upcoming Exams: ${upcomingExams.join('; ')}` : '',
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
    ? 'Vercel বা Netlify-এ স্থায়ীভাবে AI চালু রাখতে GitHub রিপোজিটরি ইমপোর্ট করে ডিপ্লয় করুন এবং Hosting Dashboard > Environment Variables-এ GEMINI_API_KEY যোগ করুন (অথবা AI Studio লাইভ সার্ভার লিংক থেকে ওপেন করুন)।'
    : 'To run Gemini AI permanently on Vercel or Netlify, deploy the full GitHub repo and add GEMINI_API_KEY in Environment Variables—or open ZIHNORA via the live AI Studio server URL.';

  const nonJsonFailureMsg = (status?: number) => {
    if (serverStatus.reachable || status === 502 || status === 504) {
      return isBn
        ? 'AI সার্ভার থেকে উত্তর আসতে সময় বেশি লেগেছে (Timeout / সাময়িক চাপ) — অনুগ্রহ করে কয়েক সেকেন্ড পর আবার পাঠান।'
        : 'AI request timed out or server is temporarily busy. Please try again in a few seconds.';
    }
    return staticHostWarning;
  };

  const handleSendChat = async (textOverride?: string) => {
    const rawText = (textOverride ?? chatInput).trim();
    if ((!rawText && !imageAttachment) || loading) return;

    const currentImage = imageAttachment;
    const msg =
      rawText ||
      (isBn
        ? 'এই ছবির প্রশ্ন/টপিকটি মনোযোগ দিয়ে পড়ে ধাপে ধাপে সমাধান করে দাও।'
        : 'Please read this image carefully and solve every question step by step.');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: rawText || (isBn ? '[বই/প্রশ্নের ছবি সংযুক্ত]' : '[Attached Study Photo]'),
      hasImage: Boolean(currentImage),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!textOverride) setChatInput('');
    if (currentImage) setImageAttachment(null);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: state.settings.language,
          subject,
          academicLevel,
          message: msg,
          image: currentImage ? { mimeType: currentImage.mimeType, data: currentImage.data } : undefined,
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

  const handleRegenerateLast = async () => {
    if (loading || chatMessages.length === 0) return;
    const lastUserIdx = [...chatMessages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const targetUserIdx = chatMessages.length - 1 - lastUserIdx;
    const lastUserMsg = chatMessages[targetUserIdx];
    const priorHistory = chatMessages.slice(0, targetUserIdx);

    setChatMessages(chatMessages.slice(0, targetUserIdx + 1));
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: state.settings.language,
          subject,
          academicLevel,
          message: lastUserMsg.text,
          history: priorHistory.map((m) => ({ role: m.role, text: m.text })),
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
      (imageAttachment
        ? isBn
          ? 'সংযুক্ত বই বা প্রশ্নের ছবিটি পড়ে ধাপে ধাপে সম্পূর্ণ সমাধান দাও।'
          : 'Carefully read the attached textbook/question photo and solve it completely.'
        : mode === 'strategy'
          ? 'Analyze my weak chapters and unresolved mistakes, and build a focused 7-day study recovery plan.'
          : '');
    if (!effectivePrompt && !imageAttachment) return;

    setLoading(true);
    setErrorMsg(null);
    setAnswerText(null);
    setMcqs([]);
    setPickedMcq({});
    setSavedToNotes(false);
    setSavedMcqSet(false);

    try {
      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          language: state.settings.language,
          subject,
          academicLevel,
          count: mode === 'mcq' ? mcqCount : undefined,
          prompt: effectivePrompt,
          image: imageAttachment ? { mimeType: imageAttachment.mimeType, data: imageAttachment.data } : undefined,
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
        'আসসালামু আলাইকুম! আমার দুর্বল অধ্যায় ও আসন্ন পরীক্ষা দেখে আজকের স্টাডি প্ল্যান সাজিয়ে দাও',
        'এই বিষয়ের সবচেয়ে কঠিন টপিকটি সহজ উদাহরণসহ বোঝাও',
        'মেডিকেল ও HSC বোর্ডের জন্য গুরুত্বপূর্ণ সূত্র ও ট্রিকস দাও',
      ]
    : [
        'Assalamu Alaikum! Build my focused study plan from my weak chapters & upcoming exams',
        'Explain the hardest concept in this subject step by step',
        'Give high-yield formulas & Medical/HSC MCQ traps',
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
                  ? 'Vercel / Netlify-এ স্থায়ীভাবে AI চালু করার সমাধান'
                  : 'Permanent AI Setup for Vercel, Netlify & Live Hosting'}
            </div>
            <p className="mt-1" style={{ color: 'var(--fm-muted)' }}>
              {serverStatus.reachable
                ? isBn
                  ? 'আপনার Hosting Settings > Environment Variables (Vercel / Netlify / AI Studio)-এ GEMINI_API_KEY যোগ করে Redeploy করুন।'
                  : 'Add GEMINI_API_KEY in your Hosting Settings > Environment Variables (Vercel / Netlify / AI Studio) and redeploy.'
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
              <div className="flex flex-wrap items-center gap-2">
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
                <select
                  value={academicLevel}
                  onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                  className="fm-input px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="junior">{isBn ? '৬ষ্ঠ–৮ম শ্রেণি' : 'Class 6–8'}</option>
                  <option value="ssc">{isBn ? 'এসএসসি (৯ম–১০ম)' : 'SSC (9–10)'}</option>
                  <option value="hsc">{isBn ? 'এইচএসসি (১১–১২)' : 'HSC (11–12)'}</option>
                  <option value="admission">{isBn ? 'মেডিকেল / বিশ্ববিদ্যালয়' : 'Admission'}</option>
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
                chatMessages.map((msg, msgIdx) => {
                  const isLastModelMsg =
                    msg.role === 'model' && msgIdx === chatMessages.length - 1;
                  return (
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
                        <div className="mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--fm-line)' }}>
                          <div className="flex flex-wrap gap-1.5">
                            {(isBn
                              ? [
                                  { label: 'আরও বিস্তারিত বোঝাও', prompt: 'আগের বিষয়টি আরও বিস্তারিতভাবে, বাস্তব উদাহরণ ও ধাপে ধাপে ব্যাখ্যাসহ বোঝাও।' },
                                  { label: 'সব সূত্র ও ম্যাথ', prompt: 'এই অধ্যায়ের সব গুরুত্বপূর্ণ সূত্র এবং প্রতিটি সূত্রের ওপর ১টি করে HSC/Admission স্ট্যান্ডার্ড গাণিতিক সমস্যা সমাধান করে দাও।' },
                                  { label: 'আরও ২টি CQ + সমাধান', prompt: 'এই টপিকের ওপর বোর্ড স্ট্যান্ডার্ড ২টি সম্পূর্ণ সৃজনশীল প্রশ্ন (উদ্দীপক, গ এবং ঘ এর পূর্ণাঙ্গ সমাধানসহ) দাও।' },
                                  { label: 'আরও ৫টি MCQ', prompt: 'এই টপিকের ওপর ৫টি কঠিন HSC ও মেডিকেল স্ট্যান্ডার্ড MCQ উত্তর ও ব্যাখ্যাসহ দাও।' },
                                ]
                              : [
                                  { label: 'Explain Deeper', prompt: 'Explain the previous topic in much deeper step-by-step detail with clear intuition and examples.' },
                                  { label: 'All Formulas & Math', prompt: 'List all core formulas for this chapter with worked numerical problem examples.' },
                                  { label: '2 Board CQs', prompt: 'Give 2 complete HSC Board-standard Creative Questions (CQs) with full worked solutions.' },
                                  { label: '5 More MCQs', prompt: 'Give 5 high-yield HSC & Medical admission MCQs with answers and explanations.' },
                                ]
                            ).map((act) => (
                              <button
                                key={act.label}
                                type="button"
                                disabled={loading}
                                onClick={() => handleSendChat(act.prompt)}
                                className="px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer disabled:opacity-50"
                                style={{
                                  background: 'var(--fm-input)',
                                  borderColor: 'var(--fm-line)',
                                  color: 'var(--fm-cyan)',
                                }}
                              >
                                + {act.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyText(msg.id, msg.text)}
                              className="text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              style={{ color: copiedId === msg.id ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                            >
                              {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedId === msg.id ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                            </button>
                            {isLastModelMsg && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={handleRegenerateLast}
                                className="text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                style={{ color: 'var(--fm-cyan)' }}
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{isBn ? 'আবার লিখুন' : 'Retry'}</span>
                              </button>
                            )}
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
                  );
                })
              )}
              {loading && (
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isBn ? 'AI টিউটর ভাবছে...' : 'AI Tutor is thinking...'}</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {imageAttachment && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                <img src={imageAttachment.previewUrl} alt="Study question attachment" className="w-12 h-12 rounded-lg object-cover border" style={{ borderColor: 'var(--fm-line)' }} />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="font-bold" style={{ color: 'var(--fm-cyan)' }}>
                    {isBn ? 'বই/প্রশ্নের ছবি সংযুক্ত হয়েছে' : 'Study photo attached'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'পাঠালে ZIHNORA AI ছবিটি পড়ে উত্তর দেবে।' : 'Send to let ZIHNORA AI read & solve.'}
                  </div>
                </div>
                <button type="button" onClick={() => setImageAttachment(null)} className="p-1.5 cursor-pointer" style={{ color: 'var(--fm-red)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) void handleAttachImageFile(file);
              }}
              className="flex flex-wrap sm:flex-nowrap gap-2"
            >
              <label
                className="fm-btn-secondary px-3 py-2.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                title={isBn ? 'বই বা প্রশ্নের ছবি আপলোড (বা Ctrl+V পেস্ট)' : 'Attach photo or paste screenshot'}
              >
                {imageBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />}
                <span className="hidden sm:inline">{isBn ? 'ছবি' : 'Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAttachImageFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onPaste={handlePasteImage}
                placeholder={
                  isBn
                    ? `${subject} নিয়ে প্রশ্ন লিখুন বা ছবি পেস্ট (Ctrl+V) করুন...`
                    : `Ask about ${subject} or paste/drop a textbook photo...`
                }
                className="fm-input flex-1 min-w-[180px] px-4 py-2.5 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || (!chatInput.trim() && !imageAttachment)}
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
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="fm-input sm:col-span-3 px-3 py-2.5 text-xs"
                >
                  {['Physics', 'Chemistry', 'Biology', 'Higher Mathematics', 'English', 'ICT', 'General Knowledge', ...state.customSubjects].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={academicLevel}
                  onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                  className="fm-input sm:col-span-2 px-2.5 py-2.5 text-xs"
                >
                  <option value="junior">{isBn ? '৬ষ্ঠ–৮ম' : 'Jr 6–8'}</option>
                  <option value="ssc">SSC</option>
                  <option value="hsc">HSC</option>
                  <option value="admission">{isBn ? 'ভর্তি' : 'Adm.'}</option>
                </select>
                {mode === 'mcq' && (
                  <select
                    value={mcqCount}
                    onChange={(e) => setMcqCount(Number(e.target.value) as 5 | 10 | 20)}
                    className="fm-input sm:col-span-2 px-2.5 py-2.5 text-xs font-bold"
                  >
                    <option value={5}>{isBn ? '৫টি MCQ' : '5 MCQs'}</option>
                    <option value={10}>{isBn ? '১০টি MCQ' : '10 MCQs'}</option>
                    <option value={20}>{isBn ? '২০টি MCQ' : '20 MCQs'}</option>
                  </select>
                )}
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onPaste={handlePasteImage}
                  placeholder={
                    mode === 'explain'
                      ? isBn ? 'টপিক বা ছবির প্রশ্ন লিখুন...' : 'Enter topic or attach photo...'
                      : mode === 'notes'
                        ? isBn ? 'লেকচার বা অধ্যায়ের নাম...' : 'Paste lecture text or attach photo...'
                        : mode === 'mcq'
                          ? isBn ? `কোন অধ্যায়ের উপর ${mcqCount}টি MCQ চান?` : `Topic for ${mcqCount} MCQs...`
                          : isBn ? 'বিশেষ লক্ষ্য লিখুন (ঐচ্ছিক)...' : 'Optional focus goal...'
                  }
                  className={`fm-input ${mode === 'mcq' ? 'sm:col-span-5' : 'sm:col-span-7'} px-3.5 py-2.5 text-xs`}
                />
              </div>

              {imageAttachment && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                  <img src={imageAttachment.previewUrl} alt="Attached study image" className="w-12 h-12 rounded-lg object-cover border" style={{ borderColor: 'var(--fm-line)' }} />
                  <span className="text-xs font-bold flex-1" style={{ color: 'var(--fm-cyan)' }}>
                    {isBn ? 'বই/প্রশ্নের ছবি সংযুক্ত' : 'Question/book photo attached'}
                  </span>
                  <button type="button" onClick={() => setImageAttachment(null)} className="p-1 cursor-pointer" style={{ color: 'var(--fm-red)' }}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  {imageBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />}
                  <span>{isBn ? 'বই/প্রশ্নের ছবি যুক্ত করুন' : 'Attach Textbook / Question Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleAttachImageFile(f);
                      e.target.value = '';
                    }}
                  />
                </label>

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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                    {subject} · {mode.toUpperCase()}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText('assist-answer', answerText)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ color: copiedId === 'assist-answer' ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                    >
                      {copiedId === 'assist-answer' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'assist-answer' ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                    </button>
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
                </div>
                <div className="text-xs sm:text-sm leading-relaxed">
                  <FormattedAIText text={answerText} />
                </div>
              </div>
            )}

            {mcqs.length > 0 && (
              <div className="space-y-3">
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
                    {isBn
                      ? `মোট উত্তর: ${Object.keys(pickedMcq).length}/${mcqs.length} · সঠিক: ${mcqs.reduce((acc, q, i) => acc + (pickedMcq[i] === q.correctIndex ? 1 : 0), 0)}`
                      : `Answered: ${Object.keys(pickedMcq).length}/${mcqs.length} · Score: ${mcqs.reduce((acc, q, i) => acc + (pickedMcq[i] === q.correctIndex ? 1 : 0), 0)}`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const md = mcqs
                        .map(
                          (q, i) =>
                            `### ${i + 1}. ${q.question}\n${q.options.map((o, oi) => `- ${oi === q.correctIndex ? '**[✓]** ' : ''}${o}`).join('\n')}\n> ${q.explanation}`
                        )
                        .join('\n\n');
                      onSaveToNotebook({
                        title: `${subject} MCQ Set: ${prompt.trim() || 'Practice'}`,
                        subject,
                        chapter: 'AI MCQ Bank',
                        content: md,
                        bookmarked: true,
                      });
                      setSavedMcqSet(true);
                    }}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    style={{ color: savedMcqSet ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                  >
                    <NotebookPen className="w-3.5 h-3.5" />
                    <span>{savedMcqSet ? (isBn ? 'সব MCQ সেভ হয়েছে' : 'MCQs Saved') : (isBn ? 'সব MCQ নোটবুকে সেভ' : 'Save MCQs to Notebook')}</span>
                  </button>
                </div>

                {mcqs.map((q, idx) => {
                  const chosen = pickedMcq[idx];
                  const answered = chosen !== undefined;
                  return (
                    <div key={idx} className="p-4 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                      <div className="text-xs font-bold">
                        {idx + 1}. {cleanMathText(q.question)}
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
                              {cleanMathText(opt)}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div className="text-[11px]" style={{ color: chosen === q.correctIndex ? 'var(--fm-green)' : 'var(--fm-gold)' }}>
                          {cleanMathText(q.explanation)}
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
