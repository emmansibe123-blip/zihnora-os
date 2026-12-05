import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BrainCircuit,
  CheckCircle2,
  Gamepad2,
  MoonStar,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language } from '../../types';
import { triggerCelebrateConfetti } from '../../utils/confetti';

interface LiveFocusStudioSandboxProps {
  language: Language;
}

type SandboxTab = 'focus' | 'ocr' | 'tutor' | 'stroop';
type DemoSoundMode = 'off' | 'rain' | 'brown' | 'drone';

const DEMO_RAW_MCQ = `১. 'নবান্ন' শব্দটির সঠিক সন্ধি বিচ্ছেদ কোনটি?
ক) নব + অন্ন
খ) নবান + ন
গ) নব + আন
ঘ) নবা + অন্ন
উত্তরঃ ক) নব + অন্ন
ব্যাখ্যাঃ স্বরসন্ধির নিয়ম অনুযায়ী অ + অ = আ হয়। এখানে 'নব + অন্ন' = নবান্ন।`;

const STROOP_COLORS = [
  { nameBn: 'লাল', nameEn: 'RED', hex: '#f87171' },
  { nameBn: 'নীল', nameEn: 'BLUE', hex: '#60a5fa' },
  { nameBn: 'সবুজ', nameEn: 'GREEN', hex: '#4ade80' },
  { nameBn: 'হলুদ', nameEn: 'YELLOW', hex: '#facc15' },
];

