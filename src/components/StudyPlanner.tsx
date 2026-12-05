import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowDown,
  ArrowRightCircle,
  ArrowUp,
  Award,
  BookOpen,
  Bookmark,
  BrainCircuit,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Flag,
  FolderOpen,
  ImagePlus,
  KeyRound,
  Layers,
  Link2,
  ListTodo,
  Loader2,
  Lock,
  Medal,
  MessageSquare,
  NotebookPen,
  PenLine,
  Plus,
  Printer,
  Repeat,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Trash2,
  Trophy,
  Upload,
  Users,
  Volume2,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type {
  AcademicLevel,
  AcademicMode,
  ChapterStatus,
  ChapterTopic,
  CreatorContentPack,
  CreatorQuestionItem,
  DigitalNote,
  ExamLeaderboardEntry,
  FlashcardItem,
  FocusmateState,
  MistakeEntry,
  MockTestResult,
  PriorityLevel,
  ScholarLeaderboardEntry,
  StudyResource,
  StudyTask,
} from '../types';
import {
  BATCH_CATALOG,
  DEFAULT_SUBJECTS,
  addDaysToDateKey,
  daysUntilDate,
  getAllBatches,
  getDateKey,
  matchBatchCode,
} from '../utils/storage';
import {
  PRACTICE_CQ_BANK,
  PRACTICE_MCQ_BANK,
  getPresetChaptersForMode,
} from '../data/academicData';
import {
  deleteResourceFileFromIDB,
  getResourceFileFromIDB,
  saveResourceFileToIDB,
} from '../utils/idb';
import {
  getAudioNoteFromFirestore,
  submitExamResultToFirestore,
  subscribeExamLeaderboard,
  subscribeMyExamResults,
  subscribeScholarLeaderboard,
  type ExamResultRecord,
  type WrittenAnswerImageItem,
} from '../firebase';
import {
  extractMcqOptionsFromText,
  stripLeadingOptionMarker,
} from './CreatorStudioModal';
import { MathText } from './MathText';
import {
  compressHandwrittenAnswerImage,
  getCqPartLabels,
  isMathSubject,
  normalizeCqItemForDisplay,
  serializeStudentCqAnswers,
  type CqSolutionPart,
} from '../utils/cqHelpers';
import {
  downloadResultCertificatePng,
  type CertificatePayload,
} from '../utils/resultCertificate';

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function isPackStudyOnly(pack: CreatorContentPack): boolean {
  return (
    pack.packMode === 'study' ||
    (!pack.packMode && (pack.contentType !== 'mcq' || pack.items.length > 40)) ||
    pack.contentType === 'sq' ||
    pack.contentType === 'note'
  );
}

function formatCountdownDuration(ms: number, isBn: boolean): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return isBn ? `${days}দি ${hours}ঘ ${mins}মি` : `${days}d ${hours}h ${mins}m`;
  }
  if (hours > 0) {
    return isBn ? `${hours}ঘ ${mins}মি ${secs}সে` : `${hours}h ${mins}m ${secs}s`;
  }
  return isBn ? `${mins}মি ${secs}সে` : `${mins}m ${secs}s`;
}

function getPackScheduleStatus(pack: CreatorContentPack, nowMs: number, isBn: boolean) {
  const cfg = pack.examSettings;
  const isAnytime = cfg?.allowAnytime ?? (!cfg?.scheduledAt && !cfg?.closesAt);
  if (isAnytime) {
    return {
      state: 'always-open' as const,
      badge: isBn ? '🌐 যেকোনো সময় Open' : '🌐 Always Open',
      canStart: true,
      windowHint: '',
    };
  }
  const startMs = cfg?.scheduledAt;
  const endMs = cfg?.closesAt;
  const fmt = (ts: number) =>
    new Date(ts).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  if (startMs && nowMs < startMs) {
    return {
      state: 'upcoming' as const,
      badge: isBn
        ? `🕒 শুরু হতে ${formatCountdownDuration(startMs - nowMs, true)}`
        : `🕒 Opens in ${formatCountdownDuration(startMs - nowMs, false)}`,
      canStart: false,
      windowHint: isBn ? `শুরু: ${fmt(startMs)}` : `Starts: ${fmt(startMs)}`,
    };
  }
  if (endMs && nowMs > endMs) {
    return {
      state: 'closed' as const,
      badge: isBn ? '⛔ সময় শেষ (Closed)' : '⛔ Window Closed',
      canStart: false,
      windowHint: isBn ? `বন্ধ হয়েছে: ${fmt(endMs)}` : `Closed: ${fmt(endMs)}`,
    };
  }
  if (endMs && nowMs <= endMs) {
    return {
      state: 'live' as const,
      badge: isBn
        ? `🟢 চলছে · শেষ হতে ${formatCountdownDuration(endMs - nowMs, true)}`
        : `🟢 Live · Ends in ${formatCountdownDuration(endMs - nowMs, false)}`,
      canStart: true,
      windowHint: isBn ? `শেষ: ${fmt(endMs)}` : `Ends: ${fmt(endMs)}`,
    };
  }
  return {
    state: 'live' as const,
    badge: isBn ? '🟢 লাইভ চলছে' : '🟢 Live Now',
    canStart: true,
    windowHint: startMs ? (isBn ? `শুরু হয়েছিল: ${fmt(startMs)}` : `Started: ${fmt(startMs)}`) : '',
  };
}

interface StudyPlannerProps {
  state: FocusmateState;
  onAddTask: (
    title: string,
    subject: string,
    priority: PriorityLevel,
    date: string,
    recurring?: 'none' | 'daily' | 'weekly'
  ) => void;
  onEditTask: (id: string, patch: Partial<Omit<StudyTask, 'id' | 'createdAt'>>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onReorderTask: (id: string, direction: 'up' | 'down') => void;
  onAddExam: (title: string, subject: string, examDate: string) => void;
  onDeleteExam: (id: string) => void;
  onAutoGeneratePlan: () => number;
  onAddChapter: (
    subject: string,
    chapterName: string,
    lecturesTotal?: number,
    lectureAvgMinutes?: number
  ) => void;
  onUpdateChapter: (id: string, patch: Partial<Omit<ChapterTopic, 'id'>>) => void;
  onDeleteChapter: (id: string) => void;
  onSetAcademicMode: (mode: AcademicMode) => void;
  onSetAcademicLevel?: (level: AcademicLevel) => void;
  onRedeemBatchCode?: (batchTag: string, level: AcademicLevel) => boolean;
  onLoadPresetChapters: (mode: AcademicMode) => number;
  onConvertNoteToTask: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onAddFlashcard: (item: Omit<FlashcardItem, 'id' | 'createdAt' | 'reviewCount'>) => void;
  onUpdateFlashcard: (id: string, patch: Partial<FlashcardItem>) => void;
  onDeleteFlashcard: (id: string) => void;
  onSaveDigitalNote: (note: Omit<DigitalNote, 'id' | 'updatedAt'>, existingId?: string) => void;
  onDeleteDigitalNote: (id: string) => void;
  onAddMistake: (entry: Omit<MistakeEntry, 'id' | 'createdAt'>) => void;
  onToggleMistakeResolved: (id: string) => void;
  onDeleteMistake: (id: string) => void;
  onRecordMockTest: (res: Omit<MockTestResult, 'id'>) => void;
  onAddResource: (res: Omit<StudyResource, 'id' | 'addedAt'>) => void;
  onDeleteResource: (id: string) => void;
  targetPackId?: string | null;
  authUser?: FirebaseUser | null;
  livePeers?: ScholarLeaderboardEntry[];
  sectionMode?: 'planner' | 'exam';
  onNavigateToExam?: () => void;
}

type PlannerTab = 'tasks' | 'syllabus' | 'flashcards' | 'notebook' | 'practice';

function resolveCreatorPackItems(
  pack: CreatorContentPack,
  shuffleSeed: number,
  disableShuffle = false
) {
  const examCfg = pack.examSettings;
  return pack.items.map((item, itemIdx) => {
    let mcqOpts: string[] = [];
    let correctIndex = typeof item.correctIndex === 'number' ? item.correctIndex : 0;
    let explanationText = item.explanation || '';
    let displayQuestion = item.question;

    // Strictly prevent CQ, SQ, and Note packs/items from ever being misidentified as MCQ options!
    const isNonMcqType =
      pack.contentType === 'cq' ||
      pack.contentType === 'sq' ||
      pack.contentType === 'note' ||
      item.type === 'cq' ||
      item.type === 'sq' ||
      item.type === 'note';

    const hasInlineOrStructuredOpts =
      !isNonMcqType &&
      (item.type === 'mcq' ||
        pack.contentType === 'mcq' ||
        (Array.isArray(item.options) && item.options.length >= 2) ||
        /[\(\[]?[A-Da-dক-ঘ1-4][\)\]\.\:]\s*/.test(`${item.question}\n${item.answer}`));

    if (hasInlineOrStructuredOpts) {
      if (Array.isArray(item.options) && item.options.length >= 2) {
        mcqOpts = item.options.map(stripLeadingOptionMarker).filter(Boolean);
      } else {
        const parsed = extractMcqOptionsFromText(`${item.question || ''}\n${item.answer || ''}`);
        mcqOpts = parsed.options.map(stripLeadingOptionMarker).filter(Boolean);
        if (parsed.questionPrefix && parsed.options.length >= 2) {
          displayQuestion = parsed.questionPrefix;
        }
        if (typeof item.correctIndex !== 'number') {
          correctIndex = parsed.correctIndex;
        }
        if (!explanationText && parsed.explanation) {
          explanationText = parsed.explanation;
        }
      }

      let origIndices = [0, 1, 2, 3];

      if (mcqOpts.length >= 2) {
        while (mcqOpts.length < 4) {
          mcqOpts.push('—');
        }
        mcqOpts = mcqOpts.slice(0, 4);

        if (!disableShuffle && examCfg?.shuffleOptions) {
          const indexed = mcqOpts.map((text, idx) => ({ text, origIdx: idx }));
          const seedBase = shuffleSeed + itemIdx * 7 + pack.id.length;
          for (let k = indexed.length - 1; k > 0; k--) {
            const j = (seedBase + k * 13) % (k + 1);
            [indexed[k], indexed[j]] = [indexed[j], indexed[k]];
          }
          mcqOpts = indexed.map((entry) => entry.text);
          origIndices = indexed.map((entry) => entry.origIdx);
          const movedIdx = indexed.findIndex((entry) => entry.origIdx === correctIndex);
          if (movedIdx >= 0) correctIndex = movedIdx;
        }
      }

      return {
        item,
        displayQuestion,
        mcqOpts,
        origIndices,
        correctIndex,
        explanationText,
        hasOptions: mcqOpts.length >= 2,
        isCq: false,
        cqInfo: null,
      };
    }

    const isCq = item.type === 'cq' || pack.contentType === 'cq';
    const cqInfo = isCq
      ? normalizeCqItemForDisplay(item.subQuestions, item.answer || '', pack.subject)
      : null;

    return {
      item,
      displayQuestion,
      mcqOpts,
      origIndices: [0, 1, 2, 3],
      correctIndex,
      explanationText,
      hasOptions: false,
      isCq,
      cqInfo,
    };
  });
}

export const StudyPlanner: React.FC<StudyPlannerProps> = ({
  state,
  onAddTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
  onReorderTask,
  onAddExam,
  onDeleteExam,
  onAutoGeneratePlan,
  onAddChapter,
  onUpdateChapter,
  onDeleteChapter,
  onSetAcademicMode,
  onSetAcademicLevel,
  onRedeemBatchCode,
  onLoadPresetChapters,
  onConvertNoteToTask,
  onDeleteNote,
  onAddFlashcard,
  onUpdateFlashcard,
  onDeleteFlashcard,
  onSaveDigitalNote,
  onDeleteDigitalNote,
  onAddMistake,
  onToggleMistakeResolved,
  onDeleteMistake,
  onRecordMockTest,
  onAddResource,
  onDeleteResource,
  targetPackId,
  authUser = null,
  livePeers = [],
  sectionMode = 'planner',
  onNavigateToExam,
}) => {
  const isBn = state.settings.language === 'bn';
  const todayKey = getDateKey();
  const isExamMode = sectionMode === 'exam';
  const [activeTab, setActiveTab] = useState<PlannerTab>(isExamMode ? 'practice' : 'tasks');

  const creatorPacksRef = useRef(state.creatorPacks);
  creatorPacksRef.current = state.creatorPacks;

  useEffect(() => {
    if (isExamMode) {
      setActiveTab('practice');
      setPracticeSubTab((prev) => (prev === 'study-sheets' ? 'live-exams' : prev));
    } else {
      setPracticeSubTab((prev) => (prev === 'live-exams' || prev === 'leaderboard' ? 'study-sheets' : prev));
    }
  }, [isExamMode]);

  useEffect(() => {
    if (!targetPackId) return;
    setActiveTab('practice');
    if (targetPackId.startsWith('__live_exams__')) {
      setPracticeSubTab('live-exams');
      setActivePackId(null);
      return;
    }
    setActivePackId(targetPackId);
    const matched = creatorPacksRef.current.find((p) => p.id === targetPackId);
    if (matched) {
      setPracticeSubTab(isPackStudyOnly(matched) ? 'study-sheets' : 'live-exams');
    } else if (isExamMode) {
      setPracticeSubTab('live-exams');
    }
  }, [targetPackId, isExamMode]);

  const allSubjects = useMemo(
    () =>
      Array.from(
        new Set([...DEFAULT_SUBJECTS, 'General Knowledge', ...state.customSubjects])
      ),
    [state.customSubjects]
  );

  // Task state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(allSubjects[0] ?? 'Physics');
  const [priority, setPriority] = useState<PriorityLevel>('High');
  const [date, setDate] = useState(todayKey);
  const [recurring, setRecurring] = useState<'none' | 'daily' | 'weekly'>('none');
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'done'>('all');

  // Task editing
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('Medium');
  const [editDate, setEditDate] = useState(todayKey);

  // Exam state
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState(allSubjects[0] ?? 'Physics');
  const [examDate, setExamDate] = useState(todayKey);
  const [planNotice, setPlanNotice] = useState<string | null>(null);

  // Chapter state
  const [chapSubject, setChapSubject] = useState(allSubjects[0] ?? 'Physics');
  const [chapName, setChapName] = useState('');
  const [chapLectures, setChapLectures] = useState('10');
  const [chapLecMins, setChapLecMins] = useState('45');
  const [chapFilterBookmarked, setChapFilterBookmarked] = useState(false);
  const [chapSubjectFilter, setChapSubjectFilter] = useState('ALL');

  // Flashcards state (SRS 2.0)
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [fcSubject, setFcSubject] = useState(allSubjects[0] ?? 'Biology');
  const [fcTopic, setFcTopic] = useState('');
  const [fcSubjectFilter, setFcSubjectFilter] = useState('ALL');
  const [fcQueueMode, setFcQueueMode] = useState<'due' | 'all'>('due');
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);

