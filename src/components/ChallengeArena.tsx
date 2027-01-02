import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lightbulb,
  RefreshCw,
  Timer,
} from 'lucide-react';
import type {
  ChallengeCategory,
  ChallengeDifficulty,
  FocusmateState,
  MockTestResult,
} from '../types';
import {
  PickedChallenge,
  evaluateEnglishAnswer,
  evaluateIQAnswer,
  evaluateMathAnswer,
  getChallengeById,
  getChallengePoolStats,
  pickChallenge,
} from '../utils/challengeEvaluator';
import { playChime } from '../utils/audio';
import { getDateKey } from '../utils/storage';

interface ChallengeArenaProps {
  state: FocusmateState;
  onRecordChallengeResult: (
    kind: 'Mathematics' | 'English' | 'IQ',
    challengeId: string,
    correct: boolean
  ) => void;
  onRecordTimedMock?: (res: Omit<MockTestResult, 'id'>) => void;
}

const ALL_DIFFICULTIES: ChallengeDifficulty[] = [
  'Easy',
  'Medium',
  'Advanced',
  'Very Hard',
  'Expert',
];

export const ChallengeArena: React.FC<ChallengeArenaProps> = ({
  state,
  onRecordChallengeResult,
  onRecordTimedMock,
}) => {
  const isBn = state.settings.language === 'bn';
  const todayKey = getDateKey();
  const poolStats = useMemo(() => getChallengePoolStats(), []);

  const [category, setCategory] = useState<ChallengeCategory>('Random');
  const [difficulty, setDifficulty] = useState<ChallengeDifficulty>(state.settings.challengeDifficulty);
  const [current, setCurrent] = useState<PickedChallenge>(() =>
    pickChallenge('Random', state.settings.challengeDifficulty)
  );
  const [reviewStage, setReviewStage] = useState<1 | 3 | 7 | 15 | 30 | null>(null);
  const [answer, setAnswer] = useState('');
  const [wrongCountOnCurrent, setWrongCountOnCurrent] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string; explanation?: string } | null>(null);
  const [solvedCount, setSolvedCount] = useState(0);

  // Timed Sprint Mode (5-question challenge)
  const [timedActive, setTimedActive] = useState(false);
  const [timedQueueIndex, setTimedQueueIndex] = useState(0);
  const [timedScore, setTimedScore] = useState(0);
  const [timedSecondsLeft, setTimedSecondsLeft] = useState(180);
  const [timedFinishedMsg, setTimedFinishedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!timedActive) return;
    const id = window.setInterval(() => {
      setTimedSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimedActive(false);
          setTimedFinishedMsg(
            isBn
              ? `সময় শেষ! স্কোর: ${timedScore}/৫`
              : `Time's up! Sprint Score: ${timedScore}/5`
          );
          onRecordTimedMock?.({
            title: `Timed ${category} (${difficulty}) Sprint`,
            mode: 'arena',
            subject: category,
            score: timedScore,
            total: 5,
            durationSeconds: 180,
            date: getDateKey(),
            weakTopics: [],
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [category, difficulty, isBn, onRecordTimedMock, timedActive, timedScore]);

  const dueReviews = useMemo(
    () => state.spacedRepetition.filter((item) => item.nextReviewDate <= todayKey),
    [state.spacedRepetition, todayKey]
  );

  const nextChallenge = (cat = category, diff = difficulty) => {
    setReviewStage(null);
    setCurrent(pickChallenge(cat, diff));
    setAnswer('');
    setWrongCountOnCurrent(0);
    setShowHint(false);
    setShowSteps(false);
    setResult(null);
  };

  const startTimedSprint = () => {
    setTimedFinishedMsg(null);
    setTimedActive(true);
    setTimedQueueIndex(0);
    setTimedScore(0);
    setTimedSecondsLeft(180);
    nextChallenge(category, difficulty);
  };

  const startDueItem = (
    kind: 'Mathematics' | 'English' | 'IQ',
    challengeId: string,
    stage: 1 | 3 | 7 | 15 | 30
  ) => {
    const restored = getChallengeById(kind, challengeId);
    if (!restored) return;
    setReviewStage(stage);
    setCurrent(restored);
    setAnswer('');
    setWrongCountOnCurrent(0);
    setShowHint(false);
    setShowSteps(false);
    setResult(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const evalRes =
      current.kind === 'Mathematics'
        ? evaluateMathAnswer(answer, current.item)
        : current.kind === 'IQ'
          ? evaluateIQAnswer(answer, current.item)
          : evaluateEnglishAnswer(answer, current.item);

    onRecordChallengeResult(current.kind, current.item.id, evalRes.correct);

    if (timedActive) {
      const nextScore = evalRes.correct ? timedScore + 1 : timedScore;
      if (evalRes.correct) setTimedScore(nextScore);
      const nextIdx = timedQueueIndex + 1;
      if (nextIdx >= 5) {
        setTimedActive(false);
        const spent = 180 - timedSecondsLeft;
        onRecordTimedMock?.({
          title: `Timed ${category} (${difficulty}) Sprint`,
          mode: 'arena',
          subject: category,
          score: nextScore,
          total: 5,
          durationSeconds: spent,
          date: todayKey,
          weakTopics: [],
        });
        setTimedFinishedMsg(
          isBn
            ? `স্প্রিন্ট সম্পন্ন! স্কোর: ${nextScore}/৫ (${spent}সে.)`
            : `Sprint complete! Score: ${nextScore}/5 in ${spent}s`
        );
      } else {
        setTimedQueueIndex(nextIdx);
        nextChallenge(category, difficulty);
      }
      return;
    }

    if (evalRes.correct) {
      setSolvedCount((c) => c + 1);
      setShowSteps(true);
      playChime('focusStart', state.settings, true);
      setResult({
        ok: true,
        msg: evalRes.feedback,
        explanation:
          isBn && current.item.explanationBn
            ? current.item.explanationBn
            : current.item.explanation,
      });
    } else {
      setWrongCountOnCurrent((w) => w + 1);
      setResult({
        ok: false,
        msg: `${evalRes.feedback} (${
          isBn ? '১/৩/৭/১৫/৩০ দিনের রিভিউতে যুক্ত' : 'Queued for 1d/3d/7d/15d/30d review'
        })`,
        explanation:
          wrongCountOnCurrent >= 1
            ? isBn && current.item.explanationBn
              ? current.item.explanationBn
              : current.item.explanation
            : undefined,
      });
    }
  };

  const stepBreakdown = useMemo(() => {
    const explicitSteps =
      isBn && current.item.stepsBn && current.item.stepsBn.length > 0
        ? current.item.stepsBn
        : current.item.steps;
    if (explicitSteps && explicitSteps.length > 0) return explicitSteps;
    const exp =
      isBn && current.item.explanationBn
        ? current.item.explanationBn
        : current.item.explanation;
    return exp
      .split(/[.;⇒।]|(?:\s+then\s+)/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 2);
  }, [current.item.explanation, current.item.explanationBn, current.item.steps, current.item.stepsBn, isBn]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            {isBn ? 'Math · English · IQ প্র্যাকটিস অ্যারেনা' : 'Math · English · IQ Arena'}
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `${poolStats.total}টি প্রশ্ন (Easy → Expert) · ভুল প্রশ্ন ১/৩/৭/১৫/৩০ দিনের স্পেসড রিপিটেশনে জমা হয়`
              : `${poolStats.total} curated drills (Easy → Expert) · 1d/3d/7d/15d/30d Spaced Repetition`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          <button
            type="button"
            onClick={timedActive ? () => setTimedActive(false) : startTimedSprint}
            className={timedActive ? 'fm-btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer' : 'fm-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer'}
            style={timedActive ? { color: 'var(--fm-red)' } : undefined}
          >
            <Timer className="w-4 h-4" />
            <span>
              {timedActive
                ? `${Math.floor(timedSecondsLeft / 60)}:${String(timedSecondsLeft % 60).padStart(2, '0')} · Q${timedQueueIndex + 1}/5`
                : isBn
                  ? 'টাইমড স্প্রিন্ট (৫ প্রশ্ন)'
                  : 'Timed 5-Q Sprint'}
            </span>
          </button>

          <div className="px-4 py-2 rounded-xl border text-center" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'রিভিউ বাকি' : 'Due'}
            </div>
            <div className="text-xl font-extrabold" style={{ color: dueReviews.length > 0 ? 'var(--fm-gold)' : 'var(--fm-muted)' }}>
              {dueReviews.length}
            </div>
          </div>
          <div className="px-4 py-2 rounded-xl border text-center" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'সঠিক উত্তর' : 'Solved'}
            </div>
            <div className="text-xl font-extrabold" style={{ color: 'var(--fm-green)' }}>
              {solvedCount}
            </div>
          </div>
        </div>
      </section>

      {timedFinishedMsg && (
        <div className="px-4 py-3 rounded-xl border text-xs font-extrabold" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}>
          {timedFinishedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Practice Problem Card */}
        <section className="xl:col-span-8 fm-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['Random', 'Mathematics', 'English', 'IQ'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    nextChallenge(cat, difficulty);
                  }}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    background: category === cat ? 'var(--fm-accent)' : 'var(--fm-input)',
                    color: category === cat ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                    borderColor: category === cat ? 'var(--fm-accent)' : 'var(--fm-line)',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <select
              value={difficulty}
              onChange={(e) => {
                const d = e.target.value as ChallengeDifficulty;
                setDifficulty(d);
                nextChallenge(category, d);
              }}
              className="fm-input px-3 py-1.5 text-xs font-bold"
            >
              {ALL_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="p-5 rounded-2xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
              <span className="flex items-center gap-1.5">
                <BrainCircuit className="w-4 h-4" />
                {current.kind} ·{' '}
                {current.kind === 'Mathematics' ? current.item.topic : current.item.category}
              </span>
              <span className="flex items-center gap-2">
                {reviewStage && (
                  <span style={{ color: 'var(--fm-gold)' }}>
                    {isBn ? `রিভিউ (${reviewStage}d)` : `Review (${reviewStage}d)`}
                  </span>
                )}
                <span>{current.item.difficulty}</span>
              </span>
            </div>
            <p className="text-base sm:text-lg font-semibold leading-relaxed">
              {isBn && current.item.questionBn ? current.item.questionBn : current.item.question}
            </p>
            {isBn && current.item.questionBn && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {current.item.question}
              </p>
            )}

            {/* Quick Option Chips if IQ prompt includes MCQ options */}
            {current.kind === 'IQ' && current.item.options && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                {current.item.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswer(opt)}
                    className="px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer"
                    style={{
                      background: answer === opt ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                      borderColor: answer === opt ? 'var(--fm-accent)' : 'var(--fm-line)',
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={
                isBn
                  ? 'উত্তর লিখুন (বাংলা / English / Banglish)...'
                  : 'Type your solution (English / বাংলা / Banglish)...'
              }
              className="fm-input w-full px-4 py-3 text-sm"
            />

            {wrongCountOnCurrent > 0 && showHint && (
              <div className="p-3 rounded-xl border text-xs" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>
                {isBn && current.item.hintBn ? current.item.hintBn : current.item.hint}
              </div>
            )}

            {result && (
              <div
                className="p-4 rounded-xl border space-y-2"
                style={{
                  background: result.ok ? 'rgba(126, 219, 176, 0.08)' : 'rgba(255, 146, 155, 0.08)',
                  borderColor: result.ok ? 'var(--fm-green)' : 'var(--fm-red)',
                }}
              >
                <div className="text-xs font-bold flex items-center justify-between gap-2" style={{ color: result.ok ? 'var(--fm-green)' : 'var(--fm-red)' }}>
                  <span className="flex items-center gap-1.5">
                    {result.ok && <CheckCircle2 className="w-4 h-4" />}
                    <span>{result.msg}</span>
                  </span>
                  {result.explanation && (
                    <button
                      type="button"
                      onClick={() => setShowSteps((v) => !v)}
                      className="flex items-center gap-1 text-[11px] cursor-pointer"
                      style={{ color: 'var(--fm-cyan)' }}
                    >
                      <span>{isBn ? 'ধাপে ধাপে সমাধান' : 'Step-by-Step'}</span>
                      {showSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
                {showSteps && result.explanation && (
                  <ol className="space-y-1 text-xs pl-4 list-decimal leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {stepBreakdown.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {wrongCountOnCurrent > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                    <span>{isBn ? 'হিন্ট' : 'Hint'}</span>
                  </button>
                ) : (
                  <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'ভুলের পর হিন্ট খুলবে' : 'Hint unlocks after 1st wrong try'}
                  </span>
                )}
                {!timedActive && (
                  <button
                    type="button"
                    onClick={() => nextChallenge()}
                    className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isBn ? 'নতুন প্রশ্ন' : 'New Prompt'}</span>
                  </button>
                )}
              </div>

              <button type="submit" className="fm-btn-primary px-5 py-2.5 text-xs flex items-center gap-1.5 cursor-pointer">
                <Award className="w-3.5 h-3.5" />
                <span>{timedActive ? (isBn ? 'পরবর্তী প্রশ্ন' : 'Submit & Next') : (isBn ? 'যাচাই করুন' : 'Check Answer')}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Spaced Repetition Review Queue */}
        <section className="xl:col-span-4 fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'স্পেসড রিপিটেশন (১/৩/৭/১৫/৩০ দিন)' : 'Spaced Repetition (1–30d)'}</span>
            </h2>
            <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
              {state.spacedRepetition.length}
            </span>
          </div>

          {state.spacedRepetition.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'কোনো ভুল প্রশ্ন জমা নেই। অনুশীলনে ভুল হলে ১, ৩, ৭, ১৫ ও ৩০ দিনের রিভিউ তালিকা তৈরি হবে।'
                : 'No review items queued. Incorrect drills automatically schedule across 1d, 3d, 7d, 15d & 30d intervals.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {state.spacedRepetition.map((item) => {
                const isDue = item.nextReviewDate <= todayKey;
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      background: 'var(--fm-input)',
                      borderColor: isDue ? 'var(--fm-gold)' : 'var(--fm-line)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {item.kind} · {item.stageDays}d Stage
                      </div>
                      <div className="text-[11px] font-mono-num" style={{ color: isDue ? 'var(--fm-gold)' : 'var(--fm-muted)' }}>
                        {isDue ? (isBn ? 'আজ রিভিউ বাকি' : 'Due today') : item.nextReviewDate}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startDueItem(item.kind, item.challengeId, item.stageDays)}
                      className="fm-btn-secondary px-2.5 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                      style={{ color: isDue ? 'var(--fm-gold)' : 'var(--fm-cyan)' }}
                    >
                      {isBn ? 'সমাধান' : 'Practice'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
