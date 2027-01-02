import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Gamepad2,
  Headphones,
  Lightbulb,
  Play,
  Sparkles,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import type { AmbientSoundType, EntertainStats, FocusmateState } from '../types';
import { ALAFASY_SURAHS, getAlafasyBanglaDualSurahUrl } from '../data/iqChallenges';
import { playChime, recitationPlayer } from '../utils/audio';

interface EntertainmentHubProps {
  state: FocusmateState;
  onUpdateStats: (patch: Partial<EntertainStats>) => void;
  onSetAmbient: (type: AmbientSoundType) => void;
  onSetAmbientVolume: (vol: number) => void;
}

const TRIVIA_BANK = [
  {
    q: 'Which Surah is known as the "Heart of the Quran" (قلب القرآن)?',
    qBn: 'পবিত্র কুরআনের কোন সূরাকে "কুরআনের হৃদয়" (قلب القرآن) বলা হয়?',
    options: ['Surah Al-Mulk', 'Surah Ya-Sin', 'Surah Ar-Rahman', 'Surah Al-Kahf'],
    optionsBn: ['সূরা আল-মুলক', 'সূরা ইয়াসিন', 'সূরা আর-রহমান', 'সূরা আল-কাহফ'],
    correct: 1,
    info: 'Surah Ya-Sin (Chapter 36) is famously referred to as the heart of the Quran in classical Islamic tradition.',
    infoBn: 'ক্ল্যাসিক্যাল ইসলামী বর্ণনায় সূরা ইয়াসিন (৩৬তম সূরা)-কে কুরআনের হৃদয় হিসেবে উল্লেখ করা হয়।',
  },
  {
    q: 'What is the approximate speed of light in vacuum?',
    qBn: 'শূন্য মাধ্যমে আলোর আনুমানিক বেগ কত?',
    options: ['3 × 10⁶ m/s', '3 × 10⁸ m/s', '1.5 × 10⁸ m/s', '3 × 10⁵ m/s'],
    optionsBn: ['3 × 10⁶ m/s', '3 × 10⁸ m/s', '1.5 × 10⁸ m/s', '3 × 10⁵ m/s'],
    correct: 1,
    info: 'Light travels at ~299,792,458 m/s (≈ 3 × 10⁸ m/s) in vacuum.',
    infoBn: 'শূন্য মাধ্যমে আলোর বেগ প্রায় ২,৯৯,৭৯২,৪৫৮ মি./সে. (≈ ৩ × ১০⁸ মি./সে.)।',
  },
  {
    q: 'How many Surahs are in the Holy Quran?',
    qBn: 'পবিত্র কুরআনে মোট কয়টি সূরা রয়েছে?',
    options: ['110', '112', '114', '120'],
    optionsBn: ['১১০টি', '১১২টি', '১১৪টি', '১২০টি'],
    correct: 2,
    info: 'There are 114 Surahs in the Holy Quran, beginning with Al-Fatihah and ending with An-Nas.',
    infoBn: 'পবিত্র কুরআনে মোট ১১৪টি সূরা রয়েছে—আল-ফাতিহা দিয়ে শুরু এবং আন-নাস দিয়ে সমাপ্ত।',
  },
  {
    q: 'Which mathematician introduced the systematic study of Algebra ("Al-Jabr")?',
    qBn: 'কোন মুসলিম গণিতবিদ প্রথম পদ্ধতিগতভাবে বীজগণিত বা "আল-জাবর" প্রবর্তন করেন?',
    options: ['Al-Khwarizmi', 'Ibn Sina', 'Al-Biruni', 'Omar Khayyam'],
    optionsBn: ['আল-খোয়ারিজমি', 'ইবনে সিনা', 'আল-বিরুনি', 'ওমর খৈয়াম'],
    correct: 0,
    info: 'Muhammad ibn Musa al-Khwarizmi wrote "Kitab al-Jabr wal-Muqabala" in 9th-century Baghdad.',
    infoBn: 'নবম শতাব্দীতে বাগদাদে মুহাম্মদ ইবনে মুসা আল-খোয়ারিজমি "কিতাব আল-জাবর ওয়াল-মুকাবালা" রচনা করেন।',
  },
  {
    q: 'Which vitamin is primarily synthesized when human skin is exposed to morning sunlight?',
    qBn: 'সকালের রোদে মানব ত্বকে প্রাকৃতিকভাবে কোন ভিটামিন তৈরি হয়?',
    options: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'],
    optionsBn: ['ভিটামিন এ', 'ভিটামিন সি', 'ভিটামিন ডি', 'ভিটামিন কে'],
    correct: 2,
    info: 'UVB rays convert 7-dehydrocholesterol in the skin into Vitamin D3.',
    infoBn: 'সূর্যালোকের UVB রশ্মি ত্বকের ৭-ডিহাইড্রোকোলেস্টেরলকে ভিটামিন D3-তে রূপান্তরিত করে।',
  },
];