  // Digital Notes & Mistake state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState(allSubjects[0] ?? 'Physics');
  const [noteChapter, setNoteChapter] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);
  const [noteSearch, setNoteSearch] = useState('');

  const [mkSubject, setMkSubject] = useState(allSubjects[0] ?? 'Biology');
  const [mkTopic, setMkTopic] = useState('');
  const [mkSummary, setMkSummary] = useState('');
  const [mkReason, setMkReason] = useState('');
  const [mkCorrection, setMkCorrection] = useState('');

  // Practice MCQ / CQ & Resource Library state
  const [mcqModeFilter, setMcqModeFilter] = useState<'all' | 'junior' | 'ssc' | 'hsc' | 'medical'>('all');
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [mcqSubmitted, setMcqSubmitted] = useState(false);
  const [openCQId, setOpenCQId] = useState<string | null>(null);
  const [showBuiltInBank, setShowBuiltInBank] = useState(false);
  const [practiceSubTab, setPracticeSubTab] = useState<
    'live-exams' | 'study-sheets' | 'leaderboard' | 'weakness'
  >(isExamMode ? 'live-exams' : 'study-sheets');
  const [studySearch, setStudySearch] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [resTitle, setResTitle] = useState('');
  const [resSubject, setResSubject] = useState(allSubjects[0] ?? 'Physics');
  const [resUrl, setResUrl] = useState('');
  const [resNotice, setResNotice] = useState<string | null>(null);

  // Batch & Creator Packs interactive viewer
  const [batchCode, setBatchCode] = useState('');
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [packMcqAnswers, setPackMcqAnswers] = useState<Record<string, number>>({});
  const [packCqAnswers, setPackCqAnswers] = useState<Record<string, Record<string, string>>>({});
  const [packCqImages, setPackCqImages] = useState<Record<string, string[]>>({});
  const [cqImageBusyId, setCqImageBusyId] = useState<string | null>(null);
  const [cqImgNotice, setCqImgNotice] = useState<string | null>(null);
  const [cqLightboxSrc, setCqLightboxSrc] = useState<string | null>(null);
  const [expandedCqReader, setExpandedCqReader] = useState<{
    packTitle: string;
    subject: string;
    qNumber: number;
    stem: string;
    subQuestions: string[];
    expectedParts: 3 | 4;
    solutionParts: CqSolutionPart[] | null;
    cleanedAnswer: string;
    explanation?: string;
    audioNoteId?: string;
    canShowSolution: boolean;
    studentWrittenCq?: string;
    submittedPhotos?: WrittenAnswerImageItem[];
  } | null>(null);
  const [cqReaderScale, setCqReaderScale] = useState<'md' | 'lg' | 'xl'>('lg');
  const [openPackAnswerIds, setOpenPackAnswerIds] = useState<Record<string, boolean>>({});
  const [timedExamPackId, setTimedExamPackId] = useState<string | null>(null);
  const [timedExamLeftSec, setTimedExamLeftSec] = useState<number>(0);
  const [timedExamSubmitted, setTimedExamSubmitted] = useState<Record<string, boolean>>({});
  const [shuffleSeed, setShuffleSeed] = useState<number>(1);
  const [examStartedAtMs, setExamStartedAtMs] = useState<Record<string, number>>({});
  const [examCloudStatus, setExamCloudStatus] = useState<
    Record<string, 'saving' | 'saved' | 'local-only' | 'error'>
  >({});
  const [myExamResults, setMyExamResults] = useState<ExamResultRecord[]>([]);
  const [examLeaderboardRows, setExamLeaderboardRows] = useState<ExamLeaderboardEntry[]>([]);
  const [scholarLeaderboardRows, setScholarLeaderboardRows] = useState<ScholarLeaderboardEntry[]>([]);
  const [lbExamFilter, setLbExamFilter] = useState<string>('all');
  const [lbBatchFilter, setLbBatchFilter] = useState<string>('all');
  const [audioNotesCache, setAudioNotesCache] = useState<Record<string, string>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [audioErrorId, setAudioErrorId] = useState<string | null>(null);
  const [certPreview, setCertPreview] = useState<CertificatePayload | null>(null);
  const [revisionQuiz, setRevisionQuiz] = useState<{
    title: string;
    items: CreatorQuestionItem[];
    answers: Record<string, number>;
    submitted: boolean;
  } | null>(null);
  const [aiRevBusy, setAiRevBusy] = useState(false);
  const [aiRevError, setAiRevError] = useState<string | null>(null);
  const [flaggedItemIds, setFlaggedItemIds] = useState<Record<string, boolean>>({});
  const [readingMode, setReadingMode] = useState<boolean>(false);
  const [readingWarmPaper, setReadingWarmPaper] = useState<boolean>(true);
  const [savedWrongMcqIds, setSavedWrongMcqIds] = useState<
    Record<string, { fc?: boolean; mk?: boolean }>
  >({});
  const questionCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const submittedAttemptRef = useRef<Record<string, number>>({});

  const effectiveLivePeers = useMemo(() => {
    const src = livePeers.length > 0 ? livePeers : scholarLeaderboardRows;
    const cutoff = nowTick - 5 * 60 * 1000;
    return src.filter((r) => r.isStudyingNow && (r.studyHeartbeatAt ?? 0) >= cutoff);
  }, [livePeers, scholarLeaderboardRows, nowTick]);

  useEffect(() => {
    const unsub = subscribeMyExamResults(authUser ?? null, (rows) => {
      setMyExamResults(rows);
    });
    return () => unsub();
  }, [authUser]);

  useEffect(() => {
    const unsubExamLb = subscribeExamLeaderboard((rows) => {
      setExamLeaderboardRows(rows);
    });
    const unsubScholarLb = subscribeScholarLeaderboard((rows) => {
      setScholarLeaderboardRows(rows);
    });
    return () => {
      unsubExamLb();
      unsubScholarLb();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'practice' || practiceSubTab !== 'live-exams') return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTab, practiceSubTab]);

  useEffect(() => {
    if (!timedExamPackId || timedExamSubmitted[timedExamPackId]) return;
    if (timedExamLeftSec <= 0) {
      setTimedExamSubmitted((prev) => ({ ...prev, [timedExamPackId]: true }));
      return;
    }
    const timer = window.setInterval(() => {
      setTimedExamLeftSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timedExamPackId, timedExamLeftSec, timedExamSubmitted]);

  const visibleCreatorPacks = useMemo(
    () =>
      state.creatorPacks.filter(
        (p) => state.settings.userRole === 'admin' || p.status !== 'draft'
      ),
    [state.creatorPacks, state.settings.userRole]
  );

  const liveExamPacks = useMemo(() => {
    const q = studySearch.trim().toLowerCase();
    return visibleCreatorPacks.filter((p) => {
      if (isPackStudyOnly(p)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        (p.batchTag || '').toLowerCase().includes(q)
      );
    });
  }, [visibleCreatorPacks, studySearch]);

  const studySheetPacks = useMemo(() => {
    const q = studySearch.trim().toLowerCase();
    return visibleCreatorPacks.filter((p) => {
      if (!isPackStudyOnly(p)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        (p.batchTag || '').toLowerCase().includes(q)
      );
    });
  }, [visibleCreatorPacks, studySearch]);

  const handlePlayVoiceNote = async (audioNoteId: string) => {
    if (!audioNoteId) return;
    if (audioNotesCache[audioNoteId]) return;
    setLoadingAudioId(audioNoteId);
    setAudioErrorId(null);
    try {
      const note = await getAudioNoteFromFirestore(audioNoteId);
      if (note?.dataUrl) {
        setAudioNotesCache((prev) => ({ ...prev, [audioNoteId]: note.dataUrl }));
      } else {
        setAudioErrorId(audioNoteId);
      }
    } catch {
      setAudioErrorId(audioNoteId);
    } finally {
      setLoadingAudioId(null);
    }
  };

  const getResultMeritInfo = (res: ExamResultRecord) => {
    const rows = examLeaderboardRows.filter((r) => r.packId === res.packId);
    const idx = rows.findIndex(
      (r) =>
        r.id === res.id ||
        (r.uid === res.uid &&
          Math.abs(r.score - res.score) < 0.01 &&
          r.durationSeconds === res.durationSeconds)
    );
    return {
      rank: idx >= 0 ? idx + 1 : null,
      totalParticipants: rows.length,
    };
  };

  const openCertificateForResult = (res: ExamResultRecord, pack?: CreatorContentPack) => {
    const merit = getResultMeritInfo(res);
    setCertPreview({
      studentName:
        state.studentProfile.fullName ||
        authUser?.displayName ||
        res.studentName ||
        state.settings.ownerName ||
        'Scholar',
      batchTag: pack?.batchTag || state.settings.unlockedBatches[0] || 'Public',
      examTitle: res.examTitle,
      subject: res.subject,
      score: res.score,
      maxScore: res.maxScore,
      percentage: res.percentage,
      correctCount: res.correctCount,
      wrongCount: res.wrongCount,
      totalQuestions: res.totalQuestions,
      durationSeconds: res.durationSeconds,
      contentType: res.contentType === 'cq' ? 'cq' : 'mcq',
      rank: merit.rank,
      totalParticipants: merit.totalParticipants,
      creatorComment: res.creatorComment,
      submittedAt: res.submittedAt,
      isBn,
    });
  };

  const weaknessAnalysis = useMemo(() => {
    const missedQuestions: Array<{
      key: string;
      subject: string;
      examTitle: string;
      item: CreatorQuestionItem;
    }> = [];
    const seenKeys = new Set<string>();
    const subjectStats: Record<string, { wrong: number; total: number }> = {};

    myExamResults.forEach((res) => {
      if (!res.resultPublished || res.contentType === 'cq') return;
      const pack = visibleCreatorPacks.find((p) => p.id === res.packId);
      if (!pack) return;
      const resolved = resolveCreatorPackItems(pack, 1, true);
      resolved.forEach((r, qIdx) => {
        if (!r.hasOptions) return;
        const picked = res.selectedAnswers?.[qIdx];
        if (!subjectStats[pack.subject]) {
          subjectStats[pack.subject] = { wrong: 0, total: 0 };
        }
        subjectStats[pack.subject].total += 1;
        if (picked === undefined || picked < 0 || picked !== r.correctIndex) {
          subjectStats[pack.subject].wrong += 1;
          const dedupKey = `${pack.subject}::${r.displayQuestion.slice(0, 80)}`;
          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            missedQuestions.push({
              key: `${pack.id}-${r.item.id}`,
              subject: pack.subject,
              examTitle: pack.title,
              item: {
                ...r.item,
                question: r.displayQuestion,
                options: r.mcqOpts,
                correctIndex: r.correctIndex,
                explanation: r.explanationText || r.item.explanation,
              },
            });
          }
        }
      });
    });

    const weakTopicTags: Record<string, number> = {};
    state.mockTests.forEach((mt) => {
      mt.weakTopics.forEach((wt) => {
        weakTopicTags[wt] = (weakTopicTags[wt] || 0) + 1;
      });
    });
    state.mistakes.forEach((mk) => {
      if (!mk.resolved) {
        const label = `${mk.subject}: ${mk.topic}`;
        weakTopicTags[label] = (weakTopicTags[label] || 0) + 1;
        if (!subjectStats[mk.subject]) {
          subjectStats[mk.subject] = { wrong: 1, total: 1 };
        } else {
          subjectStats[mk.subject].wrong += 1;
          subjectStats[mk.subject].total += 1;
        }
      }
    });

    const weakSubjects = Object.entries(subjectStats)
      .filter(([, st]) => st.wrong > 0)
      .map(([subj, st]) => ({
        subject: subj,
        wrong: st.wrong,
        total: Math.max(1, st.total),
        errorPct: Math.min(100, Math.round((st.wrong / Math.max(1, st.total)) * 100)),
      }))
      .sort((a, b) => b.wrong - a.wrong || b.errorPct - a.errorPct);

    const topWeakTags = Object.entries(weakTopicTags)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      missedQuestions,
      weakSubjects,
      topWeakTags,
    };
  }, [myExamResults, visibleCreatorPacks, state.mockTests, state.mistakes]);

  const startMissedRevisionTest = () => {
    setAiRevError(null);
    if (weaknessAnalysis.missedQuestions.length > 0) {
      setRevisionQuiz({
        title: isBn
          ? `অটো উইকনেস রিভিশন টেস্ট (${weaknessAnalysis.missedQuestions.length}টি ভুল প্রশ্ন)`
          : `Auto Weakness Revision Test (${weaknessAnalysis.missedQuestions.length} Missed MCQs)`,
        items: weaknessAnalysis.missedQuestions.slice(0, 30).map((m) => m.item),
        answers: {},
        submitted: false,
      });
      return;
    }
    const targetSubj = weaknessAnalysis.weakSubjects[0]?.subject;
    const samplePool = targetSubj
      ? PRACTICE_MCQ_BANK.filter((q) => q.subject.toLowerCase().includes(targetSubj.toLowerCase()))
      : PRACTICE_MCQ_BANK;
    const chosenPool = samplePool.length > 0 ? samplePool : PRACTICE_MCQ_BANK;
    setRevisionQuiz({
      title: isBn ? 'স্যাম্পল দুর্বল টপিক রিভিশন কুইজ' : 'Targeted Weakness Practice Quiz',
      items: chosenPool.slice(0, 15).map((q) => ({
        id: `sample-rev-${q.id}`,
        type: 'mcq' as const,
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        answer: q.options[q.correctIndex] || '',
        explanation: q.explanation,
      })),
      answers: {},
      submitted: false,
    });
  };

  const generateAiWeaknessRevision = async () => {
    setAiRevBusy(true);
    setAiRevError(null);
    try {
      const topSubject =
        weaknessAnalysis.weakSubjects[0]?.subject ||
        allSubjects[0] ||
        'Physics';
      const topTopics =
        weaknessAnalysis.topWeakTags.map(([t]) => t).slice(0, 3).join(', ') || topSubject;
      const sampleSnippets = weaknessAnalysis.missedQuestions
        .slice(0, 5)
        .map((m, idx) => `${idx + 1}. ${m.item.question.slice(0, 120)}`)
        .join('\n');

      const promptText = isBn
        ? `শিক্ষার্থীর দুর্বল বিষয়: ${topSubject}। দুর্বল টপিক: ${topTopics}। ${
            sampleSnippets ? `সাম্প্রতিক ভুল করা কিছু প্রশ্ন:\n${sampleSnippets}\n` : ''
          }এই দুর্বলতাগুলো কাটিয়ে ওঠার জন্য ১০টি মানসম্মত অনুশীলনী MCQ (৪টি অপশন, সঠিক উত্তর index ও সংক্ষিপ্ত ব্যাখ্যাসহ) বাংলায় তৈরি করো।`
        : `Student weak subject: ${topSubject}. Weak topics: ${topTopics}. ${
            sampleSnippets ? `Sample missed questions:\n${sampleSnippets}\n` : ''
          }Generate 10 high-yield targeted revision MCQs with 4 options, correctIndex, and concise explanation.`;

      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'mcq',
          subject: topSubject,
          academicLevel: state.settings.academicLevel,
          language: isBn ? 'bn' : 'en',
          count: 10,
          prompt: promptText,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `AI returned ${res.status}`);
      }
      const rawQuestions = Array.isArray(data?.questions)
        ? data.questions
        : Array.isArray(data?.mcqs)
          ? data.mcqs
          : [];
      if (rawQuestions.length === 0) {
        throw new Error(isBn ? 'AI থেকে কোনো MCQ পাওয়া যায়নি।' : 'No MCQs returned by AI.');
      }
      const items: CreatorQuestionItem[] = rawQuestions.map((q: Record<string, unknown>, idx: number) => {
        const opts =
          Array.isArray(q.options) && q.options.length >= 2
            ? q.options.slice(0, 4).map((o) => stripLeadingOptionMarker(String(o)))
            : ['ক', 'খ', 'গ', 'ঘ'];
        while (opts.length < 4) opts.push('—');
        const cIdx =
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4
            ? q.correctIndex
            : 0;
        return {
          id: `ai-rev-${Date.now()}-${idx}`,
          type: 'mcq',
          question: String(q.question || `Revision Question ${idx + 1}`),
          options: opts,
          correctIndex: cIdx,
          answer: opts[cIdx] || opts[0],
          explanation: String(q.explanation || ''),
        };
      });
      setRevisionQuiz({
        title: isBn
          ? `🤖 AI উইকনেস রিভিশন প্যাক — ${topSubject} (${items.length} MCQ)`
          : `🤖 AI Weakness Revision — ${topSubject} (${items.length} MCQs)`,
        items,
        answers: {},
        submitted: false,
      });
    } catch (err) {
      setAiRevError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'AI রিভিশন তৈরি করা যায়নি।'
            : 'Could not generate AI revision pack.'
      );
    } finally {
      setAiRevBusy(false);
    }
  };

  // Auto-submit exam result (MCQ or Written CQ) to Firestore & MockTest history whenever a pack exam is finalized
  useEffect(() => {
    visibleCreatorPacks.forEach((pack) => {
      if (!timedExamSubmitted[pack.id]) return;
      const attemptKey = examStartedAtMs[pack.id] || 1;
      if (submittedAttemptRef.current[pack.id] === attemptKey) return;

      const resolved = resolveCreatorPackItems(pack, shuffleSeed);
      const isCqExam = pack.contentType === 'cq';
      const totalMcqCount = resolved.filter((r) => r.hasOptions).length;

      if (isCqExam) {
        if (resolved.length === 0) return;
        submittedAttemptRef.current[pack.id] = attemptKey;

        const marksPerCq = Number(pack.examSettings?.marksPerQuestion ?? 10) || 10;
        const maxScore = Math.round(resolved.length * marksPerCq * 100) / 100;
        const writtenAnswers = resolved.map((r) =>
          serializeStudentCqAnswers(packCqAnswers[r.item.id], pack.subject)
        );
        const writtenAnswerImages: WrittenAnswerImageItem[] = [];
        resolved.forEach((r, qIdx) => {
          (packCqImages[r.item.id] || []).forEach((dataUrl) => {
            if (writtenAnswerImages.length < 18) {
              writtenAnswerImages.push({ qIndex: qIdx, dataUrl });
            }
          });
        });
        const answeredCqCount = resolved.filter(
          (r, i) =>
            writtenAnswers[i].trim().length > 0 ||
            (packCqImages[r.item.id]?.length ?? 0) > 0
        ).length;
        const spentSec = examStartedAtMs[pack.id]
          ? Math.max(1, Math.round((Date.now() - examStartedAtMs[pack.id]) / 1000))
          : Math.max(30, answeredCqCount * 180);

        onRecordMockTest({
          title: pack.title,
          mode: 'creator',
          subject: pack.subject,
          score: 0,
          total: maxScore,
          durationSeconds: spentSec,
          date: todayKey,
          weakTopics: [],
          packId: pack.id,
          resultPublished: false,
        });

        setExamCloudStatus((prev) => ({ ...prev, [pack.id]: 'saving' }));
        void submitExamResultToFirestore(
          {
            packId: pack.id,
            examTitle: pack.title,
            subject: pack.subject,
            batchTag: pack.batchTag || 'Public',
            score: 0,
            maxScore,
            correctCount: 0,
            wrongCount: 0,
            totalQuestions: resolved.length,
            durationSeconds: spentSec,
            contentType: 'cq',
            writtenAnswers,
            writtenAnswerImages,
            studentName:
              state.studentProfile.fullName || authUser?.displayName || state.settings.ownerName,
          },
          authUser
        )
          .then((res) => {
            setExamCloudStatus((prev) => ({
              ...prev,
              [pack.id]: res.savedToCloud ? 'saved' : 'local-only',
            }));
          })
          .catch(() => {
            setExamCloudStatus((prev) => ({ ...prev, [pack.id]: 'error' }));
          });
        return;
      }

      if (totalMcqCount === 0) return;

      submittedAttemptRef.current[pack.id] = attemptKey;

      const marksPerQ = Number(pack.examSettings?.marksPerQuestion ?? 1) || 1;
      const negPerQ = Number(pack.examSettings?.negativeMarks ?? 0) || 0;
      const answeredMcqCount = resolved.filter(
        (r) => r.hasOptions && packMcqAnswers[r.item.id] !== undefined
      ).length;
      const correctMcqCount = resolved.filter(
        (r) => r.hasOptions && packMcqAnswers[r.item.id] === r.correctIndex
      ).length;
      const wrongMcqCount = Math.max(0, answeredMcqCount - correctMcqCount);
      const netScore =
        Math.round((correctMcqCount * marksPerQ - wrongMcqCount * negPerQ) * 100) / 100;
      const maxScore = Math.round(totalMcqCount * marksPerQ * 100) / 100;
      const spentSec = examStartedAtMs[pack.id]
        ? Math.max(1, Math.round((Date.now() - examStartedAtMs[pack.id]) / 1000))
        : Math.max(10, answeredMcqCount * 20);

      // Map display index back to original option index for Creator answer-sheet inspection
      const selectedOrigAnswers = resolved.map((r) => {
        const displayIdx = packMcqAnswers[r.item.id];
        if (displayIdx === undefined) return -1;
        return r.origIndices[displayIdx] ?? displayIdx;
      });

      onRecordMockTest({
        title: pack.title,
        mode: 'creator',
        subject: pack.subject,
        score: Math.max(0, netScore),
        total: maxScore,
        durationSeconds: spentSec,
        date: todayKey,
        weakTopics: wrongMcqCount > 0 ? [`${pack.subject}: ${pack.title}`] : [],
        packId: pack.id,
        resultPublished: false,
      });

      setExamCloudStatus((prev) => ({ ...prev, [pack.id]: 'saving' }));
      void submitExamResultToFirestore(
        {
          packId: pack.id,
          examTitle: pack.title,
          subject: pack.subject,
          batchTag: pack.batchTag || 'Public',
          score: netScore,
          maxScore,
          correctCount: correctMcqCount,
          wrongCount: wrongMcqCount,
          totalQuestions: totalMcqCount,
          durationSeconds: spentSec,
          contentType: 'mcq',
          selectedAnswers: selectedOrigAnswers,
          studentName:
            state.studentProfile.fullName || authUser?.displayName || state.settings.ownerName,
        },
        authUser
      )
        .then((res) => {
          setExamCloudStatus((prev) => ({
            ...prev,
            [pack.id]: res.savedToCloud ? 'saved' : 'local-only',
          }));
        })
        .catch(() => {
          setExamCloudStatus((prev) => ({ ...prev, [pack.id]: 'error' }));
        });
    });
  }, [
    timedExamSubmitted,
    visibleCreatorPacks,
    examStartedAtMs,
    shuffleSeed,
    packMcqAnswers,
    packCqAnswers,
    packCqImages,
    authUser,
    state.studentProfile.fullName,
    state.settings.ownerName,
    todayKey,
    onRecordMockTest,
  ]);

  const notify = (msg: string) => {
    setPlanNotice(msg);
    window.setTimeout(() => setPlanNotice(null), 3200);
  };

  const handleUploadCqPhotos = async (
    packItemIds: string[],
    itemId: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setCqImageBusyId(itemId);
    setCqImgNotice(null);
    try {
      const existingTotal = packItemIds.reduce(
        (acc, id) => acc + (packCqImages[id]?.length ?? 0),
        0
      );
      const slotsLeft = Math.max(0, 18 - existingTotal);
      if (slotsLeft <= 0) {
        setCqImgNotice(
          isBn
            ? 'একটি পরীক্ষায় সর্বোচ্চ ১৮টি খাতার ছবি যুক্ত করা যাবে।'
            : 'Maximum 18 answer photos allowed per exam.'
        );
        return;
      }

      const incoming = Array.from(files).slice(0, slotsLeft);
      const compressedList: string[] = [];
      for (const file of incoming) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const dataUrl = await compressHandwrittenAnswerImage(file);
          compressedList.push(dataUrl);
        } catch {
          // Skip unreadable image file
        }
      }

      if (compressedList.length > 0) {
        setPackCqImages((prev) => ({
          ...prev,
          [itemId]: [...(prev[itemId] || []), ...compressedList],
        }));
      }
      if (files.length > slotsLeft) {
        setCqImgNotice(
          isBn
            ? 'সর্বোচ্চ ১৮টি ছবি সীমার কারণে অতিরিক্ত ছবি বাদ দেওয়া হয়েছে।'
            : 'Some files were skipped because the 18-photo limit per exam was reached.'
        );
      }
    } finally {
      setCqImageBusyId(null);
    }
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask(title.trim(), subject, priority, date, recurring);
    setTitle('');
  };

  const beginEdit = (t: StudyTask) => {
    setEditingTaskId(t.id);
    setEditTitle(t.title);
    setEditSubject(t.subject);
    setEditPriority(t.priority);
    setEditDate(t.date);
  };

  const saveEdit = () => {
    if (!editingTaskId || !editTitle.trim()) return;
    onEditTask(editingTaskId, {
      title: editTitle.trim(),
      subject: editSubject,
      priority: editPriority,
      date: editDate,
    });
    setEditingTaskId(null);
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    onAddExam(examTitle.trim(), examSubject, examDate);
    setExamTitle('');
  };

  const handleAutoPlan = () => {
    const added = onAutoGeneratePlan();
    if (added > 0) {
      notify(
        isBn
          ? `আসন্ন পরীক্ষার কাউন্টডাউন অনুযায়ী ${added}টি স্মার্ট স্টাডি টাস্ক তৈরি হয়েছে!`
          : `Generated ${added} smart study task(s) from your exam countdowns!`
      );
    } else {
      notify(
        isBn
          ? 'আগে একটি আসন্ন পরীক্ষা যোগ করুন অথবা আজকের প্ল্যান আগেই তৈরি আছে।'
          : 'Add an upcoming exam countdown first, or daily tasks are already up to date.'
      );
    }
  };

  const handleCreateChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapName.trim()) return;
    onAddChapter(
      chapSubject,
      chapName.trim(),
      Math.max(1, Math.min(100, Number(chapLectures) || 10)),
      Math.max(10, Math.min(240, Number(chapLecMins) || 45))
    );
    setChapName('');
  };

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'pending') return state.tasks.filter((t) => !t.done);
    if (taskFilter === 'done') return state.tasks.filter((t) => t.done);
    return state.tasks;
  }, [state.tasks, taskFilter]);

  const pendingCount = state.tasks.filter((t) => !t.done).length;
  const doneCount = state.tasks.filter((t) => t.done).length;

  // Lecture & Syllabus stats
  const syllabusStats = useMemo(() => {
    const totalChapters = state.chapters.length;
    const avgMastery =
      totalChapters > 0
        ? Math.round(
            state.chapters.reduce((acc, c) => acc + c.progressPercent, 0) / totalChapters
          )
        : 0;
    let totalLectures = 0;
    let doneLectures = 0;
    let remainingMinutes = 0;
    state.chapters.forEach((c) => {
      const tot = c.lecturesTotal ?? 0;
      const done = Math.min(tot, c.lecturesCompleted ?? 0);
      const avg = c.lectureAvgMinutes ?? 45;
      totalLectures += tot;
      doneLectures += done;
      remainingMinutes += Math.max(0, tot - done) * avg;
    });
    return {
      totalChapters,
      avgMastery,
      totalLectures,
      doneLectures,
      remainingHours: (remainingMinutes / 60).toFixed(1),
    };
  }, [state.chapters]);

  const visibleChapters = useMemo(() => {
    return state.chapters.filter((ch) => {
      if (chapFilterBookmarked && !ch.bookmarked) return false;
      if (chapSubjectFilter !== 'ALL' && ch.subject !== chapSubjectFilter) return false;
      return true;
    });
  }, [chapFilterBookmarked, chapSubjectFilter, state.chapters]);

  // Flashcards SRS 2.0 due queue & progression
  const filteredFlashcards = useMemo(() => {
    return state.flashcards.filter(
      (f) => fcSubjectFilter === 'ALL' || f.subject === fcSubjectFilter
    );
  }, [fcSubjectFilter, state.flashcards]);

  const dueFlashcards = useMemo(() => {
    return filteredFlashcards.filter((f) => f.nextReviewDate <= todayKey);
  }, [filteredFlashcards, todayKey]);

  const masteredFlashcardsCount = useMemo(() => {
    return state.flashcards.filter((f) => f.stageDays >= 15).length;
  }, [state.flashcards]);

  const deckCards =
    fcQueueMode === 'due' && dueFlashcards.length > 0 ? dueFlashcards : filteredFlashcards;
  const activeCard = deckCards.length > 0 ? deckCards[fcIndex % deckCards.length] : null;

  const nextStageAfterGood = (current: 1 | 3 | 7 | 15 | 30): 1 | 3 | 7 | 15 | 30 => {
    if (current === 1) return 3;
    if (current === 3) return 7;
    if (current === 7) return 15;
    return 30;
  };

  const nextStageAfterEasy = (current: 1 | 3 | 7 | 15 | 30): 1 | 3 | 7 | 15 | 30 => {
    if (current === 1) return 7;
    if (current === 3) return 15;
    return 30;
  };

  const handleRateFlashcard = (stageDays: 1 | 3 | 7 | 15 | 30) => {
    if (!activeCard) return;
    onUpdateFlashcard(activeCard.id, {
      stageDays,
      nextReviewDate: addDaysToDateKey(todayKey, stageDays),
      reviewCount: activeCard.reviewCount + 1,
    });
    setFcFlipped(false);
    setFcIndex((i) => i + 1);
  };

  const handleLoadStarterFlashcards = () => {
    const starterDeck: Array<{ subject: string; topic: string; front: string; back: string }> = [
      {
        subject: 'Biology',
        topic: 'Human Physiology · Heart',
        front: 'মানব হৃদপিণ্ডের স্বাভাবিক পেসমেকার কোনটি ও এর স্পন্দন হার কত?',
        back: 'SA Node (Sinoatrial Node) — ডান অলিন্দের প্রাচীরে অবস্থিত; স্বাভাবিক হার ৭০–৮০ বার/মিনিট।',
      },
      {
        subject: 'Biology',
        topic: 'Respiration · Krebs Cycle',
        front: 'প্রতিটি অ্যাসিটাইল-CoA অণু ক্রেবস চক্রে প্রবেশ করলে কয়টি NADH ও FADH2 উৎপন্ন হয়?',
        back: '৩টি NADH, ১টি FADH2 এবং ১টি GTP (মোট ১২ ATP সমতুল্য প্রতি চক্রে)।',
      },
      {
        subject: 'Physics',
        topic: 'Thermodynamics · Carnot Engine',
        front: 'কার্নো ইঞ্জিনের দক্ষতা (η) সূত্রটি কী?',
        back: 'η = 1 - (T2 / T1), যেখানে T1 = উৎসের তাপমাত্রা (কেলভিন) এবং T2 = গ্রাহকের তাপমাত্রা (কেলভিন)।',
      },
      {
        subject: 'Physics',
        topic: 'Electrostatics · Gauss Law',
        front: 'গাউসের সূত্র অনুযায়ী আবদ্ধ তলের মোট তড়িৎ ফ্লাক্স (Φ) সমান কী?',
        back: 'Φ = q_enclosed / ε₀ (আবদ্ধ মোট আধান ÷ শূন্য মাধ্যমের ভেদ্যতা)।',
      },
      {
        subject: 'Chemistry',
        topic: 'Organic ·SN1 vs SN2',
        front: 'SN1 এবং SN2 বিক্রিয়ার সক্রিয়তার ক্রম (Alkyl Halide) কী?',
        back: 'SN1: 3° > 2° > 1° > CH3X (কার্বোক্যাটায়ন স্থায়িত্ব)। SN2: CH3X > 1° > 2° > 3° (স্টেরিক বাধা কম)।',
      },
      {
        subject: 'Chemistry',
        topic: 'Quantitative · pH Buffer',
        front: 'অ্যাসিডিক বাফার দ্রবণের হেন্ডারসন-হ্যাসেলবাল্ক সমীকরণ কী?',
        back: 'pH = pKa + log([Salt] / [Acid])।',
      },
      {
        subject: 'Higher Mathematics',
        topic: 'Calculus · Standard Limit',
        front: 'lim (x→0) (sin x / x) এবং lim (x→0) (1 + x)^(1/x) এর মান কত?',
        back: 'lim(sin x / x) = 1 (x রেডিয়ানে) এবং lim(1 + x)^(1/x) = e ≈ 2.718।',
      },
      {
        subject: 'English',
        topic: 'Medical Grammar · Subjunctive',
        front: 'Which verb form follows "It is essential that he ___ on time"?',
        back: 'Base form ("be"): "It is essential that he be on time." (Mandative Subjunctive).',
      },
    ];

    const existingFronts = new Set(state.flashcards.map((f) => f.front.trim().toLowerCase()));
    let added = 0;
    starterDeck.forEach((card) => {
      if (!existingFronts.has(card.front.trim().toLowerCase())) {
        onAddFlashcard({
          front: card.front,
          back: card.back,
          subject: card.subject,
          topic: card.topic,
          stageDays: 1,
          nextReviewDate: todayKey,
        });
        added += 1;
      }
    });
    notify(
      added > 0
        ? isBn
          ? `HSC ও মেডিকেল প্রস্তুতির ${added}টি SRS 2.0 ফ্ল্যাশকার্ড যোগ হয়েছে!`
          : `Added ${added} HSC/Medical starter SRS 2.0 flashcards!`
        : isBn
          ? 'স্টার্টার ডেকের সব কার্ড আগেই যোগ করা আছে।'
          : 'Starter deck cards are already in your collection.'
    );
  };

  // Filtered digital notes
  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return state.digitalNotes;
    return state.digitalNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.chapter.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [noteSearch, state.digitalNotes]);

  // MCQ Bank filter
  const visibleMCQs = useMemo(() => {
    return PRACTICE_MCQ_BANK.filter(
      (q) => mcqModeFilter === 'all' || q.mode === mcqModeFilter
    );
  }, [mcqModeFilter]);

  const handleSubmitMCQTest = () => {
    let score = 0;
    const weakSet = new Set<string>();
    visibleMCQs.forEach((q) => {
      const picked = mcqAnswers[q.id];
      if (picked === q.correctIndex) {
        score++;
      } else {
        weakSet.add(`${q.subject}: ${q.topic}`);
        onAddMistake({
          subject: q.subject,
          topic: q.topic,
          source: `Practice MCQ (${q.mode.toUpperCase()})`,
          questionSummary: q.question,
          mistakeReason:
            picked === undefined ? 'Skipped / Unanswered' : `Picked "${q.options[picked]}"`,
          correction: `${q.options[q.correctIndex]} — ${q.explanation}`,
          resolved: false,
        });
      }
    });
    setMcqSubmitted(true);
    onRecordMockTest({
      title: `${mcqModeFilter.toUpperCase()} Practice Quiz (${visibleMCQs.length} Qs)`,
      mode: mcqModeFilter === 'medical' ? 'medical' : 'hsc',
      subject: mcqModeFilter === 'all' ? 'Mixed' : mcqModeFilter.toUpperCase(),
      score,
      total: visibleMCQs.length,
      durationSeconds: visibleMCQs.length * 45,
      date: todayKey,
      weakTopics: Array.from(weakSet),
    });
  };

  const handleUploadPDFResource = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const stored = await saveResourceFileToIDB(file);
      if (!stored) {
        setResNotice(isBn ? 'ফাইল সংরক্ষণ ব্যর্থ হয়েছে।' : 'Could not store file in IndexedDB.');
        return;
      }
      onAddResource({
        title: resTitle.trim() || file.name,
        subject: resSubject,
        kind: 'pdf',
        urlOrFilename: file.name,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
        idbKey: stored.id,
      });
      setResTitle('');
      setResNotice(
        isBn
          ? `"${file.name}" IndexedDB-তে সংরক্ষিত হয়েছে।`
          : `"${file.name}" stored locally in IndexedDB.`
      );
      window.setTimeout(() => setResNotice(null), 3000);
    } catch {
      setResNotice(isBn ? 'ফাইল সংরক্ষণ ব্যর্থ হয়েছে।' : 'Could not store file in IndexedDB.');
    }
  };

  const handleOpenResource = async (r: StudyResource) => {
    if (r.kind === 'link') {
      const cleanUrl = /^https?:\/\//i.test(r.urlOrFilename)
        ? r.urlOrFilename
        : `https://${r.urlOrFilename}`;
      const a = document.createElement('a');
      a.href = cleanUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    if (r.idbKey) {
      const stored = await getResourceFileFromIDB(r.idbKey);
      if (!stored) {
        setResNotice(isBn ? 'লোকাল ফাইল খুঁজে পাওয়া যায়নি।' : 'Stored file not found in IndexedDB.');
        return;
      }
      const a = document.createElement('a');
      a.href = stored.dataUrl;
      a.download = stored.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const renderVoiceNoteBlock = (audioNoteId?: string) => {
    if (!audioNoteId) return null;
    const cachedUrl = audioNotesCache[audioNoteId];
    const isBusy = loadingAudioId === audioNoteId;
    const hasErr = audioErrorId === audioNoteId;
    return (
      <div
        className="mt-2 p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
        style={{ background: 'rgba(130, 228, 237, 0.08)', borderColor: 'rgba(130, 228, 237, 0.35)' }}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--fm-cyan)' }}>
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{isBn ? '🎙️ ক্রিয়েটরের ভয়েস ব্যাখ্যা' : '🎙️ Creator Voice Explanation'}</span>
        </div>
        {cachedUrl ? (
          <audio src={cachedUrl} controls className="h-8 max-w-full sm:max-w-[280px]" />
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handlePlayVoiceNote(audioNoteId)}
              className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--fm-cyan)', borderColor: 'var(--fm-cyan)' }}
            >
              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
              <span>{isBusy ? (isBn ? 'লোড হচ্ছে...' : 'Loading...') : isBn ? 'অডিও ব্যাখ্যা শুনুন' : 'Listen Voice Note'}</span>
            </button>
            {hasErr && (
              <span className="text-[10px]" style={{ color: 'var(--fm-red)' }}>
                {isBn ? 'অডিও পাওয়া যায়নি' : 'Audio unavailable'}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Tabs */}
      <section className="fm-hero p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            {isExamMode ? (
              <ClipboardCheck className="w-6 h-6" style={{ color: 'var(--fm-cyan)' }} />
            ) : (
              <ListTodo className="w-6 h-6" style={{ color: 'var(--fm-accent)' }} />
            )}
            <span>
              {isExamMode
                ? isBn ? 'লাইভ এক্সাম হল ও মেরিট সেন্টার' : 'Live Exam Hall & Merit Hub'
                : isBn ? 'একাডেমিক ও স্টাডি ম্যানেজমেন্ট' : 'Academic & Study Hub'}
            </span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isExamMode
              ? isBn
                ? 'ক্রিয়েটরের শিডিউলড লাইভ পরীক্ষা, OMR নেভিগেটর, CQ খাতা আপলোড ও রিয়েল-টাইম মেরিট র‍্যাঙ্কিং'
                : 'Creator live MCQ & CQ exams, OMR question navigator, written sheet upload & real-time leaderboard'
              : state.settings.academicMode === 'medical' || state.settings.academicLevel === 'admission'
                ? isBn
                  ? 'মেডিকেল ও বিশ্ববিদ্যালয় এডমিশন · টাস্ক, সিলেবাস, ফ্ল্যাশকার্ড ও স্টাডি শিট'
                  : 'Admission Mode · Tasks, syllabus, flashcards, notes & study sheets'
                : state.settings.academicLevel === 'junior'
                  ? isBn
                    ? '৬ষ্ঠ–৮ম শ্রেণি (জুনিয়র) · টাস্ক, সিলেবাস ও প্র্যাকটিস শিট'
                    : 'Junior (Class 6–8) · Tasks, syllabus & practice sheets'
                  : state.settings.academicLevel === 'ssc'
                    ? isBn
                      ? 'SSC (৯ম–১০ম শ্রেণি) · টাস্ক, সিলেবাস, ফ্ল্যাশকার্ড ও স্টাডি শিট'
                      : 'SSC (Class 9–10) · Tasks, syllabus, flashcards & study sheets'
                    : isBn
                      ? 'HSC একাডেমিক মোড · টাস্ক, সিলেবাস, ফ্ল্যাশকার্ড ও স্টাডি শিট'
                      : 'HSC Academic Mode · Tasks, syllabus, flashcards & study sheets'}
          </p>
        </div>

        {!isExamMode && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            {(
              [
                { id: 'tasks', label: isBn ? 'টাস্ক ও রুটিন' : 'Tasks & Routine' },
                { id: 'syllabus', label: isBn ? 'সিলেবাস ও ব্যাচ' : 'Syllabus & Batch' },
                { id: 'flashcards', label: isBn ? `ফ্ল্যাশকার্ড (${state.flashcards.length})` : `Flashcards (${state.flashcards.length})` },
                { id: 'notebook', label: isBn ? 'নোটস ও ভুল' : 'Notes & Mistakes' },
                { id: 'practice', label: isBn ? 'স্টাডি শিট ও ফাইল' : 'Sheets & Files' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  background: activeTab === tab.id ? 'var(--fm-accent)' : 'transparent',
                  color: activeTab === tab.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {planNotice && (
        <div
          className="px-4 py-3 rounded-xl border text-xs font-bold"
          style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
        >
          {planNotice}
        </div>
      )}

      {/* TAB 1: TASKS, RECURRING & EXAMS */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-7 fm-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">
                {isBn ? 'দৈনিক ও পুনরাবৃত্তি টাস্ক' : 'Daily & Recurring Tasks'}
              </h2>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: isBn ? `সব (${state.tasks.length})` : `All (${state.tasks.length})` },
                    { id: 'pending', label: isBn ? `বাকি (${pendingCount})` : `Pending (${pendingCount})` },
                    { id: 'done', label: isBn ? `সম্পন্ন (${doneCount})` : `Done (${doneCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTaskFilter(tab.id)}
                    className="px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer"
                    style={{
                      background: taskFilter === tab.id ? 'var(--fm-accent)' : 'var(--fm-input)',
                      color: taskFilter === tab.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                      borderColor: taskFilter === tab.id ? 'var(--fm-accent)' : 'var(--fm-line)',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isBn ? 'নতুন অধ্যায় বা টাস্ক লিখুন...' : 'New chapter or study goal...'}
                  className="fm-input sm:col-span-5 px-3.5 py-2.5 text-sm"
                />
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="fm-input sm:col-span-3 px-2.5 py-2.5 text-xs"
                >
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="fm-input sm:col-span-2 px-2.5 py-2.5 text-xs"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <button type="submit" className="fm-btn-primary sm:col-span-2 py-2.5 px-3 text-xs flex items-center justify-center gap-1 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>{isBn ? 'যোগ' : 'Add'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="fm-input px-3 py-1.5 text-xs font-mono-num"
                />
                <select
                  value={recurring}
                  onChange={(e) => setRecurring(e.target.value as 'none' | 'daily' | 'weekly')}
                  className="fm-input px-3 py-1.5 text-xs"
                >
                  <option value="none">{isBn ? 'একবার (One-time)' : 'One-time task'}</option>
                  <option value="daily">{isBn ? 'প্রতিদিন (Daily Repeat)' : 'Daily Recurring'}</option>
                  <option value="weekly">{isBn ? 'সাপ্তাহিক (Weekly Repeat)' : 'Weekly Recurring'}</option>
                </select>
                <button
                  type="button"
                  onClick={handleAutoPlan}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer ml-auto"
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                  <span>{isBn ? 'অটো-প্ল্যান' : 'Auto-Plan Exams'}</span>
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredTasks.length === 0 ? (
                <div className="p-6 text-center text-xs rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  {isBn ? 'এই ফিল্টারে কোনো টাস্ক নেই।' : 'No tasks in this view.'}
                </div>
              ) : (
                filteredTasks.map((t) => {
                  const isEditing = editingTaskId === t.id;
                  if (isEditing) {
                    return (
                      <div
                        key={t.id}
                        className="p-3.5 rounded-xl border space-y-2.5"
                        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-accent)' }}
                      >
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="fm-input w-full px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={editSubject}
                            onChange={(e) => setEditSubject(e.target.value)}
                            className="fm-input px-2 py-1.5 text-xs"
                          >
                            {allSubjects.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                            className="fm-input px-2 py-1.5 text-xs"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="fm-input px-2 py-1.5 text-xs font-mono-num"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="fm-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{isBn ? 'বাতিল' : 'Cancel'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="fm-btn-primary px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isBn ? 'সেভ' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl border flex items-center justify-between gap-2"
                      style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(t.id)}
                        className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        <CheckCircle2
                          className="w-5 h-5 shrink-0"
                          style={{ color: t.done ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                        />
                        <div className="min-w-0">
                          <div className={`text-sm font-semibold truncate ${t.done ? 'line-through opacity-55' : ''}`}>
                            {t.title}
                          </div>
                          <div className="text-[11px] font-mono-num flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
                            <span>{t.subject} · {t.priority} · {t.date}</span>
                            {t.recurring && t.recurring !== 'none' && (
                              <span className="inline-flex items-center gap-0.5 font-bold" style={{ color: 'var(--fm-cyan)' }}>
                                <Repeat className="w-3 h-3" /> {t.recurring}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReorderTask(t.id, 'up')}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--fm-muted)' }}
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderTask(t.id, 'down')}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--fm-muted)' }}
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => beginEdit(t)}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--fm-cyan)' }}
                          aria-label="Edit task"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(t.id)}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          style={{ color: 'var(--fm-red)' }}
                          aria-label="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="xl:col-span-5 space-y-6">
            <div className="fm-card p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <CalendarClock className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'পরীক্ষার কাউন্টডাউন' : 'Exam Countdowns'}</span>
              </h2>

              <form onSubmit={handleCreateExam} className="space-y-2.5">
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder={isBn ? 'পরীক্ষার নাম (যেমন: মেডিকেল মডেল টেস্ট)' : 'Exam title (e.g., Medical Mock Test)'}
                  className="fm-input w-full px-3.5 py-2 text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={examSubject}
                    onChange={(e) => setExamSubject(e.target.value)}
                    className="fm-input px-2.5 py-2 text-xs"
                  >
                    {allSubjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="fm-input px-2.5 py-2 text-xs font-mono-num"
                  />
                  <button type="submit" className="fm-btn-primary px-3 py-2 text-xs cursor-pointer">
                    {isBn ? 'যোগ করুন' : 'Add Exam'}
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {state.exams.map((ex) => {
                  const days = daysUntilDate(ex.examDate);
                  return (
                    <div
                      key={ex.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-2"
                      style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{ex.title}</div>
                        <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                          {ex.subject} · {ex.examDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono-num text-sm font-extrabold" style={{ color: days <= 7 ? 'var(--fm-red)' : 'var(--fm-gold)' }}>
                          {days >= 0 ? `${days}d` : 'Past'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteExam(ex.id)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--fm-red)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="fm-card p-6 space-y-3">
              <h2 className="font-display text-base font-extrabold flex items-center gap-2">
                <PenLine className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'সেশন কুইক নোট ইনবক্স' : 'In-Session Quick Notes'}</span>
              </h2>
              {state.notes.length === 0 ? (
                <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'ফোকাস সেশন চলাকালীন নেওয়া নোটগুলো এখানে জমা থাকবে।'
                    : 'Notes captured inside the Focus Overlay appear here.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {state.notes.map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl border flex items-start justify-between gap-2"
                      style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs leading-relaxed">{n.text}</div>
                        <div className="text-[10px] mt-1" style={{ color: 'var(--fm-muted)' }}>
                          {n.subject}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!n.convertedToTask && (
                          <button
                            type="button"
                            onClick={() => onConvertNoteToTask(n.id)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ color: 'var(--fm-green)' }}
                            title={isBn ? 'টাস্কে রূপান্তর করুন' : 'Convert to task'}
                          >
                            <ArrowRightCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.id)}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ color: 'var(--fm-red)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: 4-LEVEL ACADEMIC SYLLABUS + BATCH ACCESS + LECTURE CALCULATOR */}
      {activeTab === 'syllabus' && (
        <section className="space-y-5">
          <div className="fm-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { mode: 'junior' as AcademicMode, level: 'junior' as AcademicLevel, label: isBn ? '৬ষ্ঠ–৮ম শ্রেণি' : 'Class 6–8' },
                    { mode: 'ssc' as AcademicMode, level: 'ssc' as AcademicLevel, label: isBn ? 'SSC (৯ম–১০ম)' : 'SSC (9–10)' },
                    { mode: 'hsc' as AcademicMode, level: 'hsc' as AcademicLevel, label: isBn ? 'HSC (১১–১২)' : 'HSC (11–12)' },
                    { mode: 'medical' as AcademicMode, level: 'admission' as AcademicLevel, label: isBn ? 'মেডিকেল / ভর্তি' : 'Medical / Adm.' },
                  ] as const
                ).map((item) => {
                  const active = state.settings.academicMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => {
                        onSetAcademicMode(item.mode);
                        onSetAcademicLevel?.(item.level);
                      }}
                      className="px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      style={{
                        background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                        color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                        borderColor: 'var(--fm-line)',
                      }}
                    >
                      {item.mode === 'medical' ? <Stethoscope className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const mode = state.settings.academicMode;
                  const added = onLoadPresetChapters(mode);
                  notify(
                    added > 0
                      ? isBn
                        ? `${mode.toUpperCase()} প্যাক থেকে ${added}টি অধ্যায় যোগ হয়েছে!`
                        : `Added ${added} preset ${mode.toUpperCase()} chapters!`
                      : isBn
                        ? 'এই প্যাকের সব অধ্যায় আগেই যুক্ত আছে।'
                        : 'All preset chapters for this mode are already loaded.'
                  );
                }}
                className="fm-btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--fm-cyan)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isBn
                    ? `${state.settings.academicMode.toUpperCase()} সিলেবাস লোড (${getPresetChaptersForMode(state.settings.academicMode).length})`
                    : `Load ${state.settings.academicMode.toUpperCase()} Syllabus (${getPresetChaptersForMode(state.settings.academicMode).length})`}
                </span>
              </button>
            </div>

            {/* Batch Code Access */}
            <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                <span className="font-bold">{isBn ? 'ব্যাচ কোড অ্যাক্সেস:' : 'Batch Access:'}</span>
                {state.settings.unlockedBatches.length === 0 ? (
                  <span style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'কোনো ব্যাচ আনলক করা হয়নি' : 'No private batch unlocked'}
                  </span>
                ) : (
                  state.settings.unlockedBatches.map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded-md border text-[11px] font-bold" style={{ borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}>
                      {tag}
                    </span>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const matched = matchBatchCode(batchCode);
                  if (!matched) {
                    setBatchNotice(isBn ? 'ভুল ব্যাচ কোড! (উদাহরণ: ZHN-HSC26)' : 'Invalid batch code (e.g. ZHN-HSC26).');
                    return;
                  }
                  onRedeemBatchCode?.(matched.code, matched.level);
                  setBatchCode('');
                  setBatchNotice(isBn ? `${matched.titleBn} আনলক হয়েছে!` : `Unlocked ${matched.code}!`);
                  window.setTimeout(() => setBatchNotice(null), 3500);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  placeholder={BATCH_CATALOG[2].code}
                  className="fm-input px-2.5 py-1.5 text-xs font-mono-num w-32"
                />
                <button type="submit" className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer">
                  {isBn ? 'আনলক' : 'Unlock'}
                </button>
              </form>
            </div>
            {batchNotice && (
              <div className="text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>{batchNotice}</div>
            )}
          </div>

          {/* Lecture Duration & Mastery Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="fm-card p-4">
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'মোট অধ্যায়' : 'Tracked Chapters'}
              </div>
              <div className="font-mono-num text-2xl font-extrabold mt-1">
                {syllabusStats.totalChapters}
              </div>
            </div>
            <div className="fm-card p-4">
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'গড় দক্ষতা' : 'Average Mastery'}
              </div>
              <div className="font-mono-num text-2xl font-extrabold mt-1" style={{ color: 'var(--fm-green)' }}>
                {syllabusStats.avgMastery}%
              </div>
            </div>
            <div className="fm-card p-4">
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'লেকচার সম্পন্ন' : 'Lectures Completed'}
              </div>
              <div className="font-mono-num text-2xl font-extrabold mt-1" style={{ color: 'var(--fm-cyan)' }}>
                {syllabusStats.doneLectures}/{syllabusStats.totalLectures}
              </div>
            </div>
            <div className="fm-card p-4">
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'বাকি লেকচার সময়' : 'Remaining Lecture Time'}
              </div>
              <div className="font-mono-num text-2xl font-extrabold mt-1" style={{ color: 'var(--fm-gold)' }}>
                {syllabusStats.remainingHours}h
              </div>
            </div>
          </div>

          <div className="fm-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">
                {isBn ? 'অধ্যায় ও লেকচার ক্যালকুলেটর' : 'Chapter & Lecture Progress'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={chapSubjectFilter}
                  onChange={(e) => setChapSubjectFilter(e.target.value)}
                  className="fm-input px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">{isBn ? 'সব বিষয়' : 'All Subjects'}</option>
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setChapFilterBookmarked((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer"
                  style={{
                    background: chapFilterBookmarked ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                    borderColor: chapFilterBookmarked ? 'var(--fm-gold)' : 'var(--fm-line)',
                    color: chapFilterBookmarked ? 'var(--fm-gold)' : 'var(--fm-muted)',
                  }}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বুকমার্ক' : 'Bookmarked'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateChapter} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={chapSubject}
                onChange={(e) => setChapSubject(e.target.value)}
                className="fm-input sm:col-span-3 px-3 py-2 text-xs"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={chapName}
                onChange={(e) => setChapName(e.target.value)}
                placeholder={isBn ? 'অধ্যায় / টপিকের নাম...' : 'Chapter / Topic name...'}
                className="fm-input sm:col-span-4 px-3.5 py-2 text-xs"
              />
              <input
                type="number"
                min={1}
                max={100}
                value={chapLectures}
                onChange={(e) => setChapLectures(e.target.value)}
                title="Total Lectures"
                placeholder="Lectures"
                className="fm-input sm:col-span-2 px-2.5 py-2 text-xs font-mono-num"
              />
              <input
                type="number"
                min={10}
                max={240}
                value={chapLecMins}
                onChange={(e) => setChapLecMins(e.target.value)}
                title="Minutes per Lecture"
                placeholder="Min/Lec"
                className="fm-input sm:col-span-1 px-2 py-2 text-xs font-mono-num"
              />
              <button type="submit" className="fm-btn-primary sm:col-span-2 py-2 px-3 text-xs cursor-pointer">
                {isBn ? 'অধ্যায় যোগ' : 'Add Chapter'}
              </button>
            </form>

            {visibleChapters.length === 0 ? (
              <div className="text-xs p-6 rounded-xl border text-center" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'কোনো অধ্যায় নেই। উপরের প্যাক লোড করুন বা নতুন অধ্যায় যোগ করুন।'
                  : 'No matching chapters. Load a preset pack or add a chapter above.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleChapters.map((ch) => {
                  const totalLec = ch.lecturesTotal ?? 10;
                  const doneLec = ch.lecturesCompleted ?? 0;
                  const avgMin = ch.lectureAvgMinutes ?? 45;
                  const remHrs = ((Math.max(0, totalLec - doneLec) * avgMin) / 60).toFixed(1);
                  return (
                    <div
                      key={ch.id}
                      className="p-4 rounded-xl border space-y-2.5"
                      style={{
                        background: 'var(--fm-input)',
                        borderColor: ch.bookmarked ? 'var(--fm-gold)' : 'var(--fm-line)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                            {ch.subject}
                          </div>
                          <div className="text-sm font-bold truncate" title={ch.chapterName}>
                            {ch.chapterName}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateChapter(ch.id, { bookmarked: !ch.bookmarked })}
                            className="p-1 cursor-pointer"
                            style={{ color: ch.bookmarked ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                            aria-label="Bookmark chapter"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteChapter(ch.id)}
                            className="p-1 cursor-pointer"
                            style={{ color: 'var(--fm-red)' }}
                            aria-label="Delete chapter"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={ch.progressPercent}
                          onChange={(e) => {
                            const pct = Number(e.target.value);
                            const status: ChapterStatus =
                              pct >= 100 ? 'mastered' : pct > 0 ? 'in-progress' : 'not-started';
                            onUpdateChapter(ch.id, { progressPercent: pct, status, updatedAt: Date.now() });
                          }}
                          className="flex-1 accent-[var(--fm-green)] cursor-pointer"
                        />
                        <span className="font-mono-num text-xs font-extrabold w-10 text-right" style={{ color: ch.progressPercent >= 100 ? 'var(--fm-green)' : 'var(--fm-gold)' }}>
                          {ch.progressPercent}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                        <div className="flex items-center gap-1.5 font-mono-num">
                          <span style={{ color: 'var(--fm-muted)' }}>
                            {isBn ? 'লেকচার:' : 'Lec:'} {doneLec}/{totalLec}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateChapter(ch.id, {
                                lecturesCompleted: Math.max(0, doneLec - 1),
                              })
                            }
                            className="fm-btn-secondary px-1.5 py-0.5 cursor-pointer"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextDone = Math.min(totalLec, doneLec + 1);
                              const autoPct = Math.round((nextDone / Math.max(1, totalLec)) * 100);
                              onUpdateChapter(ch.id, {
                                lecturesCompleted: nextDone,
                                progressPercent: Math.max(ch.progressPercent, autoPct),
                                status: autoPct >= 100 ? 'mastered' : 'in-progress',
                                updatedAt: Date.now(),
                              });
                            }}
                            className="fm-btn-secondary px-1.5 py-0.5 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        <span className="font-mono-num" style={{ color: 'var(--fm-gold)' }}>
                          {remHrs}h left
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: SRS FLASHCARDS 2.0 (1 / 3 / 7 / 15 / 30d Smart Interval) */}
      {activeTab === 'flashcards' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-5 fm-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Layers className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
                <span>{isBn ? 'SRS 2.0 ফ্ল্যাশকার্ড তৈরি' : 'SRS 2.0 Flashcard Maker'}</span>
              </h2>
              <button
                type="button"
                onClick={handleLoadStarterFlashcards}
                className="fm-btn-secondary px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--fm-cyan)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isBn ? 'HSC/মেডিকেল ডেক লোড' : 'Load HSC/Med Deck'}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!fcFront.trim() || !fcBack.trim()) return;
                onAddFlashcard({
                  front: fcFront.trim(),
                  back: fcBack.trim(),
                  subject: fcSubject,
                  topic: fcTopic.trim() || 'Core Recall',
                  stageDays: 1,
                  nextReviewDate: todayKey,
                });
                setFcFront('');
                setFcBack('');
                setFcTopic('');
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={fcSubject}
                  onChange={(e) => setFcSubject(e.target.value)}
                  className="fm-input px-3 py-2 text-xs"
                >
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={fcTopic}
                  onChange={(e) => setFcTopic(e.target.value)}
                  placeholder={isBn ? 'টপিক (যেমন: এনজাইম)' : 'Topic (e.g., Enzyme)'}
                  className="fm-input px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={2}
                value={fcFront}
                onChange={(e) => setFcFront(e.target.value)}
                placeholder={isBn ? 'প্রশ্ন / সূত্রের নাম (সামনের দিক)...' : 'Front: Question / Formula / Term...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={fcBack}
                onChange={(e) => setFcBack(e.target.value)}
                placeholder={isBn ? 'সঠিক উত্তর ও ব্যাখ্যা (পেছনের দিক)...' : 'Back: Answer & key recall cues...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <button type="submit" className="fm-btn-primary w-full py-2.5 text-xs cursor-pointer">
                {isBn ? 'ফ্ল্যাশকার্ড সেভ করুন' : 'Add to SRS 2.0 Recall Deck'}
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t text-center" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="font-mono-num text-base font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                  {dueFlashcards.length}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'আজকের রিভিউ' : 'Due Today'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="font-mono-num text-base font-extrabold" style={{ color: 'var(--fm-green)' }}>
                  {masteredFlashcardsCount}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'আয়ত্ত (১৫-৩০দ)' : 'Mastered 15d+'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="font-mono-num text-base font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                  {state.flashcards.length}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মোট কার্ড' : 'Total Cards'}
                </div>
              </div>
            </div>
          </section>

          <section className="xl:col-span-7 fm-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Clock className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'স্মার্ট স্পেসড রিপিটেশন ডেক (SRS 2.0)' : 'Smart Active Recall Deck (SRS 2.0)'}</span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={fcSubjectFilter}
                  onChange={(e) => {
                    setFcSubjectFilter(e.target.value);
                    setFcIndex(0);
                    setFcFlipped(false);
                  }}
                  className="fm-input px-2.5 py-1 text-[11px]"
                >
                  <option value="ALL">{isBn ? 'সব বিষয়' : 'All Subjects'}</option>
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <div className="flex items-center gap-1 p-0.5 rounded-lg border text-[11px] font-bold" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setFcQueueMode('due');
                      setFcIndex(0);
                    }}
                    className="px-2 py-1 rounded-md cursor-pointer"
                    style={{
                      background: fcQueueMode === 'due' ? 'var(--fm-accent)' : 'transparent',
                      color: fcQueueMode === 'due' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                    }}
                  >
                    {isBn ? `বাকি (${dueFlashcards.length})` : `Due (${dueFlashcards.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFcQueueMode('all');
                      setFcIndex(0);
                    }}
                    className="px-2 py-1 rounded-md cursor-pointer"
                    style={{
                      background: fcQueueMode === 'all' ? 'var(--fm-accent)' : 'transparent',
                      color: fcQueueMode === 'all' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                    }}
                  >
                    {isBn ? `সব (${filteredFlashcards.length})` : `All (${filteredFlashcards.length})`}
                  </button>
                </div>
              </div>
            </div>

            {!activeCard ? (
              <div className="p-8 rounded-2xl border text-center space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                <p className="text-xs">
                  {isBn
                    ? 'বাম পাশ থেকে ফ্ল্যাশকার্ড তৈরি করুন অথবা ১ ক্লিকে HSC/মেডিকেল স্টার্টার ডেক লোড করে SRS 2.0 শুরু করুন!'
                    : 'Create a flashcard on the left or load the HSC/Medical starter deck in 1 click to begin SRS 2.0 review!'}
                </p>
                <button
                  type="button"
                  onClick={handleLoadStarterFlashcards}
                  className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isBn ? '৮টি HSC/মেডিকেল কার্ড লোড করুন' : 'Load 8 HSC/Medical Starter Cards'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  onClick={() => setFcFlipped((v) => !v)}
                  className="p-7 rounded-2xl border min-h-[210px] flex flex-col justify-between cursor-pointer transition-all"
                  style={{
                    background: 'var(--fm-input)',
                    borderColor: fcFlipped ? 'var(--fm-green)' : 'var(--fm-accent)',
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-bold gap-2">
                    <span style={{ color: 'var(--fm-cyan)' }}>
                      {activeCard.subject} · {activeCard.topic}
                    </span>
                    <span className="font-mono-num whitespace-nowrap" style={{ color: 'var(--fm-muted)' }}>
                      {activeCard.stageDays}d · {fcFlipped ? (isBn ? 'উত্তর দেখানো হচ্ছে' : 'Answer Shown') : (isBn ? 'উত্তর দেখতে ক্লিক করুন' : 'Tap to reveal')}
                    </span>
                  </div>

                  <div className="py-5 text-center text-base sm:text-lg font-bold leading-relaxed">
                    {fcFlipped ? activeCard.back : activeCard.front}
                  </div>

                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    <span>
                      {isBn
                        ? `রিভিউ ${activeCard.reviewCount} বার · পরবর্তী তারিখ: ${activeCard.nextReviewDate}`
                        : `Reviewed ${activeCard.reviewCount}x · Next due: ${activeCard.nextReviewDate}`}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFlashcard(activeCard.id);
                      }}
                      className="text-xs font-bold cursor-pointer"
                      style={{ color: 'var(--fm-red)' }}
                    >
                      {isBn ? 'মুছুন' : 'Delete Card'}
                    </button>
                  </div>
                </div>

                {/* Smart SRS 2.0 Adaptive Rating */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      {
                        d: 1 as const,
                        label: isBn ? 'আবার (১দ)' : 'Again · 1d',
                        sub: isBn ? 'রিসেট' : 'Reset',
                        color: 'var(--fm-red)',
                      },
                      {
                        d: 3 as const,
                        label: isBn ? 'কঠিন (৩দ)' : 'Hard · 3d',
                        sub: isBn ? '৩ দিন পর' : 'In 3 days',
                        color: 'var(--fm-gold)',
                      },
                      {
                        d: nextStageAfterGood(activeCard.stageDays),
                        label: isBn
                          ? `ভালো (${nextStageAfterGood(activeCard.stageDays)}দ)`
                          : `Good · ${nextStageAfterGood(activeCard.stageDays)}d`,
                        sub: `${activeCard.stageDays}d → ${nextStageAfterGood(activeCard.stageDays)}d`,
                        color: 'var(--fm-cyan)',
                      },
                      {
                        d: nextStageAfterEasy(activeCard.stageDays),
                        label: isBn
                          ? `সহজ (${nextStageAfterEasy(activeCard.stageDays)}দ)`
                          : `Easy · ${nextStageAfterEasy(activeCard.stageDays)}d`,
                        sub: isBn ? 'দ্রুত উন্নতি' : 'Fast-track',
                        color: 'var(--fm-green)',
                      },
                    ]
                  ).map((opt) => (
                    <button
                      key={`${opt.label}-${opt.d}`}
                      type="button"
                      onClick={() => handleRateFlashcard(opt.d)}
                      className="fm-btn-secondary py-2.5 px-2 text-center cursor-pointer space-y-0.5"
                    >
                      <div className="text-xs font-extrabold" style={{ color: opt.color }}>
                        {opt.label}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: DIGITAL NOTEBOOK & MISTAKE NOTEBOOK */}
      {activeTab === 'notebook' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <NotebookPen className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? 'ডিজিটাল নোটবুক (অধ্যায়ভিত্তিক)' : 'Digital Chapter Notebook'}</span>
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteTitle.trim() || !noteContent.trim()) return;
                onSaveDigitalNote(
                  {
                    title: noteTitle.trim(),
                    subject: noteSubject,
                    chapter: noteChapter.trim() || 'General',
                    content: noteContent.trim(),
                    bookmarked: false,
                  },
                  editingNoteId
                );
                setNoteTitle('');
                setNoteChapter('');
                setNoteContent('');
                setEditingNoteId(undefined);
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder={isBn ? 'নোটের শিরোনাম...' : 'Note title...'}
                  className="fm-input sm:col-span-2 px-3 py-2 text-xs"
                />
                <select
                  value={noteSubject}
                  onChange={(e) => setNoteSubject(e.target.value)}
                  className="fm-input px-2.5 py-2 text-xs"
                >
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={noteChapter}
                onChange={(e) => setNoteChapter(e.target.value)}
                placeholder={isBn ? 'অধ্যায়ের নাম (যেমন: জৈব রসায়ন)' : 'Chapter / topic reference'}
                className="fm-input w-full px-3 py-2 text-xs"
              />
              <textarea
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder={isBn ? 'মূল সূত্র, সংজ্ঞা বা সংক্ষিপ্ত নোট লিখুন...' : 'Write key formulas, definitions, or bullet notes...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <div className="flex justify-end gap-2">
                {editingNoteId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(undefined);
                      setNoteTitle('');
                      setNoteChapter('');
                      setNoteContent('');
                    }}
                    className="fm-btn-secondary px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                )}
                <button type="submit" className="fm-btn-primary px-4 py-2 text-xs cursor-pointer">
                  {editingNoteId ? (isBn ? 'আপডেট নোট' : 'Update Note') : (isBn ? 'নোট সেভ করুন' : 'Save Note')}
                </button>
              </div>
            </form>

            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder={isBn ? 'নোট খুঁজুন...' : 'Search notes...'}
              className="fm-input w-full px-3 py-2 text-xs"
            />

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {filteredNotes.length === 0 ? (
                <div className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'এখনো কোনো ডিজিটাল নোট নেই।' : 'No digital notes saved yet.'}
                </div>
              ) : (
                filteredNotes.map((n) => (
                  <div key={n.id} className="p-3.5 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold">{n.title}</div>
                        <div className="text-[10px]" style={{ color: 'var(--fm-cyan)' }}>
                          {n.subject} · {n.chapter}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(n.id);
                            setNoteTitle(n.title);
                            setNoteSubject(n.subject);
                            setNoteChapter(n.chapter);
                            setNoteContent(n.content);
                          }}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--fm-cyan)' }}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDigitalNote(n.id)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--fm-red)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                      {n.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <RotateCcw className="w-5 h-5" style={{ color: 'var(--fm-red)' }} />
              <span>{isBn ? 'মিস্টেক নোটবুক (ভুলের বিশ্লেষণ)' : 'Mistake Notebook'}</span>
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mkSummary.trim()) return;
                onAddMistake({
                  subject: mkSubject,
                  topic: mkTopic.trim() || 'Exam Drill',
                  source: 'Self-Logged',
                  questionSummary: mkSummary.trim(),
                  mistakeReason: mkReason.trim() || 'Conceptual / Silly mistake',
                  correction: mkCorrection.trim() || 'Review key concept',
                  resolved: false,
                });
                setMkTopic('');
                setMkSummary('');
                setMkReason('');
                setMkCorrection('');
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={mkSubject}
                  onChange={(e) => setMkSubject(e.target.value)}
                  className="fm-input px-3 py-2 text-xs"
                >
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={mkTopic}
                  onChange={(e) => setMkTopic(e.target.value)}
                  placeholder={isBn ? 'টপিক' : 'Topic'}
                  className="fm-input px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                value={mkSummary}
                onChange={(e) => setMkSummary(e.target.value)}
                placeholder={isBn ? 'কোন প্রশ্নে ভুল হয়েছিল?' : 'Question or concept missed...'}
                className="fm-input w-full px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={mkReason}
                  onChange={(e) => setMkReason(e.target.value)}
                  placeholder={isBn ? 'ভুলের কারণ' : 'Why missed?'}
                  className="fm-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={mkCorrection}
                  onChange={(e) => setMkCorrection(e.target.value)}
                  placeholder={isBn ? 'সঠিক নিয়ম / উত্তর' : 'Correct concept / answer'}
                  className="fm-input px-3 py-2 text-xs"
                />
              </div>
              <button type="submit" className="fm-btn-primary w-full py-2 text-xs cursor-pointer">
                {isBn ? 'ভুল নোটবুকে যোগ করুন' : 'Log Mistake'}
              </button>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {state.mistakes.length === 0 ? (
                <div className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'কোনো ভুল লগ নেই — MCQ অনুশীলনে ভুল করলে স্বয়ংক্রিয়ভাবে এখানে যোগ হবে।'
                    : 'No mistakes logged yet. Wrong practice MCQs also auto-log here.'}
                </div>
              ) : (
                state.mistakes.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl border space-y-1.5"
                    style={{
                      background: 'var(--fm-input)',
                      borderColor: m.resolved ? 'var(--fm-green)' : 'var(--fm-line)',
                      opacity: m.resolved ? 0.72 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                        {m.subject} · {m.topic} ({m.source})
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleMistakeResolved(m.id)}
                          className="text-[11px] font-bold cursor-pointer"
                          style={{ color: m.resolved ? 'var(--fm-green)' : 'var(--fm-cyan)' }}
                        >
                          {m.resolved ? (isBn ? 'সমাধানকৃত' : 'Resolved') : (isBn ? 'সমাধান চিহ্নিত' : 'Mark Fixed')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMistake(m.id)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--fm-red)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs font-semibold">{m.questionSummary}</div>
                    <div className="text-[11px]" style={{ color: 'var(--fm-green)' }}>
                      {isBn ? 'সঠিক:' : 'Fix:'} {m.correction}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: FIXED LIVE EXAM HALL, STUDY SHEETS, FLYING LEADERBOARDS & AI WEAKNESS */}
      {activeTab === 'practice' && (
        <div className="space-y-5">
          {/* Sub-navigation bar separating Fixed Live Exams, Study Sheets, Leaderboards & AI Weakness */}
          <div
            className="fm-card p-3 flex flex-wrap items-center justify-between gap-2.5"
            style={{ background: 'var(--fm-surface)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(isExamMode
                ? ([
                    {
                      id: 'live-exams',
                      icon: ClipboardCheck,
                      label: isBn ? `লাইভ এক্সাম হল (${liveExamPacks.length})` : `Live Exam Hall (${liveExamPacks.length})`,
                    },
                    {
                      id: 'leaderboard',
                      icon: Trophy,
                      label: isBn ? 'ফ্লাইং লিডারবোর্ড ও ব্যাচ' : 'Live Leaderboard & Batch',
                    },
                    {
                      id: 'weakness',
                      icon: BrainCircuit,
                      label: isBn ? 'উইকনেস ও AI রিভিশন' : 'Weakness & AI Revision',
                    },
                  ] as const)
                : ([
                    {
                      id: 'study-sheets',
                      icon: BookOpen,
                      label: isBn ? `স্টাডি ও ব্যাখ্যা শিট (${studySheetPacks.length})` : `Study Sheets (${studySheetPacks.length})`,
                    },
                    {
                      id: 'weakness',
                      icon: BrainCircuit,
                      label: isBn ? 'উইকনেস ও AI রিভিশন' : 'Weakness & AI Revision',
                    },
                  ] as const)
              ).map((sub) => {
                const SubIcon = sub.icon;
                const active = practiceSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setPracticeSubTab(sub.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all border flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    style={{
                      background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                      color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                      borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      boxShadow: active ? '0 0 18px -6px var(--fm-accent-soft)' : 'none',
                    }}
                  >
                    <SubIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}

              {!isExamMode && onNavigateToExam && (
                <button
                  type="button"
                  onClick={onNavigateToExam}
                  className="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all border flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  style={{
                    background: 'rgba(56, 189, 248, 0.1)',
                    color: 'var(--fm-cyan)',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                  }}
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBn ? 'লাইভ এক্সাম হলে যান →' : 'Open Live Exam Hall →'}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {effectiveLivePeers.length > 0 && (
                <div
                  className="text-[11px] font-bold flex items-center gap-1.5 px-2.5 py-1 rounded-lg border"
                  style={{
                    background: 'rgba(126, 219, 176, 0.1)',
                    borderColor: 'rgba(126, 219, 176, 0.35)',
                    color: 'var(--fm-green)',
                  }}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isBn
                      ? `এখন ${effectiveLivePeers.length} জন লাইভ পড়ছে`
                      : `${effectiveLivePeers.length} live studying`}
                  </span>
                </div>
              )}
              <div className="text-[11px] font-semibold hidden xl:block" style={{ color: 'var(--fm-muted)' }}>
                {practiceSubTab === 'live-exams'
                  ? isBn
                    ? 'ক্রিয়েটরের ফিক্সড ও শিডিউলড লাইভ পরীক্ষা — সবাই অংশ নিতে পারবেন'
                    : 'Fixed & scheduled Creator Live Exams open to eligible students'
                  : practiceSubTab === 'study-sheets'
                    ? isBn
                      ? '১০০+ MCQ ও সৃজনশীল ব্যাখ্যাসহ অনুশীলন এবং ভয়েস নোট'
                      : '100+ MCQ & CQ study packs with full explanations and voice notes'
                    : practiceSubTab === 'leaderboard'
                      ? isBn
                        ? 'রিয়েল-টাইম টপ-১০ এক্সাম মেরিট ও সাপ্তাহিক ব্যাচ প্রতিযোগিতা'
                        : 'Real-time Top-10 exam board & weekly batch competition'
                      : isBn
                        ? 'ভুল উত্তর বিশ্লেষণ ও অটো AI রিভিশন প্র্যাকটিস প্যাক'
                        : 'Auto weak-topic analyzer & targeted AI revision quiz'}
              </div>
            </div>
          </div>

          {practiceSubTab === 'leaderboard' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* LEFT: Flying Real-Time Live Student Leaderboard (Top 10) */}
              <section className="xl:col-span-6 fm-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                      <Trophy className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                      <span>{isBn ? 'ফ্লাইং লাইভ স্টুডেন্ট লিডারবোর্ড (Top 10)' : 'Flying Live Exam Leaderboard (Top 10)'}</span>
                    </h2>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'সাবমিট করার সাথে সাথে রিয়েল-টাইম স্কোর ও সময় অনুযায়ী টপ-১০ মেধা তালিকা আপডেট হয়।'
                        : 'Real-time Top-10 ranking ordered by percentage, net score, and fastest completion time.'}
                    </p>
                  </div>
                </div>

                {(() => {
                  const uniqueExamOpts = Array.from(
                    new Map(
                      examLeaderboardRows.map((r) => [r.packId, r.examTitle] as const)
                    ).entries()
                  );
                  const uniqueBatches = Array.from(
                    new Set(
                      examLeaderboardRows
                        .map((r) => r.batchTag || 'Public')
                        .filter(Boolean)
                    )
                  );
                  const filteredExamRows = examLeaderboardRows
                    .filter((r) => lbExamFilter === 'all' || r.packId === lbExamFilter)
                    .filter((r) => lbBatchFilter === 'all' || (r.batchTag || 'Public') === lbBatchFilter);
                  const top10 = filteredExamRows.slice(0, 10);

                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={lbExamFilter}
                          onChange={(e) => setLbExamFilter(e.target.value)}
                          className="fm-input px-3 py-2 text-xs font-bold"
                        >
                          <option value="all">{isBn ? 'সব লাইভ পরীক্ষা' : 'All Live Exams'}</option>
                          {uniqueExamOpts.map(([pId, pTitle]) => (
                            <option key={pId} value={pId}>
                              {pTitle}
                            </option>
                          ))}
                        </select>
                        <select
                          value={lbBatchFilter}
                          onChange={(e) => setLbBatchFilter(e.target.value)}
                          className="fm-input px-3 py-2 text-xs font-bold"
                        >
                          <option value="all">{isBn ? 'সব ব্যাচ' : 'All Batches'}</option>
                          {uniqueBatches.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>

                      {top10.length === 0 ? (
                        <div className="p-6 text-center rounded-xl border text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                          {isBn
                            ? 'এখনো কোনো লাইভ পরীক্ষার সাবমিশন পাওয়া যায়নি। প্রথম পরীক্ষা দিয়ে ১ম স্থান দখল করো!'
                            : 'No live exam submissions yet for this filter. Take a live exam to claim Rank #1!'}
                        </div>
                      ) : (
                        <>
                          {/* Top 3 Flying Podium Cards */}
                          <div className="grid grid-cols-3 gap-2">
                            {top10.slice(0, 3).map((entry, idx) => {
                              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                              const accent = idx === 0 ? 'var(--fm-gold)' : idx === 1 ? 'var(--fm-cyan)' : 'var(--fm-green)';
                              const mm = Math.floor(entry.durationSeconds / 60);
                              const ss = String(entry.durationSeconds % 60).padStart(2, '0');
                              return (
                                <div
                                  key={entry.id}
                                  className="p-3 rounded-xl border text-center space-y-1"
                                  style={{ background: 'var(--fm-input)', borderColor: accent }}
                                >
                                  <div className="text-lg">{medal}</div>
                                  <div className="text-xs font-extrabold truncate">{entry.studentName}</div>
                                  <div className="text-[10px] truncate" style={{ color: 'var(--fm-muted)' }}>
                                    {entry.batchTag || 'Public'}
                                  </div>
                                  <div className="font-mono-num text-xs font-extrabold" style={{ color: accent }}>
                                    {entry.percentage}% ({entry.score}/{entry.maxScore})
                                  </div>
                                  <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                                    ⏱ {mm}:{ss}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Top 10 Ranked List */}
                          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                            {top10.map((entry, idx) => {
                              const isMe = Boolean(authUser?.uid && entry.uid === authUser.uid);
                              const mm = Math.floor(entry.durationSeconds / 60);
                              const ss = String(entry.durationSeconds % 60).padStart(2, '0');
                              return (
                                <div
                                  key={entry.id}
                                  className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
                                  style={{
                                    background: isMe ? 'rgba(56, 189, 248, 0.12)' : 'var(--fm-input)',
                                    borderColor: isMe ? 'var(--fm-cyan)' : 'var(--fm-line)',
                                  }}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className="w-6 h-6 rounded-lg font-mono-num text-[11px] font-extrabold flex items-center justify-center shrink-0"
                                      style={{
                                        background: idx < 3 ? 'rgba(232, 201, 138, 0.16)' : 'var(--fm-surface)',
                                        color: idx < 3 ? 'var(--fm-gold)' : 'var(--fm-muted)',
                                      }}
                                    >
                                      #{idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="font-bold truncate">
                                        {entry.studentName}{' '}
                                        {isMe && (
                                          <span className="text-[10px] font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                                            ({isBn ? 'আপনি' : 'You'})
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] truncate" style={{ color: 'var(--fm-muted)' }}>
                                        {entry.examTitle} · {entry.batchTag || 'Public'}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="font-mono-num font-extrabold" style={{ color: 'var(--fm-green)' }}>
                                      {entry.score}/{entry.maxScore} ({entry.percentage}%)
                                    </div>
                                    <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                                      ⏱ {mm}m {ss}s {entry.resultPublished ? '· ✅' : '· ⚡ Live'}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </section>

              {/* RIGHT: Weekly Group/Batch Competition Board */}
              <section className="xl:col-span-6 fm-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                      <Medal className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                      <span>{isBn ? 'গ্রুপ / ব্যাচ সাপ্তাহিক প্রতিযোগিতা' : 'Batch Weekly Study & Score Board'}</span>
                    </h2>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'একই ব্যাচের শিক্ষার্থীদের ৭ দিনের ফোকাস সময়, এক্সাম স্কোর ও XP ভিত্তিক সুস্থ প্রতিযোগিতা বোর্ড।'
                        : 'Weekly focus study hours, exam scores, and XP competition among batch classmates.'}
                    </p>
                  </div>
                </div>

                {(() => {
                  const batchOptions = Array.from(
                    new Set(scholarLeaderboardRows.map((r) => r.batchTag || 'Public'))
                  );
                  const batchFiltered = scholarLeaderboardRows.filter(
                    (r) => lbBatchFilter === 'all' || (r.batchTag || 'Public') === lbBatchFilter
                  );

                  return (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLbBatchFilter('all')}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                          style={{
                            background: lbBatchFilter === 'all' ? 'var(--fm-accent)' : 'var(--fm-input)',
                            color: lbBatchFilter === 'all' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                            borderColor: 'var(--fm-line)',
                          }}
                        >
                          {isBn ? 'সব ব্যাচ' : 'All Batches'}
                        </button>
                        {batchOptions.map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setLbBatchFilter(b)}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                            style={{
                              background: lbBatchFilter === b ? 'var(--fm-accent)' : 'var(--fm-input)',
                              color: lbBatchFilter === b ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                              borderColor: 'var(--fm-line)',
                            }}
                          >
                            {b}
                          </button>
                        ))}
                      </div>

                      {batchFiltered.length === 0 ? (
                        <div className="p-6 text-center rounded-xl border text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                          {isBn
                            ? 'Google সাইন-ইন করে ফোকাস বা পরীক্ষা দিলে এখানে সাপ্তাহিক ব্যাচ র‍্যাংকিং দেখাবে।'
                            : 'Sign in with Google and study or take exams to appear on the weekly batch board.'}
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                          {batchFiltered.slice(0, 20).map((row, idx) => {
                            const isMe = Boolean(authUser?.uid && row.uid === authUser.uid);
                            const hrs = Math.floor(row.weeklyFocusMinutes / 60);
                            const mins = row.weeklyFocusMinutes % 60;
                            const focusText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
                            return (
                              <div
                                key={row.uid}
                                className="px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
                                style={{
                                  background: isMe ? 'rgba(126, 219, 176, 0.12)' : 'var(--fm-input)',
                                  borderColor: isMe ? 'var(--fm-green)' : 'var(--fm-line)',
                                }}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-7 h-7 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0"
                                    style={{
                                      background: idx === 0 ? 'rgba(232, 201, 138, 0.2)' : 'var(--fm-surface)',
                                      color: idx === 0 ? 'var(--fm-gold)' : 'var(--fm-cyan)',
                                    }}
                                  >
                                    #{idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-extrabold truncate">
                                      {row.displayName}{' '}
                                      {isMe && (
                                        <span className="text-[10px]" style={{ color: 'var(--fm-green)' }}>
                                          ({isBn ? 'আপনি' : 'You'})
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                                      {row.batchTag} · {row.academicLevel.toUpperCase()} · {row.totalExamsTaken} {isBn ? 'টি পরীক্ষা' : 'exams'}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3 font-mono-num text-[11px] shrink-0">
                                  <span style={{ color: 'var(--fm-cyan)' }}>⏱ {focusText}</span>
                                  <span style={{ color: 'var(--fm-green)' }}>📝 {row.weeklyExamScore}</span>
                                  <span className="font-bold" style={{ color: 'var(--fm-gold)' }}>{row.xp} XP</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </section>
            </div>
          ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-7 space-y-5">
            {practiceSubTab === 'weakness' ? (
              <div className="fm-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                      <BrainCircuit className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                      <span>{isBn ? 'অটো উইকনেস টপিক অ্যানালাইসিস ও AI রিভিশন' : 'Auto Weakness Analyzer & AI Revision'}</span>
                    </h2>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'আপনার প্রকাশিত পরীক্ষার ভুল উত্তর ও মিসটেক নোটবুক বিশ্লেষণ করে স্বয়ংক্রিয় রিভিশন কুইজ ও AI প্র্যাকটিস প্যাক তৈরি করে।'
                        : 'Automatically detects your weak subjects & wrong MCQs across published exams and generates instant revision tests.'}
                    </p>
                  </div>
                </div>

                {/* Action Triggers */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={startMissedRevisionTest}
                    className="fm-btn-primary px-4 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>
                      {isBn
                        ? `⚡ ভুল প্রশ্ন দিয়ে অটো রিভিশন টেস্ট (${weaknessAnalysis.missedQuestions.length})`
                        : `⚡ Auto Revision from Missed MCQs (${weaknessAnalysis.missedQuestions.length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={aiRevBusy}
                    onClick={() => void generateAiWeaknessRevision()}
                    className="fm-btn-secondary px-4 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
                  >
                    {aiRevBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>
                      {aiRevBusy
                        ? isBn ? 'AI প্যাক তৈরি হচ্ছে...' : 'Generating AI Pack...'
                        : isBn ? '🤖 দুর্বল টপিকে AI রিভিশন প্যাক তৈরি (১০ MCQ)' : '🤖 Generate AI Weakness Pack (10 MCQs)'}
                    </span>
                  </button>
                </div>

                {aiRevError && (
                  <div className="p-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}>
                    {aiRevError}
                  </div>
                )}

                {/* Subject-wise Weakness Bars */}
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                    {isBn ? '📊 বিষয়ভিত্তিক দুর্বলতা রিপোর্ট' : '📊 Weak Subjects Breakdown'}
                  </div>
                  {weaknessAnalysis.weakSubjects.length === 0 ? (
                    <div className="p-4 rounded-xl border text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'এখনো প্রকাশিত পরীক্ষায় পর্যাপ্ত ভুল উত্তর রেকর্ড হয়নি। লাইভ পরীক্ষা দিলে অথবা AI বাটনে ক্লিক করে দুর্বল টপিক প্র্যাকটিস করতে পারবেন।'
                        : 'No missed published exam questions recorded yet. Take a live exam or click AI Revision to start practicing.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {weaknessAnalysis.weakSubjects.map((ws) => (
                        <div
                          key={ws.subject}
                          className="p-3 rounded-xl border space-y-1.5"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>{ws.subject}</span>
                            <span className="font-mono-num" style={{ color: 'var(--fm-red)' }}>
                              {ws.wrong}/{ws.total} {isBn ? 'ভুল' : 'missed'} ({ws.errorPct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface)' }}>
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.max(8, ws.errorPct)}%`, background: 'var(--fm-red)' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Weak Topic Chips */}
                {weaknessAnalysis.topWeakTags.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                      {isBn ? '🎯 যে অধ্যায়/টপিকে বেশি প্র্যাকটিস প্রয়োজন' : '🎯 Priority Practice Suggestions'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {weaknessAnalysis.topWeakTags.map(([tag, cnt]) => (
                        <span
                          key={tag}
                          className="px-2.5 py-1 rounded-full border text-[11px] font-bold"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}
                        >
                          {tag} ({cnt})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interactive Auto Revision Quiz Runner */}
                {revisionQuiz && (
                  <div className="p-4 rounded-2xl border space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                      <div className="text-sm font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                        {revisionQuiz.title}
                      </div>
                      <button
                        type="button"
                        onClick={() => setRevisionQuiz(null)}
                        className="text-xs font-bold cursor-pointer opacity-75 hover:opacity-100"
                      >
                        ✕ {isBn ? 'বন্ধ' : 'Close'}
                      </button>
                    </div>

                    <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                      {revisionQuiz.items.map((rq, rIdx) => {
                        const chosen = revisionQuiz.answers[rq.id];
                        const cIdx = typeof rq.correctIndex === 'number' ? rq.correctIndex : 0;
                        return (
                          <div key={rq.id} className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                            <div className="text-xs font-bold flex items-start gap-2">
                              <span className="px-1.5 py-0.5 rounded font-mono text-[10px]" style={{ background: 'var(--fm-input)', color: 'var(--fm-gold)' }}>
                                {rIdx + 1}
                              </span>
                              <MathText text={rq.question} className="flex-1 whitespace-pre-line" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(rq.options || []).map((opt, oi) => {
                                const isSel = chosen === oi;
                                const isRight = oi === cIdx;
                                let bc = 'var(--fm-line)';
                                let bg = 'var(--fm-input)';
                                if (revisionQuiz.submitted) {
                                  if (isRight) {
                                    bc = 'var(--fm-green)';
                                    bg = 'rgba(78, 205, 196, 0.14)';
                                  } else if (isSel) {
                                    bc = 'var(--fm-red)';
                                    bg = 'rgba(255, 107, 107, 0.14)';
                                  }
                                } else if (isSel) {
                                  bc = 'var(--fm-accent)';
                                  bg = 'var(--fm-accent-soft)';
                                }
                                return (
                                  <button
                                    key={`${rq.id}-${oi}`}
                                    type="button"
                                    disabled={revisionQuiz.submitted}
                                    onClick={() =>
                                      setRevisionQuiz((prev) =>
                                        prev ? { ...prev, answers: { ...prev.answers, [rq.id]: oi } } : prev
                                      )
                                    }
                                    className="px-3 py-2 rounded-lg border text-left text-xs font-medium cursor-pointer"
                                    style={{ background: bg, borderColor: bc }}
                                  >
                                    <span className="font-bold mr-1.5 opacity-80">
                                      {isBn ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][oi] : ['(A)', '(B)', '(C)', '(D)'][oi]}
                                    </span>
                                    <MathText text={opt} />
                                  </button>
                                );
                              })}
                            </div>
                            {revisionQuiz.submitted && rq.explanation && (
                              <div className="text-[11px] pt-1 border-t" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-green)' }}>
                                <strong>{isBn ? 'ব্যাখ্যা:' : 'Explanation:'}</strong> <MathText text={rq.explanation} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                      {revisionQuiz.submitted ? (
                        <>
                          <span className="text-xs font-extrabold" style={{ color: 'var(--fm-green)' }}>
                            {isBn ? 'রিভিশন স্কোর:' : 'Revision Score:'}{' '}
                            {revisionQuiz.items.filter((it) => revisionQuiz.answers[it.id] === (it.correctIndex ?? 0)).length} / {revisionQuiz.items.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => setRevisionQuiz((p) => (p ? { ...p, answers: {}, submitted: false } : p))}
                            className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                          >
                            {isBn ? 'পুনরায় চেষ্টা করুন' : 'Retake Revision'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRevisionQuiz((p) => (p ? { ...p, submitted: true } : p))}
                          className="fm-btn-primary px-4 py-2 text-xs font-extrabold ml-auto cursor-pointer"
                        >
                          {isBn ? 'উত্তর যাচাই করুন' : 'Check Revision Answers'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
            /* Dedicated Live Exam Hall OR Study Sheets Library */
            <div className="fm-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                    {practiceSubTab === 'live-exams' ? (
                      <ClipboardCheck className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                    ) : (
                      <BookOpen className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                    )}
                    <span>
                      {practiceSubTab === 'live-exams'
                        ? isBn ? 'ফিক্সড লাইভ এক্সাম সেন্টার' : 'Fixed Live Exam Center'
                        : isBn ? 'অনুশীলন ও ব্যাখ্যাসহ শিট' : 'Study & Explanation Sheets'}
                    </span>
                  </h2>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                    {practiceSubTab === 'live-exams'
                      ? isBn
                        ? 'এখানে ক্রিয়েটরের ফিক্সড ও শিডিউলড লাইভ পরীক্ষাগুলো থাকবে — পরীক্ষা চলাকালে কোনো উত্তর দেখা যাবে না।'
                        : 'Dedicated Live Exams fixed by your Creator. Answers remain sealed until Creator grades & publishes.'
                      : isBn
                        ? '১০০+ MCQ ও CQ/SQ অনুশীলন শিট — প্রতিটি প্রশ্নের উত্তর, লিখিত ব্যাখ্যা ও ভয়েস নোট পড়ে প্রস্তুতি নিন।'
                        : 'Read 100+ MCQ & CQ study sheets with step-by-step explanations and Creator voice notes.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {practiceSubTab === 'study-sheets' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setReadingMode((v) => !v)}
                        className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition"
                        style={{
                          background: readingMode ? 'var(--fm-accent)' : 'var(--fm-input)',
                          color: readingMode ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                          borderColor: readingMode ? 'var(--fm-accent)' : 'var(--fm-line)',
                        }}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>
                          {readingMode
                            ? isBn ? 'রিডিং মোড চালু' : 'Reader Active'
                            : isBn ? 'ডিস্ট্র্যাকশন-ফ্রি রিডার' : 'Reading Mode'}
                        </span>
                      </button>
                      {readingMode && (
                        <button
                          type="button"
                          onClick={() => setReadingWarmPaper((w) => !w)}
                          className="px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            background: readingWarmPaper ? '#f6f1e7' : 'var(--fm-input)',
                            color: readingWarmPaper ? '#2c2216' : 'var(--fm-muted)',
                            borderColor: readingWarmPaper ? '#b45309' : 'var(--fm-line)',
                          }}
                        >
                          {readingWarmPaper ? (isBn ? 'Sepia পেপার ✓' : 'Sepia Paper ✓') : isBn ? 'থিম কালার' : 'Theme Surface'}
                        </button>
                      )}
                    </>
                  )}
                  <input
                    type="text"
                    value={studySearch}
                    onChange={(e) => setStudySearch(e.target.value)}
                    placeholder={
                      practiceSubTab === 'live-exams'
                        ? isBn ? 'এক্সাম বা বিষয় খুঁজুন...' : 'Search exam or subject...'
                        : isBn ? 'শিট বা বিষয় খুঁজুন...' : 'Search sheet or subject...'
                    }
                    className="fm-input px-3 py-1.5 text-xs w-48"
                  />
                </div>
              </div>

              {(practiceSubTab === 'live-exams' ? liveExamPacks : studySheetPacks).length === 0 ? (
                <div className="p-8 rounded-xl border text-center space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div className="text-sm font-bold">
                    {practiceSubTab === 'live-exams'
                      ? isBn ? 'এখনো কোনো ফিক্সড লাইভ পরীক্ষা যুক্ত হয়নি' : 'No Live Exams Published Yet'
                      : isBn ? 'কোনো স্টাডি শিট পাওয়া যায়নি' : 'No Study Sheets Found'}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {practiceSubTab === 'live-exams'
                      ? isBn
                        ? 'ক্রিয়েটর স্টুডিও থেকে "লাইভ পরীক্ষা (Exam)" মোডে প্রশ্ন পাবলিশ করলে যে কেউ এখানে পরীক্ষা দিতে পারবে।'
                        : 'When the Creator publishes an Exam pack from Creator Studio, eligible students can take it right here.'
                      : isBn
                        ? 'ক্রিয়েটর স্টুডিও থেকে ১০০ MCQ বা CQ স্টাডি শিট পাবলিশ করলে এখানে দেখা যাবে।'
                        : 'Study sheets published from Creator Studio will appear cleanly here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(practiceSubTab === 'live-exams' ? liveExamPacks : studySheetPacks)
                    .map((pack: CreatorContentPack) => {
                      const matchedBatchMeta = getAllBatches().find(
                        (b) => b.code === pack.batchTag || b.tag === pack.batchTag
                      );
                      const batchLocked =
                        Boolean(pack.batchTag) &&
                        pack.batchTag !== 'Public' &&
                        pack.batchTag !== 'Public / All' &&
                        state.settings.userRole !== 'admin' &&
                        !state.settings.unlockedBatches.includes(pack.batchTag) &&
                        !(
                          matchedBatchMeta &&
                          (state.settings.unlockedBatches.includes(matchedBatchMeta.code) ||
                            state.settings.unlockedBatches.includes(matchedBatchMeta.tag))
                        );

                      const isStudyOnlyPack = isPackStudyOnly(pack);
                      const isCqPack = pack.contentType === 'cq';
                      const isOpen = activePackId === pack.id;
                      const examCfg = pack.examSettings;
                      const marksPerQ =
                        Number(examCfg?.marksPerQuestion ?? (isCqPack ? 10 : 1)) ||
                        (isCqPack ? 10 : 1);
                      const negPerQ = Number(examCfg?.negativeMarks ?? 0) || 0;
                      const durationMins = Number(examCfg?.durationMinutes ?? (isCqPack ? 25 : 30)) || 30;
                      const isTimedActive = timedExamPackId === pack.id;
                      const isExamLocked = Boolean(timedExamSubmitted[pack.id]);
                      const schedStatus = getPackScheduleStatus(pack, nowTick, isBn);

                      const latestCloudResult = myExamResults.find((r) => r.packId === pack.id);
                      const isPublishedByCreator = Boolean(latestCloudResult?.resultPublished);
                      const hasPendingCloudResult = Boolean(
                        latestCloudResult && !latestCloudResult.resultPublished
                      );
                      const inBlindExamSession = !isStudyOnlyPack && isTimedActive && !isExamLocked;
                      const awaitingCreatorReview =
                        !isStudyOnlyPack && (hasPendingCloudResult || (isExamLocked && !isPublishedByCreator));
                      const canShowAnswersInPack = isStudyOnlyPack || isPublishedByCreator;
                      const meritInfo = latestCloudResult ? getResultMeritInfo(latestCloudResult) : { rank: null, totalParticipants: 0 };

                      const resolvedPackItems = resolveCreatorPackItems(
                        pack,
                        shuffleSeed,
                        isStudyOnlyPack || isPublishedByCreator
                      );
                      const totalMcqCount = resolvedPackItems.filter((r) => r.hasOptions).length;
                      const answeredMcqCount = resolvedPackItems.filter(
                        (r) => r.hasOptions && packMcqAnswers[r.item.id] !== undefined
                      ).length;
                      const cqLabelsForPack = getCqPartLabels(pack.subject);
                      const answeredCqCount = isCqPack
                        ? resolvedPackItems.filter((r) => {
                            const map = packCqAnswers[r.item.id];
                            const hasText = Boolean(map && cqLabelsForPack.some((lbl) => Boolean(map[lbl]?.trim())));
                            const hasImgs = (packCqImages[r.item.id]?.length ?? 0) > 0;
                            return hasText || hasImgs;
                          }).length
                        : 0;

                      const mm = String(Math.floor(timedExamLeftSec / 60)).padStart(2, '0');
                      const ss = String(timedExamLeftSec % 60).padStart(2, '0');
                      const cloudStatus = examCloudStatus[pack.id];

                      return (
                        <div
                          key={pack.id}
                          className="p-4 rounded-xl border space-y-3"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold">{pack.title}</span>
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                                  style={{
                                    background: isStudyOnlyPack
                                      ? 'rgba(232, 201, 138, 0.12)'
                                      : 'rgba(56, 189, 248, 0.12)',
                                    borderColor: isStudyOnlyPack ? 'var(--fm-gold)' : 'var(--fm-cyan)',
                                    color: isStudyOnlyPack ? 'var(--fm-gold)' : 'var(--fm-cyan)',
                                  }}
                                >
                                  {isStudyOnlyPack
                                    ? isBn ? '📚 অনুশীলন ও সমাধান' : '📚 Study Sheet'
                                    : isCqPack
                                      ? isBn ? '✍️ CQ লাইভ পরীক্ষা' : '✍️ CQ Live Exam'
                                      : isBn ? '📝 লাইভ পরীক্ষা' : '📝 Live Exam'}
                                </span>
                                {!isStudyOnlyPack && (
                                  <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                                    style={{
                                      borderColor:
                                        schedStatus.state === 'closed'
                                          ? 'var(--fm-red)'
                                          : schedStatus.state === 'upcoming'
                                            ? 'var(--fm-gold)'
                                            : 'var(--fm-green)',
                                      color:
                                        schedStatus.state === 'closed'
                                          ? 'var(--fm-red)'
                                          : schedStatus.state === 'upcoming'
                                            ? 'var(--fm-gold)'
                                            : 'var(--fm-green)',
                                    }}
                                  >
                                    {schedStatus.badge}
                                  </span>
                                )}
                                {!isStudyOnlyPack && hasPendingCloudResult && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-500/15 border-amber-500/40 text-amber-300">
                                    {isBn ? '⏳ রেজাল্ট অপেক্ষমাণ' : '⏳ Pending Review'}
                                  </span>
                                )}
                                {!isStudyOnlyPack && isPublishedByCreator && latestCloudResult && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-500/15 border-emerald-500/40 text-emerald-300">
                                    {isBn
                                      ? `✅ প্রকাশিত: ${latestCloudResult.score}/${latestCloudResult.maxScore}`
                                      : `✅ Published: ${latestCloudResult.score}/${latestCloudResult.maxScore}`}
                                    {meritInfo.rank ? ` · 🏆 #${meritInfo.rank}` : ''}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                                {pack.subject} · {pack.level.toUpperCase()} · {pack.contentType.toUpperCase()} ({pack.items.length})
                                {isCqPack && (isMathSubject(pack.subject) ? ' · ৩ অংশ (ক-গ)' : ' · ৪ অংশ (ক-ঘ)')}
                                {pack.batchTag ? ` · ${pack.batchTag}` : ''}
                                {!isStudyOnlyPack && examCfg
                                  ? isCqPack
                                    ? ` · ⏱ ${durationMins}m · ${marksPerQ} নম্বর/প্রশ্ন`
                                    : totalMcqCount > 0
                                      ? ` · ⏱ ${durationMins}m · +${marksPerQ}/-${negPerQ}`
                                      : ''
                                  : ''}
                                {!isStudyOnlyPack && schedStatus.windowHint ? ` · ${schedStatus.windowHint}` : ''}
                              </div>
                            </div>

                            {batchLocked ? (
                              <span className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--fm-gold)' }}>
                                <Lock className="w-3.5 h-3.5" />
                                {isBn ? 'ব্যাচ কোড প্রয়োজন' : 'Batch Locked'}
                              </span>
                            ) : isStudyOnlyPack ? (
                              <button
                                type="button"
                                onClick={() => setActivePackId(isOpen ? null : pack.id)}
                                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                                <span>{isOpen ? (isBn ? 'বন্ধ করুন' : 'Close') : (isBn ? 'পড়ুন ও সমাধান দেখুন' : 'Study & Solutions')}</span>
                              </button>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isPublishedByCreator ? (
                                  <button
                                    type="button"
                                    onClick={() => setActivePackId(isOpen ? null : pack.id)}
                                    className="fm-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>{isOpen ? (isBn ? 'বন্ধ করুন' : 'Close') : (isBn ? 'রেজাল্ট ও সমাধান দেখুন' : 'View Result & Solutions')}</span>
                                  </button>
                                ) : awaitingCreatorReview ? (
                                  <button
                                    type="button"
                                    onClick={() => setActivePackId(isOpen ? null : pack.id)}
                                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                                    style={{ color: 'var(--fm-gold)' }}
                                  >
                                    {isOpen ? (isBn ? 'বন্ধ করুন' : 'Close') : (isBn ? 'জমা স্ট্যাটাস দেখুন' : 'Check Status')}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!schedStatus.canStart && !inBlindExamSession}
                                    onClick={() => {
                                      if (!schedStatus.canStart && !inBlindExamSession) return;
                                      if (inBlindExamSession && isOpen) {
                                        setActivePackId(null);
                                        return;
                                      }
                                      const nowAttempt = Date.now();
                                      delete submittedAttemptRef.current[pack.id];
                                      setExamStartedAtMs((prev) => ({ ...prev, [pack.id]: nowAttempt }));
                                      setExamCloudStatus((prev) => {
                                        const next = { ...prev };
                                        delete next[pack.id];
                                        return next;
                                      });
                                      setActivePackId(pack.id);
                                      setShuffleSeed((s) => s + 1);
                                      setPackMcqAnswers((prev) => {
                                        const next = { ...prev };
                                        resolvedPackItems.forEach((r) => delete next[r.item.id]);
                                        return next;
                                      });
                                      setPackCqAnswers((prev) => {
                                        const next = { ...prev };
                                        resolvedPackItems.forEach((r) => delete next[r.item.id]);
                                        return next;
                                      });
                                      setPackCqImages((prev) => {
                                        const next = { ...prev };
                                        resolvedPackItems.forEach((r) => delete next[r.item.id]);
                                        return next;
                                      });
                                      setCqImgNotice(null);
                                      setFlaggedItemIds({});
                                      setTimedExamSubmitted((prev) => ({ ...prev, [pack.id]: false }));
                                      setTimedExamLeftSec(durationMins * 60);
                                      setTimedExamPackId(pack.id);
                                    }}
                                    className="fm-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                  >
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>
                                      {inBlindExamSession
                                        ? isBn ? 'পরীক্ষা চলছে (দেখুন/বন্ধ)' : 'Exam Active'
                                        : !schedStatus.canStart
                                          ? schedStatus.state === 'upcoming'
                                            ? isBn ? 'সময় শুরু হয়নি' : 'Not Open Yet'
                                            : isBn ? 'সময় শেষ' : 'Closed'
                                          : isBn ? `পরীক্ষা শুরু (${durationMins} মি.)` : `Start Exam (${durationMins}m)`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {isOpen && !batchLocked && (
                            <div className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                              {/* Active Exam Top Telemetry (NO right/wrong/score revealed during exam!) */}
                              {inBlindExamSession && (isCqPack ? resolvedPackItems.length > 0 : totalMcqCount > 0) && (
                                <div
                                  className="px-3.5 py-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs font-bold"
                                  style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-gold)' }}
                                >
                                  <span style={{ color: 'var(--fm-cyan)' }}>
                                    {isCqPack
                                      ? isBn
                                        ? `লিখিত উত্তর সম্পন্ন: ${answeredCqCount}/${resolvedPackItems.length} সৃজনশীল (সাবমিট করলে ক্রিয়েটর নম্বর দেবেন)`
                                        : `Answered: ${answeredCqCount}/${resolvedPackItems.length} CQs (Creator will grade after submit)`
                                      : isBn
                                        ? `নির্বাচিত উত্তর: ${answeredMcqCount}/${totalMcqCount} (সাবমিট করার আগে উত্তর বদলাতে পারবেন)`
                                        : `Selected: ${answeredMcqCount}/${totalMcqCount} (you can change options before submit)`}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <span
                                      className="font-mono-num px-2.5 py-0.5 rounded border"
                                      style={{
                                        borderColor: timedExamLeftSec <= 60 ? 'var(--fm-red)' : 'var(--fm-gold)',
                                        color: timedExamLeftSec <= 60 ? 'var(--fm-red)' : 'var(--fm-gold)',
                                      }}
                                    >
                                      ⏱ {mm}:{ss}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!examStartedAtMs[pack.id]) {
                                          setExamStartedAtMs((prev) => ({
                                            ...prev,
                                            [pack.id]: Date.now() - Math.max(10, (isCqPack ? answeredCqCount * 60 : answeredMcqCount * 15)) * 1000,
                                          }));
                                        }
                                        setTimedExamSubmitted((p) => ({ ...p, [pack.id]: true }));
                                      }}
                                      className="px-3 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-extrabold cursor-pointer"
                                    >
                                      {isBn ? 'পরীক্ষা সাবমিট করুন' : 'Submit Exam'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Pending Creator Review Banner (Score & Answers stay hidden until Creator publishes) */}
                              {awaitingCreatorReview && (
                                <div
                                  className="p-4 rounded-xl border space-y-2 text-xs"
                                  style={{
                                    background: 'rgba(250, 204, 21, 0.08)',
                                    borderColor: 'var(--fm-gold)',
                                  }}
                                >
                                  <div className="font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-gold)' }}>
                                    <Clock className="w-4 h-4 shrink-0" />
                                    <span>
                                      {cloudStatus === 'saving'
                                        ? isBn ? 'উত্তরপত্র ক্রিয়েটরের কাছে পাঠানো হচ্ছে...' : 'Submitting answers to Creator...'
                                        : cloudStatus === 'local-only'
                                          ? isBn ? 'Google লগইন ছাড়া ক্রিয়েটর রিভিউতে পাঠানো যাবে না' : 'Sign in with Google to submit for Creator Review'
                                          : isBn ? 'পরীক্ষা সফলভাবে জমা হয়েছে — ক্রিয়েটর রিভিউ অপেক্ষমাণ!' : 'Exam Submitted — Pending Creator Review'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                                    {isBn
                                      ? 'ক্রিয়েটর আপনার উত্তরপত্র পর্যবেক্ষণ করে নম্বর ও কমপ্লিমেন্টসহ ফলাফল পাবলিশ করলে এখানেই আপনার নম্বর ও প্রতিটি প্রশ্নের সমাধান স্বয়ংক্রিয়ভাবে দেখতে পাবেন।'
                                      : 'Your answers have been recorded securely. Once the Creator reviews your sheet, grades it, adds feedback, and publishes the result, your score and solutions will unlock here automatically.'}
                                  </p>
                                </div>
                              )}

                              {/* Published Exam Result Card + Merit Rank + Certificate Download */}
                              {!isStudyOnlyPack && isPublishedByCreator && latestCloudResult && (
                                <div
                                  className="p-4 rounded-xl border space-y-2.5"
                                  style={{
                                    background: 'rgba(78, 205, 196, 0.1)',
                                    borderColor: 'var(--fm-green)',
                                  }}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
                                      <Award className="w-4 h-4" />
                                      <span>{isBn ? '🎉 ক্রিয়েটর কর্তৃক প্রকাশিত ফলাফল' : '🎉 Published Exam Result'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {meritInfo.rank && (
                                        <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border" style={{ borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)', background: 'rgba(232, 201, 138, 0.12)' }}>
                                          🏆 {isBn ? `মেধাক্রম #${meritInfo.rank}/${meritInfo.totalParticipants}` : `Rank #${meritInfo.rank}/${meritInfo.totalParticipants}`}
                                        </span>
                                      )}
                                      <span className="font-mono-num text-sm font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                                        {latestCloudResult.score} / {latestCloudResult.maxScore} ({latestCloudResult.percentage}%)
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num">
                                    {latestCloudResult.contentType === 'cq' || isCqPack ? (
                                      <span className="font-bold" style={{ color: 'var(--fm-cyan)' }}>
                                        ✍️ {isBn ? `মোট প্রশ্ন: ${latestCloudResult.totalQuestions}টি CQ` : `Written Exam: ${latestCloudResult.totalQuestions} CQ(s)`}
                                      </span>
                                    ) : (
                                      <>
                                        <span className="text-emerald-400 font-bold">✓ {isBn ? 'সঠিক:' : 'Right:'} {latestCloudResult.correctCount}</span>
                                        <span className="text-rose-400 font-bold">✗ {isBn ? 'ভুল:' : 'Wrong:'} {latestCloudResult.wrongCount}</span>
                                      </>
                                    )}
                                    <span style={{ color: 'var(--fm-muted)' }}>
                                      ⏱ {Math.floor(latestCloudResult.durationSeconds / 60)}m {latestCloudResult.durationSeconds % 60}s
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => openCertificateForResult(latestCloudResult, pack)}
                                      className="ml-auto px-3 py-1 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
                                      style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}
                                    >
                                      <FileCheck2 className="w-3.5 h-3.5" />
                                      <span>{isBn ? '🎓 রেজাল্ট কার্ড (PNG / PDF)' : '🎓 Certificate (PNG / PDF)'}</span>
                                    </button>
                                  </div>
                                  {latestCloudResult.creatorComment && (
                                    <div
                                      className="p-2.5 rounded-lg border text-xs flex items-start gap-2"
                                      style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-cyan)' }}
                                    >
                                      <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fm-cyan)' }} />
                                      <div>
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                                          {isBn ? 'ক্রিয়েটরের কমপ্লিমেন্ট ও মন্তব্য' : 'Creator Compliment & Feedback'}
                                        </div>
                                        <div className="mt-0.5 font-semibold">{latestCloudResult.creatorComment}</div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* OMR Question Palette Navigator for Live Exams & Long Packs */}
                              {(inBlindExamSession || (!isStudyOnlyPack && isPublishedByCreator && resolvedPackItems.length > 1)) && (
                                <div
                                  className="p-3 rounded-xl border space-y-2"
                                  style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                                      <Layers className="w-3.5 h-3.5" />
                                      <span>{isBn ? 'OMR প্রশ্ন নেভিগেটর' : 'OMR Question Palette'}</span>
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2 text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                                      <span className="inline-flex items-center gap-1">
                                        <span className="w-2 h-2 rounded-full" style={{ background: 'var(--fm-green)' }} />
                                        {isBn ? 'উত্তরিত' : 'Answered'}
                                      </span>
                                      <span className="inline-flex items-center gap-1">
                                        <span className="w-2 h-2 rounded-full" style={{ background: 'var(--fm-gold)' }} />
                                        {isBn ? 'ফ্ল্যাগড' : 'Flagged'}
                                      </span>
                                      <span className="inline-flex items-center gap-1">
                                        <span className="w-2 h-2 rounded-full" style={{ background: 'var(--fm-line)' }} />
                                        {isBn ? 'বাকি' : 'Blank'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {resolvedPackItems.map((r, pIdx) => {
                                      const isFlagged = Boolean(flaggedItemIds[r.item.id]);
                                      const hasSavedMcq =
                                        isPublishedByCreator &&
                                        latestCloudResult?.selectedAnswers?.[pIdx] !== undefined &&
                                        latestCloudResult.selectedAnswers[pIdx] >= 0;
                                      const isAnswered = r.isCq
                                        ? Boolean(
                                            (packCqImages[r.item.id]?.length ?? 0) > 0 ||
                                              (packCqAnswers[r.item.id] &&
                                                Object.values(packCqAnswers[r.item.id]).some((v) => v?.trim())) ||
                                              (isPublishedByCreator && latestCloudResult?.writtenAnswers?.[pIdx])
                                          )
                                        : hasSavedMcq || packMcqAnswers[r.item.id] !== undefined;

                                      let chipBg = 'var(--fm-input)';
                                      let chipBorder = 'var(--fm-line)';
                                      let chipColor = 'var(--fm-muted)';
                                      if (isFlagged) {
                                        chipBg = 'rgba(250, 204, 21, 0.16)';
                                        chipBorder = 'var(--fm-gold)';
                                        chipColor = 'var(--fm-gold)';
                                      } else if (isAnswered) {
                                        chipBg = 'rgba(126, 219, 176, 0.16)';
                                        chipBorder = 'var(--fm-green)';
                                        chipColor = 'var(--fm-green)';
                                      }
                                      return (
                                        <button
                                          key={`omr-${r.item.id}`}
                                          type="button"
                                          onClick={() =>
                                            questionCardRefs.current[r.item.id]?.scrollIntoView({
                                              behavior: 'smooth',
                                              block: 'center',
                                            })
                                          }
                                          className="w-7 h-7 rounded-lg border font-mono-num text-[11px] font-extrabold flex items-center justify-center cursor-pointer transition hover:opacity-85"
                                          style={{
                                            background: chipBg,
                                            borderColor: chipBorder,
                                            color: chipColor,
                                          }}
                                          title={
                                            isFlagged
                                              ? isBn ? `প্রশ্ন ${pIdx + 1} (রিভিউ ফ্ল্যাগ)` : `Q${pIdx + 1} (Flagged)`
                                              : isAnswered
                                                ? isBn ? `প্রশ্ন ${pIdx + 1} (উত্তরিত)` : `Q${pIdx + 1} (Answered)`
                                                : isBn ? `প্রশ্ন ${pIdx + 1}` : `Question ${pIdx + 1}`
                                          }
                                        >
                                          {pIdx + 1}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Question List (Hidden while awaiting Creator review so answers cannot leak early!) */}
                              {!awaitingCreatorReview && (
                                <div
                                  className={`${
                                    isStudyOnlyPack && readingMode
                                      ? `max-w-3xl mx-auto rounded-2xl p-4 sm:p-6 space-y-5 ${
                                          readingWarmPaper ? 'fm-reading-surface' : ''
                                        }`
                                      : isCqPack
                                        ? 'space-y-5 pr-1'
                                        : 'space-y-3 max-h-[560px] overflow-y-auto pr-1'
                                  }`}
                                >
                                  {resolvedPackItems.map(({ item, displayQuestion, mcqOpts, correctIndex, explanationText, hasOptions, isCq, cqInfo }, qIdx) => {
                                    const cloudSavedChoice = isPublishedByCreator
                                      ? latestCloudResult?.selectedAnswers?.[qIdx]
                                      : undefined;
                                    const ansPicked =
                                      cloudSavedChoice !== undefined && cloudSavedChoice >= 0
                                        ? cloudSavedChoice
                                        : packMcqAnswers[item.id];
                                    const showSol = canShowAnswersInPack && Boolean(openPackAnswerIds[item.id]);
                                    const studentWrittenCq = isPublishedByCreator
                                      ? latestCloudResult?.writtenAnswers?.[qIdx]
                                      : undefined;

                                    if (isCq && cqInfo) {
                                      const partLabels = getCqPartLabels(pack.subject);
                                      return (
                                        <div
                                          key={item.id}
                                          ref={(el) => {
                                            questionCardRefs.current[item.id] = el;
                                          }}
                                          className="p-4 sm:p-5 rounded-2xl border space-y-4"
                                          style={{
                                            background: isStudyOnlyPack && readingMode && readingWarmPaper ? '#fbf8f1' : 'var(--fm-surface)',
                                            borderColor: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-line)',
                                            color: isStudyOnlyPack && readingMode && readingWarmPaper ? '#2c2216' : undefined,
                                          }}
                                        >
                                          {/* 1 নং উদ্দীপক Header */}
                                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                                            <div className="flex items-center gap-2">
                                              <span
                                                className="px-3 py-1 rounded-lg text-xs font-extrabold tracking-wide"
                                                style={{ background: 'rgba(56, 189, 248, 0.14)', color: 'var(--fm-cyan)' }}
                                              >
                                                {isBn ? `${qIdx + 1} নং প্রশ্ন (উদ্দীপক)` : `Question ${qIdx + 1} (CQ Stem)`}
                                              </span>
                                              {inBlindExamSession && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setFlaggedItemIds((f) => ({ ...f, [item.id]: !f[item.id] }))
                                                  }
                                                  className="px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                                  style={{
                                                    borderColor: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-line)',
                                                    color: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-muted)',
                                                    background: 'var(--fm-input)',
                                                  }}
                                                  title={isBn ? 'রিভিউয়ের জন্য ফ্ল্যাগ করুন' : 'Flag for Review'}
                                                >
                                                  <Flag className="w-3 h-3" />
                                                  <span>{flaggedItemIds[item.id] ? (isBn ? 'ফ্ল্যাগড' : 'Flagged') : (isBn ? 'রিভিউ' : 'Flag')}</span>
                                                </button>
                                              )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <span className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                                                {cqInfo.expectedParts === 3
                                                  ? isBn ? 'গণিত · ৩টি অংশ (ক, খ, গ)' : 'Math · 3 Parts (ক, খ, গ)'
                                                  : isBn ? '৪টি অংশ (ক, খ, গ, ঘ)' : '4 Parts (ক, খ, গ, ঘ)'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedCqReader({
                                                    packTitle: pack.title,
                                                    subject: pack.subject,
                                                    qNumber: qIdx + 1,
                                                    stem: displayQuestion,
                                                    subQuestions: cqInfo.subQuestions,
                                                    expectedParts: cqInfo.expectedParts,
                                                    solutionParts: cqInfo.solutionParts,
                                                    cleanedAnswer: cqInfo.cleanedAnswer || item.answer,
                                                    explanation: explanationText || item.explanation,
                                                    audioNoteId: item.audioNoteId,
                                                    canShowSolution: canShowAnswersInPack,
                                                    studentWrittenCq,
                                                    submittedPhotos: isPublishedByCreator
                                                      ? (latestCloudResult?.writtenAnswerImages || []).filter(
                                                          (im) => im.qIndex === qIdx
                                                        )
                                                      : undefined,
                                                  })
                                                }
                                                className="p-1.5 rounded-lg border transition hover:opacity-90 cursor-pointer"
                                                style={{
                                                  background: 'var(--fm-input)',
                                                  borderColor: 'var(--fm-line)',
                                                  color: 'var(--fm-text)',
                                                }}
                                                title={isBn ? 'বড় পর্দায় প্রশ্ন ও উত্তর পড়ুন' : 'Open Large CQ Reader'}
                                                aria-label={isBn ? 'বড় পর্দায় প্রশ্ন ও উত্তর পড়ুন' : 'Open Large CQ Reader'}
                                              >
                                                <ExternalLink className="w-4 h-4" />
                                              </button>
                                            </div>
                                          </div>

                                          {/* Large, Clean Uddipok / Stem */}
                                          <div className="text-sm sm:text-[15px] font-semibold leading-[1.85] overflow-x-auto">
                                            <MathText text={displayQuestion} className="whitespace-pre-line block" />
                                          </div>

                                          {/* Sub-questions (ক, খ, গ or ক, খ, গ, ঘ) */}
                                          {cqInfo.subQuestions.length > 0 && (
                                            <div className="space-y-2.5 pt-1">
                                              {cqInfo.subQuestions.map((sq, sqIdx) => (
                                                <div
                                                  key={`${item.id}-sq-${sqIdx}`}
                                                  className="p-3 rounded-xl border text-sm leading-relaxed flex items-start gap-2.5 overflow-x-auto"
                                                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                                                >
                                                  <MathText text={sq} className="flex-1 whitespace-pre-line" />
                                                </div>
                                              ))}
                                            </div>
                                          )}

                                          {/* Live CQ Exam Handwritten Photo Upload + Optional Typed Answer */}
                                          {inBlindExamSession && (() => {
                                            const itemImages = packCqImages[item.id] || [];
                                            const packItemIds = resolvedPackItems.map((r) => r.item.id);
                                            const isUploadingThis = cqImageBusyId === item.id;
                                            return (
                                            <div
                                              className="p-3.5 rounded-xl border space-y-3"
                                              style={{ background: 'rgba(56, 189, 248, 0.06)', borderColor: 'var(--fm-cyan)' }}
                                            >
                                              {/* Handwritten Notebook Photo Uploader */}
                                              <div
                                                className="p-3 rounded-xl border space-y-2.5"
                                                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-gold)' }}
                                              >
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                  <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
                                                    <Camera className="w-4 h-4" />
                                                    <span>
                                                      {isBn
                                                        ? `📸 ${qIdx + 1} নং প্রশ্নের খাতার ছবি তুলুন / আপলোড করুন`
                                                        : `📸 Upload Handwritten Answer Photos (Q${qIdx + 1})`}
                                                    </span>
                                                  </div>
                                                  <span className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                                                    {itemImages.length} {isBn ? 'টি ছবি যুক্ত' : 'photo(s)'}
                                                  </span>
                                                </div>
                                                <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                                                  {isBn
                                                    ? 'খাতায় হাতে লিখে ক্যামেরা দিয়ে ছবি তুলুন অথবা গ্যালারি থেকে একাধিক পৃষ্ঠা সিলেক্ট করুন (অটো-কমপ্রেস হয়ে ক্রিয়েটরের কাছে পৌঁছে যাবে)।'
                                                    : 'Write your solution on paper, snap photos with your camera or choose pages from gallery.'}
                                                </p>

                                                <div className="flex flex-wrap items-center gap-2">
                                                  <label className="fm-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                                    {isUploadingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                                                    <span>{isBn ? 'ক্যামেরায় ছবি তুলুন' : 'Take Photo'}</span>
                                                    <input
                                                      type="file"
                                                      accept="image/*"
                                                      capture="environment"
                                                      disabled={isUploadingThis}
                                                      onChange={(e) => {
                                                        void handleUploadCqPhotos(packItemIds, item.id, e.target.files);
                                                        e.target.value = '';
                                                      }}
                                                      className="hidden"
                                                    />
                                                  </label>

                                                  <label className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                                    <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                                                    <span>{isBn ? 'গ্যালারি থেকে আপলোড' : 'Choose from Gallery'}</span>
                                                    <input
                                                      type="file"
                                                      accept="image/*"
                                                      multiple
                                                      disabled={isUploadingThis}
                                                      onChange={(e) => {
                                                        void handleUploadCqPhotos(packItemIds, item.id, e.target.files);
                                                        e.target.value = '';
                                                      }}
                                                      className="hidden"
                                                    />
                                                  </label>
                                                </div>

                                                {cqImgNotice && (
                                                  <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-red)' }}>
                                                    {cqImgNotice}
                                                  </div>
                                                )}

                                                {itemImages.length > 0 && (
                                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                                                    {itemImages.map((src, imIdx) => (
                                                      <div
                                                        key={`${item.id}-up-${imIdx}`}
                                                        className="relative rounded-lg overflow-hidden border bg-black/30 aspect-[4/3]"
                                                        style={{ borderColor: 'var(--fm-line)' }}
                                                      >
                                                        <img
                                                          src={src}
                                                          alt={`Page ${imIdx + 1}`}
                                                          onClick={() => setCqLightboxSrc(src)}
                                                          className="w-full h-full object-cover cursor-pointer"
                                                        />
                                                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white pointer-events-none">
                                                          {isBn ? `পৃষ্ঠা ${imIdx + 1}` : `Page ${imIdx + 1}`}
                                                        </span>
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            setPackCqImages((prev) => ({
                                                              ...prev,
                                                              [item.id]: (prev[item.id] || []).filter((_, k) => k !== imIdx),
                                                            }))
                                                          }
                                                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 text-white flex items-center justify-center cursor-pointer"
                                                          title={isBn ? 'ছবি মুছুন' : 'Remove photo'}
                                                        >
                                                          <X className="w-3 h-3" />
                                                        </button>
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>

                                              {/* Optional Typed Notes */}
                                              <div className="text-xs font-extrabold flex items-center gap-1.5 pt-1" style={{ color: 'var(--fm-cyan)' }}>
                                                <PenLine className="w-4 h-4" />
                                                <span>
                                                  {isBn
                                                    ? `অথবা চাইলে এখানে লিখুন — ${qIdx + 1} নং (${partLabels.join(', ')}) [ঐচ্ছিক]:`
                                                    : `Or type notes/answers (${partLabels.join(', ')}) [Optional]:`}
                                                </span>
                                              </div>
                                              <div className="space-y-2.5">
                                                {partLabels.map((lbl) => (
                                                  <div key={`${item.id}-write-${lbl}`}>
                                                    <label className="block text-xs font-bold mb-1" style={{ color: 'var(--fm-gold)' }}>
                                                      {lbl} {isBn ? 'এর উত্তর:' : 'Answer:'}
                                                    </label>
                                                    <textarea
                                                      rows={lbl === 'ক' ? 2 : 3}
                                                      value={packCqAnswers[item.id]?.[lbl] || ''}
                                                      onChange={(e) => {
                                                        const val = e.target.value;
                                                        setPackCqAnswers((prev) => ({
                                                          ...prev,
                                                          [item.id]: {
                                                            ...(prev[item.id] || {}),
                                                            [lbl]: val,
                                                          },
                                                        }));
                                                      }}
                                                      placeholder={
                                                        isBn
                                                          ? `${lbl} নং উত্তর লিখতে চাইলে এখানে লিখুন (ছবি দিলে ফাঁকা রাখতে পারেন)...`
                                                          : `Optional typed answer for part ${lbl}...`
                                                      }
                                                      className="fm-input w-full px-3 py-2 text-sm leading-relaxed"
                                                    />
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                            );
                                          })()}

                                          {/* Student's Submitted Answer & Photos (shown once Creator publishes CQ result) */}
                                          {isPublishedByCreator && (() => {
                                            const submittedPhotos = (latestCloudResult?.writtenAnswerImages || []).filter(
                                              (im) => im.qIndex === qIdx
                                            );
                                            if (!studentWrittenCq && submittedPhotos.length === 0) return null;
                                            return (
                                              <div
                                                className="p-4 rounded-xl border space-y-2.5"
                                                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)' }}
                                              >
                                                <div className="text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                                                  {isBn ? '✍️ আপনার জমা দেওয়া উত্তর ও খাতার ছবি' : '✍️ Your Submitted Answer & Photos'}
                                                </div>
                                                {submittedPhotos.length > 0 && (
                                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                                                    {submittedPhotos.map((im, imIdx) => (
                                                      <button
                                                        key={`${item.id}-subimg-${imIdx}`}
                                                        type="button"
                                                        onClick={() => setCqLightboxSrc(im.dataUrl)}
                                                        className="relative rounded-lg overflow-hidden border bg-black/30 aspect-[4/3] cursor-pointer"
                                                        style={{ borderColor: 'var(--fm-line)' }}
                                                      >
                                                        <img
                                                          src={im.dataUrl}
                                                          alt={`Submitted Page ${imIdx + 1}`}
                                                          className="w-full h-full object-cover"
                                                        />
                                                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white flex items-center gap-0.5">
                                                          <ZoomIn className="w-2.5 h-2.5" />
                                                          {isBn ? `পৃষ্ঠা ${imIdx + 1}` : `P${imIdx + 1}`}
                                                        </span>
                                                      </button>
                                                    ))}
                                                  </div>
                                                )}
                                                {studentWrittenCq && (
                                                  <div className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                                                    {studentWrittenCq}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })()}

                                          {/* View CQ Solution Toggle Button */}
                                          {canShowAnswersInPack && (
                                            <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--fm-line)' }}>
                                              <button
                                                type="button"
                                                onClick={() => setOpenPackAnswerIds((p) => ({ ...p, [item.id]: !p[item.id] }))}
                                                className="px-3.5 py-2 rounded-lg border text-xs font-extrabold flex items-center gap-2 cursor-pointer transition hover:opacity-90"
                                                style={{
                                                  background: showSol ? 'rgba(78, 205, 196, 0.14)' : 'rgba(232, 201, 138, 0.1)',
                                                  borderColor: showSol ? 'var(--fm-green)' : 'var(--fm-gold)',
                                                  color: showSol ? 'var(--fm-green)' : 'var(--fm-gold)',
                                                }}
                                              >
                                                <Eye className="w-4 h-4" />
                                                <span>
                                                  {showSol
                                                    ? isBn ? `${qIdx + 1} নং প্রশ্নের উত্তর লুকান` : `Hide Question ${qIdx + 1} Solution`
                                                    : isBn ? `${qIdx + 1} নং প্রশ্নের উত্তর ও সমাধান দেখুন` : `View Question ${qIdx + 1} Solution`}
                                                </span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedCqReader({
                                                    packTitle: pack.title,
                                                    subject: pack.subject,
                                                    qNumber: qIdx + 1,
                                                    stem: displayQuestion,
                                                    subQuestions: cqInfo.subQuestions,
                                                    expectedParts: cqInfo.expectedParts,
                                                    solutionParts: cqInfo.solutionParts,
                                                    cleanedAnswer: cqInfo.cleanedAnswer || item.answer,
                                                    explanation: explanationText || item.explanation,
                                                    audioNoteId: item.audioNoteId,
                                                    canShowSolution: canShowAnswersInPack,
                                                    studentWrittenCq,
                                                    submittedPhotos: isPublishedByCreator
                                                      ? (latestCloudResult?.writtenAnswerImages || []).filter(
                                                          (im) => im.qIndex === qIdx
                                                        )
                                                      : undefined,
                                                  })
                                                }
                                                className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
                                                style={{
                                                  background: 'var(--fm-input)',
                                                  borderColor: 'var(--fm-line)',
                                                  color: 'var(--fm-text)',
                                                }}
                                                title={isBn ? 'উত্তর বড় করে পড়ুন' : 'Read Answer Larger'}
                                              >
                                                <ExternalLink className="w-4 h-4" />
                                                <span>{isBn ? 'বড় করে পড়ুন' : 'Expand'}</span>
                                              </button>
                                            </div>
                                          )}

                                          {/* Large, Spacious CQ Answer Cards right below উদ্দীপক */}
                                          {showSol && (
                                            <div
                                              className="p-4 sm:p-5 rounded-xl border space-y-3.5 animate-in fade-in duration-200"
                                              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-green)' }}
                                            >
                                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                                                <div className="text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-green)' }}>
                                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                  <span>
                                                    {isBn ? `${qIdx + 1} নং প্রশ্নের উত্তর ও সমাধান` : `Model Solution — Question ${qIdx + 1}`}
                                                  </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                  <span className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                                                    {cqInfo.expectedParts === 3 ? 'ক, খ, গ' : 'ক, খ, গ, ঘ'}
                                                  </span>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setExpandedCqReader({
                                                        packTitle: pack.title,
                                                        subject: pack.subject,
                                                        qNumber: qIdx + 1,
                                                        stem: displayQuestion,
                                                        subQuestions: cqInfo.subQuestions,
                                                        expectedParts: cqInfo.expectedParts,
                                                        solutionParts: cqInfo.solutionParts,
                                                        cleanedAnswer: cqInfo.cleanedAnswer || item.answer,
                                                        explanation: explanationText || item.explanation,
                                                        audioNoteId: item.audioNoteId,
                                                        canShowSolution: canShowAnswersInPack,
                                                        studentWrittenCq,
                                                        submittedPhotos: isPublishedByCreator
                                                          ? (latestCloudResult?.writtenAnswerImages || []).filter(
                                                              (im) => im.qIndex === qIdx
                                                            )
                                                          : undefined,
                                                      })
                                                    }
                                                    className="p-1.5 rounded-lg border transition hover:opacity-90 cursor-pointer"
                                                    style={{
                                                      background: 'var(--fm-surface)',
                                                      borderColor: 'var(--fm-line)',
                                                      color: 'var(--fm-text)',
                                                    }}
                                                    title={isBn ? 'বড় পর্দায় উত্তর পড়ুন' : 'Expand Solution Reader'}
                                                    aria-label={isBn ? 'বড় পর্দায় উত্তর পড়ুন' : 'Expand Solution Reader'}
                                                  >
                                                    <ExternalLink className="w-4 h-4" />
                                                  </button>
                                                </div>
                                              </div>

                                              {cqInfo.solutionParts && cqInfo.solutionParts.length > 0 ? (
                                                <div className="space-y-3">
                                                  {cqInfo.solutionParts.map((sp) => (
                                                    <div
                                                      key={`${item.id}-sol-${sp.label}`}
                                                      className="p-4 rounded-xl border space-y-2 overflow-x-auto"
                                                      style={{ background: 'var(--fm-surface)', borderColor: 'rgba(78, 205, 196, 0.35)' }}
                                                    >
                                                      <div className="text-xs sm:text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-cyan)' }}>
                                                        <span
                                                          className="w-6 h-6 rounded-md inline-flex items-center justify-center text-xs font-extrabold"
                                                          style={{ background: 'rgba(56, 189, 248, 0.16)', color: 'var(--fm-cyan)' }}
                                                        >
                                                          {sp.label}
                                                        </span>
                                                        <span>{isBn ? `${sp.label} নং অংশের সমাধান` : `Part ${sp.label} Solution`}</span>
                                                      </div>
                                                      <div className="text-sm sm:text-[15px] leading-[1.9] whitespace-pre-line" style={{ color: 'var(--fm-text)' }}>
                                                        <MathText text={sp.content} />
                                                      </div>
                                                    </div>
                                                  ))}
                                                </div>
                                              ) : (
                                                <div className="text-sm sm:text-[15px] leading-[1.9] whitespace-pre-line overflow-x-auto" style={{ color: 'var(--fm-text)' }}>
                                                  <MathText text={cqInfo.cleanedAnswer || item.answer} />
                                                </div>
                                              )}

                                              {(explanationText || item.explanation) && (
                                                <div className="text-xs sm:text-sm leading-relaxed pt-2 border-t whitespace-pre-line" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                                                  <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'বিশেষ নোট / ব্যাখ্যা:' : 'Notes / Explanation:'}</strong>{' '}
                                                  <MathText text={explanationText || item.explanation} />
                                                </div>
                                              )}
                                              {renderVoiceNoteBlock(item.audioNoteId)}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    }

                                    return (
                                      <div
                                        key={item.id}
                                        ref={(el) => {
                                          questionCardRefs.current[item.id] = el;
                                        }}
                                        className="p-3.5 rounded-xl border space-y-3"
                                        style={{
                                          background: isStudyOnlyPack && readingMode && readingWarmPaper ? '#fbf8f1' : 'var(--fm-surface)',
                                          borderColor: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-line)',
                                          color: isStudyOnlyPack && readingMode && readingWarmPaper ? '#2c2216' : undefined,
                                        }}
                                      >
                                        <div className={`${isStudyOnlyPack && readingMode ? 'text-[15px] leading-[1.8]' : 'text-xs leading-relaxed'} font-bold flex items-start justify-between gap-2`}>
                                          <div className="flex items-start gap-2 flex-1 min-w-0">
                                            <span className="shrink-0 px-2 py-0.5 rounded font-mono text-[11px]" style={{ background: 'var(--fm-input)', color: 'var(--fm-cyan)' }}>
                                              {qIdx + 1}
                                            </span>
                                            <MathText text={displayQuestion} className="whitespace-pre-line flex-1" />
                                          </div>
                                          {inBlindExamSession && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setFlaggedItemIds((f) => ({ ...f, [item.id]: !f[item.id] }))
                                              }
                                              className="shrink-0 p-1.5 rounded-lg border cursor-pointer"
                                              style={{
                                                borderColor: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-line)',
                                                color: flaggedItemIds[item.id] ? 'var(--fm-gold)' : 'var(--fm-muted)',
                                                background: 'var(--fm-input)',
                                              }}
                                              title={isBn ? 'রিভিউ ফ্ল্যাগ' : 'Flag for review'}
                                            >
                                              <Flag className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>

                                        {hasOptions ? (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                                            {mcqOpts.map((opt, oi) => {
                                              const picked = ansPicked === oi;
                                              const isCorrect = oi === correctIndex;
                                              const answered = ansPicked !== undefined;
                                              // NEVER show green/red during live exam! Only in Study Sheet or AFTER Creator publishes!
                                              const revealResult =
                                                !inBlindExamSession &&
                                                ((isStudyOnlyPack && answered) || isPublishedByCreator);
                                              const labelLetter = isBn ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][oi] || `(${oi + 1})` : ['(A)', '(B)', '(C)', '(D)'][oi] || `(${oi + 1})`;

                                              let btnBg = 'var(--fm-input)';
                                              let btnBorder = 'var(--fm-line)';
                                              let btnColor = 'var(--fm-text)';

                                              if (inBlindExamSession && picked) {
                                                // Neutral selection highlight only — zero correctness hint!
                                                btnBg = 'var(--fm-accent-soft)';
                                                btnBorder = 'var(--fm-accent)';
                                                btnColor = 'var(--fm-text)';
                                              } else if (revealResult) {
                                                if (isCorrect) {
                                                  btnBg = 'rgba(78, 205, 196, 0.15)';
                                                  btnBorder = 'var(--fm-green)';
                                                  btnColor = 'var(--fm-green)';
                                                } else if (picked) {
                                                  btnBg = 'rgba(255, 107, 107, 0.15)';
                                                  btnBorder = 'var(--fm-red)';
                                                  btnColor = 'var(--fm-red)';
                                                }
                                              }

                                              return (
                                                <button
                                                  key={`${item.id}-${oi}`}
                                                  type="button"
                                                  disabled={
                                                    inBlindExamSession
                                                      ? false
                                                      : !isStudyOnlyPack || isPublishedByCreator || answered
                                                  }
                                                  onClick={() => {
                                                    if (!inBlindExamSession && !isStudyOnlyPack) return;
                                                    setPackMcqAnswers((p) => ({ ...p, [item.id]: oi }));
                                                  }}
                                                  className="px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between gap-2 transition-all cursor-pointer disabled:cursor-default"
                                                  style={{ background: btnBg, borderColor: btnBorder, color: btnColor }}
                                                >
                                                  <span className="flex items-center gap-2 min-w-0">
                                                    <span className="font-bold shrink-0 opacity-80">{labelLetter}</span>
                                                    <span className="break-words"><MathText text={opt} /></span>
                                                  </span>
                                                  {revealResult && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-green)' }} />}
                                                  {revealResult && picked && !isCorrect && <X className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-red)' }} />}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        ) : (
                                          item.subQuestions && item.subQuestions.length > 0 && (
                                            <ul className="text-xs space-y-1.5 pl-2 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                                              {item.subQuestions.map((sq, sqIdx) => (
                                                <li key={`${item.id}-sq-${sqIdx}`}>
                                                  <MathText text={sq} />
                                                </li>
                                              ))}
                                            </ul>
                                          )
                                        )}

                                        {/* View Answer & Explanation Button — strictly ONLY for Study Sheet or Published Results */}
                                        {canShowAnswersInPack && (
                                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                                            <button
                                              type="button"
                                              onClick={() => setOpenPackAnswerIds((p) => ({ ...p, [item.id]: !p[item.id] }))}
                                              className="text-[11px] font-bold flex items-center gap-1.5 cursor-pointer hover:underline"
                                              style={{ color: 'var(--fm-gold)' }}
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              <span>
                                                {showSol
                                                  ? (isBn ? 'উত্তর ও ব্যাখ্যা লুকান' : 'Hide Answer & Explanation')
                                                  : (isBn ? 'উত্তর ও ব্যাখ্যা দেখুন' : 'View Answer & Explanation')}
                                              </span>
                                            </button>

                                            {isStudyOnlyPack && hasOptions && ansPicked !== undefined && (
                                              <button
                                                type="button"
                                                onClick={() => setPackMcqAnswers((p) => {
                                                  const next = { ...p };
                                                  delete next[item.id];
                                                  return next;
                                                })}
                                                className="text-[11px] font-semibold cursor-pointer opacity-70 hover:opacity-100"
                                              >
                                                {isBn ? 'পুনরায় চেষ্টা' : 'Retry'}
                                              </button>
                                            )}

                                            {!inBlindExamSession &&
                                              isPublishedByCreator &&
                                              hasOptions &&
                                              ansPicked !== undefined &&
                                              ansPicked !== correctIndex && (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                  <button
                                                    type="button"
                                                    disabled={Boolean(savedWrongMcqIds[item.id]?.fc)}
                                                    onClick={() => {
                                                      const corrLetter = isBn
                                                        ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][correctIndex] || ''
                                                        : ['(A)', '(B)', '(C)', '(D)'][correctIndex] || '';
                                                      const backText = [
                                                        `${corrLetter} ${mcqOpts[correctIndex] || item.answer}`.trim(),
                                                        explanationText || item.explanation ? `${isBn ? 'ব্যাখ্যা:' : 'Why:'} ${explanationText || item.explanation}` : '',
                                                      ]
                                                        .filter(Boolean)
                                                        .join('\n\n');
                                                      onAddFlashcard({
                                                        subject: pack.subject,
                                                        topic: pack.title,
                                                        front: displayQuestion,
                                                        back: backText,
                                                        stageDays: 1,
                                                        nextReviewDate: todayKey,
                                                      });
                                                      setSavedWrongMcqIds((prev) => ({
                                                        ...prev,
                                                        [item.id]: { ...(prev[item.id] || {}), fc: true },
                                                      }));
                                                    }}
                                                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-70"
                                                    style={{
                                                      background: savedWrongMcqIds[item.id]?.fc
                                                        ? 'rgba(126, 219, 176, 0.14)'
                                                        : 'var(--fm-input)',
                                                      borderColor: savedWrongMcqIds[item.id]?.fc
                                                        ? 'var(--fm-green)'
                                                        : 'var(--fm-cyan)',
                                                      color: savedWrongMcqIds[item.id]?.fc
                                                        ? 'var(--fm-green)'
                                                        : 'var(--fm-cyan)',
                                                    }}
                                                  >
                                                    <Layers className="w-3 h-3" />
                                                    <span>
                                                      {savedWrongMcqIds[item.id]?.fc
                                                        ? isBn ? 'Flashcard সেভড ✓' : 'Flashcard Saved ✓'
                                                        : isBn ? 'Flashcard বানাও' : 'Make Flashcard'}
                                                    </span>
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={Boolean(savedWrongMcqIds[item.id]?.mk)}
                                                    onClick={() => {
                                                      const pickedText = mcqOpts[ansPicked] || '-';
                                                      const corrText = mcqOpts[correctIndex] || item.answer;
                                                      onAddMistake({
                                                        subject: pack.subject,
                                                        topic: pack.title,
                                                        source: `Live Exam: ${pack.title}`,
                                                        questionSummary: displayQuestion.slice(0, 180),
                                                        mistakeReason: isBn
                                                          ? `ভুল নির্বাচিত: ${pickedText}`
                                                          : `Picked wrong option: ${pickedText}`,
                                                        correction: explanationText || item.explanation
                                                          ? `${corrText} — ${explanationText || item.explanation}`
                                                          : corrText,
                                                        resolved: false,
                                                      });
                                                      setSavedWrongMcqIds((prev) => ({
                                                        ...prev,
                                                        [item.id]: { ...(prev[item.id] || {}), mk: true },
                                                      }));
                                                    }}
                                                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-70"
                                                    style={{
                                                      background: savedWrongMcqIds[item.id]?.mk
                                                        ? 'rgba(126, 219, 176, 0.14)'
                                                        : 'var(--fm-input)',
                                                      borderColor: savedWrongMcqIds[item.id]?.mk
                                                        ? 'var(--fm-green)'
                                                        : 'var(--fm-gold)',
                                                      color: savedWrongMcqIds[item.id]?.mk
                                                        ? 'var(--fm-green)'
                                                        : 'var(--fm-gold)',
                                                    }}
                                                  >
                                                    <NotebookPen className="w-3 h-3" />
                                                    <span>
                                                      {savedWrongMcqIds[item.id]?.mk
                                                        ? isBn ? 'নোটবুকে সেভড ✓' : 'Added to Mistakes ✓'
                                                        : isBn ? 'ভুল নোটবুকে যোগ' : 'Add to Mistakes'}
                                                    </span>
                                                  </button>
                                                </div>
                                              )}
                                          </div>
                                        )}

                                        {/* Answer & Explanation Box */}
                                        {showSol && (
                                          <div className="p-3 rounded-xl border space-y-1.5 text-xs animate-in fade-in duration-200" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                                            {hasOptions ? (
                                              <div className="font-bold flex items-start gap-1.5" style={{ color: 'var(--fm-green)' }}>
                                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                                <span>
                                                  {isBn ? 'সঠিক উত্তর:' : 'Correct Answer:'}{' '}
                                                  {`${isBn ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][correctIndex] || `(${correctIndex + 1})` : ['(A)', '(B)', '(C)', '(D)'][correctIndex] || `(${correctIndex + 1})`} `}
                                                  <MathText text={mcqOpts[correctIndex] || item.answer} />
                                                </span>
                                              </div>
                                            ) : (
                                              <div className="space-y-1">
                                                <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
                                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                  <span>{isBn ? 'সঠিক উত্তর / সমাধান:' : 'Model Solution:'}</span>
                                                </div>
                                                <div className="whitespace-pre-line leading-relaxed pl-5" style={{ color: 'var(--fm-text)' }}>
                                                  <MathText text={item.answer} />
                                                </div>
                                              </div>
                                            )}
                                            {(explanationText || item.explanation) && (
                                              <div className="text-[11px] leading-relaxed pt-1 border-t whitespace-pre-line" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                                                <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'ব্যাখ্যা:' : 'Explanation:'}</strong>{' '}
                                                <MathText text={explanationText || item.explanation} />
                                              </div>
                                            )}
                                            {renderVoiceNoteBlock(item.audioNoteId)}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
            )}

            {/* Optional Collapsed Built-in Sample Practice Bank (keeps Live Exam Hall spotless!) */}
            {practiceSubTab === 'study-sheets' && (
            <div className="fm-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold flex items-center gap-2" style={{ color: 'var(--fm-muted)' }}>
                  <ClipboardCheck className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
                  <span>{isBn ? 'অতিরিক্ত নমুনা প্র্যাকটিস ব্যাংক (MCQ ও CQ)' : 'Built-in Sample Practice Bank (Optional)'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBuiltInBank((v) => !v)}
                  className="fm-btn-secondary px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  {showBuiltInBank ? (isBn ? 'লুকান' : 'Hide') : (isBn ? 'নমুনা দেখুন' : 'Open Samples')}
                </button>
              </div>

              {showBuiltInBank && (
                <div className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'junior', 'ssc', 'hsc', 'medical'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMcqModeFilter(m);
                          setMcqAnswers({});
                          setMcqSubmitted(false);
                        }}
                        className="px-2.5 py-1 rounded-lg border text-xs font-bold uppercase cursor-pointer"
                        style={{
                          background: mcqModeFilter === m ? 'var(--fm-accent)' : 'var(--fm-input)',
                          color: mcqModeFilter === m ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                          borderColor: 'var(--fm-line)',
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {visibleMCQs.map((q, idx) => {
                      const chosen = mcqAnswers[q.id];
                      return (
                        <div key={q.id} className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                            Q{idx + 1} · {q.mode.toUpperCase()} · {q.subject} ({q.topic})
                          </div>
                          <div className="text-xs font-bold leading-relaxed">{q.question}</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => {
                              const selected = chosen === optIdx;
                              const isCorrect = optIdx === q.correctIndex;
                              let borderColor = 'var(--fm-line)';
                              if (mcqSubmitted) {
                                if (isCorrect) borderColor = 'var(--fm-green)';
                                else if (selected) borderColor = 'var(--fm-red)';
                              } else if (selected) {
                                borderColor = 'var(--fm-accent)';
                              }
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={mcqSubmitted}
                                  onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                                  className="px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer"
                                  style={{
                                    background: selected ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                                    borderColor,
                                  }}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {mcqSubmitted && (
                            <div className="text-[11px] pt-1" style={{ color: chosen === q.correctIndex ? 'var(--fm-green)' : 'var(--fm-gold)' }}>
                              {q.explanation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                    {mcqSubmitted ? (
                      <>
                        <span className="text-xs font-extrabold" style={{ color: 'var(--fm-green)' }}>
                          {isBn ? 'ফলাফল:' : 'Score:'}{' '}
                          {visibleMCQs.filter((q) => mcqAnswers[q.id] === q.correctIndex).length}/{visibleMCQs.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMcqAnswers({});
                            setMcqSubmitted(false);
                          }}
                          className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
                        >
                          {isBn ? 'পুনরায় দিন' : 'Retake Quiz'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmitMCQTest}
                        className="fm-btn-primary px-5 py-2 text-xs ml-auto cursor-pointer"
                      >
                        {isBn ? 'সাবমিট ও মূল্যায়ন' : 'Submit & Auto-Log Mistakes'}
                      </button>
                    )}
                  </div>

                  {/* CQ Samples */}
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                    <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isBn ? 'নমুনা সৃজনশীল (CQ)' : 'Sample CQ Questions'}</span>
                    </div>
                    {PRACTICE_CQ_BANK.map((cq) => {
                      const open = openCQId === cq.id;
                      return (
                        <div key={cq.id} className="p-3 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span style={{ color: 'var(--fm-cyan)' }}>{cq.subject} · {cq.chapter}</span>
                            <button
                              type="button"
                              onClick={() => setOpenCQId(open ? null : cq.id)}
                              className="cursor-pointer"
                              style={{ color: 'var(--fm-gold)' }}
                            >
                              {open ? (isBn ? 'লুকান' : 'Hide Key') : (isBn ? 'উত্তর সংকেত' : 'Solution Key')}
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed font-semibold"><MathText text={cq.stem} /></p>
                          <ul className="space-y-1 text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                            {cq.subQuestions.map((sq, sqIdx) => (
                              <li key={`${cq.id}-sq-${sqIdx}`}><MathText text={sq} /></li>
                            ))}
                          </ul>
                          {open && (
                            <div className="pt-2 border-t space-y-1 text-[11px]" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-green)' }}>
                              {cq.keyPoints.map((kp, kpIdx) => (
                                <div key={`${cq.id}-kp-${kpIdx}`}>• <MathText text={kp} /></div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}
          </section>

          <section className="xl:col-span-5 space-y-5">
            {/* My Exam Results, Merit Rank & Result Certificate */}
            <div className="fm-card p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold flex items-center gap-2">
                  <Award className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                  <span>{isBn ? 'আমার পরীক্ষার ফলাফল ও সার্টিফিকেট' : 'My Exam Results & Certificates'}</span>
                </h2>
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                  {myExamResults.length}
                </span>
              </div>

              {myExamResults.length === 0 ? (
                <div className="text-xs py-3 text-center rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'কোনো লাইভ পরীক্ষায় অংশ নিলে এখানে তার স্ট্যাটাস, মেধাক্রম, নম্বর ও সার্টিফিকেট ডাউনলোড অপশন দেখতে পাবেন।'
                    : 'Submit any Live Exam to track review status, merit rank, feedback, and download your report card.'}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {myExamResults.map((res) => {
                    const merit = getResultMeritInfo(res);
                    const matchedPack = visibleCreatorPacks.find((p) => p.id === res.packId);
                    return (
                    <div
                      key={res.id}
                      className="p-3 rounded-xl border space-y-2 text-xs"
                      style={{
                        background: 'var(--fm-input)',
                        borderColor: res.resultPublished ? 'var(--fm-green)' : 'var(--fm-gold)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-extrabold">{res.examTitle}</div>
                          <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                            {res.subject}
                            {merit.rank ? ` · 🏆 #${merit.rank}/${merit.totalParticipants}` : ''}
                          </div>
                        </div>
                        {res.resultPublished ? (
                          <span className="font-mono-num font-extrabold text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 shrink-0">
                            {res.score}/{res.maxScore} ({res.percentage}%)
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 shrink-0">
                            {isBn ? '⏳ ক্রিয়েটর রিভিউ চলছে' : '⏳ Pending Review'}
                          </span>
                        )}
                      </div>
                      {res.resultPublished && (
                        <>
                          <div className="text-[11px] font-mono-num flex flex-wrap items-center gap-2">
                            {res.contentType !== 'cq' && (
                              <>
                                <span className="text-emerald-400">✓ {res.correctCount}</span>
                                <span className="text-rose-400">✗ {res.wrongCount}</span>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openCertificateForResult(res, matchedPack)}
                              className="px-2 py-0.5 rounded border text-[10px] font-extrabold cursor-pointer"
                              style={{ borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)', background: 'var(--fm-surface)' }}
                            >
                              {isBn ? '🎓 রেজাল্ট কার্ড' : '🎓 Certificate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPracticeSubTab('live-exams');
                                setActivePackId(res.packId);
                              }}
                              className="ml-auto font-bold underline cursor-pointer"
                              style={{ color: 'var(--fm-cyan)' }}
                            >
                              {isBn ? 'ব্যাখ্যাসহ দেখুন' : 'Review Answers'}
                            </button>
                          </div>
                          {res.creatorComment && (
                            <div className="p-2 rounded-lg text-[11px] border" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-cyan)' }}>
                              <strong style={{ color: 'var(--fm-cyan)' }}>{isBn ? 'কমপ্লিমেন্ট:' : 'Comment:'}</strong>{' '}
                              {res.creatorComment}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                  })}
                </div>
              )}
            </div>

            {/* Study Resource & PDF Library — strictly hidden from regular students (Creator/Admin only) */}
            {state.settings.userRole === 'admin' && (
              <div className="fm-card p-6 space-y-3">
                <h2 className="font-display text-base font-extrabold flex items-center gap-2">
                  <FolderOpen className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
                  <span>{isBn ? 'রিসোর্স ও PDF লাইব্রেরি (Creator)' : 'Study Resource & PDF Library (Creator)'}</span>
                </h2>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={resTitle}
                      onChange={(e) => setResTitle(e.target.value)}
                      placeholder={isBn ? 'নোট/পিডিএফ নাম...' : 'Resource title...'}
                      className="fm-input px-3 py-2 text-xs"
                    />
                    <select
                      value={resSubject}
                      onChange={(e) => setResSubject(e.target.value)}
                      className="fm-input px-2.5 py-2 text-xs"
                    >
                      {allSubjects.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="https://... (Optional Web Link)"
                      className="fm-input flex-1 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!resUrl.trim()) return;
                        onAddResource({
                          title: resTitle.trim() || resUrl.trim(),
                          subject: resSubject,
                          kind: 'link',
                          urlOrFilename: resUrl.trim(),
                        });
                        setResTitle('');
                        setResUrl('');
                      }}
                      className="fm-btn-secondary px-3 py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{isBn ? 'লিংক' : 'Link'}</span>
                    </button>
                  </div>

                  <label className="fm-btn-primary w-full py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isBn ? 'PDF / ফাইল আপলোড' : 'Upload PDF / Document'}</span>
                    <input type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg" onChange={handleUploadPDFResource} className="hidden" />
                  </label>

                  {resNotice && (
                    <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                      {resNotice}
                    </div>
                  )}
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {state.resources.length === 0 ? (
                    <div className="text-xs text-center py-3" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'কোনো PDF বা স্টাডি লিংক যুক্ত নেই।' : 'No PDFs or study links saved yet.'}
                    </div>
                  ) : (
                    state.resources.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                        <div className="min-w-0">
                          <div className="font-bold truncate">{r.title}</div>
                          <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                            {r.subject} · {r.kind.toUpperCase()} {r.fileSizeKb ? `(${r.fileSizeKb} KB)` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenResource(r)}
                            className="fm-btn-secondary px-2 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            style={{ color: 'var(--fm-cyan)' }}
                          >
                            <Download className="w-3 h-3" />
                            <span>{r.kind === 'link' ? (isBn ? 'খুলুন' : 'Open') : (isBn ? 'ডাউনলোড' : 'Get')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (r.idbKey) await deleteResourceFileFromIDB(r.idbKey).catch(() => {});
                              onDeleteResource(r.id);
                            }}
                            className="p-1 cursor-pointer"
                            style={{ color: 'var(--fm-red)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
          )}
        </div>
      )}

      {/* Full-Screen Spacious CQ Question & Solution Reader Modal */}
      {expandedCqReader && (() => {
        const textSizeClass =
          cqReaderScale === 'xl'
            ? 'text-lg sm:text-[21px] leading-[2.15]'
            : cqReaderScale === 'lg'
            ? 'text-base sm:text-[18px] leading-[2.0]'
            : 'text-sm sm:text-base leading-[1.85]';

        return (
          <div
            className="fixed inset-0 z-[215] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
            onClick={() => setExpandedCqReader(null)}
          >
            <div
              className="fm-card w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border shadow-2xl"
              style={{ borderColor: 'var(--fm-cyan)', background: 'var(--fm-surface)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar */}
              <div
                className="px-4 sm:px-6 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-md text-xs font-extrabold"
                      style={{ background: 'rgba(56, 189, 248, 0.16)', color: 'var(--fm-cyan)' }}
                    >
                      {isBn ? `${expandedCqReader.qNumber} নং সৃজনশীল` : `CQ #${expandedCqReader.qNumber}`}
                    </span>
                    <span className="text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                      {expandedCqReader.subject}
                    </span>
                    <span className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                      · {expandedCqReader.expectedParts === 3 ? 'ক, খ, গ' : 'ক, খ, গ, ঘ'}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold truncate mt-1" style={{ color: 'var(--fm-text)' }}>
                    {expandedCqReader.packTitle}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Text Size Controls */}
                  <div
                    className="flex items-center rounded-lg border p-0.5"
                    style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                  >
                    {(['md', 'lg', 'xl'] as const).map((sz) => {
                      const active = cqReaderScale === sz;
                      const label = sz === 'md' ? 'A-' : sz === 'lg' ? 'A' : 'A+';
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setCqReaderScale(sz)}
                          className="px-2.5 py-1 rounded-md text-xs font-extrabold cursor-pointer transition"
                          style={{
                            background: active ? 'var(--fm-cyan)' : 'transparent',
                            color: active ? '#04121d' : 'var(--fm-muted)',
                          }}
                          title={isBn ? 'লেখার সাইজ পরিবর্তন করুন' : 'Adjust reading size'}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedCqReader(null)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>{isBn ? 'বন্ধ করুন' : 'Close'}</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Reading Body */}
              <div className="p-4 sm:p-7 overflow-y-auto space-y-6">
                {/* উদ্দীপক + উপ-প্রশ্ন */}
                <div
                  className="p-4 sm:p-5 rounded-2xl border space-y-4"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                    {isBn ? 'উদ্দীপক ও প্রশ্ন' : 'Question Stem'}
                  </div>
                  <div className={`font-semibold overflow-x-auto ${textSizeClass}`}>
                    <MathText text={expandedCqReader.stem} className="whitespace-pre-line block" />
                  </div>

                  {expandedCqReader.subQuestions.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                      {expandedCqReader.subQuestions.map((sq, sqIdx) => (
                        <div
                          key={`modal-sq-${sqIdx}`}
                          className={`p-3.5 rounded-xl border overflow-x-auto ${textSizeClass}`}
                          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                        >
                          <MathText text={sq} className="whitespace-pre-line block" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Student's Submitted Work (if published) */}
                {(expandedCqReader.studentWrittenCq ||
                  (expandedCqReader.submittedPhotos && expandedCqReader.submittedPhotos.length > 0)) && (
                  <div
                    className="p-4 sm:p-5 rounded-2xl border space-y-3"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)' }}
                  >
                    <div className="text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                      {isBn ? '✍️ আপনার জমা দেওয়া উত্তর ও খাতার ছবি' : '✍️ Your Submitted Work'}
                    </div>
                    {expandedCqReader.submittedPhotos && expandedCqReader.submittedPhotos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {expandedCqReader.submittedPhotos.map((im, imIdx) => (
                          <button
                            key={`modal-subimg-${imIdx}`}
                            type="button"
                            onClick={() => setCqLightboxSrc(im.dataUrl)}
                            className="relative rounded-xl overflow-hidden border bg-black/30 aspect-[4/3] cursor-pointer"
                            style={{ borderColor: 'var(--fm-line)' }}
                          >
                            <img src={im.dataUrl} alt={`Page ${imIdx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                    {expandedCqReader.studentWrittenCq && (
                      <div className={`whitespace-pre-wrap ${textSizeClass}`} style={{ color: 'var(--fm-text)' }}>
                        {expandedCqReader.studentWrittenCq}
                      </div>
                    )}
                  </div>
                )}

                {/* Full Solution Section */}
                {expandedCqReader.canShowSolution && (
                  <div
                    className="p-4 sm:p-6 rounded-2xl border space-y-4"
                    style={{ background: 'rgba(78, 205, 196, 0.06)', borderColor: 'var(--fm-green)' }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                      <div className="text-sm sm:text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-green)' }}>
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>
                          {isBn ? `${expandedCqReader.qNumber} নং প্রশ্নের বিস্তারিত সমাধান` : `Detailed Solution — Q${expandedCqReader.qNumber}`}
                        </span>
                      </div>
                    </div>

                    {expandedCqReader.solutionParts && expandedCqReader.solutionParts.length > 0 ? (
                      <div className="space-y-4">
                        {expandedCqReader.solutionParts.map((sp) => (
                          <div
                            key={`modal-sol-${sp.label}`}
                            className="p-4 sm:p-5 rounded-xl border space-y-2.5 overflow-x-auto"
                            style={{ background: 'var(--fm-surface)', borderColor: 'rgba(78, 205, 196, 0.4)' }}
                          >
                            <div className="text-sm sm:text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-cyan)' }}>
                              <span
                                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-sm font-extrabold"
                                style={{ background: 'rgba(56, 189, 248, 0.16)', color: 'var(--fm-cyan)' }}
                              >
                                {sp.label}
                              </span>
                              <span>{isBn ? `${sp.label} নং অংশের সমাধান` : `Part ${sp.label} Solution`}</span>
                            </div>
                            <div className={`whitespace-pre-line ${textSizeClass}`} style={{ color: 'var(--fm-text)' }}>
                              <MathText text={sp.content} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={`whitespace-pre-line overflow-x-auto ${textSizeClass}`} style={{ color: 'var(--fm-text)' }}>
                        <MathText text={expandedCqReader.cleanedAnswer} />
                      </div>
                    )}

                    {expandedCqReader.explanation && (
                      <div
                        className={`pt-3 border-t whitespace-pre-line ${textSizeClass}`}
                        style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                      >
                        <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'বিশেষ নোট / ব্যাখ্যা:' : 'Notes / Explanation:'}</strong>{' '}
                        <MathText text={expandedCqReader.explanation} />
                      </div>
                    )}
                    {renderVoiceNoteBlock(expandedCqReader.audioNoteId)}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Downloadable / Printable Merit Result Certificate Modal */}
      {certPreview && (
        <div
          className="fixed inset-0 z-[218] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 no-print"
          onClick={() => setCertPreview(null)}
        >
          <div
            className="fm-card w-full max-w-3xl overflow-hidden border shadow-2xl"
            style={{ borderColor: 'var(--fm-gold)', background: 'var(--fm-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2 no-print" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-gold)' }}>
                <FileCheck2 className="w-4 h-4" />
                <span>{isBn ? '🎓 অফিশিয়াল মেরিট সার্টিফিকেট ও রেজাল্ট কার্ড' : '🎓 Official Merit Certificate & Report Card'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadResultCertificatePng(certPreview)}
                  className="fm-btn-primary px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBn ? 'PNG ইমেজ ডাউনলোড' : 'Download PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isBn ? 'PDF সেভ / প্রিন্ট' : 'Save PDF / Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCertPreview(null)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto max-h-[82vh]">
              <div
                id="printable-result-certificate"
                className="rounded-2xl border-2 p-6 sm:p-8 text-center space-y-5"
                style={{
                  background: 'linear-gradient(145deg, #071121, #0d1d36 55%, #081529)',
                  borderColor: '#e8c98a',
                  color: '#f4f7fc',
                }}
              >
                <div className="text-xs font-extrabold tracking-[0.2em] uppercase" style={{ color: '#82e4ed' }}>
                  ZIHNORA · ACADEMIC MERIT &amp; RESULT CERTIFICATE
                </div>

                <div className="inline-block px-4 py-1.5 rounded-full border text-xs font-extrabold" style={{ borderColor: '#e8c98a', color: '#e8c98a', background: 'rgba(232,201,138,0.14)' }}>
                  {certPreview.rank
                    ? isBn
                      ? `🏆 মেধাক্রম #${certPreview.rank}${certPreview.totalParticipants ? ` (${certPreview.totalParticipants} জনের মধ্যে)` : ''}`
                      : `🏆 MERIT RANK #${certPreview.rank}${certPreview.totalParticipants ? ` OF ${certPreview.totalParticipants}` : ''}`
                    : isBn
                      ? '🎓 অফিশিয়াল রেজাল্ট কার্ড'
                      : '🎓 OFFICIAL REPORT CARD'}
                </div>

                <div className="space-y-1">
                  <div className="text-xs" style={{ color: '#93a3bc' }}>
                    {isBn ? 'এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী' : 'This official report card is proudly awarded to'}
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {certPreview.studentName}
                  </div>
                  <div className="text-sm font-bold" style={{ color: '#82e4ed' }}>
                    {certPreview.examTitle} · {certPreview.subject}
                  </div>
                  <div className="text-[11px]" style={{ color: '#93a3bc' }}>
                    Batch: {certPreview.batchTag} · Mode: {certPreview.contentType.toUpperCase()}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-xl border" style={{ background: 'rgba(11,20,34,0.85)', borderColor: 'rgba(169,190,220,0.2)' }}>
                    <div className="text-[10px] font-bold" style={{ color: '#93a3bc' }}>{isBn ? 'প্রাপ্ত নম্বর' : 'SCORE'}</div>
                    <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: '#e8c98a' }}>
                      {certPreview.score} / {certPreview.maxScore}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'rgba(11,20,34,0.85)', borderColor: 'rgba(169,190,220,0.2)' }}>
                    <div className="text-[10px] font-bold" style={{ color: '#93a3bc' }}>{isBn ? 'শতকরা হার' : 'PERCENTAGE'}</div>
                    <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: '#7edbb0' }}>
                      {certPreview.percentage}%
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'rgba(11,20,34,0.85)', borderColor: 'rgba(169,190,220,0.2)' }}>
                    <div className="text-[10px] font-bold" style={{ color: '#93a3bc' }}>
                      {certPreview.contentType === 'cq' ? (isBn ? 'মোট প্রশ্ন' : 'QUESTIONS') : isBn ? 'সঠিক / ভুল' : 'RIGHT / WRONG'}
                    </div>
                    <div className="font-mono-num text-base font-extrabold mt-1" style={{ color: '#82e4ed' }}>
                      {certPreview.contentType === 'cq'
                        ? `${certPreview.totalQuestions} CQ`
                        : `✓ ${certPreview.correctCount} · ✗ ${certPreview.wrongCount}`}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'rgba(11,20,34,0.85)', borderColor: 'rgba(169,190,220,0.2)' }}>
                    <div className="text-[10px] font-bold" style={{ color: '#93a3bc' }}>{isBn ? 'সময় লেগেছে' : 'TIME TAKEN'}</div>
                    <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: '#83a9ff' }}>
                      {Math.floor(certPreview.durationSeconds / 60)}m {String(certPreview.durationSeconds % 60).padStart(2, '0')}s
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl border space-y-1" style={{ background: 'rgba(130,228,237,0.08)', borderColor: 'rgba(130,228,237,0.35)' }}>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: '#82e4ed' }}>
                    {isBn ? 'ক্রিয়েটর কমপ্লিমেন্ট ও মূল্যায়ন' : 'CREATOR COMPLIMENT & EVALUATION'}
                  </div>
                  <div className="text-sm font-semibold text-white">
                    "{certPreview.creatorComment?.trim() || (certPreview.percentage >= 80 ? (isBn ? 'অসাধারণ পারফরম্যান্স! এই ধারাবাহিকতা ধরে রাখো।' : 'Outstanding academic performance! Keep up this momentum.') : (isBn ? 'ভালো চেষ্টা! ভুল টপিকগুলো রিভিশন দিয়ে আরও এগিয়ে যাও।' : 'Solid effort! Review weak topics to rank higher next time.'))}"
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-2" style={{ color: '#93a3bc' }}>
                  <span>Issued: {new Date(certPreview.submittedAt || Date.now()).toLocaleDateString()}</span>
                  <span style={{ color: '#e8c98a' }}>ZIHNORA · Verified Mentor Assessment</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {cqLightboxSrc && (
        <div
          className="fixed inset-0 z-[220] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setCqLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setCqLightboxSrc(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={cqLightboxSrc}
            alt="Handwritten Answer Preview"
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