export const LiveFocusStudioSandbox: React.FC<LiveFocusStudioSandboxProps> = ({ language }) => {
  const isBn = language === 'bn';
  const [activeTab, setActiveTab] = useState<SandboxTab>('focus');

  // 1. Focus Timer & Pure Web Audio API Engine
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [salahAutoPause, setSalahAutoPause] = useState(false);
  const [soundMode, setSoundMode] = useState<DemoSoundMode>('off');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cleanupSoundRef = useRef<(() => void) | null>(null);

  const stopSynthSound = () => {
    try {
      cleanupSoundRef.current?.();
    } catch {
      // ignore
    }
    cleanupSoundRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopSynthSound();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const startSynthSound = (mode: DemoSoundMode) => {
    stopSynthSound();
    if (mode === 'off') {
      setSoundMode('off');
      return;
    }
    setSoundMode(mode);
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.14;
    masterGain.connect(ctx.destination);

    if (mode === 'drone') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 110;
      osc2.frequency.value = 164.81;
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const g2 = ctx.createGain();
      g2.gain.value = 0.25;
      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(masterGain);
      osc1.start();
      osc2.start();
      cleanupSoundRef.current = () => {
        osc1.stop();
        osc2.stop();
        masterGain.disconnect();
      };
      return;
    }

    // Procedural Rain or Brown Noise buffer
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (mode === 'brown') {
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.1;
      } else {
        data[i] = white * 0.45;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = mode === 'rain' ? 1100 : 280;
    if (mode === 'rain') filter.Q.value = 0.65;

    noise.connect(filter);
    filter.connect(masterGain);
    noise.start();
    cleanupSoundRef.current = () => {
      noise.stop();
      masterGain.disconnect();
    };
  };

  useEffect(() => {
    if (!running || salahAutoPause) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, salahAutoPause]);

  const handleToggleSalahDemo = () => {
    setSalahAutoPause((prev) => {
      const next = !prev;
      if (next && running) {
        setRunning(false);
      }
      return next;
    });
  };

  // 2. AI OCR Studio Pro Demo
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrConverted, setOcrConverted] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);

  const handleRunOcrDemo = () => {
    setOcrScanning(true);
    setOcrConverted(false);
    setSelectedOpt(null);
    window.setTimeout(() => {
      setOcrScanning(false);
      setOcrConverted(true);
    }, 1250);
  };

  // 3. AI Study Tutor Streaming Demo
  const tutorPrompts = [
    {
      label: isBn ? 'ভেক্টরের ডট ও ক্রস গুণফল' : 'Vector Dot vs Cross Product',
      reply: isBn
        ? 'ডট গুণফল (A·B = AB cosθ) একটি স্কেলার রাশি দেয়—যেমন কাজ (W = F·s)। অন্যদিকে ক্রস গুণফল (A×B = AB sinθ n̂) একটি ভেক্টর রাশি দেয়, যার দিক ডানহাতি স্ক্রু নিয়মে পাওয়া যায়—যেমন টর্ক (τ = r×F)।'
        : 'Dot Product (A·B = AB cosθ) gives a scalar like Work (W = F·s). Cross Product (A×B = AB sinθ n̂) yields a perpendicular vector following the right-hand rule, like Torque (τ = r×F).',
    },
    {
      label: isBn ? 'সন্ধি বিচ্ছেদের সহজ শর্টকাট' : 'Bangla Sandhi Quick Rule',
      reply: isBn
        ? 'শব্দের মাঝে আ-কার (া) থাকলে সাধারণত অ/আ + অ/আ ভেঙে দেখতে হয়। যেমন: নবান্ন = নব + অন্ন, বিদ্যালয় = বিদ্যা + আলয়। এ-কার (ে) থাকলে অ/আ + ই/ঈ হয় (শুভেচ্ছা = শুভ + ইচ্ছা)।'
        : 'Break long vowels into base roots: আ-কার splits as অ/আ + অ/আ (নবান্ন = নব + অন্ন), while এ-কার splits as অ/আ + ই/ঈ (শুভেচ্ছা = শুভ + ইচ্ছা).',
    },
    {
      label: isBn ? 'মাইটোসিস ধাপ মনে রাখার কৌশল' : 'Mitosis Phases Memory Trick',
      reply: isBn
        ? 'PMAT সূত্রটি মনে রাখো: Prophase (নিউক্লিওলাস বিলুপ্ত), Metaphase (ক্রোমোজোম বিষুবীয় অঞ্চলে স্থির—সবচেয়ে স্পষ্ট), Anaphase (মেরুমুখী চলন—V/L/J/I আকৃতি), Telophase (নতুন নিউক্লিয়ার মেমব্রেন)।'
        : 'Remember PMAT: Prophase (condense), Metaphase (equator alignment—best for counting), Anaphase (centromere splits, V/L/J/I shapes), Telophase (two nuclei reform).',
    },
  ];
  const [selectedPromptIdx, setSelectedPromptIdx] = useState<number>(0);
  const [typedReply, setTypedReply] = useState<string>(tutorPrompts[0].reply);

  const handlePickPrompt = (idx: number) => {
    setSelectedPromptIdx(idx);
    const full = tutorPrompts[idx].reply;
    setTypedReply('');
    let cursor = 0;
    const timer = window.setInterval(() => {
      cursor += 4;
      setTypedReply(full.slice(0, cursor));
      if (cursor >= full.length) window.clearInterval(timer);
    }, 22);
  };

  // 4. Stroop Color-Reflex 15s Mini-Game
  const [stroopActive, setStroopActive] = useState(false);
  const [stroopSec, setStroopSec] = useState(15);
  const [stroopScore, setStroopScore] = useState(0);
  const [stroopWordIdx, setStroopWordIdx] = useState(0);
  const [stroopInkIdx, setStroopInkIdx] = useState(1);

  const rollStroop = () => {
    const w = Math.floor(Math.random() * STROOP_COLORS.length);
    let ink = Math.floor(Math.random() * STROOP_COLORS.length);
    if (ink === w) ink = (ink + 1) % STROOP_COLORS.length;
    setStroopWordIdx(w);
    setStroopInkIdx(ink);
  };

  useEffect(() => {
    if (!stroopActive) return;
    const t = window.setInterval(() => {
      setStroopSec((prev) => {
        if (prev <= 1) {
          setStroopActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [stroopActive]);

  const startStroop = () => {
    setStroopScore(0);
    setStroopSec(15);
    setStroopActive(true);
    rollStroop();
  };

  const handleStroopAnswer = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!stroopActive) return;
    if (idx === stroopInkIdx) {
      setStroopScore((s) => s + 1);
      if ((stroopScore + 1) % 5 === 0) triggerCelebrateConfetti(e.currentTarget);
    } else {
      setStroopScore((s) => Math.max(0, s - 1));
    }
    rollStroop();
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const pct = Math.round(((25 * 60 - secondsLeft) / (25 * 60)) * 100);

  return (
    <section className="w-full max-w-[1160px] mx-auto fm-card p-5 sm:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'লাইভ স্যান্ডবক্স — লগইনের আগেই পরীক্ষা করে দেখো' : 'Interactive Studio Sandbox — Try Before Signing In'}
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'রিয়েল-টাইম ফোকাস সাউন্ড ইঞ্জিন, AI OCR কনভার্টার, টিউটর এবং ব্রেইন রিচার্জ গেম সরাসরি এখানে চালিয়ে দেখো।'
              : 'Test the Web Audio sound synthesizer, AI OCR converter, streaming AI Tutor, and brain reflex game live.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
          {(
            [
              { id: 'focus', icon: Volume2, label: isBn ? 'ফোকাস ও সাউন্ড' : 'Focus & Audio' },
              { id: 'ocr', icon: Sparkles, label: isBn ? 'AI OCR স্টুডিও' : 'AI OCR Studio' },
              { id: 'tutor', icon: BrainCircuit, label: isBn ? 'AI স্টাডি টিউটর' : 'AI Study Tutor' },
              { id: 'stroop', icon: Gamepad2, label: isBn ? 'ব্রেইন রিচার্জ' : 'Brain Recharge' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: active ? 'var(--fm-accent)' : 'transparent',
                  color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulation 1: Focus Timer + Web Audio API Sound Synth */}
      {activeTab === 'focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <motion.div
              animate={running && !salahAutoPause ? { scale: [1, 1.03, 1] } : { scale: 1 }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-40 h-40 rounded-full p-2 flex items-center justify-center fm-focus-ring"
              style={{ ['--pct' as string]: `${Math.max(4, pct)}%` }}
            >
              <div className="w-full h-full rounded-full fm-focus-inner flex flex-col items-center justify-center">
                <span className="font-mono-num text-3xl font-extrabold">{mm}:{ss}</span>
                <span className="text-[11px] font-semibold mt-1" style={{ color: salahAutoPause ? 'var(--fm-gold)' : 'var(--fm-cyan)' }}>
                  {salahAutoPause
                    ? isBn ? 'সালাত বিরতি' : 'Salah Pause'
                    : running
                      ? isBn ? 'ডিপ ওয়ার্ক চলছে' : 'Deep Work Live'
                      : isBn ? 'প্রস্তুত' : 'Ready'}
                </span>
              </div>
            </motion.div>

            <div className="flex items-center gap-2 mt-5">
              <button
                type="button"
                onClick={() => {
                  setSalahAutoPause(false);
                  setRunning((r) => !r);
                }}
                className="fm-btn-primary px-4 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? (isBn ? 'বিরতি' : 'Pause') : isBn ? 'শুরু করুন' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSalahAutoPause(false);
                  setSecondsLeft(25 * 60);
                }}
                className="fm-btn-secondary px-3 py-2 text-xs cursor-pointer"
                aria-label="Reset timer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'Web Audio API অ্যাম্বিয়েন্ট সাউন্ড ইঞ্জিন' : 'Live Web Audio Ambient Sound Engine'}
                </div>
                <span className="text-[11px]" style={{ color: 'var(--fm-cyan)' }}>
                  {soundMode === 'off' ? (isBn ? 'বন্ধ' : 'Off') : soundMode.toUpperCase()}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'off', label: isBn ? 'নীরব (Off)' : 'Mute', icon: VolumeX },
                    { id: 'rain', label: isBn ? 'বৃষ্টি (Rain)' : 'Rain', icon: Volume2 },
                    { id: 'brown', label: isBn ? 'ব্রাউন নয়েজ' : 'Brown Noise', icon: Volume2 },
                    { id: 'drone', label: isBn ? 'আধ্যাত্মিক ড্রোন' : 'Calm Drone', icon: Volume2 },
                  ] as const
                ).map((snd) => {
                  const active = soundMode === snd.id;
                  const SIcon = snd.icon;
                  return (
                    <button
                      key={snd.id}
                      type="button"
                      onClick={() => startSynthSound(snd.id)}
                      className="px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: active ? 'var(--fm-accent)' : 'var(--fm-text)',
                      }}
                    >
                      <SIcon className="w-3.5 h-3.5" />
                      <span>{snd.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-2xl border flex items-center justify-between gap-3" style={{ background: 'var(--fm-input)', borderColor: salahAutoPause ? 'var(--fm-gold)' : 'var(--fm-line)' }}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl" style={{ background: 'var(--fm-surface)', color: 'var(--fm-gold)' }}>
                  <MoonStar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">{isBn ? 'সালাত অটো-পজ (Salah Auto-Pause Demo)' : 'Salah Auto-Pause Simulation'}</div>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'আজানের সময় হলে টাইমার নিজে থেকেই থেমে রিমাইন্ডার দেয়।' : 'Automatically pauses deep work at prayer time and saves progress.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleSalahDemo}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer whitespace-nowrap"
                style={{
                  background: salahAutoPause ? 'var(--fm-gold)' : 'var(--fm-surface)',
                  color: salahAutoPause ? '#080d18' : 'var(--fm-gold)',
                  borderColor: 'var(--fm-gold)',
                }}
              >
                {salahAutoPause ? (isBn ? 'পুনরায় শুরু' : 'Resume') : (isBn ? 'আজান ডেমো' : 'Trigger Salah')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulation 2: AI OCR Auto-Converter Studio Pro Demo */}
      {activeTab === 'ocr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 p-4 rounded-2xl border space-y-3 relative overflow-hidden" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            {ocrScanning && (
              <div
                className="fm-scan-beam absolute inset-x-0 top-0 h-16 pointer-events-none"
                style={{
                  background: 'linear-gradient(180deg, transparent, rgba(130, 228, 237, 0.35), transparent)',
                  borderBottom: '2px solid var(--fm-cyan)',
                }}
              />
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এলোমেলো বাংলা প্রশ্ন (Raw Input)' : 'Raw Bangla Question Input'}
              </span>
              <button
                type="button"
                onClick={handleRunOcrDemo}
                disabled={ocrScanning}
                className="fm-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{ocrScanning ? (isBn ? 'স্ক্যান হচ্ছে...' : 'Scanning...') : isBn ? '✨ অটো-কনভার্ট প্রিভিউ' : '✨ Auto-Convert Preview'}</span>
              </button>
            </div>
            <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed p-3 rounded-xl border" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}>
              {DEMO_RAW_MCQ}
            </pre>
          </div>

          <div className="lg:col-span-6 p-4 rounded-2xl border flex flex-col justify-center" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            {!ocrConverted ? (
              <div className="text-center py-8 space-y-2" style={{ color: 'var(--fm-muted)' }}>
                <Sparkles className="w-7 h-7 mx-auto" style={{ color: 'var(--fm-gold)' }} />
                <div className="text-xs font-bold">
                  {isBn ? '"✨ অটো-কনভার্ট প্রিভিউ" বাটনে ক্লিক করে ইন্টারেক্টিভ MCQ তৈরি দেখো!' : 'Click "Auto-Convert Preview" to see instant interactive MCQ formatting.'}
                </div>
              </div>
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? '১. \'নবান্ন\' শব্দটির সঠিক সন্ধি বিচ্ছেদ কোনটি?' : '1. Correct Sandhi split for নবান্ন?'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {['নব + অন্ন', 'নবান + ন', 'নব + আন', 'নবা + অন্ন'].map((opt, idx) => {
                    const picked = selectedOpt === idx;
                    const isRight = idx === 0;
                    const showResult = selectedOpt !== null;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={(e) => {
                          setSelectedOpt(idx);
                          if (idx === 0) triggerCelebrateConfetti(e.currentTarget);
                        }}
                        className="p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-all"
                        style={{
                          background: showResult && isRight
                            ? 'rgba(126, 219, 176, 0.16)'
                            : showResult && picked
                              ? 'rgba(255, 146, 155, 0.16)'
                              : 'var(--fm-surface)',
                          borderColor: showResult && isRight
                            ? 'var(--fm-green)'
                            : showResult && picked
                              ? 'var(--fm-red)'
                              : 'var(--fm-line)',
                        }}
                      >
                        <span className="mr-1.5 opacity-70">{['ক)', 'খ)', 'গ)', 'ঘ)'][idx]}</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedOpt !== null && (
                  <div className="p-3 rounded-xl border text-xs flex items-start gap-2" style={{ background: 'rgba(126, 219, 176, 0.1)', borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}>
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {isBn
                        ? "ব্যাখ্যা: স্বরসন্ধির নিয়ম অনুযায়ী অ + অ = আ হয়। এখানে 'নব + অন্ন' = নবান্ন।"
                        : "Explanation: অ + অ = আ rule forms নবান্ন from নব + অন্ন."}
                    </span>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      )}

      {/* Simulation 3: ZIHNORA AI Study Tutor Streaming Chat */}
      {activeTab === 'tutor' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {tutorPrompts.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handlePickPrompt(idx)}
                className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all"
                style={{
                  background: selectedPromptIdx === idx ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: selectedPromptIdx === idx ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: selectedPromptIdx === idx ? 'var(--fm-accent)' : 'var(--fm-text)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="p-5 rounded-2xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
              <BrainCircuit className="w-4 h-4" />
              <span>ZIHNORA AI Study Tutor</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed min-h-[56px]" style={{ color: 'var(--fm-text)' }}>
              {typedReply}
              <span className="inline-block w-1.5 h-4 ml-1 align-middle animate-pulse" style={{ background: 'var(--fm-cyan)' }} />
            </p>
          </div>
        </div>
      )}

      {/* Simulation 4: Brain Recharge (Stroop Color-Reflex Mini-Game) */}
      {activeTab === 'stroop' && (
        <div className="p-5 rounded-2xl border flex flex-col items-center text-center space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center justify-between w-full max-w-md text-xs font-bold">
            <span style={{ color: 'var(--fm-cyan)' }}>
              {isBn ? 'লেখা নয় — আসল রঙটি বেছে নাও!' : 'Pick the INK COLOR, not the word!'}
            </span>
            <span className="font-mono-num" style={{ color: 'var(--fm-gold)' }}>
              ⏱ {stroopSec}s · {isBn ? 'স্কোর' : 'Score'}: {stroopScore}
            </span>
          </div>

          {!stroopActive ? (
            <div className="py-4 space-y-3">
              <div className="text-sm font-bold">
                {stroopSec === 0
                  ? isBn
                    ? `সময় শেষ! তোমার স্কোর: ${stroopScore}`
                    : `Time up! Your Score: ${stroopScore}`
                  : isBn
                    ? '১৫ সেকেন্ডে মন সতেজ করো (Stroop Reflex)'
                    : '15-Second Brain Refresh Challenge'}
              </div>
              <button
                type="button"
                onClick={startStroop}
                className="fm-btn-primary px-5 py-2.5 text-xs font-extrabold cursor-pointer"
              >
                {stroopSec === 0 ? (isBn ? 'আবার খেলো' : 'Play Again') : isBn ? 'গেম শুরু করো' : 'Start 15s Challenge'}
              </button>
            </div>
          ) : (
            <div className="space-y-4 w-full max-w-md">
              <div
                className="font-display text-4xl font-extrabold py-4 rounded-xl border"
                style={{
                  background: 'var(--fm-surface)',
                  borderColor: 'var(--fm-line)',
                  color: STROOP_COLORS[stroopInkIdx].hex,
                }}
              >
                {isBn ? STROOP_COLORS[stroopWordIdx].nameBn : STROOP_COLORS[stroopWordIdx].nameEn}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STROOP_COLORS.map((c, idx) => (
                  <button
                    key={c.nameEn}
                    type="button"
                    onClick={(e) => handleStroopAnswer(idx, e)}
                    className="fm-btn-secondary py-2.5 px-3 text-xs font-extrabold cursor-pointer"
                  >
                    {isBn ? c.nameBn : c.nameEn}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