const STROOP_COLORS = [
  { name: 'RED', color: '#f87171' },
  { name: 'BLUE', color: '#60a5fa' },
  { name: 'GREEN', color: '#4ade80' },
  { name: 'GOLD', color: '#facc15' },
];

export const EntertainmentHub: React.FC<EntertainmentHubProps> = ({
  state,
  onUpdateStats,
  onSetAmbient,
  onSetAmbientVolume,
}) => {
  const isBn = state.settings.language === 'bn';

  // 1. Memory Pattern Matrix (9 tiles)
  const [memPhase, setMemPhase] = useState<'idle' | 'showing' | 'input' | 'failed'>('idle');
  const [memLevel, setMemLevel] = useState(1);
  const [memPattern, setMemPattern] = useState<number[]>([]);
  const [memUserInput, setMemUserInput] = useState<number[]>([]);
  const [litCell, setLitCell] = useState<number | null>(null);

  // 2. Stroop Reflex Sprint
  const [stroopRunning, setStroopRunning] = useState(false);
  const [stroopTime, setStroopTime] = useState(20);
  const [stroopScore, setStroopScore] = useState(0);
  const [stroopWordIdx, setStroopWordIdx] = useState(0);
  const [stroopInkIdx, setStroopInkIdx] = useState(1);

  // 3. Trivia Quiz
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [triviaPicked, setTriviaPicked] = useState<number | null>(null);

  // 4. Guided Box Breathing (4-4-4-4)
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathStepIdx, setBreathStepIdx] = useState(0); // 0=Inhale, 1=Hold, 2=Exhale, 3=Hold
  const [breathCountdown, setBreathCountdown] = useState(4);

  const timeoutsRef = useRef<number[]>([]);

  const clearScheduledTimeouts = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  };

  useEffect(() => {
    return () => clearScheduledTimeouts();
  }, []);

  useEffect(() => {
    if (!breathRunning) return;
    const id = window.setInterval(() => {
      setBreathCountdown((c) => {
        if (c > 1) return c - 1;
        setBreathStepIdx((prev) => {
          const next = (prev + 1) % 4;
          if (next === 0) {
            onUpdateStats({ breathingSessions: (state.entertainStats.breathingSessions ?? 0) + 1 });
          }
          return next;
        });
        return 4;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathRunning, onUpdateStats, state.entertainStats.breathingSessions]);

  const [isReciting, setIsReciting] = useState(recitationPlayer.isPlaying);
  useEffect(() => {
    return recitationPlayer.subscribe(() => setIsReciting(recitationPlayer.isPlaying));
  }, []);

  // Memory Matrix sequence player
  const startMemoryLevel = (level: number) => {
    clearScheduledTimeouts();
    const seqLength = Math.min(8, level + 2);
    const seq: number[] = [];
    for (let i = 0; i < seqLength; i++) {
      seq.push(Math.floor(Math.random() * 9));
    }
    setMemLevel(level);
    setMemPattern(seq);
    setMemUserInput([]);
    setMemPhase('showing');

    seq.forEach((cell, idx) => {
      timeoutsRef.current.push(window.setTimeout(() => setLitCell(cell), idx * 550 + 250));
      timeoutsRef.current.push(window.setTimeout(() => setLitCell(null), idx * 550 + 620));
    });
    timeoutsRef.current.push(
      window.setTimeout(() => {
        setMemPhase('input');
      }, seq.length * 550 + 350)
    );
  };

  const handleMemTap = (cell: number) => {
    if (memPhase !== 'input') return;
    setLitCell(cell);
    timeoutsRef.current.push(window.setTimeout(() => setLitCell(null), 180));

    const step = memUserInput.length;
    if (memPattern[step] !== cell) {
      setMemPhase('failed');
      return;
    }

    const next = [...memUserInput, cell];
    setMemUserInput(next);
    if (next.length === memPattern.length) {
      if (memLevel > state.entertainStats.memoryBestLevel) {
        onUpdateStats({ memoryBestLevel: memLevel });
      }
      playChime('focusStart', state.settings, true);
      timeoutsRef.current.push(window.setTimeout(() => startMemoryLevel(memLevel + 1), 450));
    }
  };

  // Stroop timer
  const rollStroop = () => {
    setStroopWordIdx(Math.floor(Math.random() * STROOP_COLORS.length));
    setStroopInkIdx(Math.floor(Math.random() * STROOP_COLORS.length));
  };

  useEffect(() => {
    if (!stroopRunning) return;
    const id = window.setInterval(() => {
      setStroopTime((t) => {
        if (t <= 1) {
          setStroopRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stroopRunning]);

  useEffect(() => {
    if (!stroopRunning && stroopTime === 0 && stroopScore > state.entertainStats.stroopBestScore) {
      onUpdateStats({ stroopBestScore: stroopScore });
    }
  }, [onUpdateStats, state.entertainStats.stroopBestScore, stroopRunning, stroopScore, stroopTime]);

  const handleStroopAnswer = (idx: number) => {
    if (!stroopRunning) return;
    if (idx === stroopInkIdx) {
      setStroopScore((s) => s + 1);
    } else {
      setStroopScore((s) => Math.max(0, s - 1));
    }
    rollStroop();
  };

  const currentTrivia = TRIVIA_BANK[triviaIdx % TRIVIA_BANK.length];

  const handlePickTrivia = (optIdx: number) => {
    if (triviaPicked !== null) return;
    setTriviaPicked(optIdx);
    if (optIdx === currentTrivia.correct) {
      onUpdateStats({ triviaCorrect: state.entertainStats.triviaCorrect + 1 });
    }
  };

  return (
    <div className="space-y-6">
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <Gamepad2 className="w-6 h-6" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? 'ব্রেইন রিচার্জ হাব' : 'Mind Recharge Hub'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'মেমোরি, রিফ্লেক্স, কুইজ ও শান্ত সাউন্ডস্কেপ।'
              : 'Memory, reflex, trivia, and calming audio between sessions.'}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono-num">
          <div className="px-3.5 py-2 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div style={{ color: 'var(--fm-muted)' }}>MEMORY BEST</div>
            <div className="font-extrabold text-base" style={{ color: 'var(--fm-gold)' }}>
              Lv.{state.entertainStats.memoryBestLevel}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div style={{ color: 'var(--fm-muted)' }}>REFLEX BEST</div>
            <div className="font-extrabold text-base" style={{ color: 'var(--fm-green)' }}>
              {state.entertainStats.stroopBestScore}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Game 1: Memory Pattern Matrix */}
        <section className="fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Brain className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
                <span>{isBn ? 'মেমোরি প্যাটার্ন ম্যাট্রিক্স' : 'Memory Pattern Matrix'}</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'যে ক্রমে টাইলগুলো জ্বলবে, ঠিক সেই ক্রমে ক্লিক করুন।'
                  : 'Watch the illuminated sequence and repeat it in exact order.'}
              </p>
            </div>
            <span className="font-mono-num text-sm font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
              Lv.{memLevel}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto py-2">
            {Array.from({ length: 9 }).map((_, idx) => {
              const isLit = litCell === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleMemTap(idx)}
                  className="aspect-square rounded-xl border transition-all cursor-pointer"
                  style={{
                    background: isLit ? 'var(--fm-cyan)' : 'var(--fm-input)',
                    borderColor: isLit ? 'var(--fm-cyan)' : 'var(--fm-line)',
                    boxShadow: isLit ? '0 0 24px var(--fm-accent-soft)' : 'none',
                    transform: isLit ? 'scale(0.95)' : 'scale(1)',
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold" style={{ color: memPhase === 'failed' ? 'var(--fm-red)' : 'var(--fm-muted)' }}>
              {memPhase === 'idle' && (isBn ? 'শুরু করতে বাটনে ক্লিক করুন' : 'Press Start to test recall')}
              {memPhase === 'showing' && (isBn ? 'মনোযোগ দিয়ে প্যাটার্ন দেখুন...' : 'Memorizing sequence...')}
              {memPhase === 'input' && (isBn ? `আপনার পালা (${memUserInput.length}/${memPattern.length})` : `Your turn (${memUserInput.length}/${memPattern.length})`)}
              {memPhase === 'failed' && (isBn ? `ভুল হয়েছে! লেভেল ${memLevel} পর্যন্ত গিয়েছেন।` : `Missed! Reached Level ${memLevel}.`)}
            </span>

            <button
              type="button"
              onClick={() => startMemoryLevel(1)}
              className="fm-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{memPhase === 'idle' ? (isBn ? 'শুরু' : 'Start') : (isBn ? 'পুনরায়' : 'Restart')}</span>
            </button>
          </div>
        </section>

        {/* Game 2: Stroop Color Reflex */}
        <section className="fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Zap className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'স্ট্রপ কালার-রিফ্লেক্স' : 'Stroop Color-Reflex Sprint'}</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'লেখাটির শব্দ নয়—লেখাটির আসল রঙের বাটন দ্রুত ক্লিক করুন!'
                  : 'Tap the button matching the INK COLOR, ignoring the written word!'}
              </p>
            </div>
            <div className="font-mono-num text-sm font-extrabold">
              <span style={{ color: 'var(--fm-cyan)' }}>{stroopTime}s</span> ·{' '}
              <span style={{ color: 'var(--fm-green)' }}>{stroopScore}</span>
            </div>
          </div>

          <div
            className="h-32 rounded-2xl border flex items-center justify-center"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
          >
            {stroopRunning ? (
              <span
                className="font-display text-4xl font-extrabold tracking-widest"
                style={{ color: STROOP_COLORS[stroopInkIdx].color }}
              >
                {STROOP_COLORS[stroopWordIdx].name}
              </span>
            ) : (
              <div className="text-center space-y-2">
                <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {stroopTime === 0
                    ? isBn
                      ? `সময় শেষ! আপনার স্কোর: ${stroopScore}`
                      : `Time up! Final Score: ${stroopScore}`
                    : isBn
                      ? '২০ সেকেন্ডের মস্তিষ্ক রিফ্লেক্স পরীক্ষা'
                      : '20-second cognitive reaction sprint'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStroopScore(0);
                    setStroopTime(20);
                    setStroopRunning(true);
                    rollStroop();
                  }}
                  className="fm-btn-primary px-4 py-2 text-xs cursor-pointer"
                >
                  {isBn ? 'রিফ্লেক্স শুরু করুন' : 'Start 20s Sprint'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {STROOP_COLORS.map((c, idx) => (
              <button
                key={c.name}
                type="button"
                disabled={!stroopRunning}
                onClick={() => handleStroopAnswer(idx)}
                className="py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer disabled:opacity-45"
                style={{
                  background: 'var(--fm-surface-3)',
                  borderColor: 'var(--fm-line)',
                  color: c.color,
                }}
              >
                {c.name}
              </button>
            ))}
          </div>
        </section>

        {/* Knowledge Trivia */}
        <section className="fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Lightbulb className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'বিজ্ঞান ও ইসলামিক জ্ঞান কুইজ' : 'Science & Islamic Trivia'}</span>
            </h2>
            <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--fm-green)' }}>
              <Trophy className="w-3.5 h-3.5 inline mr-1" />
              {state.entertainStats.triviaCorrect}
            </span>
          </div>

          <div className="p-4 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <p className="text-sm font-semibold leading-relaxed">
              {isBn ? currentTrivia.qBn : currentTrivia.q}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(isBn ? currentTrivia.optionsBn : currentTrivia.options).map((opt, idx) => {
              const picked = triviaPicked === idx;
              const isCorrect = idx === currentTrivia.correct;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handlePickTrivia(idx)}
                  className="p-3 rounded-xl border text-xs font-semibold text-left cursor-pointer flex items-center justify-between"
                  style={{
                    background:
                      triviaPicked !== null && isCorrect
                        ? 'rgba(126, 219, 176, 0.14)'
                        : picked && !isCorrect
                          ? 'rgba(255, 146, 155, 0.14)'
                          : 'var(--fm-input)',
                    borderColor:
                      triviaPicked !== null && isCorrect
                        ? 'var(--fm-green)'
                        : picked && !isCorrect
                          ? 'var(--fm-red)'
                          : 'var(--fm-line)',
                  }}
                >
                  <span>{opt}</span>
                  {triviaPicked !== null && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-green)' }} />
                  )}
                </button>
              );
            })}
          </div>

          {triviaPicked !== null && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? currentTrivia.infoBn : currentTrivia.info}
              </p>
              <button
                type="button"
                onClick={() => {
                  setTriviaPicked(null);
                  setTriviaIdx((i) => i + 1);
                }}
                className="fm-btn-primary px-3.5 py-2 text-xs shrink-0 cursor-pointer"
              >
                {isBn ? 'পরবর্তী' : 'Next'}
              </button>
            </div>
          )}
        </section>

        {/* Guided 4-4-4-4 Box Breathing Reset */}
        <section className="fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Wind className="w-5 h-5" style={{ color: 'var(--fm-green)' }} />
                <span>{isBn ? 'বক্স ব্রিদিং (৪-৪-৪-৪ রিচার্জ)' : 'Guided Box Breathing (4-4-4-4)'}</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'টানা পড়া বা পরীক্ষার চাপ কমাতে ১ মিনিট শান্ত শ্বাস-প্রশ্বাস' : 'Calm vagus-nerve reset between intense study blocks'}
              </p>
            </div>
            <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
              {state.entertainStats.breathingSessions ?? 0} {isBn ? 'চক্র' : 'cycles'}
            </span>
          </div>

          <div
            className="p-5 rounded-2xl border flex flex-col items-center justify-center gap-3 text-center"
            style={{ background: 'var(--fm-input)', borderColor: breathRunning ? 'var(--fm-green)' : 'var(--fm-line)' }}
          >
            <div
              className="w-24 h-24 rounded-full border-2 flex flex-col items-center justify-center transition-transform duration-1000"
              style={{
                borderColor: 'var(--fm-green)',
                background: 'rgba(126, 219, 176, 0.1)',
                transform:
                  !breathRunning
                    ? 'scale(1)'
                    : breathStepIdx === 0 || breathStepIdx === 1
                      ? 'scale(1.12)'
                      : 'scale(0.92)',
              }}
            >
              <span className="font-mono-num text-2xl font-extrabold" style={{ color: 'var(--fm-green)' }}>
                {breathRunning ? breathCountdown : '4s'}
              </span>
            </div>
            <div className="text-xs font-extrabold">
              {!breathRunning
                ? isBn ? 'শুরু করতে নিচের বাটন চাপুন' : 'Press Start for guided cadence'
                : breathStepIdx === 0
                  ? isBn ? 'ধীরে নাক দিয়ে শ্বাস নিন...' : 'Inhale slowly through nose...'
                  : breathStepIdx === 1
                    ? isBn ? 'শ্বাস ধরে রাখুন...' : 'Hold calmly...'
                    : breathStepIdx === 2
                      ? isBn ? 'ধীরে মুখ দিয়ে শ্বাস ছাড়ুন...' : 'Exhale gently...'
                      : isBn ? 'শান্ত অবস্থায় বিরতি নিন...' : 'Rest & hold empty...'}
            </div>
            <button
              type="button"
              onClick={() => {
                setBreathRunning((v) => !v);
                setBreathStepIdx(0);
                setBreathCountdown(4);
              }}
              className={breathRunning ? 'fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer' : 'fm-btn-primary px-4 py-2 text-xs cursor-pointer'}
            >
              {breathRunning ? (isBn ? 'থামান' : 'Stop Breathing') : (isBn ? 'ব্রিদিং শুরু করুন' : 'Start Breathing')}
            </button>
          </div>
        </section>

        {/* Zen Soundscape & Alafasy Lounge */}
        <section className="fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Headphones className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'জেন সাউন্ড মিক্সার ও তিলাওয়াত' : 'Zen Audio & Alafasy Lounge'}</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'চোখ বন্ধ করে মানসিক শান্তি নিন' : 'Calm focus noise and Surah playback'}
              </p>
            </div>
            {isReciting && (
              <button
                type="button"
                onClick={() => recitationPlayer.stop()}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                style={{ color: 'var(--fm-red)' }}
              >
                {isBn ? 'তিলাওয়াত বন্ধ' : 'Stop Audio'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['off', 'rain', 'brown', 'drone'] as const).map((sound) => (
              <button
                key={sound}
                type="button"
                onClick={() => onSetAmbient(sound)}
                className="py-3 rounded-xl border text-xs font-bold capitalize cursor-pointer"
                style={{
                  background: state.settings.ambientSound === sound ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: state.settings.ambientSound === sound ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: state.settings.ambientSound === sound ? 'var(--fm-accent)' : 'var(--fm-text)',
                }}
              >
                {sound}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'অ্যাম্বিয়েন্ট ভলিউম' : 'Ambient Volume'}</span>
              <span className="font-mono-num">{Math.round(state.settings.ambientVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.settings.ambientVolume}
              onChange={(e) => onSetAmbientVolume(Number(e.target.value))}
              className="w-full accent-[var(--fm-cyan)] cursor-pointer"
            />
          </div>

          <div className="pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--fm-line)' }}>
            {ALAFASY_SURAHS.slice(0, 4).map((s) => (
              <button
                key={s.surahNum}
                type="button"
                onClick={() =>
                  recitationPlayer.playUrl(
                    getAlafasyBanglaDualSurahUrl(s.surahNum),
                    `Alafasy + Bangla · ${s.nameEn}`,
                    state.settings.soundVolume,
                    () => playChime('focusStart', state.settings, true)
                  )
                }
                className="fm-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? s.nameBn : s.nameEn}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
