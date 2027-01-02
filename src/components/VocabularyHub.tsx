import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookA,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  History,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  TriangleAlert,
  Volume2,
  X,
} from 'lucide-react';
import type { Language, VocabularyProgressState } from '../types';
import {
  ALPHABET_LETTERS,
  VOCABULARY_BY_LETTER,
  VOCABULARY_WORDS,
  getDailyTenWords,
  type VocabularyCategory,
  type VocabularyDifficulty,
  type VocabularyWord,
} from '../data/vocabularyData';
import { addDaysToDateKey, getDateKey } from '../utils/storage';

export const DEFAULT_VOCABULARY_PROGRESS: VocabularyProgressState = {
  savedIds: [],
  favouriteIds: [],
  difficultIds: [],
  learnedIds: [],
  recentIds: [],
  dailyTarget: 10,
  dailyCompletedDates: {},
  practiceTotalAttempted: 0,
  practiceTotalCorrect: 0,
  lastPracticedDate: '',
  streakDays: 0,
};

export function normalizeVocabularyProgress(
  raw?: VocabularyProgressState
): VocabularyProgressState {
  if (!raw) return DEFAULT_VOCABULARY_PROGRESS;
  return {
    savedIds: Array.isArray(raw.savedIds) ? raw.savedIds : [],
    favouriteIds: Array.isArray(raw.favouriteIds) ? raw.favouriteIds : [],
    difficultIds: Array.isArray(raw.difficultIds) ? raw.difficultIds : [],
    learnedIds: Array.isArray(raw.learnedIds) ? raw.learnedIds : [],
    recentIds: Array.isArray(raw.recentIds) ? raw.recentIds : [],
    dailyTarget: typeof raw.dailyTarget === 'number' && raw.dailyTarget >= 5 ? raw.dailyTarget : 10,
    dailyCompletedDates:
      raw.dailyCompletedDates && typeof raw.dailyCompletedDates === 'object'
        ? raw.dailyCompletedDates
        : {},
    practiceTotalAttempted: raw.practiceTotalAttempted || 0,
    practiceTotalCorrect: raw.practiceTotalCorrect || 0,
    lastPracticedDate: raw.lastPracticedDate || '',
    streakDays: raw.streakDays || 0,
  };
}

type CollectionTab =
  | 'all'
  | 'daily10'
  | 'saved'
  | 'favourites'
  | 'difficult'
  | 'learned'
  | 'recent';

type PracticeMode =
  | 'en_to_bn'
  | 'bn_to_en'
  | 'synonym'
  | 'antonym'
  | 'fill_blank'
  | 'sentence_completion'
  | 'mixed';

type PracticeDeck = 'all' | 'daily10' | 'revision' | 'saved' | 'filtered';

interface PracticeQuestion {
  word: VocabularyWord;
  mode: Exclude<PracticeMode, 'mixed'>;
  promptTitle: string;
  promptSub: string;
  options: { label: string; value: string }[];
  correctValue: string;
}

interface VocabularyHubProps {
  language: Language;
  progress?: VocabularyProgressState;
  onUpdateProgress: (
    updater: (prev: VocabularyProgressState) => VocabularyProgressState
  ) => void;
}

const CATEGORIES: ('All' | VocabularyCategory)[] = [
  'All',
  'HSC',
  'University',
  'Medical',
  'IELTS',
  'Daily',
  'Advanced',
];

const DIFFICULTIES: ('all' | VocabularyDifficulty)[] = [
  'all',
  'basic',
  'intermediate',
  'advanced',
];

