import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  BookMarked,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  ImagePlus,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  NotebookPen,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  AcademicLevel,
  DigitalNote,
  FlashcardItem,
  FocusmateState,
  MistakeEntry,
  PriorityLevel,
} from '../types';
import { addDaysToDateKey, compressStudyImageForAI, getDateKey } from '../utils/storage';

interface AIAssistantProps {
  state: FocusmateState;
  onSaveToNotebook: (note: Omit<DigitalNote, 'id' | 'updatedAt'>) => void;
  onAddFlashcard?: (item: Omit<FlashcardItem, 'id' | 'createdAt' | 'reviewCount'>) => void;
  onAddMistake?: (entry: Omit<MistakeEntry, 'id' | 'createdAt'>) => void;
  onAddTask?: (
    title: string,
    subject: string,
    priority: PriorityLevel,
    date: string,
    recurring?: 'none' | 'daily' | 'weekly'
  ) => void;
  onAddChapter?: (
    subject: string,
    chapterName: string,
    lecturesTotal?: number,
    lectureAvgMinutes?: number
  ) => void;
}

type AssistantMode = 'chat' | 'planner' | 'explain' | 'cq' | 'notes' | 'flashcards' | 'mcq' | 'strategy';
type DepthMode = 'quick' | 'board' | 'admission';

interface GeneratedMCQ {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface GeneratedFlashcard {
  front: string;
  back: string;
  topic: string;
}

interface PlannerScheduleRow {
  dayLabel: string;
  lecturesRange: string;
  focusTopic: string;
  selfStudyTask: string;
  durationLabel: string;
}

interface GeneratedStudyPlan {
  planTitle: string;
  summary: string;
  dailyPaceLabel: string;
  schedule: PlannerScheduleRow[];
  subjectTips: string[];
  selfStudyHacks: Array<{ title: string; howTo: string }>;
  bonusRule: string;
}

const ALL_CLASS_OPTIONS: Array<{ id: string; level: AcademicLevel; bn: string; en: string }> = [
  { id: 'Class 6', level: 'junior', bn: '৬ষ্ঠ শ্রেণি (Class 6)', en: 'Class 6 (Junior)' },
  { id: 'Class 7', level: 'junior', bn: '৭ম শ্রেণি (Class 7)', en: 'Class 7 (Junior)' },
  { id: 'Class 8', level: 'junior', bn: '৮ম শ্রেণি (Class 8)', en: 'Class 8 (Junior)' },
  { id: 'Class 9 (SSC)', level: 'ssc', bn: '৯ম শ্রেণি (SSC)', en: 'Class 9 (SSC)' },
  { id: 'Class 10 (SSC)', level: 'ssc', bn: '১০ম শ্রেণি (SSC Board)', en: 'Class 10 (SSC Board)' },
  { id: 'Class 11 (HSC 1st Year)', level: 'hsc', bn: 'একাদশ (HSC 1st Year)', en: 'Class 11 (HSC 1st Year)' },
  { id: 'Class 12 (HSC 2nd Year)', level: 'hsc', bn: 'দ্বাদশ (HSC Board)', en: 'Class 12 (HSC Board)' },
  { id: 'Medical Admission', level: 'admission', bn: 'মেডিকেল এডমিশন', en: 'Medical Admission' },
  { id: 'Engineering Admission', level: 'admission', bn: 'ইঞ্জিনিয়ারিং (BUET/CKRUET)', en: 'Engineering Admission' },
  { id: 'University Admission', level: 'admission', bn: 'ভার্সিটি ভর্তি (DU/GST/JU)', en: 'Varsity Admission' },
];

const ALL_CLASS_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Biology',
  'Higher Mathematics',
  'General Mathematics',
  'General Science',
  'English',
  'Bangla',
  'ICT',
  'BGS (বাংলাদেশ ও বিশ্বপরিচয়)',
  'Accounting',
  'Finance & Banking',
  'Economics',
  'General Knowledge',
];

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  hasImage?: boolean;
  saved?: boolean;
  streaming?: boolean;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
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

