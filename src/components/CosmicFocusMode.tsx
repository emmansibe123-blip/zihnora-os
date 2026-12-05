import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw, Sparkles, Sun, Timer, ArrowLeft } from 'lucide-react';
import type { FocusModeType, Settings, FocusmateState } from '../types';
import { FOCUS_PRESETS } from '../utils/storage';

interface CosmicFocusModeProps {
  state: FocusmateState;
  subject: string;
  task: string;
  focusMinutes: number;
  focusMode: FocusModeType;
  strictMode: boolean;
  onStartSession: (opts: {
    subject: string;
    task: string;
    focusMinutes: number;
    mode: FocusModeType;
    strictScheduleMode: boolean;
  }) => void;
  onExitCosmic: () => void;
  isBn: boolean;
}

export const CosmicFocusMode: React.FC<CosmicFocusModeProps> = ({
  state,
  subject,
  task,
  focusMinutes,
  focusMode,
  strictMode,
  onStartSession,
  onExitCosmic,
  isBn,
}) => {
  const [selectedMins, setSelectedMins] = useState(focusMinutes);
  const [activeRunning, setActiveRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(focusMinutes * 60);

  useEffect(() => {
    setSecondsLeft(selectedMins * 60);
  }, [selectedMins]);

  useEffect(() => {
    if (!activeRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setActiveRunning(false);
          onStartSession({
            subject,
            task,
            focusMinutes: selectedMins,
            mode: focusMode,
            strictScheduleMode: strictMode,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeRunning, selectedMins, subject, task, focusMode, strictMode, onStartSession]);

  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');
  const totalSecs = selectedMins * 60;
  const progressPct = ((totalSecs - secondsLeft) / totalSecs) * 100;

  return (
    <div
      className="relative min-h-[82vh] rounded-3xl overflow-hidden flex flex-col items-center justify-between p-6 sm:p-10 select-none"
      style={{
        background: 'linear-gradient(135deg, #060814 0%, #0D122B 55%, #050711 100%)',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75)',
        border: '1px solid rgba(131, 169, 255, 0.22)',
      }}
    >
      {/* Background Starfield & Nebula Animation */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Nebula Cloud Glow */}
        <div
          className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full blur-[110px] opacity-35"
          style={{ background: 'radial-gradient(circle, #5b21b6 0%, #3b82f6 50%, transparent 75%)' }}
        />
        <div
          className="absolute -bottom-32 -right-32 w-[580px] h-[580px] rounded-full blur-[130px] opacity-30"
          style={{ background: 'radial-gradient(circle, #0d9488 0%, #1e1b4b 60%, transparent 80%)' }}
        />

        {/* Twinkling Stars */}
        <div className="absolute inset-0 opacity-70">
          {[...Array(36)].map((_, i) => {
            const top = `${(i * 17) % 95}%`;
            const left = `${(i * 29) % 95}%`;
            const size = (i % 3) + 1.5;
            const duration = 2 + (i % 4);
            return (
              <div
                key={i}
                className="absolute rounded-full bg-white animate-pulse"
                style={{
                  top,
                  left,
                  width: size,
                  height: size,
                  boxShadow: '0 0 8px rgba(255,255,255,0.8)',
                  animationDuration: `${duration}s`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Top Bar: Mode Switcher & Title */}
      <div className="relative z-20 w-full max-w-5xl flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExitCosmic}
          className="px-4 py-2 rounded-2xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all hover:bg-white/10"
          style={{
            background: 'rgba(255, 255, 255, 0.08)',
            borderColor: 'rgba(255, 255, 255, 0.18)',
            color: '#f4f7fc',
            backdropFilter: 'blur(16px)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isBn ? 'ক্লাসিক মোডে ফিরুন' : 'Back to Classic Mode'}</span>
        </button>

        <div className="text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: '#82e4ed' }}>
            {isBn ? 'কসমিক ও সোলার সিস্টেম ফোকাস' : 'Cosmic Solar System Focus'}
          </div>
          <div className="text-xs text-slate-300 truncate max-w-xs sm:max-w-md">
            {subject} {task ? `· ${task}` : ''}
          </div>
        </div>

        <div
          className="px-3 py-1.5 rounded-xl border text-xs font-mono-num font-bold"
          style={{
            background: 'rgba(130, 228, 237, 0.1)',
            borderColor: 'rgba(130, 228, 237, 0.3)',
            color: '#82e4ed',
          }}
        >
          {isBn ? 'মহাজাগতিক মোড' : 'Cosmic Active'}
        </div>
      </div>

      {/* Centerpiece: Solar System & Orbiting Planets Timer */}
      <div className="relative z-10 my-auto py-8 flex items-center justify-center">
        <div className="relative w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] flex items-center justify-center">
          {/* Orbit Track 1 (Inner) */}
          <div className="absolute w-[200px] h-[200px] sm:w-[260px] sm:h-[260px] rounded-full border border-dashed border-cyan-400/25 pointer-events-none" />
          {/* Orbit Track 2 (Middle) */}
          <div className="absolute w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] rounded-full border border-cyan-300/15 pointer-events-none" />
          {/* Orbit Track 3 (Outer) */}
          <div className="absolute w-[340px] h-[340px] sm:w-[430px] sm:h-[430px] rounded-full border border-indigo-300/15 pointer-events-none" />

          {/* Orbiting Planet 1 (Inner - Mercury / Blue Sphere) */}
          <div
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              activeRunning ? '' : 'paused'
            }`}
            style={{
              animation: 'fmLogoOrbit 14s linear infinite',
            }}
          >
            <div className="absolute -top-3 w-5 h-5 rounded-full bg-cyan-300 shadow-[0_0_14px_#38bdf8]" />
          </div>

          {/* Orbiting Planet 2 (Middle - Ringed Saturn / Gold Sphere) */}
          <div
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              activeRunning ? '' : 'paused'
            }`}
            style={{
              animation: 'fmLogoOrbit 22s linear infinite reverse',
            }}
          >
            <div className="absolute -bottom-4 w-7 h-7 rounded-full bg-amber-200 shadow-[0_0_18px_#f59e0b] flex items-center justify-center">
              <div className="absolute w-10 h-2.5 rounded-full border border-amber-300/60 rotate-45" />
            </div>
          </div>

          {/* Orbiting Planet 3 (Outer - Purple Gem) */}
          <div
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              activeRunning ? '' : 'paused'
            }`}
            style={{
              animation: 'fmLogoOrbit 34s linear infinite',
            }}
          >
            <div className="absolute -left-4 w-6 h-6 rounded-full bg-purple-400 shadow-[0_0_16px_#c084fc]" />
          </div>

          {/* Central Glowing Sun & Timer */}
          <div
            className="relative z-20 w-48 h-48 sm:w-60 sm:h-60 rounded-full flex flex-col items-center justify-center p-4 text-center select-none"
            style={{
              background: 'radial-gradient(circle, #fde047 0%, #f59e0b 50%, #b45309 85%, rgba(180,83,9,0.4) 100%)',
              boxShadow: '0 0 75px rgba(245, 158, 11, 0.65), inset 0 0 35px rgba(255, 255, 255, 0.6)',
              animation: activeRunning ? 'fmLogoBreath 4s ease-in-out infinite' : 'none',
            }}
          >
            {/* Frosted Glass Ring inside Sun */}
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center p-3"
              style={{
                background: 'rgba(10, 15, 30, 0.72)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                boxShadow: 'inset 0 2px 6px rgba(255, 255, 255, 0.2)',
              }}
            >
              <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
                {isBn ? 'সোলার ফোকাস' : 'Solar Timer'}
              </div>
              <div className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-tight text-white my-1 drop-shadow-[0_0_12px_rgba(255,255,255,0.7)]">
                {minsStr}:{secsStr}
              </div>
              <div className="text-[10px] font-semibold text-cyan-300">
                {Math.round(progressPct)}% {isBn ? 'সম্পন্ন' : 'Complete'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls & Presets (Glassmorphic Pills) */}
      <div className="relative z-20 w-full max-w-xl space-y-4 text-center">
        {/* Presets */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {FOCUS_PRESETS.map((mins) => {
            const active = selectedMins === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => setSelectedMins(mins)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-mono-num font-bold border cursor-pointer transition-all"
                style={{
                  background: active ? 'rgba(130, 228, 237, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  borderColor: active ? '#82e4ed' : 'rgba(255, 255, 255, 0.16)',
                  color: active ? '#82e4ed' : '#f4f7fc',
                  backdropFilter: 'blur(12px)',
                }}
              >
                {mins}m
              </button>
            );
          })}
        </div>

        {/* Action Pills */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setActiveRunning((v) => !v)}
            className="px-6 py-3 rounded-2xl text-sm font-extrabold flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-xl"
            style={{
              background: activeRunning
                ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                : 'linear-gradient(135deg, #38bdf8, #2563eb)',
              color: '#ffffff',
              boxShadow: activeRunning ? '0 0 25px rgba(245,158,11,0.5)' : '0 0 25px rgba(56,189,248,0.5)',
            }}
          >
            {activeRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>
              {activeRunning
                ? isBn ? 'টাইমার থামুন' : 'Pause Orbit'
                : isBn ? 'মহাজাগতিক ফোকাস শুরু' : 'Launch Orbit Timer'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveRunning(false);
              setSecondsLeft(selectedMins * 60);
            }}
            className="px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all hover:bg-white/10"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.18)',
              color: '#f4f7fc',
              backdropFilter: 'blur(12px)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isBn ? 'রিসেট' : 'Reset'}</span>
          </button>
        </div>

        <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3 h-3 text-amber-300" />
          <span>
            {isBn
              ? 'নির্ধারিত সময়ে পৌঁছালে সেশন স্বয়ংক্রিয়ভাবে জমার খাতায় যোগ হবে।'
              : 'Timer will automatically record your completed session upon completion.'}
          </span>
        </div>
      </div>
    </div>
  );
};
