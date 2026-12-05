import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Check,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  MoonStar,
  Pause,
  PenLine,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  ActiveSession,
  AmbientSoundType,
  ChallengeCategory,
  DistractionReason,
  Settings,
} from '../types';
import { formatSecondsClock } from '../utils/storage';
import {
  PickedChallenge,
  evaluateEnglishAnswer,
  evaluateIQAnswer,
  evaluateMathAnswer,
  getChallengeById,
  pickChallenge,
} from '../utils/challengeEvaluator';
import { LOCKOUT_QUOTES } from '../data/challengeBanks';
import { ALAFASY_SURAHS, getAlafasyBanglaDualSurahUrl } from '../data/iqChallenges';
import { playChime, recitationPlayer } from '../utils/audio';

interface FocusOverlayProps {
  session: ActiveSession;
  remainingSeconds: number;
  settings: Settings;
  onSkipBreak: () => void;
  onExitConfirmed: () => void;
  onResumeSession: () => void;
  onTogglePauseSession: () => void;
  onMinimizeSession?: () => void;
  onSaveQuickNote: (text: string, subject: string) => void;
  onSetAmbient: (type: AmbientSoundType) => void;
  onTabLeave: () => void;
  onTabReturn: () => void;
  onLogDistraction?: (reason: DistractionReason, awaySeconds: number) => void;
  onUpdateGateState: (patch: {
    activeChallengeKind?: 'Mathematics' | 'English' | 'IQ';
    activeChallengeId?: string;
    exitAttemptsLeft?: number;
    exitLockUntil?: number | null;
  }) => void;
  onRecordWrongChallenge: (kind: 'Mathematics' | 'English' | 'IQ', challengeId: string) => void;
}

const LOCKOUT_COOLDOWN_MS = 120 * 1000;

interface CosmicStar {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  size: number;
  color: string;
  anim: string;
  delay: string;
  sparkle?: boolean;
}