function stripMarkdownForSpeech(raw: string): string {
  return cleanMathText(raw)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTimerClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

export const AIAssistant: React.FC<AIAssistantProps> = ({
  state,
  onSaveToNotebook,
  onAddFlashcard,
  onAddMistake,
  onAddTask,
  onAddChapter,
}) => {
  const isBn = state.settings.language === 'bn';
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [depth, setDepth] = useState<DepthMode>('board');
  const [subject, setSubject] = useState(state.customSubjects[0] ?? 'Biology');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(state.settings.academicLevel || 'hsc');
  const [plannerClassGrade, setPlannerClassGrade] = useState<string>(() => {
    const lvl = state.settings.academicLevel || 'hsc';
    if (lvl === 'junior') return 'Class 8';
    if (lvl === 'ssc') return 'Class 10 (SSC)';
    if (lvl === 'admission') return 'Medical Admission';
    return 'Class 11 (HSC 1st Year)';
  });
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [lectureCount, setLectureCount] = useState<number>(12);
  const [durationDays, setDurationDays] = useState<number>(7);
  const [dailyMinutes, setDailyMinutes] = useState<number>(90);
  const [plannerGoal, setPlannerGoal] = useState('');
  const [plannerResult, setPlannerResult] = useState<GeneratedStudyPlan | null>(null);
  const [addedPlannerTasks, setAddedPlannerTasks] = useState(false);
  const [addedPlannerChapter, setAddedPlannerChapter] = useState(false);

  const [mcqCount, setMcqCount] = useState<5 | 10 | 20 | 25 | 30>(10);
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
  const [quizElapsedSec, setQuizElapsedSec] = useState(0);
  const [flashcards, setFlashcards] = useState<GeneratedFlashcard[]>([]);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [savedFlashcardsToDeck, setSavedFlashcardsToDeck] = useState(false);
  const [loggedMistakeCount, setLoggedMistakeCount] = useState<number | null>(null);
  const [savedToNotes, setSavedToNotes] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedMcqSet, setSavedMcqSet] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const speechRecSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  // Live Quiz Timer while answering generated MCQs
  const quizComplete = mcqs.length > 0 && Object.keys(pickedMcq).length >= mcqs.length;
  useEffect(() => {
    if (mcqs.length === 0 || quizComplete) return;
    const id = window.setInterval(() => {
      setQuizElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mcqs.length, quizComplete]);

  const handleToggleSpeak = (id: string, rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = stripMarkdownForSpeech(rawText).slice(0, 2600);
    if (!clean) return;
    const utterance = new SpeechSynthesisUtterance(clean);
    const hasBangla = /[\u0980-\u09FF]/.test(clean);
    utterance.lang = hasBangla ? 'bn-BD' : 'en-US';
    utterance.rate = 1;
    utterance.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    utterance.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleVoiceMic = (target: 'chat' | 'assist') => {
    if (!speechRecSupported) return;
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }

    const SpeechCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).webkitSpeechRecognition;

    if (!SpeechCtor) return;
    const rec = new SpeechCtor();
    rec.lang = isBn ? 'bn-BD' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        if (target === 'chat') {
          setChatInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        } else {
          setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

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

  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.slice(-30).map((m: ChatMessage) => ({ ...m, streaming: false }));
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
      const persistable = chatMessages.filter((m) => !m.streaming && m.text.trim().length > 0).slice(-30);
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages]);

  const checkServerHealth = useCallback(async (isRetry = false): Promise<boolean> => {
    try {
      const res = await fetch(`${API_BASE}/api/health`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('offline');
      }
      const data = await res.json();
      setServerStatus({
        checked: true,
        reachable: Boolean(data?.ok),
        aiConfigured: Boolean(data?.aiConfigured),
      });
      return true;
    } catch {
      if (!isRetry) {
        return false;
      }
      setServerStatus({ checked: true, reachable: false, aiConfigured: false });
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let retryTimer: number | undefined;
    void checkServerHealth(false).then((ok) => {
      if (!ok && active) {
        retryTimer = window.setTimeout(() => {
          if (active) void checkServerHealth(true);
        }, 1000);
      }
    });
    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [checkServerHealth]);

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
        ? 'Gemini সার্ভারে এই মুহূর্তে সাময়িকভাবে চাপ বেশি (503 High Demand) — কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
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
    ? 'Vercel বা Netlify-এ স্থায়ীভাবে AI চালু রাখতে GitHub রিপোজিটরি ইমপোর্ট করে ডিপ্লয় করুন এবং Environment Variables-এ GEMINI_API_KEY যোগ করুন (অথবা AI Studio লাইভ সার্ভার লিংক থেকে ওপেন করুন)।'
    : 'To run Gemini AI permanently on Vercel or Netlify, deploy the full GitHub repo and add GEMINI_API_KEY in Environment Variables—or open ZIHNORA via the live AI Studio server URL.';

  const nonJsonFailureMsg = (status?: number) => {
    if (serverStatus.reachable || status === 502 || status === 504) {
      return isBn
        ? 'AI সার্ভার থেকে উত্তর আসতে সময় বেশি লেগেছে — অনুগ্রহ করে কয়েক সেকেন্ড পর আবার পাঠান।'
        : 'AI request timed out or server is temporarily busy. Please try again in a few seconds.';
    }
    return staticHostWarning;
  };

  const streamChatRequest = async (
    payload: {
      message: string;
      history: Array<{ role: string; text: string }>;
      image?: { mimeType: string; data: string };
    }
  ) => {
    const res = await fetch(`${API_BASE}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: state.settings.language,
        subject,
        academicLevel,
        message: payload.message,
        image: payload.image,
        history: payload.history,
        contextSummary: buildStudyContext(),
        stream: true,
      }),
    });

    const contentType = res.headers.get('content-type') || '';

    // Handle live SSE stream (Express / Vercel)
    if (contentType.includes('text/event-stream') && res.body) {
      const modelMsgId = `m-${Date.now()}`;
      setChatMessages((prev) => [
        ...prev,
        { id: modelMsgId, role: 'model', text: '', streaming: true },
      ]);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let streamError: string | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const evt = JSON.parse(jsonStr) as {
              text?: string;
              done?: boolean;
              error?: string;
              status?: number;
            };
            if (evt.error) {
              streamError = formatApiError(evt.error, evt.status);
            } else if (typeof evt.text === 'string' && evt.text.length > 0) {
              accumulated += evt.text;
              setChatMessages((prev) =>
                prev.map((m) => (m.id === modelMsgId ? { ...m, text: accumulated } : m))
              );
            }
          } catch {
            // Ignore malformed SSE partial chunk
          }
        }
      }

      if (streamError && !accumulated.trim()) {
        setChatMessages((prev) => prev.filter((m) => m.id !== modelMsgId));
        setErrorMsg(streamError);
        return;
      }

      setChatMessages((prev) =>
        prev
          .map((m) => (m.id === modelMsgId ? { ...m, text: accumulated.trim(), streaming: false } : m))
          .filter((m) => m.id !== modelMsgId || m.text.length > 0)
      );
      if (streamError) setErrorMsg(streamError);
      return;
    }

    // Fallback JSON response (Netlify serverless or non-streaming edge)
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
    const priorHistory = chatMessages.filter((m) => !m.streaming);
    setChatMessages([...priorHistory, userMsg]);
    if (!textOverride) setChatInput('');
    if (currentImage) setImageAttachment(null);
    setLoading(true);
    setErrorMsg(null);

    try {
      await streamChatRequest({
        message: msg,
        image: currentImage ? { mimeType: currentImage.mimeType, data: currentImage.data } : undefined,
        history: priorHistory.map((m) => ({ role: m.role, text: m.text })),
      });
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
    const priorHistory = chatMessages.slice(0, targetUserIdx).filter((m) => !m.streaming);

    setChatMessages(chatMessages.slice(0, targetUserIdx + 1));
    setLoading(true);
    setErrorMsg(null);

    try {
      await streamChatRequest({
        message: lastUserMsg.text,
        history: priorHistory.map((m) => ({ role: m.role, text: m.text })),
      });
    } catch {
      setErrorMsg(nonJsonFailureMsg());
    } finally {
      setLoading(false);
    }
  };

  const activeSubject = customSubjectInput.trim() || subject;

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectivePrompt =
      mode === 'planner'
        ? plannerGoal.trim() || `${plannerClassGrade} - ${activeSubject} (${lectureCount} lectures in ${durationDays} days)`
        : prompt.trim() ||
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
    setQuizElapsedSec(0);
    setFlashcards([]);
    setFlippedCards({});
    setSavedFlashcardsToDeck(false);
    setLoggedMistakeCount(null);
    setSavedToNotes(false);
    setSavedMcqSet(false);
    if (mode === 'planner') {
      setPlannerResult(null);
      setAddedPlannerTasks(false);
      setAddedPlannerChapter(false);
    }

    try {
      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          depth,
          language: state.settings.language,
          subject: activeSubject,
          academicLevel,
          count: mode === 'mcq' ? mcqCount : undefined,
          prompt: effectivePrompt,
          image: imageAttachment ? { mimeType: imageAttachment.mimeType, data: imageAttachment.data } : undefined,
          contextSummary: mode === 'strategy' || mode === 'planner' ? buildStudyContext() : undefined,
          plannerConfig:
            mode === 'planner'
              ? {
                  classGrade: plannerClassGrade,
                  lectureCount,
                  durationDays,
                  dailyMinutes,
                  chapterOrGoal: plannerGoal.trim(),
                }
              : undefined,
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

      if (mode === 'planner' && data?.plan) {
        setPlannerResult(data.plan as GeneratedStudyPlan);
      } else if (mode === 'mcq' && mcqList) {
        setMcqs(mcqList);
      } else if (mode === 'flashcards' && Array.isArray(data?.flashcards)) {
        setFlashcards(data.flashcards);
      } else {
        setAnswerText(String(data?.text || ''));
      }
    } catch {
      setErrorMsg(nonJsonFailureMsg());
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAllFlashcardsToDeck = () => {
    if (!onAddFlashcard || flashcards.length === 0 || savedFlashcardsToDeck) return;
    const today = getDateKey();
    flashcards.forEach((fc) => {
      onAddFlashcard({
        front: cleanMathText(fc.front),
        back: cleanMathText(fc.back),
        subject,
        topic: fc.topic || prompt.trim() || 'AI Recall',
        stageDays: 1,
        nextReviewDate: today,
      });
    });
    setSavedFlashcardsToDeck(true);
  };

  const wrongMcqs = mcqs
    .map((q, idx) => ({ q, idx, chosen: pickedMcq[idx] }))
    .filter((item) => item.chosen !== undefined && item.chosen !== item.q.correctIndex);

  const handleLogWrongMcqsToMistakes = () => {
    if (!onAddMistake || wrongMcqs.length === 0 || loggedMistakeCount !== null) return;
    wrongMcqs.forEach(({ q, chosen }) => {
      onAddMistake({
        subject,
        topic: prompt.trim() || 'AI MCQ Quiz',
        source: 'ZIHNORA AI MCQ Quiz',
        questionSummary: cleanMathText(q.question),
        mistakeReason: `${isBn ? 'ভুল নির্বাচন:' : 'Picked:'} ${cleanMathText(q.options[chosen] ?? '')}`,
        correction: `${cleanMathText(q.options[q.correctIndex] ?? '')} — ${cleanMathText(q.explanation)}`,
        resolved: false,
      });
    });
    setLoggedMistakeCount(wrongMcqs.length);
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

  const modeTabs: Array<{ id: AssistantMode; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: isBn ? 'AI চ্যাট (Live)' : 'AI Chat (Live)', icon: <MessageSquareText className="w-4 h-4" /> },
    { id: 'planner', label: isBn ? 'AI প্ল্যানার (All Class)' : 'All-Class Planner', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'explain', label: isBn ? 'টপিক ব্যাখ্যা' : 'Topic Explainer', icon: <BookMarked className="w-4 h-4" /> },
    { id: 'cq', label: isBn ? 'সৃজনশীল (CQ)' : 'Board CQ Master', icon: <FileText className="w-4 h-4" /> },
    { id: 'notes', label: isBn ? 'লেকচার → নোটস' : 'Lecture → Notes', icon: <NotebookPen className="w-4 h-4" /> },
    { id: 'flashcards', label: isBn ? 'AI ফ্ল্যাশকার্ড' : 'Flashcard Deck', icon: <Layers className="w-4 h-4" /> },
    { id: 'mcq', label: isBn ? 'MCQ কুইজ' : 'MCQ Arena', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'strategy', label: isBn ? 'দুর্বলতা কোচ' : 'Weakness Coach', icon: <Target className="w-4 h-4" /> },
  ];

  const showDepthSelector = mode === 'explain' || mode === 'cq' || mode === 'notes';

  const formatPlannerMarkdown = (plan: GeneratedStudyPlan): string => {
    const lines = [
      `# ${plan.planTitle}`,
      `**Class:** ${plannerClassGrade} | **Subject:** ${activeSubject} | **Lectures:** ${lectureCount} | **Duration:** ${durationDays} Days (${dailyMinutes}m/day)`,
      `> ${plan.summary}`,
      `**Daily Pace:** ${plan.dailyPaceLabel}`,
      '',
      `## Schedule`,
      ...plan.schedule.map(
        (row) => `- **${row.dayLabel}** (${row.lecturesRange} · ${row.durationLabel}): ${row.focusTopic} — *${row.selfStudyTask}*`
      ),
      '',
      `## Subject Tips`,
      ...plan.subjectTips.map((t) => `- ${t}`),
      '',
      `## Self-Study Hacks`,
      ...plan.selfStudyHacks.map((h) => `- **${h.title}:** ${h.howTo}`),
      '',
      `> **Rule:** ${plan.bonusRule}`,
    ];
    return lines.join('\n');
  };

  return (
    <div className="space-y-6">
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'ZIHNORA এআই স্টাডি টিউটর Pro' : 'ZIHNORA AI Study Tutor Pro'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'লাইভ স্ট্রিমিং চ্যাট, ভয়েস ইনপুট, সৃজনশীল (CQ) মাস্টার, ফ্ল্যাশকার্ড জেনারেটর, টাইমার MCQ কুইজ ও অটো মিসটেক লগার'
              : 'Live streaming chat, voice input, Board CQ Master, AI Flashcard deck, timed MCQ Arena & auto mistake logger'}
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
          className="p-4 rounded-xl border text-xs leading-relaxed flex flex-wrap items-start justify-between gap-3"
          style={{
            background: 'rgba(232, 201, 138, 0.08)',
            borderColor: 'var(--fm-gold)',
            color: 'var(--fm-text)',
          }}
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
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
          <button
            type="button"
            onClick={() => {
              setServerStatus((prev) => ({ ...prev, checked: false }));
              void checkServerHealth(true);
            }}
            className="fm-btn-secondary px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ color: 'var(--fm-gold)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isBn ? 'পুনরায় যাচাই' : 'Retry Connection'}</span>
          </button>
        </div>
      )}

      <section className="fm-card p-6 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {modeTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
                setErrorMsg(null);
              }}
              className="p-2.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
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

        {/* MODE 1: LIVE STREAMING CHATBOT WITH VOICE + READ-ALOUD */}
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

            <div
              className="p-4 rounded-2xl border space-y-3 min-h-[260px] max-h-[460px] overflow-y-auto"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              {chatMessages.length === 0 ? (
                <div className="h-[220px] flex flex-col items-center justify-center text-center px-4 space-y-2">
                  <Bot className="w-9 h-9" style={{ color: 'var(--fm-cyan)' }} />
                  <div className="text-sm font-bold">
                    {isBn
                      ? 'ZIHNORA লাইভ AI টিউটর প্রস্তুত'
                      : 'ZIHNORA Live Streaming AI Tutor Ready'}
                  </div>
                  <p className="text-xs max-w-md" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'যেকোনো প্রশ্ন লিখুন, মাইকে বলুন, অথবা বইয়ের ছবি দিন — রিয়েল-টাইম স্ট্রিমিংয়ে ধাপে ধাপে সমাধান পাবেন।'
                      : 'Ask in Bangla or English, dictate by voice, or drop a textbook photo for real-time streaming explanations.'}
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
                        className="max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 sm:px-4 py-3 text-xs sm:text-sm leading-relaxed border"
                        style={{
                          background:
                            msg.role === 'user' ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                          borderColor:
                            msg.role === 'user' ? 'var(--fm-accent)' : 'var(--fm-line)',
                        }}
                      >
                        {msg.role === 'model' ? (
                          msg.text ? (
                            <FormattedAIText text={msg.text} />
                          ) : (
                            <span className="text-xs animate-pulse" style={{ color: 'var(--fm-cyan)' }}>
                              {isBn ? 'উত্তর লিখছে...' : 'Writing response...'}
                            </span>
                          )
                        ) : (
                          <div className="whitespace-pre-wrap">{msg.text}</div>
                        )}
                        {msg.role === 'model' && !msg.streaming && msg.text && (
                          <div
                            className="mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2"
                            style={{ borderColor: 'var(--fm-line)' }}
                          >
                            <div className="flex flex-wrap gap-1.5">
                              {(isBn
                                ? [
                                    { label: 'আরও বিস্তারিত', prompt: 'আগের বিষয়টি আরও বিস্তারিতভাবে, বাস্তব উদাহরণ ও ধাপে ধাপে ব্যাখ্যাসহ বোঝাও।' },
                                    { label: 'সব সূত্র ও ম্যাথ', prompt: 'এই অধ্যায়ের সব গুরুত্বপূর্ণ সূত্র এবং প্রতিটি সূত্রের ওপর ১টি করে গাণিতিক সমস্যা সমাধান করে দাও।' },
                                    { label: '২টি বোর্ড CQ', prompt: 'এই টপিকের ওপর বোর্ড স্ট্যান্ডার্ড ২টি সম্পূর্ণ সৃজনশীল প্রশ্ন (ক, খ, গ, ঘ সমাধানসহ) দাও।' },
                                    { label: '৫টি MCQ', prompt: 'এই টপিকের ওপর ৫টি কঠিন HSC ও মেডিকেল স্ট্যান্ডার্ড MCQ উত্তর ও ব্যাখ্যাসহ দাও।' },
                                  ]
                                : [
                                    { label: 'Explain Deeper', prompt: 'Explain the previous topic in deeper step-by-step detail with clear intuition.' },
                                    { label: 'Formulas & Math', prompt: 'List all core formulas for this chapter with worked numerical problem examples.' },
                                    { label: '2 Board CQs', prompt: 'Give 2 complete Board-standard Creative Questions (CQs) with full worked solutions.' },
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
                              {'speechSynthesis' in window && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSpeak(msg.id, msg.text)}
                                  className="text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  style={{ color: speakingId === msg.id ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}
                                >
                                  {speakingId === msg.id ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                                  <span>{speakingId === msg.id ? (isBn ? 'থামান' : 'Stop') : (isBn ? 'শুনুন' : 'Listen')}</span>
                                </button>
                              )}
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
                                    ? isBn ? 'নোটবুকে সেভ হয়েছে' : 'Saved'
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
              {loading && !chatMessages.some((m) => m.streaming) && (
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

            <div className="flex flex-wrap gap-1.5">
              {(isBn
                ? [
                    { label: 'সহজ ভাষায় বুঝিয়ে দাও', prompt: `আগের টপিক বা ${subject}-এর মূল ধারণা একদম সহজ বাংলা ভাষায় বাস্তব উদাহরণসহ বুঝিয়ে দাও।` },
                    { label: 'এই টপিক থেকে ১০টি MCQ দাও', prompt: `এই টপিক থেকে ১০টি বোর্ড ও অ্যাডমিশন স্ট্যান্ডার্ড MCQ প্রশ্ন (৪টি অপশন, সঠিক উত্তর ও সংক্ষিপ্ত ব্যাখ্যাসহ) দাও।` },
                    { label: 'সৃজনশীল (CQ) জ্ঞান ও অনুধাবন প্রশ্ন দাও', prompt: `এই টপিক থেকে গুরুত্বপূর্ণ সৃজনশীল (CQ) ক-জ্ঞানমূলক ও খ-অনুধাবনমূলক প্রশ্ন উত্তরসহ দাও।` },
                    { label: 'মনে রাখার শর্টকাট টেকনিক বলো', prompt: `এই টপিক ও সূত্রগুলো দ্রুত মনে রাখার স্মার্ট শর্টকাট টেকনিক ও মেমরি হ্যাক বলো।` },
                  ]
                : [
                    { label: 'Explain in simple language', prompt: `Explain the current ${subject} topic in simple, intuitive language with everyday examples.` },
                    { label: 'Give 10 MCQs from this topic', prompt: `Generate 10 Board & Admission level MCQs on this topic with 4 options, answers, and brief explanations.` },
                    { label: 'Give CQ knowledge & comprehension Qs', prompt: `Give high-yield Creative Question (CQ) Knowledge & Comprehension questions with model answers.` },
                    { label: 'Share memory shortcut techniques', prompt: `Share smart memory shortcuts, mnemonics, and exam tricks to remember this topic.` },
                  ]
              ).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSendChat(chip.prompt)}
                  className="px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{
                    background: 'var(--fm-input)',
                    borderColor: 'var(--fm-line)',
                    color: 'var(--fm-cyan)',
                  }}
                >
                  ✦ {chip.label}
                </button>
              ))}
            </div>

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
              {speechRecSupported && (
                <button
                  type="button"
                  onClick={() => handleToggleVoiceMic('chat')}
                  className="fm-btn-secondary px-3 py-2.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={
                    listening
                      ? { borderColor: 'var(--fm-red)', color: 'var(--fm-red)', background: 'rgba(255,146,155,0.1)' }
                      : undefined
                  }
                  title={isBn ? 'ভয়েস দিয়ে প্রশ্ন করুন' : 'Speak your question'}
                >
                  {listening ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />}
                </button>
              )}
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
        ) : mode === 'planner' ? (
          /* ALL-CLASS AI STUDY PLANNER + TIPS & SELF-STUDY HACKS */
          <div className="space-y-5">
            <form onSubmit={handleAskAI} className="p-4 sm:p-5 rounded-2xl border space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-cyan)' }}>
                    <CalendarDays className="w-4 h-4" />
                    <span>{isBn ? 'অল-ক্লাস AI স্টাডি প্ল্যানার ও সেল্ফ-স্টাডি গাইড' : 'All-Class AI Study Planner & Self-Study Hacks'}</span>
                  </h2>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'শ্রেণি (Class 6–12 / Admission), বিষয়, লেকচার সংখ্যা ও সময়সীমা দিন — রুটিন, টিপস ও স্মার্ট হ্যাকস রেডি হবে।'
                      : 'Select your class, subject, lecture count, and duration to generate a custom schedule, tips & self-study hacks.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'শ্রেণি / লেভেল (All Class)' : 'Class / Level (All Class)'}
                  </label>
                  <select
                    value={plannerClassGrade}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlannerClassGrade(val);
                      const matched = ALL_CLASS_OPTIONS.find((c) => c.id === val);
                      if (matched) setAcademicLevel(matched.level);
                    }}
                    className="fm-input w-full px-3 py-2 text-xs font-semibold"
                  >
                    {ALL_CLASS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {isBn ? opt.bn : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'বিষয় (Subject)' : 'Subject'}
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setCustomSubjectInput('');
                    }}
                    className="fm-input w-full px-3 py-2 text-xs font-semibold"
                  >
                    {Array.from(new Set([...ALL_CLASS_SUBJECTS, ...state.customSubjects])).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'অন্য বিষয় (ঐচ্ছিক)' : 'Custom Subject (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => setCustomSubjectInput(e.target.value)}
                    placeholder={isBn ? 'যেমন: ইসলাম শিক্ষা / সমাজ' : 'e.g. Sociology / History'}
                    className="fm-input w-full px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'দৈনিক সময় (Daily Time)' : 'Daily Study Time'}
                  </label>
                  <select
                    value={dailyMinutes}
                    onChange={(e) => setDailyMinutes(Number(e.target.value))}
                    className="fm-input w-full px-3 py-2 text-xs font-semibold"
                  >
                    <option value={45}>{isBn ? '৪৫ মিনিট/দিন' : '45 mins/day'}</option>
                    <option value={60}>{isBn ? '১ ঘণ্টা/দিন (60m)' : '1 hour/day (60m)'}</option>
                    <option value={90}>{isBn ? '১.৫ ঘণ্টা/দিন (90m)' : '1.5 hours/day (90m)'}</option>
                    <option value={120}>{isBn ? '২ ঘণ্টা/দিন (120m)' : '2 hours/day (120m)'}</option>
                    <option value={180}>{isBn ? '৩ ঘণ্টা/দিন (180m)' : '3 hours/day (180m)'}</option>
                    <option value={240}>{isBn ? '৪ ঘণ্টা/দিন (240m)' : '4 hours/day (240m)'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-3 space-y-1.5">
                  <label className="block text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'মোট লেকচার সংখ্যা' : 'Number of Lectures'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={lectureCount}
                    onChange={(e) => setLectureCount(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                    className="fm-input w-full px-3 py-2 text-xs font-mono-num font-bold"
                  />
                  <div className="flex flex-wrap gap-1">
                    {[5, 10, 15, 20, 30].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setLectureCount(n)}
                        className="px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer"
                        style={{
                          background: lectureCount === n ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                          borderColor: lectureCount === n ? 'var(--fm-accent)' : 'var(--fm-line)',
                          color: lectureCount === n ? 'var(--fm-accent)' : 'var(--fm-muted)',
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-3 space-y-1.5">
                  <label className="block text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'সময়সীমা (Duration দিন)' : 'Duration (Days)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                    className="fm-input w-full px-3 py-2 text-xs font-mono-num font-bold"
                  />
                  <div className="flex flex-wrap gap-1">
                    {[3, 7, 14, 21, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDurationDays(d)}
                        className="px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer"
                        style={{
                          background: durationDays === d ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                          borderColor: durationDays === d ? 'var(--fm-accent)' : 'var(--fm-line)',
                          color: durationDays === d ? 'var(--fm-accent)' : 'var(--fm-muted)',
                        }}
                      >
                        {isBn ? `${d} দিন` : `${d}d`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-6 space-y-1.5">
                  <label className="block text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'অধ্যায় বা বিশেষ লক্ষ্য (ঐচ্ছিক)' : 'Specific Chapter or Exam Goal (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={plannerGoal}
                    onChange={(e) => setPlannerGoal(e.target.value)}
                    placeholder={
                      isBn
                        ? 'যেমন: ভেক্টর + গতিবিদ্যা শেষ করা এবং বোর্ড CQ-MCQ প্র্যাকটিস...'
                        : 'e.g., Complete Organic Chemistry + solve past 5 years board questions...'
                    }
                    className="fm-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--fm-gold)' }}>
                  {isBn
                    ? `হিসাব: গড়ে প্রতিদিন ~${(lectureCount / Math.max(1, durationDays)).toFixed(1)}টি লেকচার + রিভিশন (${dailyMinutes} মি.)`
                    : `Pace: ~${(lectureCount / Math.max(1, durationDays)).toFixed(1)} lectures/day + active recall (${dailyMinutes}m)`}
                </span>
                <button
                  type="submit"
                  disabled={loading}
                  className="fm-btn-primary px-5 py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>
                    {loading
                      ? isBn ? 'প্ল্যান ও টিপস তৈরি হচ্ছে...' : 'Building Plan...'
                      : isBn ? '📅 AI প্ল্যান ও টিপস তৈরি করুন' : '📅 Generate Plan & Hacks'}
                  </span>
                </button>
              </div>
            </form>

            {plannerResult && (
              <div className="space-y-4">
                {/* Plan Header + Quick Exports */}
                <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                          {cleanMathText(plannerResult.planTitle)}
                        </span>
                        <span
                          className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border"
                          style={{ background: 'rgba(78, 205, 196, 0.12)', borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}
                        >
                          {plannerResult.dailyPaceLabel}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                        {cleanMathText(plannerResult.summary)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {onAddTask && plannerResult.schedule?.length > 0 && (
                      <button
                        type="button"
                        disabled={addedPlannerTasks}
                        onClick={() => {
                          const baseKey = getDateKey();
                          plannerResult.schedule.forEach((row, idx) => {
                            onAddTask(
                              `${row.dayLabel}: ${row.lecturesRange} — ${row.focusTopic}`,
                              activeSubject,
                              idx < 2 ? 'High' : 'Medium',
                              addDaysToDateKey(baseKey, idx),
                              'none'
                            );
                          });
                          setAddedPlannerTasks(true);
                        }}
                        className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                      >
                        {addedPlannerTasks ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>
                          {addedPlannerTasks
                            ? isBn ? 'Study Tasks-এ সব দিন যোগ হয়েছে!' : 'All Days Added to Study Tasks!'
                            : isBn ? 'Study Tasks-এ রুটিন যোগ করুন' : 'Add Schedule to Study Tasks'}
                        </span>
                      </button>
                    )}

                    {onAddChapter && (
                      <button
                        type="button"
                        disabled={addedPlannerChapter}
                        onClick={() => {
                          onAddChapter(
                            activeSubject,
                            plannerGoal.trim() || `${plannerResult.planTitle} (${plannerClassGrade})`,
                            lectureCount,
                            Math.max(25, Math.min(90, Math.round(dailyMinutes / Math.max(1, lectureCount / durationDays))))
                          );
                          setAddedPlannerChapter(true);
                        }}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                        style={{ color: addedPlannerChapter ? 'var(--fm-green)' : 'var(--fm-cyan)' }}
                      >
                        {addedPlannerChapter ? <Check className="w-3.5 h-3.5" /> : <BookMarked className="w-3.5 h-3.5" />}
                        <span>
                          {addedPlannerChapter
                            ? isBn ? 'Syllabus Tracker-এ যোগ হয়েছে' : 'Added to Syllabus'
                            : isBn ? 'Syllabus Tracker-এ যোগ করুন' : 'Add to Syllabus Tracker'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSaveToNotebook({
                          title: plannerResult.planTitle,
                          subject: activeSubject,
                          chapter: `${plannerClassGrade} Plan`,
                          content: formatPlannerMarkdown(plannerResult),
                          bookmarked: true,
                        });
                        setSavedToNotes(true);
                      }}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ color: savedToNotes ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                    >
                      <NotebookPen className="w-3.5 h-3.5" />
                      <span>{savedToNotes ? (isBn ? 'নোটবুকে সেভ হয়েছে' : 'Saved to Notebook') : (isBn ? 'নোটবুকে সেভ' : 'Save Note')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText('planner-copy', formatPlannerMarkdown(plannerResult))}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ color: copiedId === 'planner-copy' ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                    >
                      {copiedId === 'planner-copy' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'planner-copy' ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                    </button>
                  </div>
                </div>

                {/* Day-by-Day Lecture Schedule */}
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
                    <Clock className="w-4 h-4" />
                    <span>{isBn ? 'ধাপে ধাপে লেকচার ও সেল্ফ-স্টাডি রুটিন' : 'Day-by-Day Lecture & Self-Study Schedule'}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(plannerResult.schedule || []).map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="p-3.5 rounded-xl border space-y-1.5"
                        style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                            {row.dayLabel} · {row.lecturesRange}
                          </span>
                          <span
                            className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded border"
                            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
                          >
                            {row.durationLabel}
                          </span>
                        </div>
                        <div className="text-xs font-bold">{cleanMathText(row.focusTopic)}</div>
                        <div className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                          <strong style={{ color: 'var(--fm-green)' }}>{isBn ? 'সেল্ফ-স্টাডি:' : 'Self-Study:'}</strong>{' '}
                          {cleanMathText(row.selfStudyTask)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Subject Study Tips + Self-Study Hacks */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
                      <Lightbulb className="w-4 h-4" />
                      <span>{isBn ? `${activeSubject} পড়ার স্মার্ট টিপস` : `${activeSubject} Mastery Tips`}</span>
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed">
                      {(plannerResult.subjectTips || []).map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono-num font-bold shrink-0" style={{ color: 'var(--fm-gold)' }}>
                            {idx + 1}.
                          </span>
                          <span>{cleanMathText(tip)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
                      <Zap className="w-4 h-4" />
                      <span>{isBn ? 'সেরা সেল্ফ-স্টাডি হ্যাকস (Self-Study Hacks)' : 'Proven Self-Study Hacks'}</span>
                    </div>
                    <div className="space-y-2">
                      {(plannerResult.selfStudyHacks || []).map((hack, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg border space-y-0.5" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                          <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                            ⚡ {cleanMathText(hack.title)}
                          </div>
                          <div className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                            {cleanMathText(hack.howTo)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {plannerResult.bonusRule && (
                  <div
                    className="p-3.5 rounded-xl border text-xs font-semibold flex items-start gap-2"
                    style={{ background: 'rgba(78, 205, 196, 0.08)', borderColor: 'var(--fm-green)', color: 'var(--fm-text)' }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fm-green)' }} />
                    <div>
                      <strong style={{ color: 'var(--fm-green)' }}>{isBn ? 'গোল্ডেন রুল:' : 'Golden Rule:'}</strong>{' '}
                      {cleanMathText(plannerResult.bonusRule)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* MODES 3-8: EXPLAINER / CQ / NOTES / FLASHCARDS / MCQ ARENA / STRATEGY */
          <>
            <form onSubmit={handleAskAI} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="fm-input sm:col-span-3 px-3 py-2.5 text-xs"
                >
                  {Array.from(new Set([...ALL_CLASS_SUBJECTS, ...state.customSubjects])).map((s) => (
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
                    onChange={(e) => setMcqCount(Number(e.target.value) as 5 | 10 | 20 | 25 | 30)}
                    className="fm-input sm:col-span-2 px-2.5 py-2.5 text-xs font-bold"
                  >
                    <option value={5}>{isBn ? '৫টি MCQ' : '5 MCQs'}</option>
                    <option value={10}>{isBn ? '১০টি MCQ' : '10 MCQs'}</option>
                    <option value={20}>{isBn ? '২০টি MCQ' : '20 MCQs'}</option>
                    <option value={25}>{isBn ? '২৫টি MCQ' : '25 MCQs'}</option>
                    <option value={30}>{isBn ? '৩০টি MCQ (বোর্ড পরীক্ষা)' : '30 MCQs (Board Standard)'}</option>
                  </select>
                )}
                {showDepthSelector && (
                  <select
                    value={depth}
                    onChange={(e) => setDepth(e.target.value as DepthMode)}
                    className="fm-input sm:col-span-2 px-2.5 py-2.5 text-xs font-bold"
                  >
                    <option value="quick">{isBn ? 'দ্রুত রিভিশন' : 'Quick Summary'}</option>
                    <option value="board">{isBn ? 'বোর্ড স্ট্যান্ডার্ড' : 'Board Standard'}</option>
                    <option value="admission">{isBn ? 'অ্যাডমিশন ডিপ' : 'Admission Deep'}</option>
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
                      : mode === 'cq'
                        ? isBn ? 'অধ্যায় বা টপিক লিখুন — ২টি বোর্ড সৃজনশীল (ক-ঘ) তৈরি হবে...' : 'Chapter/topic for 2 complete Board CQs...'
                        : mode === 'notes'
                          ? isBn ? 'লেকচার বা অধ্যায়ের নাম...' : 'Paste lecture text or attach photo...'
                          : mode === 'flashcards'
                            ? isBn ? 'যে অধ্যায়ের ৮–১০টি ফ্ল্যাশকার্ড বানাতে চান...' : 'Topic for 8–10 Active Recall Flashcards...'
                            : mode === 'mcq'
                              ? isBn ? `কোন অধ্যায়ের উপর ${mcqCount}টি MCQ চান?` : `Topic for ${mcqCount} MCQs...`
                              : isBn ? 'বিশেষ লক্ষ্য লিখুন (ঐচ্ছিক)...' : 'Optional focus goal...'
                  }
                  className={`fm-input ${mode === 'mcq' || showDepthSelector ? 'sm:col-span-5' : 'sm:col-span-7'} px-3.5 py-2.5 text-xs`}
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
                <div className="flex flex-wrap items-center gap-2">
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
                  {speechRecSupported && (
                    <button
                      type="button"
                      onClick={() => handleToggleVoiceMic('assist')}
                      className="fm-btn-secondary px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={
                        listening
                          ? { borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }
                          : undefined
                      }
                    >
                      {listening ? <MicOff className="w-3.5 h-3.5 animate-pulse" /> : <Mic className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />}
                      <span>{listening ? (isBn ? 'শুনছে...' : 'Listening') : (isBn ? 'ভয়েস' : 'Voice')}</span>
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="fm-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{loading ? (isBn ? 'তৈরি হচ্ছে...' : 'Generating...') : (isBn ? 'AI উত্তর পান' : 'Generate with AI')}</span>
                </button>
              </div>
            </form>

            {answerText && (
              <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                    {subject} · {mode.toUpperCase()}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {'speechSynthesis' in window && (
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak('assist-answer', answerText)}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        style={{ color: speakingId === 'assist-answer' ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}
                      >
                        {speakingId === 'assist-answer' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{speakingId === 'assist-answer' ? (isBn ? 'থামান' : 'Stop') : (isBn ? 'অডিও শুনুন' : 'Listen')}</span>
                      </button>
                    )}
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
                          chapter: mode === 'cq' ? 'AI Board CQ' : 'AI Assistant',
                          content: answerText,
                          bookmarked: true,
                        });
                        setSavedToNotes(true);
                      }}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ color: savedToNotes ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                    >
                      <NotebookPen className="w-3.5 h-3.5" />
                      <span>{savedToNotes ? (isBn ? 'নোটবুকে সেভ হয়েছে' : 'Saved to Notebook') : (isBn ? 'নোটবুকে সেভ করুন' : 'Save to Notebook')}</span>
                    </button>
                  </div>
                </div>
                <div className="text-xs sm:text-sm leading-relaxed">
                  <FormattedAIText text={answerText} />
                </div>
              </div>
            )}

            {/* GENERATED FLASHCARDS VIEWER */}
            {flashcards.length > 0 && (
              <div className="space-y-3">
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
                    {isBn
                      ? `${flashcards.length}টি Active-Recall ফ্ল্যাশকার্ড প্রস্তুত — উত্তর দেখতে কার্ডে ক্লিক করুন`
                      : `${flashcards.length} Active-Recall Flashcards Ready — tap any card to flip`}
                  </div>
                  {onAddFlashcard && (
                    <button
                      type="button"
                      onClick={handleSaveAllFlashcardsToDeck}
                      disabled={savedFlashcardsToDeck}
                      className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                    >
                      {savedFlashcardsToDeck ? <Check className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                      <span>
                        {savedFlashcardsToDeck
                          ? isBn ? 'সব কার্ড Spaced Repetition ডেকে যোগ হয়েছে!' : 'Added All to Spaced Repetition Deck!'
                          : isBn ? 'সবগুলো Flashcard ডেকে যোগ করুন' : 'Add All to Spaced Repetition Deck'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {flashcards.map((fc, i) => {
                    const isFlipped = Boolean(flippedCards[i]);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setFlippedCards((prev) => ({ ...prev, [i]: !prev[i] }))}
                        className="p-4 rounded-xl border text-left space-y-2 cursor-pointer transition-all"
                        style={{
                          background: isFlipped ? 'rgba(91, 214, 159, 0.08)' : 'var(--fm-input)',
                          borderColor: isFlipped ? 'var(--fm-green)' : 'var(--fm-line)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                          <span style={{ color: isFlipped ? 'var(--fm-green)' : 'var(--fm-cyan)' }}>
                            {isFlipped ? (isBn ? 'উত্তর / সূত্র' : 'Answer / Key Hook') : (isBn ? `প্রশ্ন #${i + 1}` : `Prompt #${i + 1}`)}
                          </span>
                          <span style={{ color: 'var(--fm-muted)' }}>{fc.topic}</span>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold leading-relaxed">
                          {cleanMathText(isFlipped ? fc.back : fc.front)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MCQ QUIZ ARENA WITH TIMER & AUTO MISTAKE LOGGING */}
            {mcqs.length > 0 && (
              <div className="space-y-3">
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
                      {isBn
                        ? `উত্তর: ${Object.keys(pickedMcq).length}/${mcqs.length} · সঠিক: ${mcqs.reduce((acc, q, i) => acc + (pickedMcq[i] === q.correctIndex ? 1 : 0), 0)}`
                        : `Answered: ${Object.keys(pickedMcq).length}/${mcqs.length} · Score: ${mcqs.reduce((acc, q, i) => acc + (pickedMcq[i] === q.correctIndex ? 1 : 0), 0)}`}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold"
                      style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: quizComplete ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                    >
                      <Clock className="w-3 h-3" />
                      {formatTimerClock(quizElapsedSec)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onAddMistake && wrongMcqs.length > 0 && (
                      <button
                        type="button"
                        onClick={handleLogWrongMcqsToMistakes}
                        disabled={loggedMistakeCount !== null}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                        style={{ color: loggedMistakeCount !== null ? 'var(--fm-green)' : 'var(--fm-red)' }}
                      >
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>
                          {loggedMistakeCount !== null
                            ? isBn
                              ? `${loggedMistakeCount}টি ভুল Mistake Notebook-এ যোগ হয়েছে`
                              : `Logged ${loggedMistakeCount} Wrong Answers`
                            : isBn
                              ? `ভুল ${wrongMcqs.length}টি Mistake Notebook-এ রাখুন`
                              : `Log ${wrongMcqs.length} Wrong to Mistakes`}
                        </span>
                      </button>
                    )}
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