const PAGE_SIZE = 36;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function maskTargetWord(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi');
  if (regex.test(sentence)) {
    return sentence.replace(regex, '______');
  }
  const stem = word.length > 4 ? word.slice(0, word.length - 1) : word;
  const stemRegex = new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*\\b`, 'gi');
  if (stemRegex.test(sentence)) {
    return sentence.replace(stemRegex, '______');
  }
  return `${sentence} (Target: ______)`;
}

function computeVocabStreak(datesMap: Record<string, string[]>, todayKey: string): number {
  let streak = 0;
  let cursor = todayKey;
  if ((datesMap[cursor]?.length || 0) === 0) {
    cursor = addDaysToDateKey(todayKey, -1);
  }
  while ((datesMap[cursor]?.length || 0) > 0) {
    streak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }
  return streak;
}

function buildQuestion(
  target: VocabularyWord,
  requestedMode: PracticeMode,
  pool: VocabularyWord[],
  isBn: boolean
): PracticeQuestion {
  const subModes: Exclude<PracticeMode, 'mixed'>[] = [
    'en_to_bn',
    'bn_to_en',
    'synonym',
    'antonym',
    'fill_blank',
    'sentence_completion',
  ];
  let mode: Exclude<PracticeMode, 'mixed'> =
    requestedMode === 'mixed'
      ? subModes[Math.floor(Math.random() * subModes.length)]
      : requestedMode;

  if (mode === 'synonym' && target.synonyms.length === 0) mode = 'en_to_bn';
  if (mode === 'antonym' && target.antonyms.length === 0) mode = 'en_to_bn';

  const distractorsPool = shuffleArray(pool.filter((w) => w.id !== target.id));

  if (mode === 'en_to_bn') {
    const distractors = distractorsPool.slice(0, 3).map((d) => ({
      label: d.bnMeaning,
      value: d.id,
    }));
    const options = shuffleArray([
      { label: target.bnMeaning, value: target.id },
      ...distractors,
    ]);
    return {
      word: target,
      mode,
      promptTitle: target.word,
      promptSub: isBn
        ? `${target.ipa} · ${target.pos} — সঠিক বাংলা অর্থ বেছে নাও`
        : `${target.ipa} · ${target.pos} — Choose the accurate Bangla meaning`,
      options,
      correctValue: target.id,
    };
  }

  if (mode === 'bn_to_en') {
    const distractors = distractorsPool.slice(0, 3).map((d) => ({
      label: d.word,
      value: d.id,
    }));
    const options = shuffleArray([
      { label: target.word, value: target.id },
      ...distractors,
    ]);
    return {
      word: target,
      mode,
      promptTitle: target.bnMeaning,
      promptSub: isBn
        ? `(${target.pos}) — সঠিক ইংরেজি শব্দটি নির্বাচন করো`
        : `(${target.pos}) — Select the matching English word`,
      options,
      correctValue: target.id,
    };
  }

  if (mode === 'synonym') {
    const correctSyn = target.synonyms[0];
    const used = new Set([correctSyn.toLowerCase(), target.word.toLowerCase()]);
    const wrongSyns: string[] = [];
    for (const d of distractorsPool) {
      const candidate = d.synonyms[0] || d.word;
      if (!used.has(candidate.toLowerCase())) {
        used.add(candidate.toLowerCase());
        wrongSyns.push(candidate);
      }
      if (wrongSyns.length >= 3) break;
    }
    const options = shuffleArray([
      { label: correctSyn, value: correctSyn },
      ...wrongSyns.map((s) => ({ label: s, value: s })),
    ]);
    return {
      word: target,
      mode,
      promptTitle: target.word,
      promptSub: isBn
        ? `(${target.pos}) — কোনটি এর সঠিক Synonym (সমার্থক শব্দ)?`
        : `(${target.pos}) — Which option is the closest SYNONYM?`,
      options,
      correctValue: correctSyn,
    };
  }

  if (mode === 'antonym') {
    const correctAnt = target.antonyms[0];
    const used = new Set([correctAnt.toLowerCase(), target.word.toLowerCase()]);
    const wrongAnts: string[] = [];
    for (const d of distractorsPool) {
      const candidate = d.antonyms[0] || d.word;
      if (!used.has(candidate.toLowerCase())) {
        used.add(candidate.toLowerCase());
        wrongAnts.push(candidate);
      }
      if (wrongAnts.length >= 3) break;
    }
    const options = shuffleArray([
      { label: correctAnt, value: correctAnt },
      ...wrongAnts.map((s) => ({ label: s, value: s })),
    ]);
    return {
      word: target,
      mode,
      promptTitle: target.word,
      promptSub: isBn
        ? `(${target.pos}) — কোনটি এর সঠিক Antonym (বিপরীত শব্দ)?`
        : `(${target.pos}) — Which option is the clearest ANTONYM?`,
      options,
      correctValue: correctAnt,
    };
  }

  if (mode === 'fill_blank') {
    const masked = maskTargetWord(target.exampleEn, target.word);
    const samePos = distractorsPool.filter((d) => d.pos === target.pos);
    const fallback = [...samePos, ...distractorsPool].slice(0, 3);
    const options = shuffleArray([
      { label: target.word, value: target.id },
      ...fallback.map((d) => ({ label: d.word, value: d.id })),
    ]);
    return {
      word: target,
      mode,
      promptTitle: masked,
      promptSub: isBn
        ? `শূন্যস্থানে সবচেয়ে উপযুক্ত শব্দটি বসাও (${target.pos})`
        : `Choose the best word to fill the blank (${target.pos})`,
      options,
      correctValue: target.id,
    };
  }

  // sentence_completion / definition match
  const distractors = distractorsPool.slice(0, 3).map((d) => ({
    label: `${d.word} (${d.pos})`,
    value: d.id,
  }));
  const options = shuffleArray([
    { label: `${target.word} (${target.pos})`, value: target.id },
    ...distractors,
  ]);
  return {
    word: target,
    mode: 'sentence_completion',
    promptTitle: target.enDefinition,
    promptSub: isBn
      ? `ইঙ্গিত: বাংলা অর্থ "${target.bnMeaning}" — উপযুক্ত শব্দটি বেছে নাও`
      : `Context match — Which word matches this definition best?`,
    options,
    correctValue: target.id,
  };
}

export const VocabularyHub: React.FC<VocabularyHubProps> = ({
  language,
  progress: rawProgress,
  onUpdateProgress,
}) => {
  const isBn = language === 'bn';
  const todayKey = useMemo(() => getDateKey(), []);
  const progress = useMemo(() => normalizeVocabularyProgress(rawProgress), [rawProgress]);

  const [mainTab, setMainTab] = useState<'explore' | 'practice'>('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | VocabularyDifficulty>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | VocabularyCategory>('All');
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('all');
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(
    () => VOCABULARY_WORDS[0]?.id || null
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Practice Arena State
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('mixed');
  const [practiceDeck, setPracticeDeck] = useState<PracticeDeck>('all');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [quizQuestions, setQuizQuestions] = useState<PracticeQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [sessionCorrectIds, setSessionCorrectIds] = useState<string[]>([]);
  const [sessionWrongIds, setSessionWrongIds] = useState<string[]>([]);
  const [quizFinished, setQuizFinished] = useState(false);

  const wordById = useMemo(() => {
    const map = new Map<string, VocabularyWord>();
    for (const w of VOCABULARY_WORDS) map.set(w.id, w);
    return map;
  }, []);

  const wordByLower = useMemo(() => {
    const map = new Map<string, VocabularyWord>();
    for (const w of VOCABULARY_WORDS) map.set(w.word.toLowerCase(), w);
    return map;
  }, []);

  const dailyTenWords = useMemo(() => getDailyTenWords(todayKey), [todayKey]);
  const dailyTenIds = useMemo(() => new Set(dailyTenWords.map((w) => w.id)), [dailyTenWords]);

  const savedSet = useMemo(() => new Set(progress.savedIds), [progress.savedIds]);
  const favSet = useMemo(() => new Set(progress.favouriteIds), [progress.favouriteIds]);
  const difficultSet = useMemo(() => new Set(progress.difficultIds), [progress.difficultIds]);
  const learnedSet = useMemo(() => new Set(progress.learnedIds), [progress.learnedIds]);
  const recentSet = useMemo(() => new Set(progress.recentIds), [progress.recentIds]);

  const todayCompletedCount = progress.dailyCompletedDates[todayKey]?.length || 0;
  const computedStreak = useMemo(
    () => Math.max(progress.streakDays, computeVocabStreak(progress.dailyCompletedDates, todayKey)),
    [progress.dailyCompletedDates, progress.streakDays, todayKey]
  );
  const overallAccuracy =
    progress.practiceTotalAttempted > 0
      ? Math.round((progress.practiceTotalCorrect / progress.practiceTotalAttempted) * 100)
      : 0;

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = VOCABULARY_WORDS.filter((w) => {
      if (collectionTab === 'daily10' && !dailyTenIds.has(w.id)) return false;
      if (collectionTab === 'saved' && !savedSet.has(w.id)) return false;
      if (collectionTab === 'favourites' && !favSet.has(w.id)) return false;
      if (collectionTab === 'difficult' && !difficultSet.has(w.id)) return false;
      if (collectionTab === 'learned' && !learnedSet.has(w.id)) return false;
      if (collectionTab === 'recent' && !recentSet.has(w.id)) return false;

      if (selectedLetter !== 'ALL' && w.letter !== selectedLetter) return false;
      if (difficultyFilter !== 'all' && w.difficulty !== difficultyFilter) return false;
      if (categoryFilter !== 'All' && !w.categories.includes(categoryFilter)) return false;

      if (q) {
        const matches =
          w.word.toLowerCase().includes(q) ||
          w.bnMeaning.toLowerCase().includes(q) ||
          w.enDefinition.toLowerCase().includes(q) ||
          w.synonyms.some((s) => s.toLowerCase().includes(q)) ||
          w.antonyms.some((a) => a.toLowerCase().includes(q)) ||
          w.exampleBn.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    if (collectionTab === 'recent') {
      const orderMap = new Map(progress.recentIds.map((id, idx) => [id, idx]));
      return [...list].sort(
        (a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999)
      );
    }
    return list;
  }, [
    categoryFilter,
    collectionTab,
    dailyTenIds,
    difficultSet,
    difficultyFilter,
    favSet,
    learnedSet,
    progress.recentIds,
    recentSet,
    savedSet,
    searchQuery,
    selectedLetter,
  ]);

  useEffect(() => {
    setPageIndex(0);
  }, [searchQuery, selectedLetter, difficultyFilter, categoryFilter, collectionTab]);

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const visibleWords = useMemo(() => {
    const start = safePageIndex * PAGE_SIZE;
    return filteredWords.slice(start, start + PAGE_SIZE);
  }, [filteredWords, safePageIndex]);

  const activeWord = useMemo(() => {
    if (selectedWordId && wordById.has(selectedWordId)) {
      return wordById.get(selectedWordId)!;
    }
    return visibleWords[0] || VOCABULARY_WORDS[0] || null;
  }, [selectedWordId, visibleWords, wordById]);

  const handleSelectWord = useCallback(
    (word: VocabularyWord, openMobile = true) => {
      setSelectedWordId(word.id);
      if (openMobile) setMobileDrawerOpen(true);
      onUpdateProgress((prev) => {
        const norm = normalizeVocabularyProgress(prev);
        const nextRecent = [word.id, ...norm.recentIds.filter((id) => id !== word.id)].slice(0, 40);
        return { ...norm, recentIds: nextRecent };
      });
    },
    [onUpdateProgress]
  );

  const toggleFlag = useCallback(
    (wordId: string, field: 'savedIds' | 'favouriteIds' | 'difficultIds' | 'learnedIds') => {
      onUpdateProgress((prev) => {
        const norm = normalizeVocabularyProgress(prev);
        const current = norm[field];
        const exists = current.includes(wordId);
        const updatedList = exists
          ? current.filter((id) => id !== wordId)
          : [wordId, ...current];

        let nextDailyMap = norm.dailyCompletedDates;
        let nextStreak = norm.streakDays;
        let nextLastDate = norm.lastPracticedDate;

        if (field === 'learnedIds' && !exists) {
          const prevDay = norm.dailyCompletedDates[todayKey] || [];
          const mergedDay = Array.from(new Set([...prevDay, wordId]));
          nextDailyMap = { ...norm.dailyCompletedDates, [todayKey]: mergedDay };
          nextLastDate = todayKey;
          nextStreak = computeVocabStreak(nextDailyMap, todayKey);
        }

        return {
          ...norm,
          [field]: updatedList,
          dailyCompletedDates: nextDailyMap,
          lastPracticedDate: nextLastDate,
          streakDays: nextStreak,
        };
      });
    },
    [onUpdateProgress, todayKey]
  );

  const speakWord = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unsupported cleanly ignored
    }
  }, []);

  const startPracticeSession = useCallback(
    (customSourceIds?: string[]) => {
      let sourcePool: VocabularyWord[] = VOCABULARY_WORDS;
      if (customSourceIds && customSourceIds.length > 0) {
        sourcePool = customSourceIds
          .map((id) => wordById.get(id))
          .filter((w): w is VocabularyWord => Boolean(w));
      } else if (practiceDeck === 'daily10') {
        sourcePool = dailyTenWords;
      } else if (practiceDeck === 'revision') {
        const revIds = Array.from(
          new Set([...progress.difficultIds, ...sessionWrongIds])
        );
        sourcePool = revIds
          .map((id) => wordById.get(id))
          .filter((w): w is VocabularyWord => Boolean(w));
      } else if (practiceDeck === 'saved') {
        const savedPool = Array.from(
          new Set([...progress.savedIds, ...progress.favouriteIds])
        );
        sourcePool = savedPool
          .map((id) => wordById.get(id))
          .filter((w): w is VocabularyWord => Boolean(w));
      } else if (practiceDeck === 'filtered' && filteredWords.length >= 4) {
        sourcePool = filteredWords;
      }

      if (sourcePool.length === 0) {
        sourcePool = dailyTenWords;
      }

      const selectedTargets = shuffleArray(sourcePool).slice(
        0,
        Math.min(questionCount, sourcePool.length)
      );
      const questions = selectedTargets.map((target) =>
        buildQuestion(target, practiceMode, VOCABULARY_WORDS, isBn)
      );
      setQuizQuestions(questions);
      setQuizIndex(0);
      setSelectedOption(null);
      setSessionCorrectIds([]);
      setSessionWrongIds([]);
      setQuizFinished(false);
    },
    [
      dailyTenWords,
      filteredWords,
      isBn,
      practiceDeck,
      practiceMode,
      progress.difficultIds,
      progress.favouriteIds,
      progress.savedIds,
      questionCount,
      sessionWrongIds,
      wordById,
    ]
  );

  const currentQuestion = quizQuestions[quizIndex] || null;

  const handleAnswerOption = useCallback(
    (optionValue: string) => {
      if (!currentQuestion || selectedOption !== null) return;
      setSelectedOption(optionValue);
      const isRight = optionValue === currentQuestion.correctValue;
      const wid = currentQuestion.word.id;

      if (isRight) {
        setSessionCorrectIds((prev) => [...prev, wid]);
      } else {
        setSessionWrongIds((prev) => [...prev, wid]);
      }

      onUpdateProgress((prev) => {
        const norm = normalizeVocabularyProgress(prev);
        const prevDay = norm.dailyCompletedDates[todayKey] || [];
        const nextDay = Array.from(new Set([...prevDay, wid]));
        const nextDates = { ...norm.dailyCompletedDates, [todayKey]: nextDay };
        const nextDifficult = !isRight
          ? Array.from(new Set([wid, ...norm.difficultIds]))
          : norm.difficultIds;
        return {
          ...norm,
          difficultIds: nextDifficult,
          dailyCompletedDates: nextDates,
          practiceTotalAttempted: norm.practiceTotalAttempted + 1,
          practiceTotalCorrect: norm.practiceTotalCorrect + (isRight ? 1 : 0),
          lastPracticedDate: todayKey,
          streakDays: computeVocabStreak(nextDates, todayKey),
        };
      });
    },
    [currentQuestion, onUpdateProgress, selectedOption, todayKey]
  );

  const handleNextQuestion = useCallback(() => {
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizFinished(true);
    } else {
      setQuizIndex((idx) => idx + 1);
      setSelectedOption(null);
    }
  }, [quizIndex, quizQuestions.length]);

  const dailyPct = Math.min(100, Math.round((todayCompletedCount / progress.dailyTarget) * 100));

  const renderWordDetailContent = (word: VocabularyWord) => {
    const isSaved = savedSet.has(word.id);
    const isFav = favSet.has(word.id);
    const isDiff = difficultSet.has(word.id);
    const isLearned = learnedSet.has(word.id);

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-2xl font-extrabold tracking-tight capitalize" style={{ color: 'var(--fm-text)' }}>
                {word.word}
              </h3>
              <button
                type="button"
                onClick={() => speakWord(word.word)}
                className="p-2 rounded-lg border cursor-pointer hover:opacity-85 transition-opacity"
                style={{
                  background: 'var(--fm-surface-2)',
                  borderColor: 'var(--fm-line)',
                  color: 'var(--fm-cyan)',
                }}
                title={isBn ? 'উচ্চারণ শুনুন' : 'Listen pronunciation'}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--fm-muted)' }}>
              <span className="font-mono-num">{word.ipa}</span>
              <span>·</span>
              <span className="italic font-semibold" style={{ color: 'var(--fm-accent)' }}>{word.pos}</span>
              <span>·</span>
              <span
                className="px-2 py-0.5 rounded border text-[10px] font-bold uppercase"
                style={{
                  borderColor:
                    word.difficulty === 'advanced'
                      ? 'rgba(245, 158, 11, 0.45)'
                      : word.difficulty === 'intermediate'
                        ? 'rgba(34, 211, 238, 0.45)'
                        : 'rgba(16, 185, 129, 0.45)',
                  color:
                    word.difficulty === 'advanced'
                      ? 'var(--fm-gold)'
                      : word.difficulty === 'intermediate'
                        ? 'var(--fm-cyan)'
                        : 'var(--fm-green)',
                }}
              >
                {word.difficulty}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
            aria-label="Close word details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bangla & English Meanings */}
        <div
          className="p-3.5 rounded-xl border space-y-2"
          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--fm-gold)' }}>
            {isBn ? 'বাংলা অর্থ' : 'Bangla Meaning'}
          </div>
          <div className="text-base font-bold leading-snug" style={{ color: 'var(--fm-text)' }}>
            {word.bnMeaning}
          </div>
          <div className="pt-2 border-t text-xs leading-relaxed" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
            <span className="font-semibold" style={{ color: 'var(--fm-text)' }}>Definition: </span>
            {word.enDefinition}
          </div>
        </div>

        {/* Quick Status Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => toggleFlag(word.id, 'learnedIds')}
            className="px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: isLearned ? 'rgba(16, 185, 129, 0.16)' : 'var(--fm-surface-2)',
              borderColor: isLearned ? 'var(--fm-green)' : 'var(--fm-line)',
              color: isLearned ? 'var(--fm-green)' : 'var(--fm-text)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isLearned ? (isBn ? 'শেখা হয়েছে' : 'Learned') : isBn ? 'শেখা চিহ্নিত' : 'Mark Learned'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleFlag(word.id, 'savedIds')}
            className="px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: isSaved ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
              borderColor: isSaved ? 'var(--fm-accent)' : 'var(--fm-line)',
              color: isSaved ? 'var(--fm-accent)' : 'var(--fm-text)',
            }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isSaved ? (isBn ? 'সেভড' : 'Saved') : isBn ? 'সেভ করুন' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleFlag(word.id, 'favouriteIds')}
            className="px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: isFav ? 'rgba(244, 63, 94, 0.14)' : 'var(--fm-surface-2)',
              borderColor: isFav ? 'var(--fm-red)' : 'var(--fm-line)',
              color: isFav ? 'var(--fm-red)' : 'var(--fm-text)',
            }}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{isFav ? (isBn ? 'প্রিয়' : 'Favourite') : isBn ? 'পছন্দ' : 'Favourite'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleFlag(word.id, 'difficultIds')}
            className="px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: isDiff ? 'rgba(245, 158, 11, 0.15)' : 'var(--fm-surface-2)',
              borderColor: isDiff ? 'var(--fm-gold)' : 'var(--fm-line)',
              color: isDiff ? 'var(--fm-gold)' : 'var(--fm-text)',
            }}
          >
            <TriangleAlert className="w-3.5 h-3.5" />
            <span>{isDiff ? (isBn ? 'কঠিন তালিকা' : 'Difficult') : isBn ? 'কঠিন মার্ক' : 'Difficult'}</span>
          </button>
        </div>

        {/* Synonyms & Antonyms */}
        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--fm-green)' }}>
              {isBn ? 'সমার্থক শব্দ (Synonyms)' : 'Synonyms'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {word.synonyms.map((syn) => {
                const linked = wordByLower.get(syn.toLowerCase());
                return linked ? (
                  <button
                    key={syn}
                    type="button"
                    onClick={() => handleSelectWord(linked, false)}
                    className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85"
                    style={{
                      background: 'rgba(16, 185, 129, 0.1)',
                      borderColor: 'rgba(16, 185, 129, 0.35)',
                      color: 'var(--fm-green)',
                    }}
                    title={isBn ? 'শব্দটি খুলুন' : 'Jump to word'}
                  >
                    {syn} →
                  </button>
                ) : (
                  <span
                    key={syn}
                    className="px-2.5 py-1 rounded-lg border text-xs font-medium"
                    style={{
                      background: 'var(--fm-surface-2)',
                      borderColor: 'var(--fm-line)',
                      color: 'var(--fm-text)',
                    }}
                  >
                    {syn}
                  </span>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--fm-red)' }}>
              {isBn ? 'বিপরীত শব্দ (Antonyms)' : 'Antonyms'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {word.antonyms.map((ant) => {
                const linked = wordByLower.get(ant.toLowerCase());
                return linked ? (
                  <button
                    key={ant}
                    type="button"
                    onClick={() => handleSelectWord(linked, false)}
                    className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85"
                    style={{
                      background: 'rgba(244, 63, 94, 0.1)',
                      borderColor: 'rgba(244, 63, 94, 0.35)',
                      color: 'var(--fm-red)',
                    }}
                  >
                    {ant} →
                  </button>
                ) : (
                  <span
                    key={ant}
                    className="px-2.5 py-1 rounded-lg border text-xs font-medium"
                    style={{
                      background: 'var(--fm-surface-2)',
                      borderColor: 'var(--fm-line)',
                      color: 'var(--fm-text)',
                    }}
                  >
                    {ant}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Example Sentence */}
        <div
          className="p-3.5 rounded-xl border space-y-1.5"
          style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
            {isBn ? 'ব্যবহার ও উদাহরণ' : 'Example in Context'}
          </div>
          <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--fm-text)' }}>
            “{word.exampleEn}”
          </p>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
            {word.exampleBn}
          </p>
        </div>

        {/* Categories */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {word.categories.map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 rounded-md border text-[10px] font-bold"
              style={{
                background: 'var(--fm-input)',
                borderColor: 'var(--fm-line)',
                color: 'var(--fm-muted)',
              }}
            >
              {cat}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Daily Progress */}
      <div className="fm-hero fm-hero-atmosphere p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
              style={{
                background: 'var(--fm-accent-soft)',
                borderColor: 'var(--fm-accent)',
                color: 'var(--fm-accent)',
              }}
            >
              <BookA className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'ভোকাবুলারি মাস্টার (A–Z)' : 'Vocabulary Master (A–Z)'}
                </h2>
                <span
                  className="px-2.5 py-0.5 rounded-md border text-[11px] font-mono-num font-bold"
                  style={{
                    background: 'rgba(16, 185, 129, 0.14)',
                    borderColor: 'rgba(16, 185, 129, 0.4)',
                    color: 'var(--fm-green)',
                  }}
                >
                  {VOCABULARY_WORDS.length} {isBn ? 'টি যাচাইকৃত শব্দ' : 'Verified Words'}
                </span>
              </div>
              <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'ইংরেজি ↔ বাংলা দ্বিমুখী সার্চ, উচ্চারণ, সমার্থক-বিপরীত শব্দ ও ৭ ধরনের প্র্যাকটিস মোড।'
                  : 'Two-way English ↔ Bangla search, IPA pronunciation, synonyms, antonyms & 7 interactive practice modes.'}
              </p>
            </div>
          </div>

          {/* Sub-navigation tabs */}
          <div
            className="inline-grid grid-cols-2 p-1 rounded-xl border shrink-0 self-start"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
          >
            <button
              type="button"
              onClick={() => setMainTab('explore')}
              className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              style={{
                background: mainTab === 'explore' ? 'var(--fm-accent)' : 'transparent',
                color: mainTab === 'explore' ? '#fff' : 'var(--fm-muted)',
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isBn ? 'শব্দভান্ডার ও সার্চ' : 'Dictionary & A–Z'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('practice')}
              className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              style={{
                background: mainTab === 'practice' ? 'var(--fm-accent)' : 'transparent',
                color: mainTab === 'practice' ? '#fff' : 'var(--fm-muted)',
              }}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{isBn ? '৭টি প্র্যাকটিস মোড' : '7 Practice Modes'}</span>
            </button>
          </div>
        </div>

        {/* Metrics & Daily Target Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'আজকের অগ্রগতি' : "Today's Goal"}</span>
              <Target className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-mono-num font-extrabold" style={{ color: 'var(--fm-text)' }}>
                {todayCompletedCount} / {progress.dailyTarget}
              </span>
              <select
                value={progress.dailyTarget}
                onChange={(e) => {
                  const val = Number(e.target.value) || 10;
                  onUpdateProgress((prev) => ({
                    ...normalizeVocabularyProgress(prev),
                    dailyTarget: val,
                  }));
                }}
                aria-label="Daily target"
                className="text-[11px] px-1.5 py-0.5 rounded border outline-none cursor-pointer"
                style={{
                  background: 'var(--fm-surface-2)',
                  borderColor: 'var(--fm-line)',
                  color: 'var(--fm-text)',
                }}
              >
                {[5, 10, 15, 20, 30].map((n) => (
                  <option key={n} value={n}>
                    {n}/day
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-3)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${dailyPct}%`, background: 'var(--fm-cyan)' }}
              />
            </div>
          </div>

          <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'শেখা শব্দ' : 'Learned Words'}</span>
              <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--fm-green)' }} />
            </div>
            <div className="mt-1 text-lg font-mono-num font-extrabold" style={{ color: 'var(--fm-green)' }}>
              {progress.learnedIds.length}
              <span className="text-xs font-normal ml-1" style={{ color: 'var(--fm-muted)' }}>
                / {VOCABULARY_WORDS.length}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'ভোকাব স্ট্রিক' : 'Vocab Streak'}</span>
              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
            </div>
            <div className="mt-1 text-lg font-mono-num font-extrabold" style={{ color: 'var(--fm-gold)' }}>
              {computedStreak} {isBn ? 'দিন' : 'days'}
            </div>
          </div>

          <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'কুইজ নির্ভুলতা' : 'Quiz Accuracy'}</span>
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
            </div>
            <div className="mt-1 text-lg font-mono-num font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {overallAccuracy}%
              <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--fm-muted)' }}>
                ({progress.practiceTotalAttempted} Qs)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* === EXPLORE & DICTIONARY TAB === */}
      {mainTab === 'explore' && (
        <div className="space-y-4">
          {/* Search + Filters */}
          <div className="fm-card p-4 space-y-3.5">
            <div className="flex flex-col md:flex-row gap-3">
              <div
                className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-accent)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isBn
                      ? 'ইংরেজি শব্দ, বাংলা অর্থ বা সমার্থক শব্দ লিখে খুঁজুন...'
                      : 'Search English word, বাংলা অর্থ, definition, or synonym...'
                  }
                  className="w-full bg-transparent outline-none text-sm"
                  style={{ color: 'var(--fm-text)' }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 rounded hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--fm-muted)' }}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value as 'all' | VocabularyDifficulty)}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer"
                  style={{
                    background: 'var(--fm-input)',
                    borderColor: 'var(--fm-line)',
                    color: 'var(--fm-text)',
                  }}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d === 'all'
                        ? isBn
                          ? 'সব স্তর (Difficulty)'
                          : 'All Levels'
                        : d.toUpperCase()}
                    </option>
                  ))}
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | VocabularyCategory)}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer"
                  style={{
                    background: 'var(--fm-input)',
                    borderColor: 'var(--fm-line)',
                    color: 'var(--fm-text)',
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? (isBn ? 'সব ক্যাটাগরি' : 'All Categories') : c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Personal Collections Row */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: isBn ? `সব শব্দ (${VOCABULARY_WORDS.length})` : `All (${VOCABULARY_WORDS.length})` },
                  { id: 'daily10', label: isBn ? 'ডেইলি ১০' : 'Daily 10' },
                  { id: 'saved', label: isBn ? `সেভড (${progress.savedIds.length})` : `Saved (${progress.savedIds.length})` },
                  { id: 'favourites', label: isBn ? `প্রিয় (${progress.favouriteIds.length})` : `Favourites (${progress.favouriteIds.length})` },
                  { id: 'difficult', label: isBn ? `কঠিন (${progress.difficultIds.length})` : `Difficult (${progress.difficultIds.length})` },
                  { id: 'learned', label: isBn ? `শেখা (${progress.learnedIds.length})` : `Learned (${progress.learnedIds.length})` },
                  { id: 'recent', label: isBn ? `সাম্প্রতিক (${progress.recentIds.length})` : `Recent (${progress.recentIds.length})` },
                ] as { id: CollectionTab; label: string }[]
              ).map((tab) => {
                const active = collectionTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCollectionTab(tab.id)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                      borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* A–Z Alphabet Navigation */}
            <div className="pt-2 border-t flex flex-wrap gap-1" style={{ borderColor: 'var(--fm-line)' }}>
              <button
                type="button"
                onClick={() => setSelectedLetter('ALL')}
                className="px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer"
                style={{
                  background: selectedLetter === 'ALL' ? 'var(--fm-accent)' : 'var(--fm-input)',
                  borderColor: selectedLetter === 'ALL' ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: selectedLetter === 'ALL' ? '#fff' : 'var(--fm-text)',
                }}
              >
                A–Z
              </button>
              {ALPHABET_LETTERS.map((letter) => {
                const active = selectedLetter === letter;
                const count = VOCABULARY_BY_LETTER[letter]?.length || 0;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setSelectedLetter(letter)}
                    className="px-2 py-1 rounded-md border text-[11px] font-mono-num font-bold cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                      borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      color: active ? '#fff' : 'var(--fm-text)',
                    }}
                    title={`${letter} — ${count} words`}
                  >
                    {letter}
                    <span className="ml-0.5 text-[9px] opacity-65">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Grid + Sticky Word Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--fm-muted)' }}>
                <span>
                  {isBn
                    ? `মোট ${filteredWords.length}টি শব্দ পাওয়া গেছে`
                    : `${filteredWords.length} matching words`}
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2 font-mono-num">
                    <button
                      type="button"
                      disabled={safePageIndex === 0}
                      onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                      className="p-1 rounded border disabled:opacity-35 cursor-pointer"
                      style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span>
                      {safePageIndex + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePageIndex >= totalPages - 1}
                      onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                      className="p-1 rounded border disabled:opacity-35 cursor-pointer"
                      style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {visibleWords.length === 0 ? (
                <div className="fm-card p-10 text-center space-y-2">
                  <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'এই ফিল্টারে কোনো শব্দ পাওয়া যায়নি' : 'No words match your current filter'}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'সার্চ বক্স বা অক্ষর ফিল্টার রিসেট করে আবার চেষ্টা করুন।'
                      : 'Reset search, letter, or collection filter to browse all words.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedLetter('ALL');
                      setDifficultyFilter('all');
                      setCategoryFilter('All');
                      setCollectionTab('all');
                    }}
                    className="fm-btn-secondary mt-2 px-4 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visibleWords.map((w) => {
                    const isSelected = activeWord?.id === w.id;
                    const isLearned = learnedSet.has(w.id);
                    const isSaved = savedSet.has(w.id);
                    const isDiff = difficultSet.has(w.id);
                    return (
                      <div
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectWord(w, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectWord(w, true);
                          }
                        }}
                        className="fm-card fm-card-interactive p-4 cursor-pointer transition-all text-left"
                        style={{
                          borderColor: isSelected ? 'var(--fm-accent)' : 'var(--fm-line)',
                          background: isSelected
                            ? 'linear-gradient(135deg, var(--fm-accent-soft), color-mix(in srgb, var(--fm-cyan) 8%, var(--fm-surface)))'
                            : 'var(--fm-surface)',
                          boxShadow: isSelected
                            ? 'inset 0 1px 0 rgba(255,255,255,0.08)'
                            : undefined,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-display font-extrabold text-[17px] capitalize truncate" style={{ color: 'var(--fm-text)' }}>
                                {w.word}
                              </span>
                              <span className="text-[10.5px] italic font-medium" style={{ color: 'var(--fm-cyan)' }}>
                                {w.pos}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                              {w.ipa}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            {isLearned && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />}
                            {isSaved && <Bookmark className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />}
                            {isDiff && <TriangleAlert className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />}
                          </div>
                        </div>

                        <div className="mt-2.5 text-sm font-bold line-clamp-1" style={{ color: 'var(--fm-gold)' }}>
                          {w.bnMeaning}
                        </div>
                        <div className="mt-1 text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--fm-muted)' }}>
                          {w.enDefinition}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop Sticky Word Details */}
            <div className="hidden lg:block lg:col-span-5 sticky top-4">
              {activeWord && (
                <div className="fm-card p-5">
                  {renderWordDetailContent(activeWord)}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Word Details Modal */}
          {mobileDrawerOpen && activeWord && (
            <div
              className="lg:hidden fixed inset-0 z-[110] bg-black/70 flex items-end sm:items-center justify-center p-3"
              onClick={() => setMobileDrawerOpen(false)}
            >
              <div
                className="fm-card w-full max-w-lg max-h-[86dvh] overflow-y-auto p-5"
                onClick={(e) => e.stopPropagation()}
              >
                {renderWordDetailContent(activeWord)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* === 7 PRACTICE MODES & REVISION ARENA === */}
      {mainTab === 'practice' && (
        <div className="space-y-4">
          {quizQuestions.length === 0 || quizFinished ? (
            <div className="fm-card p-5 sm:p-6 space-y-5">
              {quizFinished && (
                <div
                  className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{
                    background: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.4)',
                  }}
                >
                  <div>
                    <div className="text-sm font-extrabold" style={{ color: 'var(--fm-green)' }}>
                      {isBn ? 'সেশন সম্পন্ন হয়েছে!' : 'Practice Round Complete!'}
                    </div>
                    <div className="text-xs mt-1 font-mono-num" style={{ color: 'var(--fm-text)' }}>
                      {isBn ? 'সঠিক:' : 'Correct:'} {sessionCorrectIds.length} / {quizQuestions.length} ·{' '}
                      {Math.round((sessionCorrectIds.length / Math.max(1, quizQuestions.length)) * 100)}%
                    </div>
                  </div>
                  {sessionWrongIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => startPracticeSession(sessionWrongIds)}
                      className="fm-btn-primary px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {isBn
                          ? `ভুল শব্দগুলো আবার অনুশীলন (${sessionWrongIds.length})`
                          : `Retry Missed Words (${sessionWrongIds.length})`}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div>
                <h3 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? '৭টি ইন্টারেক্টিভ প্র্যাকটিস মোড বেছে নাও' : 'Choose From 7 Practice Modes'}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'ভুল উত্তর স্বয়ংক্রিয়ভাবে রিভিশন ও কঠিন শব্দ তালিকায় যুক্ত হবে।'
                    : 'Missed answers automatically queue into your Revision & Difficult deck.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'mixed', title: isBn ? '১. মিক্সড মাস্টারি চ্যালেঞ্জ' : '1. Mixed Mastery Challenge', desc: isBn ? 'সব ৬টি মোডের সমন্বিত পরীক্ষা' : 'Combines all 6 practice styles' },
                    { id: 'en_to_bn', title: isBn ? '২. ইংরেজি → বাংলা অর্থ' : '2. English → Bangla Meaning', desc: isBn ? 'ইংরেজি শব্দের সঠিক বাংলা অর্থ' : 'Pick accurate Bangla meaning' },
                    { id: 'bn_to_en', title: isBn ? '৩. বাংলা → ইংরেজি শব্দ' : '3. Bangla → English Word', desc: isBn ? 'বাংলা অর্থ দেখে ইংরেজি শব্দ' : 'Recall English word from Bangla' },
                    { id: 'synonym', title: isBn ? '৪. সমার্থক শব্দ (Synonym)' : '4. Synonym Match', desc: isBn ? 'নিকটতম সমার্থক শব্দ চিহ্নিত করো' : 'Identify closest synonym' },
                    { id: 'antonym', title: isBn ? '৫. বিপরীত শব্দ (Antonym)' : '5. Antonym Match', desc: isBn ? 'স্পষ্ট বিপরীত শব্দ খুঁজে বের করো' : 'Identify clearest antonym' },
                    { id: 'fill_blank', title: isBn ? '৬. শূন্যস্থান পূরণ' : '6. Fill in the Blanks', desc: isBn ? 'বাক্যের শূন্যস্থানে সঠিক শব্দ' : 'Complete real context sentences' },
                    { id: 'sentence_completion', title: isBn ? '৭. সংজ্ঞা ও প্রসঙ্গ ম্যাচ' : '7. Context & Definition', desc: isBn ? 'সংজ্ঞা পড়ে উপযুক্ত শব্দ বাছাই' : 'Match definition to exact word' },
                  ] as { id: PracticeMode; title: string; desc: string }[]
                ).map((m) => {
                  const active = practiceMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPracticeMode(m.id)}
                      className="p-3.5 rounded-xl border text-left cursor-pointer transition-all"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      }}
                    >
                      <div className="text-xs font-extrabold" style={{ color: active ? 'var(--fm-accent)' : 'var(--fm-text)' }}>
                        {m.title}
                      </div>
                      <div className="text-[11px] mt-1" style={{ color: 'var(--fm-muted)' }}>
                        {m.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'শব্দ উৎস (Deck)' : 'Source Word Deck'}
                  </label>
                  <select
                    value={practiceDeck}
                    onChange={(e) => setPracticeDeck(e.target.value as PracticeDeck)}
                    className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none cursor-pointer"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
                  >
                    <option value="all">{isBn ? `সব শব্দ (${VOCABULARY_WORDS.length})` : `All Verified Words (${VOCABULARY_WORDS.length})`}</option>
                    <option value="daily10">{isBn ? 'আজকের ডেইলি ১০ শব্দ' : "Today's Daily 10 Words"}</option>
                    <option value="revision">{isBn ? `কঠিন ও রিভিশন (${progress.difficultIds.length})` : `Difficult & Revision Queue (${progress.difficultIds.length})`}</option>
                    <option value="saved">{isBn ? `সেভড ও প্রিয় (${progress.savedIds.length + progress.favouriteIds.length})` : `Saved & Favourites (${progress.savedIds.length + progress.favouriteIds.length})`}</option>
                    <option value="filtered">{isBn ? `বর্তমান ফিল্টার (${filteredWords.length})` : `Current Filtered List (${filteredWords.length})`}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'প্রশ্ন সংখ্যা' : 'Questions per Round'}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[5, 10, 15, 20].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQuestionCount(cnt)}
                        className="py-2 rounded-xl border text-xs font-mono-num font-bold cursor-pointer"
                        style={{
                          background: questionCount === cnt ? 'var(--fm-accent)' : 'var(--fm-input)',
                          borderColor: questionCount === cnt ? 'var(--fm-accent)' : 'var(--fm-line)',
                          color: questionCount === cnt ? '#fff' : 'var(--fm-text)',
                        }}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
                  <History className="w-3.5 h-3.5" />
                  {isBn
                    ? `এখন পর্যন্ত মোট ${progress.practiceTotalAttempted}টি প্রশ্নের অনুশীলন হয়েছে।`
                    : `${progress.practiceTotalAttempted} lifetime practice questions completed.`}
                </span>
                <button
                  type="button"
                  onClick={() => startPracticeSession()}
                  className="fm-btn-primary px-6 py-2.5 text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{isBn ? 'প্র্যাকটিস শুরু করুন' : 'Start Practice Round'}</span>
                </button>
              </div>
            </div>
          ) : (
            currentQuestion && (
              <div className="fm-card p-5 sm:p-6 space-y-5 max-w-3xl mx-auto">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
                    <span>
                      Q {quizIndex + 1} / {quizQuestions.length}
                    </span>
                    <span className="px-2 py-0.5 rounded border text-[10px] uppercase" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                      {currentQuestion.mode.replace('_', ' ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizQuestions([]);
                      setQuizFinished(false);
                    }}
                    className="fm-btn-secondary px-3 py-1 text-xs cursor-pointer"
                  >
                    {isBn ? 'সেশন বন্ধ' : 'End Round'}
                  </button>
                </div>

                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-3)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.round(((quizIndex + (selectedOption ? 1 : 0)) / quizQuestions.length) * 100)}%`,
                      background: 'var(--fm-accent)',
                    }}
                  />
                </div>

                <div
                  className="p-4 sm:p-5 rounded-2xl border space-y-2"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-xl sm:text-2xl font-extrabold leading-snug" style={{ color: 'var(--fm-text)' }}>
                      {currentQuestion.promptTitle}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakWord(currentQuestion.word.word)}
                      className="p-2 rounded-lg border shrink-0 cursor-pointer"
                      style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)', background: 'var(--fm-surface-2)' }}
                      title={isBn ? 'উচ্চারণ শুনুন' : 'Listen pronunciation'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {currentQuestion.promptSub}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuestion.options.map((opt, idx) => {
                    const chosen = selectedOption === opt.value;
                    const isAnswer = opt.value === currentQuestion.correctValue;
                    let bg = 'var(--fm-surface-2)';
                    let border = 'var(--fm-line)';
                    let textCol = 'var(--fm-text)';

                    if (selectedOption !== null) {
                      if (isAnswer) {
                        bg = 'rgba(16, 185, 129, 0.16)';
                        border = 'var(--fm-green)';
                        textCol = 'var(--fm-green)';
                      } else if (chosen) {
                        bg = 'rgba(244, 63, 94, 0.16)';
                        border = 'var(--fm-red)';
                        textCol = 'var(--fm-red)';
                      }
                    }

                    return (
                      <button
                        key={`${opt.value}-${idx}`}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleAnswerOption(opt.value)}
                        className="p-3.5 rounded-xl border text-left text-sm font-semibold transition-all cursor-pointer disabled:cursor-default"
                        style={{ background: bg, borderColor: border, color: textCol }}
                      >
                        <span className="font-mono-num text-xs opacity-70 mr-2">{idx + 1}.</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null && (
                  <div
                    className="p-4 rounded-xl border space-y-2"
                    style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="text-xs font-extrabold uppercase"
                        style={{
                          color:
                            selectedOption === currentQuestion.correctValue
                              ? 'var(--fm-green)'
                              : 'var(--fm-red)',
                        }}
                      >
                        {selectedOption === currentQuestion.correctValue
                          ? isBn
                            ? 'সঠিক উত্তর!'
                            : 'Correct!'
                          : isBn
                            ? 'ভুল — সঠিক উত্তর নিচে দেখো'
                            : 'Not quite — Review below'}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFlag(currentQuestion.word.id, 'difficultIds')}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                        style={{
                          borderColor: difficultSet.has(currentQuestion.word.id)
                            ? 'var(--fm-gold)'
                            : 'var(--fm-line)',
                          color: difficultSet.has(currentQuestion.word.id)
                            ? 'var(--fm-gold)'
                            : 'var(--fm-muted)',
                        }}
                      >
                        {difficultSet.has(currentQuestion.word.id)
                          ? isBn
                            ? 'কঠিন তালিকায় আছে'
                            : 'In Difficult List'
                          : isBn
                            ? 'কঠিন হিসেবে সেভ'
                            : 'Mark Difficult'}
                      </button>
                    </div>

                    <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                      {currentQuestion.word.word} ({currentQuestion.word.ipa}) —{' '}
                      <span style={{ color: 'var(--fm-gold)' }}>{currentQuestion.word.bnMeaning}</span>
                    </div>
                    <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                      {currentQuestion.word.enDefinition}
                    </div>
                    <div className="text-xs italic" style={{ color: 'var(--fm-cyan)' }}>
                      “{currentQuestion.word.exampleEn}”
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="fm-btn-primary px-5 py-2 text-xs font-bold cursor-pointer"
                      >
                        {quizIndex + 1 >= quizQuestions.length
                          ? isBn
                            ? 'ফলাফল দেখুন'
                            : 'View Summary'
                          : isBn
                            ? 'পরবর্তী প্রশ্ন →'
                            : 'Next Question →'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