const COSMIC_STARS: CosmicStar[] = [
  { top: '8%', left: '12%', size: 2.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '0.2s' },
  { top: '14%', left: '26%', size: 1.5, color: '#82e4ed', anim: 'fm-star-twinkle-2', delay: '0.9s' },
  { top: '22%', left: '7%', size: 3, color: '#ffffff', anim: 'fm-star-twinkle-sparkle', delay: '1.4s', sparkle: true },
  { top: '32%', left: '19%', size: 2, color: '#fde047', anim: 'fm-star-twinkle-1', delay: '0.4s' },
  { top: '44%', left: '10%', size: 2, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '1.8s' },
  { top: '56%', left: '5%', size: 1.5, color: '#82e4ed', anim: 'fm-star-twinkle-3', delay: '0.7s' },
  { top: '68%', left: '16%', size: 2.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '2.2s' },
  { top: '82%', left: '9%', size: 3.5, color: '#e8c98a', anim: 'fm-star-twinkle-sparkle', delay: '1.1s', sparkle: true },
  { top: '90%', left: '22%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '0.5s' },

  // Center-left mid field
  { top: '38%', left: '30%', size: 2, color: '#82e4ed', anim: 'fm-star-twinkle-3', delay: '1.6s' },
  { top: '64%', left: '28%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '0.8s' },
  { top: '18%', left: '38%', size: 2, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '2.0s' },
  { top: '78%', left: '36%', size: 1.5, color: '#e8c98a', anim: 'fm-star-twinkle-3', delay: '0.6s' },

  // Center-right mid field
  { top: '22%', right: '34%', size: 2, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '1.3s' },
  { top: '72%', right: '28%', size: 1.5, color: '#fde047', anim: 'fm-star-twinkle-3', delay: '2.1s' },
  { top: '16%', right: '38%', size: 2, color: '#82e4ed', anim: 'fm-star-twinkle-1', delay: '1.1s' },
  { top: '80%', right: '35%', size: 2, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '0.9s' },

  // Right field
  { top: '7%', right: '14%', size: 3.5, color: '#82e4ed', anim: 'fm-star-twinkle-sparkle', delay: '0.3s', sparkle: true },
  { top: '15%', right: '6%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '1.5s' },
  { top: '25%', right: '18%', size: 2.5, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '0.6s' },
  { top: '39%', right: '9%', size: 2, color: '#e8c98a', anim: 'fm-star-twinkle-3', delay: '2.4s' },
  { top: '48%', right: '16%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '1.0s' },
  { top: '60%', right: '6%', size: 3, color: '#ffffff', anim: 'fm-star-twinkle-sparkle', delay: '1.7s', sparkle: true },
  { top: '74%', right: '12%', size: 2, color: '#82e4ed', anim: 'fm-star-twinkle-2', delay: '0.4s' },
  { top: '86%', right: '7%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-3', delay: '2.1s' },
  { top: '93%', right: '20%', size: 2.5, color: '#ffffff', anim: 'fm-star-twinkle-1', delay: '1.2s' },

  // Top & bottom horizons
  { top: '5%', left: '46%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '1.9s' },
  { top: '9%', right: '44%', size: 2, color: '#fde047', anim: 'fm-star-twinkle-3', delay: '0.8s' },
  { bottom: '10%', left: '44%', size: 2, color: '#82e4ed', anim: 'fm-star-twinkle-1', delay: '1.4s' },
  { bottom: '5%', right: '48%', size: 1.5, color: '#ffffff', anim: 'fm-star-twinkle-2', delay: '0.3s' },
];

export const FocusOverlay: React.FC<FocusOverlayProps> = ({
  session,
  remainingSeconds,
  settings,
  onSkipBreak,
  onExitConfirmed,
  onResumeSession,
  onTogglePauseSession,
  onMinimizeSession,
  onSaveQuickNote,
  onSetAmbient,
  onTabLeave,
  onTabReturn,
  onLogDistraction,
  onUpdateGateState,
  onRecordWrongChallenge,
}) => {
  const isBn = settings.language === 'bn';
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [violationWarning, setViolationWarning] = useState(false);

  // Restore Exit Gate state across reloads from persisted session
  const [gateOpen, setGateOpen] = useState(false);
  const [gateCategory, setGateCategory] = useState<ChallengeCategory>(
    session.activeChallengeKind ?? settings.challengeCategory
  );
  const [challenge, setChallenge] = useState<PickedChallenge>(() => {
    if (session.activeChallengeKind && session.activeChallengeId) {
      const restored = getChallengeById(session.activeChallengeKind, session.activeChallengeId);
      if (restored) return restored;
    }
    return pickChallenge(settings.challengeCategory, settings.challengeDifficulty);
  });
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [gateFeedback, setGateFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [lockNowMs, setLockNowMs] = useState(() => Date.now());
  const [lockoutQuote] = useState(
    () => LOCKOUT_QUOTES[Math.floor(Math.random() * LOCKOUT_QUOTES.length)]
  );

  const [isReciting, setIsReciting] = useState(recitationPlayer.isPlaying);

  const attemptsLeft = session.exitAttemptsLeft ?? 3;
  const exitLockUntil = session.exitLockUntil ?? null;
  const lockSecondsLeft = exitLockUntil ? Math.max(0, Math.ceil((exitLockUntil - lockNowMs) / 1000)) : 0;
  const isGateLocked = lockSecondsLeft > 0;
  const isPaused = session.pausedAt !== null;
  const isManualPause = isPaused && session.pausedReason === 'manual';
  const isOnlineClass = session.mode === 'online-class';

  useEffect(() => {
    return recitationPlayer.subscribe(() => {
      setIsReciting(recitationPlayer.isPlaying);
    });
  }, []);

  // Lockout countdown clock + auto-reset when cooldown completes
  useEffect(() => {
    if (!exitLockUntil) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setLockNowMs(now);
      if (now >= exitLockUntil) {
        onUpdateGateState({
          exitAttemptsLeft: 3,
          exitLockUntil: null,
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [exitLockUntil, onUpdateGateState]);

  // Persist initial challenge so page reloads keep the exact same prompt
  useEffect(() => {
    if (
      session.activeChallengeId !== challenge.item.id ||
      session.activeChallengeKind !== challenge.kind
    ) {
      onUpdateGateState({
        activeChallengeKind: challenge.kind,
        activeChallengeId: challenge.item.id,
        exitAttemptsLeft: session.exitAttemptsLeft ?? 3,
      });
    }
  }, [
    challenge.item.id,
    challenge.kind,
    onUpdateGateState,
    session.activeChallengeId,
    session.activeChallengeKind,
    session.exitAttemptsLeft,
  ]);

  // Track fullscreen, tab leaves & away time (exempt in online-class mode)
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!isOnlineClass && !fs && session.strictScheduleMode && session.phase === 'focus' && !isPaused) {
        playChime('violationAlarm', settings, true);
        setViolationWarning(true);
      }
    };

    const onVisibility = () => {
      if (!session.strictScheduleMode || isOnlineClass || session.phase !== 'focus' || isPaused) return;
      if (document.hidden) {
        onTabLeave();
        playChime('violationAlarm', settings, true);
        setViolationWarning(true);
      } else {
        onTabReturn();
      }
    };

    const onBlur = () => {
      if (!session.strictScheduleMode || isOnlineClass || session.phase !== 'focus' || isPaused) return;
      onTabLeave();
      playChime('violationAlarm', settings, true);
      setViolationWarning(true);
    };

    const onFocus = () => {
      if (session.strictScheduleMode && !isOnlineClass) onTabReturn();
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isOnlineClass && session.phase === 'focus' && session.strictScheduleMode && !isPaused) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isOnlineClass, isPaused, onTabLeave, onTabReturn, session.phase, session.strictScheduleMode, settings]);

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      enterFullscreen();
    }
  };

  const totalSec = Math.max(1, session.totalSeconds);
  const progressPct = Math.max(
    0,
    Math.min(100, ((totalSec - remainingSeconds) / totalSec) * 100)
  );

  const selectedSurah =
    ALAFASY_SURAHS.find((s) => s.surahNum === settings.selectedSurahNumber) ?? ALAFASY_SURAHS[0];

  const handleToggleRecitation = () => {
    const label = `Alafasy + Bangla · ${selectedSurah.nameEn}`;
    if (isReciting) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playUrl(
        getAlafasyBanglaDualSurahUrl(selectedSurah.surahNum),
        label,
        settings.soundVolume,
        () => playChime('focusStart', settings, true)
      );
    }
  };

  const handleRequestExit = () => {
    if (session.phase === 'break') {
      onSkipBreak();
      return;
    }
    if (!session.strictScheduleMode) {
      onExitConfirmed();
      return;
    }
    // Restore active challenge if already persisted, never reset attempts on reopen
    if (session.activeChallengeKind && session.activeChallengeId) {
      const restored = getChallengeById(session.activeChallengeKind, session.activeChallengeId);
      if (restored) setChallenge(restored);
    }
    setAnswer('');
    setShowHint(false);
    setGateFeedback(null);
    setGateOpen(true);
  };

  const handleSubmitGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGateLocked) return;

    const result =
      challenge.kind === 'Mathematics'
        ? evaluateMathAnswer(answer, challenge.item)
        : challenge.kind === 'IQ'
          ? evaluateIQAnswer(answer, challenge.item)
          : evaluateEnglishAnswer(answer, challenge.item);

    if (result.correct) {
      setGateFeedback({ ok: true, msg: result.feedback });
      window.setTimeout(() => {
        onExitConfirmed();
      }, 650);
    } else {
      onRecordWrongChallenge(challenge.kind, challenge.item.id);
      const nextAttempts = Math.max(0, attemptsLeft - 1);
      if (nextAttempts <= 0) {
        const lockUntil = Date.now() + LOCKOUT_COOLDOWN_MS;
        setLockNowMs(Date.now());
        onUpdateGateState({
          exitAttemptsLeft: 0,
          exitLockUntil: lockUntil,
        });
        setGateFeedback({
          ok: false,
          msg: isBn
            ? 'পরপর ৩টি ভুল উত্তর — এক্সিট গেট ২ মিনিটের জন্য লক করা হয়েছে।'
            : '3 consecutive wrong answers — Exit Gate locked for 2 minutes.',
        });
      } else {
        onUpdateGateState({ exitAttemptsLeft: nextAttempts });
        setGateFeedback({
          ok: false,
          msg: `${result.feedback} (${nextAttempts} ${isBn ? 'চেষ্টা বাকি' : 'attempts left'})`,
        });
      }
    }
  };

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onSaveQuickNote(noteText.trim(), session.subject);
    setNoteText('');
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col justify-between p-4 sm:p-8 overflow-y-auto"
      style={{
        background: 'radial-gradient(ellipse at 50% 40%, #0e1838, #050814 78%)',
        color: '#f4f7fc',
      }}
    >
      {/* Full-Screen Cosmic Starfield & Shooting Star (Active on Windows, macOS, Android & iOS) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        {/* Soft Cosmic Nebula Glows */}
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-indigo-900/25 blur-[100px]" />
        <div className="absolute top-1/2 -right-40 w-[550px] h-[550px] rounded-full bg-cyan-900/20 blur-[110px]" />
        <div className="absolute -bottom-24 left-1/4 w-[420px] h-[420px] rounded-full bg-amber-900/15 blur-[90px]" />

        {/* Shooting Star */}
        <div
          className="absolute top-[14%] right-[18%] w-32 h-0.5 rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-white fm-shooting-star"
          style={{ filter: 'drop-shadow(0 0 8px #ffffff)' }}
        />

        {/* Multi-Layered Twinkling Stars (মিটমিটে তারকারাজি) */}
        {COSMIC_STARS.map((star, idx) => (
          <div
            key={idx}
            className={`absolute pointer-events-none ${star.anim}`}
            style={{
              top: star.top,
              bottom: star.bottom,
              left: star.left,
              right: star.right,
              animationDelay: star.delay,
            }}
          >
            {star.sparkle ? (
              <svg
                width={star.size * 5}
                height={star.size * 5}
                viewBox="0 0 24 24"
                fill="none"
                style={{ filter: `drop-shadow(0 0 8px ${star.color})` }}
              >
                <path
                  d="M12 2L13.8 9.5L21 12L13.8 14.5L12 22L10.2 14.5L3 12L10.2 9.5L12 2Z"
                  fill={star.color}
                />
              </svg>
            ) : (
              <div
                style={{
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  backgroundColor: star.color,
                  borderRadius: '9999px',
                  boxShadow: `0 0 8px ${star.color}`,
                }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Top Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`px-3 py-1 rounded-lg border text-xs font-extrabold uppercase flex items-center gap-1.5 ${isBn ? 'tracking-normal' : 'tracking-wider'}`}
            style={{
              background: session.strictScheduleMode ? 'rgba(232, 201, 138, 0.14)' : 'var(--fm-surface)',
              borderColor: session.strictScheduleMode ? 'var(--fm-gold)' : 'var(--fm-line)',
              color: session.strictScheduleMode ? 'var(--fm-gold)' : 'var(--fm-cyan)',
            }}
          >
            {session.strictScheduleMode ? <Lock className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>
              {session.phase === 'break'
                ? isBn ? 'স্মার্ট ব্রেক চলছে' : 'SMART BREAK'
                : isOnlineClass
                  ? isBn ? 'অনলাইন ক্লাস (অ্যালার্মমুক্ত)' : 'ONLINE CLASS · TAB FREE'
                  : session.mode === 'deep-work'
                    ? isBn ? 'ডিপ ওয়ার্ক মোড' : 'DEEP WORK'
                    : session.strictScheduleMode
                      ? isBn ? 'স্ট্রিক্ট লক ফোকাস' : 'STRICT LOCK FOCUS'
                      : isBn ? 'ফোকাস সেশন' : 'FOCUS SESSION'}
            </span>
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
            {session.subject}
            {session.task ? ` · ${session.task}` : ''}
          </span>
          {session.strictScheduleMode && !isOnlineClass && session.tabLeaveCount > 0 && (
            <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--fm-red)' }}>
              · {isBn
                ? `ট্যাব ত্যাগ: ${session.tabLeaveCount} (${session.totalAwaySeconds}সে.)`
                : `Tab Leaves: ${session.tabLeaveCount} (${session.totalAwaySeconds}s away)`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleRecitation}
            className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isReciting ? <Pause className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} /> : <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />}
            <span>{isReciting ? selectedSurah.nameEn : `${isBn ? 'আল-আফাসি:' : 'Alafasy:'} ${selectedSurah.nameEn}`}</span>
          </button>

          <button
            type="button"
            onClick={() => setNoteOpen((v) => !v)}
            className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>{isBn ? 'কুইক নোট' : 'Quick Note'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="fm-btn-secondary p-2 cursor-pointer"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Animated Solar System Timer Centerpiece */}
      <div className="relative z-10 my-auto py-2 sm:py-6 flex flex-col items-center justify-center text-center">
        <div className="relative w-[280px] h-[280px] sm:w-[420px] sm:h-[420px] flex items-center justify-center">
          {/* Orbit Track 1 */}
          <div className="absolute w-[185px] h-[185px] sm:w-[270px] sm:h-[270px] rounded-full border border-dashed border-cyan-400/40 pointer-events-none" />
          {/* Orbit Track 2 */}
          <div className="absolute w-[250px] h-[250px] sm:w-[370px] sm:h-[370px] rounded-full border border-cyan-300/30 pointer-events-none" />

          {/* Orbiting Planet 1 */}
          <div
            className="absolute w-[185px] h-[185px] sm:w-[270px] sm:h-[270px] rounded-full pointer-events-none fm-solar-orbit"
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-cyan-300 shadow-[0_0_16px_#38bdf8]" />
          </div>

          {/* Orbiting Planet 2 (Saturn-like Ringed Sphere) */}
          <div
            className="absolute w-[250px] h-[250px] sm:w-[370px] sm:h-[370px] rounded-full pointer-events-none fm-solar-orbit-reverse"
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
          >
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-amber-200 shadow-[0_0_20px_#f59e0b] flex items-center justify-center">
              <div className="absolute w-8 h-2 sm:w-10 sm:h-2.5 rounded-full border border-amber-300/70 rotate-45" />
            </div>
          </div>

          {/* Central Glowing Sun & Timer */}
          <div
            className="relative z-20 w-36 h-36 sm:w-56 sm:h-56 rounded-full flex flex-col items-center justify-center p-2.5 sm:p-4 text-center select-none"
            style={{
              background: 'radial-gradient(circle, #fde047 0%, #f59e0b 50%, #b45309 85%, rgba(180,83,9,0.4) 100%)',
              boxShadow: '0 0 60px rgba(245, 158, 11, 0.65), inset 0 0 30px rgba(255, 255, 255, 0.6)',
              animation: isPaused ? 'none' : 'fmLogoBreath 4s ease-in-out infinite',
            }}
          >
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center p-2 sm:p-3"
              style={{
                background: 'rgba(10, 15, 30, 0.78)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                boxShadow: 'inset 0 2px 6px rgba(255, 255, 255, 0.2)',
              }}
            >
              <div
                className={`text-[9px] sm:text-[11px] font-extrabold uppercase ${isBn ? 'tracking-normal' : 'tracking-[0.2em]'}`}
                style={{ color: 'var(--fm-muted)' }}
              >
                {isPaused
                  ? isManualPause
                    ? isBn ? 'টাইমার পজ' : 'PAUSED'
                    : isBn ? 'সালাত বিরতি' : 'SALAH PAUSE'
                  : session.phase === 'break'
                    ? isBn ? 'বিশ্রাম' : 'BREAK'
                    : isBn ? 'সৌর ফোকাস' : 'SOLAR TIMER'}
              </div>
              <div className="font-mono-num text-3xl sm:text-5xl font-extrabold mt-0.5 sm:mt-1 tracking-tight text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.7)]">
                {formatSecondsClock(remainingSeconds)}
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold mt-0.5 sm:mt-1 truncate max-w-[120px] sm:max-w-[160px]" style={{ color: 'var(--fm-cyan)' }}>
                {session.subject}
              </div>
            </div>
          </div>
        </div>

        {/* Auto Prayer Pause or Manual Pause Card */}
        {isPaused && !isManualPause && (
          <div
            className="mt-4 sm:mt-6 p-4 sm:p-5 rounded-2xl border max-w-md w-full space-y-2.5 sm:space-y-3"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-green)' }}
          >
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold" style={{ color: 'var(--fm-green)' }}>
              <MoonStar className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>
                {isBn
                  ? 'সালাতের ওয়াক্ত হওয়ায় ফোকাস সাময়িকভাবে বিরত রাখা হয়েছে'
                  : 'Focus Paused Automatically for Salah Time'}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'সালাত আদায় করে ফিরে এসে নিচের বাটনে ক্লিক করলে টাইমার সেখান থেকেই পুনরায় শুরু হবে।'
                : 'Perform your prayer peacefully. Click Resume when ready to continue right where you left off.'}
            </p>
            <button
              type="button"
              onClick={onResumeSession}
              className="fm-btn-primary w-full py-2 sm:py-2.5 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isBn ? 'সালাত শেষে পড়া পুনরায় শুরু করুন' : 'Resume Focus Session'}</span>
            </button>
          </div>
        )}

        {isManualPause && (
          <div
            className="mt-4 sm:mt-6 p-3 sm:p-4 rounded-2xl border max-w-md w-full space-y-1.5"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-gold)' }}
          >
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold" style={{ color: 'var(--fm-gold)' }}>
              <Pause className="w-4 h-4" />
              <span>{isBn ? 'টাইমার সাময়িকভাবে পজ করা হয়েছে' : 'Timer Paused (No Lock Active)'}</span>
            </div>
            <p className="text-[11px] sm:text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'চাইলে যেকোনো সময় টাইমার পুনরায় চালু করতে অথবা বন্ধ করতে পারেন।'
                : 'Resume right where you left off or turn the timer off anytime.'}
            </p>
          </div>
        )}

        {/* Ambient Soundscape Segmented Pill */}
        <div className="mt-5 sm:mt-8 flex flex-col items-center gap-1.5">
          <div
            className="inline-flex items-center p-1 rounded-xl border backdrop-blur-md"
            style={{
              background: 'rgba(15, 23, 42, 0.75)',
              borderColor: 'rgba(255, 255, 255, 0.12)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
            }}
          >
            {(
              [
                { id: 'off' as const, labelBn: 'বন্ধ', labelEn: 'Off' },
                { id: 'rain' as const, labelBn: 'বৃষ্টি', labelEn: 'Rain' },
                { id: 'brown' as const, labelBn: 'ব্রাউন', labelEn: 'Brown' },
                { id: 'drone' as const, labelBn: 'ড্রোন', labelEn: 'Drone' },
              ]
            ).map((item) => {
              const active = settings.ambientSound === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSetAmbient(item.id)}
                  className="px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  style={{
                    background: active
                      ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(14, 116, 144, 0.32))'
                      : 'transparent',
                    color: active ? '#7dd3fc' : 'rgba(255, 255, 255, 0.65)',
                    border: active ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid transparent',
                    boxShadow: active ? '0 0 12px rgba(56, 189, 248, 0.25)' : 'none',
                  }}
                >
                  {isBn ? item.labelBn : item.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Note Drawer */}
        {noteOpen && (
          <form onSubmit={handleSaveNoteSubmit} className="mt-4 fm-card p-3 sm:p-4 w-full max-w-md space-y-2 text-left">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{isBn ? 'পড়ার মাঝের কুইক নোট' : 'In-Session Distraction Capture'}</span>
              {noteSavedToast && <span style={{ color: 'var(--fm-green)' }}>{isBn ? 'সংরক্ষিত!' : 'Saved!'}</span>}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={isBn ? 'মনে আসা পয়েন্ট লিখে রাখুন...' : 'Capture thought & return to book...'}
                className="fm-input flex-1 px-3 py-2 text-xs"
              />
              <button type="submit" className="fm-btn-primary px-3 py-2 text-xs cursor-pointer">
                <Check className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 w-full max-w-md mx-auto pt-2 pb-safe flex items-center justify-center gap-2 sm:gap-3">
        {!session.strictScheduleMode && (
          <button
            type="button"
            onClick={onTogglePauseSession}
            className="fm-btn-primary flex-1 py-2 sm:py-2.5 px-3 sm:px-5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg whitespace-nowrap"
          >
            {isPaused ? <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> : <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />}
            <span>
              {isPaused
                ? isBn ? 'চালু করুন' : 'Resume'
                : isBn ? 'পজ করুন' : 'Pause'}
            </span>
          </button>
        )}

        {!session.strictScheduleMode && onMinimizeSession && (
          <button
            type="button"
            onClick={onMinimizeSession}
            className="fm-btn-secondary flex-1 py-2 sm:py-2.5 px-2.5 sm:px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--fm-cyan)' }}
            title={isBn ? 'অ্যাপের অন্য কাজ করতে মিনিমাইজ করুন' : 'Minimize to widget'}
          >
            <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>{isBn ? 'মিনিমাইজ' : 'Minimize'}</span>
          </button>
        )}

        {session.phase === 'break' ? (
          <button
            type="button"
            onClick={onSkipBreak}
            className="fm-btn-secondary flex-1 py-2 sm:py-2.5 px-3 sm:px-5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 shrink-0" />
            <span>{isBn ? 'ব্রেক শেষ' : 'End Break'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleRequestExit}
            className="fm-btn-secondary flex-1 py-2 sm:py-2.5 px-2.5 sm:px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--fm-red)' }}
          >
            <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>
              {session.strictScheduleMode
                ? isBn ? 'এক্সিট গেট' : 'Exit Gate'
                : isBn ? 'টাইমার বন্ধ' : 'Stop'}
            </span>
          </button>
        )}
      </div>

      {/* Tab-Switch / Fullscreen Breach Warning Overlay (NO Close Tab button!) */}
      {violationWarning && (
        <div className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-md flex items-center justify-center p-5">
          <div className="fm-card max-w-md w-full p-7 text-center border-2 space-y-4" style={{ borderColor: 'var(--fm-red)' }}>
            <AlertOctagon className="w-12 h-12 mx-auto" style={{ color: 'var(--fm-red)' }} />
            <h2 className="font-display text-xl font-extrabold">
              {isBn ? 'সতর্কতা: ট্যাব বা ফোকাস ভঙ্গ হয়েছে!' : 'Strict Focus Breach Detected!'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? `স্ট্রিক্ট লক চলাকালীন অন্য ট্যাবে যাওয়া নিষেধ (মোট ত্যাগ: ${session.tabLeaveCount} বার, বাইরে সময়: ${session.totalAwaySeconds} সেকেন্ড)। দ্রুত ফোকাসে ফিরে আসুন।`
                : `Tab switching is logged during Strict Focus (Leaves: ${session.tabLeaveCount}, Away: ${session.totalAwaySeconds}s). Return to study immediately.`}
            </p>
            <div className="space-y-2 text-left">
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                {isBn ? 'কেন মনোযোগ নষ্ট হয়েছিল? (ট্যাগ করুন ও ফিরুন):' : 'Log distraction reason & return:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'phone' as const, label: isBn ? 'ফোন' : 'Phone' },
                    { id: 'social' as const, label: isBn ? 'সোশ্যাল/ট্যাব' : 'Social/Tab' },
                    { id: 'noise' as const, label: isBn ? 'শব্দ' : 'Noise' },
                    { id: 'fatigue' as const, label: isBn ? 'ক্লান্তি' : 'Fatigue' },
                    { id: 'other' as const, label: isBn ? 'অন্যান্য' : 'Other' },
                  ]
                ).map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => {
                      onLogDistraction?.(tag.id, session.totalAwaySeconds);
                      setViolationWarning(false);
                      enterFullscreen();
                    }}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {tag.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setViolationWarning(false);
                enterFullscreen();
              }}
              className="fm-btn-primary w-full py-3 text-sm cursor-pointer"
            >
              {isBn ? 'ফুলস্ক্রিন ফোকাসে ফিরে যান' : 'Return to Fullscreen Focus'}
            </button>
          </div>
        </div>
      )}

      {/* Answer-Based Exit Gate Modal (NO Close Tab button, Hint after 1st wrong answer, 3-strike persisted lockout) */}
      {gateOpen && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="fm-card w-full max-w-xl p-6 sm:p-7 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className={`text-[11px] font-extrabold uppercase ${isBn ? 'tracking-normal' : 'tracking-[0.16em]'}`}
                  style={{ color: 'var(--fm-gold)' }}
                >
                  {isBn ? 'বুদ্ধিবৃত্তিক এক্সিট গেট' : 'INTELLECTUAL EXIT GATE'} · {challenge.kind}
                </div>
                <h2 className="font-display text-xl font-extrabold mt-1">
                  {isBn ? 'বের হতে সঠিক উত্তর দিন' : 'Solve to Unlock Early Exit'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGateOpen(false)}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {isBn ? 'পড়ায় ফিরুন' : 'Back to Study'}
              </button>
            </div>

            {/* Category switch allowed ONLY if no failed attempt yet and not locked */}
            {attemptsLeft === 3 && !isGateLocked && (
              <div className="flex flex-wrap gap-1.5">
                {(['Random', 'Mathematics', 'English', 'IQ'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setGateCategory(cat);
                      const picked = pickChallenge(cat, settings.challengeDifficulty);
                      setChallenge(picked);
                      onUpdateGateState({
                        activeChallengeKind: picked.kind,
                        activeChallengeId: picked.item.id,
                      });
                      setAnswer('');
                      setGateFeedback(null);
                      setShowHint(false);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                    style={{
                      background: gateCategory === cat ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                      borderColor: gateCategory === cat ? 'var(--fm-accent)' : 'var(--fm-line)',
                      color: gateCategory === cat ? 'var(--fm-accent)' : 'var(--fm-muted)',
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {isGateLocked ? (
              <div className="p-5 rounded-xl border space-y-4 text-center" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-red)' }}>
                <BookOpen className="w-8 h-8 mx-auto" style={{ color: 'var(--fm-gold)' }} />
                <div
                  className={`text-xs font-extrabold uppercase ${isBn ? 'tracking-normal' : 'tracking-widest'}`}
                  style={{ color: 'var(--fm-red)' }}
                >
                  {isBn ? 'এক্সিট গেট সাময়িকভাবে লক' : 'EXIT GATE LOCKED'}
                </div>
                <div className="font-mono-num text-3xl font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                  {formatSecondsClock(lockSecondsLeft)}
                </div>
                <p className="text-sm leading-relaxed font-medium">{lockoutQuote}</p>
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setGateOpen(false)}
                    className="fm-btn-primary px-6 py-2.5 text-xs cursor-pointer"
                  >
                    {isBn ? 'দৃঢ়তার সাথে পড়ায় ফিরুন' : 'Return to Focus Desk'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitGate} className="space-y-4">
                <div className="p-4 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--fm-cyan)' }}>
                    <span>
                      {challenge.kind === 'Mathematics'
                        ? challenge.item.topic
                        : challenge.item.category}{' '}
                      · {challenge.item.difficulty}
                    </span>
                    <span className="font-mono-num" style={{ color: attemptsLeft <= 1 ? 'var(--fm-red)' : 'var(--fm-muted)' }}>
                      {isBn ? `চেষ্টা বাকি: ${attemptsLeft}/৩` : `Attempts: ${attemptsLeft}/3`}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-semibold leading-relaxed">
                    {isBn && challenge.item.questionBn
                      ? challenge.item.questionBn
                      : challenge.item.question}
                  </p>
                </div>

                <input
                  type="text"
                  autoFocus
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder={
                    isBn
                      ? 'উত্তর লিখুন (বাংলা / English / Banglish)...'
                      : 'Type your answer (English / বাংলা / Banglish)...'
                  }
                  className="fm-input w-full px-4 py-3 text-sm"
                />

                {attemptsLeft < 3 && showHint && (
                  <div className="text-xs p-3 rounded-lg border" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>
                    {isBn && challenge.item.hintBn ? challenge.item.hintBn : challenge.item.hint}
                  </div>
                )}

                {gateFeedback && (
                  <div
                    className="text-xs font-semibold"
                    style={{ color: gateFeedback.ok ? 'var(--fm-green)' : 'var(--fm-red)' }}
                  >
                    {gateFeedback.msg}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    {attemptsLeft < 3 ? (
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                        <span>{isBn ? 'হিন্ট দেখুন' : 'Hint'}</span>
                      </button>
                    ) : (
                      <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'প্রথম ভুলের পর হিন্ট আনলক হবে' : 'Hint unlocks after 1st wrong attempt'}
                      </span>
                    )}
                  </div>

                  <button type="submit" className="fm-btn-primary px-5 py-2 text-xs cursor-pointer">
                    {isBn ? 'যাচাই ও বের হোন' : 'Verify & Exit'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
