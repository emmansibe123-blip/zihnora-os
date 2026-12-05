import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Flame,
  Lock,
  MoonStar,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Users,
  Video,
  Volume2,
} from 'lucide-react';
import type {
  AmbientSoundType,
  FocusModeType,
  FocusmateState,
  ScholarLeaderboardEntry,
  Settings,
  StrictScheduleSlot,
} from '../types';
import {
  DEFAULT_SUBJECTS,
  FOCUS_PRESETS,
  canFreezeYesterday,
  getMonthlyFreezeStatus,
  resolveBreakMinutes,
} from '../utils/storage';
import { ALAFASY_SURAHS } from '../data/iqChallenges';
import { getActivePrayerWindow } from '../utils/salah';
import { CosmicFocusMode } from './CosmicFocusMode';

interface FocusRoomProps {
  state: FocusmateState;
  livePeers?: ScholarLeaderboardEntry[];
  onUseStreakFreeze?: () => void;
  onStartSession: (opts: {
    subject: string;
    task: string;
    focusMinutes: number;
    mode: FocusModeType;
    strictScheduleMode: boolean;
  }) => void;
  onAddCustomSubject: (name: string) => void;
  onSetAmbient: (type: AmbientSoundType) => void;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onAddSchedule: (slot: Omit<StrictScheduleSlot, 'id'>) => void;
  onToggleSchedule: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onSelectSurah: (surahNum: number) => void;
  onLogManualStudy?: (minutes: number, subject: string, label: string) => void;
}

export const FocusRoom: React.FC<FocusRoomProps> = ({
  state,
  livePeers = [],
  onUseStreakFreeze,
  onStartSession,
  onAddCustomSubject,
  onSetAmbient,
  onUpdateSettings,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onSelectSurah,
  onLogManualStudy,
}) => {
  const isBn = state.settings.language === 'bn';
  const allSubjects = useMemo(
    () => [...DEFAULT_SUBJECTS, ...state.customSubjects],
    [state.customSubjects]
  );

  const [subject, setSubject] = useState(allSubjects[0] ?? 'Physics');
  const [task, setTask] = useState('');
  const [focusMinutesInput, setFocusMinutesInput] = useState<string>(
    String(state.settings.defaultFocusMinutes || 35)
  );
  const [focusMode, setFocusMode] = useState<FocusModeType>(state.settings.defaultFocusMode || 'pomodoro');
  const [strictMode, setStrictMode] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [cosmicModeActive, setCosmicModeActive] = useState(false);

  // Stopwatch state
  const [swRunning, setSwRunning] = useState(false);
  const [swElapsedSec, setSwElapsedSec] = useState(0);
  const [swLaps, setSwLaps] = useState<number[]>([]);
  const [swSavedToast, setSwSavedToast] = useState<string | null>(null);

  // Schedule form state
  const [schedTitle, setSchedTitle] = useState('');
  const [schedSubject, setSchedSubject] = useState(allSubjects[0] ?? 'Physics');
  const [schedStart, setSchedStart] = useState('20:00');
  const [schedEnd, setSchedEnd] = useState('21:30');
  const [schedDurationInput, setSchedDurationInput] = useState('45');

  const parsedSchedDuration = useMemo(() => {
    const num = Number(schedDurationInput);
    if (!Number.isFinite(num) || num <= 0) return 45;
    return Math.max(5, Math.min(720, Math.round(num)));
  }, [schedDurationInput]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const id = window.setInterval(() => setSwElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [swRunning]);

  const formatStopwatch = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSaveStopwatch = () => {
    const mins = Math.max(1, Math.round(swElapsedSec / 60));
    if (swElapsedSec < 30 || !onLogManualStudy) return;
    onLogManualStudy(mins, subject, task.trim() || (isBn ? 'স্টপওয়াচ স্টাডি' : 'Stopwatch Study'));
    setSwRunning(false);
    setSwElapsedSec(0);
    setSwLaps([]);
    setSwSavedToast(
      isBn ? `${mins} মিনিট আজকের পড়ায় যুক্ত হয়েছে!` : `Saved ${mins}m to today's study log!`
    );
    window.setTimeout(() => setSwSavedToast(null), 3200);
  };

  const parsedMinutes = useMemo(() => {
    const num = Number(focusMinutesInput);
    if (!Number.isFinite(num)) return 35;
    return Math.max(5, Math.min(720, Math.round(num)));
  }, [focusMinutesInput]);

  const breakMinutes = resolveBreakMinutes(parsedMinutes, state.settings, focusMode);

  const nowHHMM = useMemo(() => {
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }, [now]);

  const activeWindowSchedule = useMemo(() => {
    return state.schedules.find(
      (s) => s.enabled && s.startTime <= nowHHMM && nowHHMM <= s.endTime
    );
  }, [nowHHMM, state.schedules]);

  const activePrayer = useMemo(
    () => getActivePrayerWindow(now, state.salahSettings),
    [now, state.salahSettings]
  );

  const handleAddSubj = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSubject.trim();
    if (!cleaned) return;
    onAddCustomSubject(cleaned);
    setSubject(cleaned);
    setNewSubject('');
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim()) return;
    onAddSchedule({
      title: schedTitle.trim(),
      subject: schedSubject,
      startTime: schedStart,
      endTime: schedEnd,
      durationMinutes: parsedSchedDuration,
      strictAntiSwitch: true,
      autoFullscreen: true,
      enabled: true,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    });
    setSchedTitle('');
  };

  const focusConsistency = useMemo(() => {
    const recent = state.history.slice(0, 20);
    if (recent.length === 0) return { score: 100, cleanCount: 0, totalLeaves: 0 };
    const totalLeaves = recent.reduce((acc, h) => acc + (h.tabLeaveCount ?? 0), 0);
    const cleanCount = recent.filter((h) => (h.tabLeaveCount ?? 0) === 0).length;
    const penalty = Math.min(80, totalLeaves * 4);
    return { score: Math.max(20, 100 - penalty), cleanCount, totalLeaves };
  }, [state.history]);

  const livePeersActive = useMemo(() => {
    const cutoff = Date.now() - 5 * 60 * 1000;
    return livePeers.filter(
      (p) => p.isStudyingNow && (p.studyHeartbeatAt || 0) >= cutoff
    );
  }, [livePeers]);

  const freezeStatus = useMemo(
    () => getMonthlyFreezeStatus(state.streakFreezeDates ?? []),
    [state.streakFreezeDates]
  );

  const freezeCheck = useMemo(
    () => canFreezeYesterday(state.days, state.streakFreezeDates ?? []),
    [state.days, state.streakFreezeDates]
  );

  return (
    <div className="space-y-6">
      {/* Top Banner with Cosmic / Classic Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
            <Sun className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'ফোকাস ও সৌরজগৎ স্টুডিও' : 'Focus & Solar System Studio'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'কসমিক স্পেস মোড অথবা ক্লাসিক মোড বেছে নিন' : 'Switch between immersive cosmic space or classic workspace'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCosmicModeActive((v) => !v)}
          className="px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all shadow-md"
          style={{
            background: cosmicModeActive
              ? 'linear-gradient(135deg, #38bdf8, #2563eb)'
              : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#ffffff',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {cosmicModeActive
              ? isBn ? 'ক্লাসিক মোড (Classic Mode)' : 'Switch to Classic Mode'
              : isBn ? 'কসমিক মোড (Cosmic Mode ✨)' : 'Switch to Cosmic Mode ✨'}
          </span>
        </button>
      </div>

      {cosmicModeActive ? (
        <CosmicFocusMode
          state={state}
          subject={subject}
          task={task}
          focusMinutes={parsedMinutes}
          focusMode={focusMode}
          strictMode={strictMode}
          onStartSession={onStartSession}
          onExitCosmic={() => setCosmicModeActive(false)}
          isBn={isBn}
        />
      ) : (
        <>
      {/* Live Study Presence + Monthly Streak Freeze Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: livePeersActive.length > 0 ? 'rgba(126, 219, 176, 0.14)' : 'var(--fm-accent-soft)',
                color: livePeersActive.length > 0 ? 'var(--fm-green)' : 'var(--fm-cyan)',
              }}
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-text)' }}>
                {livePeersActive.length > 0 && (
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--fm-green)' }} />
                )}
                <span>
                  {isBn
                    ? `এখন ${livePeersActive.length} জন স্কলার লাইভ পড়ছে`
                    : `${livePeersActive.length} scholar${livePeersActive.length === 1 ? '' : 's'} studying live right now`}
                </span>
              </div>
              <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {livePeersActive.length > 0
                  ? livePeersActive
                      .slice(0, 3)
                      .map((p) => `${p.displayName}${p.studySubject ? ` (${p.studySubject})` : ''}`)
                      .join(' · ')
                  : isBn
                    ? 'আপনি ফোকাস শুরু করলেই আপনার ব্যাচ আপনাকে লাইভ দেখতে পাবে'
                    : 'Start a focus block to appear live to peers in your batch'}
              </div>
            </div>
          </div>
        </div>

        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-cyan)' }}
            >
              <Snowflake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
                {isBn
                  ? `মাসিক স্ট্রিক ফ্রিজ · ${freezeStatus.remaining}/${freezeStatus.limit} বাকি`
                  : `Monthly Streak Freeze · ${freezeStatus.remaining}/${freezeStatus.limit} left`}
              </div>
              <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {freezeCheck.eligible
                  ? isBn
                    ? 'গতকাল মিস হয়েছে — ফ্রিজ ব্যবহার করে স্ট্রিক বাঁচাতে পারেন'
                    : 'Yesterday missed — freeze now to keep your streak alive'
                  : isBn
                    ? 'মাসে সর্বোচ্চ ২ দিন জরুরি বিরতিতে স্ট্রিক সুরক্ষিত থাকে'
                    : 'Protects your streak continuity up to 2 missed days per month'}
              </div>
            </div>
          </div>
          {freezeCheck.eligible && onUseStreakFreeze && (
            <button
              type="button"
              onClick={onUseStreakFreeze}
              className="fm-btn-primary px-3 py-2 text-xs shrink-0 whitespace-nowrap cursor-pointer"
            >
              {isBn ? 'ফ্রিজ চালু' : 'Use Freeze'}
            </button>
          )}
        </div>
      </div>
      {/* Active Prayer Window Guard Banner */}
      {activePrayer && (
        <div
          className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4"
          style={{
            background: 'rgba(126, 219, 176, 0.1)',
            borderColor: 'var(--fm-green)',
          }}
        >
          <div className="flex items-center gap-3">
            <MoonStar className="w-5 h-5 shrink-0" style={{ color: 'var(--fm-green)' }} />
            <div>
              <div className="text-sm font-extrabold">
                {isBn
                  ? `এখন ${activePrayer.nameBn} ওয়াক্ত চলছে (${activePrayer.startsFormatted})`
                  : `${activePrayer.name} Salah Window Active (${activePrayer.startsFormatted})`}
              </div>
              <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'অটো প্রেয়ার পজ চালু আছে — আগে সালাত আদায় করে নিয়ে পড়া শুরু করার পরামর্শ দেওয়া হচ্ছে।'
                  : 'Auto Prayer Pause is active — consider praying first before locking into a focus session.'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Schedule Window Alert */}
      {activeWindowSchedule && (
        <div
          className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4"
          style={{
            background: 'var(--fm-accent-soft)',
            borderColor: 'var(--fm-accent)',
          }}
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 shrink-0" style={{ color: 'var(--fm-gold)' }} />
            <div>
              <div className="text-sm font-extrabold">
                {isBn
                  ? `নির্ধারিত স্ট্রিক্ট শিডিউল চলছে: ${activeWindowSchedule.title}`
                  : `Scheduled Strict Block Active: ${activeWindowSchedule.title}`}
              </div>
              <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {activeWindowSchedule.startTime} – {activeWindowSchedule.endTime} · {activeWindowSchedule.subject} ({activeWindowSchedule.durationMinutes}m)
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onStartSession({
                subject: activeWindowSchedule.subject,
                task: activeWindowSchedule.title,
                focusMinutes: activeWindowSchedule.durationMinutes,
                mode: focusMode,
                strictScheduleMode: true,
              })
            }
            className="fm-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isBn ? 'এখনই লক-ইন করুন' : 'Lock Into Schedule Now'}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Main Session Launcher */}
        <section className="xl:col-span-7 fm-card p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                {isBn ? 'ফোকাস সেশন ও লক সেটআপ' : 'Focus Session & Lock'}
              </h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? `কনসিস্টেন্সি স্কোর: ${focusConsistency.score}% · ৫–৭২০ মি.`
                  : `Consistency Score: ${focusConsistency.score}% · Duration 5–720m`}
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-3xl font-extrabold" style={{ color: 'var(--fm-accent)' }}>
                {parsedMinutes}m
              </div>
              <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {focusMode === 'deep-work'
                  ? isBn ? 'ডিপ ওয়ার্ক · বিরতি নেই' : 'Deep Work · Zero Break'
                  : focusMode === 'online-class'
                    ? isBn ? 'অনলাইন ক্লাস · অ্যালার্মমুক্ত' : 'Online Class · Tab-Free'
                    : isBn ? `ব্রেক: ${breakMinutes} মি.` : `Break: ${breakMinutes}m`}
              </div>
            </div>
          </div>

          {/* Mode Selector: Pomodoro vs Deep Work vs Online Class */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setFocusMode('pomodoro')}
              className="p-3 rounded-xl border text-left cursor-pointer transition-all"
              style={{
                background: focusMode === 'pomodoro' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                borderColor: focusMode === 'pomodoro' ? 'var(--fm-accent)' : 'var(--fm-line)',
              }}
            >
              <div className="text-xs font-extrabold">
                {isBn ? 'পোমোডোরো (ব্রেকসহ)' : 'Pomodoro (With Break)'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সেশন শেষে স্মার্ট বিরতি' : 'Focus block + scheduled break'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFocusMode('deep-work')}
              className="p-3 rounded-xl border text-left cursor-pointer transition-all"
              style={{
                background: focusMode === 'deep-work' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                borderColor: focusMode === 'deep-work' ? 'var(--fm-accent)' : 'var(--fm-line)',
              }}
            >
              <div className="text-xs font-extrabold flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'ডিপ ওয়ার্ক (টানা)' : 'Deep Work (No Break)'}</span>
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'বিরতি ছাড়া দীর্ঘ অধ্যয়ন' : 'Continuous study block'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFocusMode('online-class')}
              className="p-3 rounded-xl border text-left cursor-pointer transition-all"
              style={{
                background: focusMode === 'online-class' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                borderColor: focusMode === 'online-class' ? 'var(--fm-accent)' : 'var(--fm-line)',
              }}
            >
              <div className="text-xs font-extrabold flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" style={{ color: 'var(--fm-green)' }} />
                <span>{isBn ? 'অনলাইন ক্লাস' : 'Online Class'}</span>
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ট্যাব বদলালে অ্যালার্ম নেই' : 'Tab switching allowed freely'}
              </div>
            </button>
          </div>

          {/* Presets, Direct Numeric Input (5..720) & Slider */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_PRESETS.map((mins) => {
                  const active = parsedMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setFocusMinutesInput(String(mins))}
                      className="px-2.5 py-1.5 rounded-lg font-mono-num text-xs font-bold border cursor-pointer transition-all"
                      style={{
                        background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                        color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      }}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কাস্টম (৫–৭২০ মি.):' : 'Custom (5–720m):'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={720}
                  value={focusMinutesInput}
                  onChange={(e) => setFocusMinutesInput(e.target.value)}
                  onBlur={() => setFocusMinutesInput(String(parsedMinutes))}
                  className="fm-input w-20 px-2.5 py-1.5 text-sm font-mono-num text-center"
                />
              </div>
            </div>

            <input
              type="range"
              min={5}
              max={720}
              step={5}
              value={parsedMinutes}
              onChange={(e) => setFocusMinutesInput(e.target.value)}
              className="w-full accent-[var(--fm-accent)] cursor-pointer"
            />
          </div>

          {/* Custom Break Configuration */}
          {focusMode === 'pomodoro' && (
            <div
              className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              <div>
                <div className="text-xs font-bold">
                  {isBn ? 'ব্রেক দৈর্ঘ্য নিয়ন্ত্রণ' : 'Break Length Configuration'}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                  {state.settings.breakMode === 'auto'
                    ? isBn
                      ? `স্মার্ট অটো ব্রেক (${breakMinutes} মিনিট)`
                      : `Smart Auto Break (${breakMinutes}m based on focus duration)`
                    : isBn
                      ? `কাস্টম ব্রেক: ${state.settings.customBreakMinutes} মিনিট`
                      : `Custom Break: ${state.settings.customBreakMinutes}m`}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      breakMode: state.settings.breakMode === 'auto' ? 'custom' : 'auto',
                    })
                  }
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    background:
                      state.settings.breakMode === 'custom'
                        ? 'var(--fm-accent-soft)'
                        : 'var(--fm-surface)',
                    borderColor: 'var(--fm-line)',
                    color: 'var(--fm-cyan)',
                  }}
                >
                  {state.settings.breakMode === 'auto'
                    ? isBn ? 'অটো (Smart)' : 'Auto'
                    : isBn ? 'কাস্টম' : 'Custom'}
                </button>
                {state.settings.breakMode === 'custom' && (
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={state.settings.customBreakMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        customBreakMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 5)),
                      })
                    }
                    className="fm-input w-16 px-2 py-1 text-xs font-mono-num text-center"
                  />
                )}
              </div>
            </div>
          )}

          {/* Subject & Task */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'বিষয় নির্বাচন' : 'Subject'}
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="fm-input w-full px-3.5 py-2.5 text-sm"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কাজের বিবরণ (ঐচ্ছিক)' : 'Specific Chapter / Target'}
              </label>
              <input
                type="text"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder={isBn ? 'যেমন: ভেক্টর অধ্যায় অনুশীলন' : 'e.g., Calculus integration set'}
                className="fm-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <form onSubmit={handleAddSubj} className="flex gap-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder={isBn ? 'নতুন বিষয় যোগ করুন...' : 'Add custom subject...'}
              className="fm-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="fm-btn-secondary px-3 py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'যোগ' : 'Add'}</span>
            </button>
          </form>

          {/* Strict Anti-Tab-Switch Lock Toggle (or Online Class Freedom Notice) */}
          {focusMode === 'online-class' ? (
            <div
              className="p-4 rounded-xl border flex items-center gap-3"
              style={{ background: 'rgba(126, 219, 176, 0.08)', borderColor: 'var(--fm-green)' }}
            >
              <Video className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-green)' }} />
              <div className="text-xs">
                <div className="font-bold" style={{ color: 'var(--fm-green)' }}>
                  {isBn ? 'অনলাইন ক্লাস মোড: ট্যাব ও স্ক্রিন অবাধ' : 'Online Class Mode: Tab & App Switching Unrestricted'}
                </div>
                <div style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'YouTube, Zoom বা রেকর্ডেড ক্লাস দেখতে অন্য ট্যাবে গেলে কোনো অ্যালার্ম বাজবে না বা পেনাল্টি লগ হবে না; সময় ঠিকই হিসাব থাকবে।'
                    : 'Switch freely between live classes, PDFs, or Zoom without alarms, fullscreen locks, or breach logs.'}
                </div>
              </div>
            </div>
          ) : (
            <div
              className="p-4 rounded-xl border space-y-2"
              style={{
                background: strictMode ? 'rgba(232, 201, 138, 0.07)' : 'var(--fm-input)',
                borderColor: strictMode ? 'var(--fm-gold)' : 'var(--fm-line)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-gold)' }} />
                  <div>
                    <div className="text-sm font-bold">
                      {isBn
                        ? 'স্ট্রিক্ট ফোকাস ও অ্যান্টি-ট্যাব-সুইচ লক'
                        : 'Strict Anti-Tab-Switch & Challenge Exit Lock'}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                      {strictMode
                        ? isBn
                          ? 'স্ট্রিক্ট লক চালু: ট্যাব বদলালে সময় ও সংখ্যা গণনা হবে এবং অ্যালার্ম বাজবে; সময়ের আগে বের হতে Math/English/IQ গেট সমাধান করতে হবে।'
                          : 'Strict Lock ON: Tracks tab-leaves and away seconds, alerts on violation, and requires solving the Exit Gate to leave early.'
                        : isBn
                          ? 'সাধারণ মোড (লক ছাড়া): ট্যাব-সুইচ অ্যালার্ম বা এক্সিট গেট ছাড়াই যেকোনো সময় টাইমার পজ/চালু ও বন্ধ করতে পারবেন।'
                          : 'Normal Mode (Lock OFF): Pause, resume, or stop the timer freely anywhere without tab alarms or Exit Gate locks.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStrictMode((v) => !v)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer shrink-0"
                  style={{
                    background: strictMode ? 'var(--fm-accent)' : 'var(--fm-surface-3)',
                    color: strictMode ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                    borderColor: 'var(--fm-line)',
                  }}
                >
                  {strictMode ? (isBn ? 'সক্রিয় (ON)' : 'STRICT ON') : isBn ? 'সাধারণ (OFF)' : 'NORMAL'}
                </button>
              </div>
            </div>
          )}

          {/* Ambient & Recitation Quick Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ফোকাস অ্যাম্বিয়েন্ট সাউন্ড' : 'Ambient Soundscape'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['off', 'rain', 'brown', 'drone'] as const).map((sound) => (
                  <button
                    key={sound}
                    type="button"
                    onClick={() => onSetAmbient(sound)}
                    className="py-2 rounded-lg text-[11px] font-bold border capitalize cursor-pointer"
                    style={{
                      background:
                        state.settings.ambientSound === sound
                          ? 'var(--fm-accent-soft)'
                          : 'var(--fm-input)',
                      borderColor:
                        state.settings.ambientSound === sound
                          ? 'var(--fm-accent)'
                          : 'var(--fm-line)',
                      color:
                        state.settings.ambientSound === sound
                          ? 'var(--fm-accent)'
                          : 'var(--fm-muted)',
                    }}
                  >
                    {sound}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                <span className="flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                  {isBn ? 'মিশারি আল-আফাসি সূরা (সেশনে)' : 'Mishary Alafasy Surah (In-Session)'}
                </span>
              </label>
              <select
                value={state.settings.selectedSurahNumber}
                onChange={(e) => onSelectSurah(Number(e.target.value))}
                className="fm-input w-full px-3 py-2 text-xs"
              >
                {ALAFASY_SURAHS.map((s) => (
                  <option key={s.surahNum} value={s.surahNum}>
                    {s.surahNum}. {s.nameEn} ({s.nameBn})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onStartSession({
                subject,
                task,
                focusMinutes: parsedMinutes,
                mode: focusMode,
                strictScheduleMode: focusMode === 'online-class' ? false : strictMode,
              })
            }
            className="fm-btn-primary w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>
              {focusMode === 'online-class'
                ? isBn
                  ? `অনলাইন ক্লাস টাইমার শুরু (${parsedMinutes} মিনিট)`
                  : `Start Online Class Timer (${parsedMinutes}m)`
                : strictMode
                  ? isBn
                    ? `স্ট্রিক্ট লক ফোকাস শুরু (${parsedMinutes} মিনিট)`
                    : `Launch Strict Lock Focus (${parsedMinutes}m)`
                  : isBn
                    ? `ফোকাস সেশন শুরু (${parsedMinutes} মিনিট)`
                    : `Start Focus Session (${parsedMinutes}m)`}
            </span>
          </button>

          {/* Study Stopwatch */}
          <div className="p-4 rounded-xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                <span className="text-xs font-extrabold">
                  {isBn ? 'স্টাডি স্টপওয়াচ (মুক্ত সময় গণনা)' : 'Open Study Stopwatch'}
                </span>
              </div>
              <div className="font-mono-num text-xl font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                {formatStopwatch(swElapsedSec)}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSwRunning((v) => !v)}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                style={{ color: swRunning ? 'var(--fm-gold)' : 'var(--fm-green)' }}
              >
                {swRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{swRunning ? (isBn ? 'বিরতি' : 'Pause') : (isBn ? 'শুরু' : 'Start')}</span>
              </button>
              <button
                type="button"
                disabled={swElapsedSec === 0}
                onClick={() => setSwLaps((prev) => [swElapsedSec, ...prev.slice(0, 5)])}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                {isBn ? 'ল্যাপ' : '+ Lap'}
              </button>
              <button
                type="button"
                disabled={swElapsedSec === 0}
                onClick={() => { setSwRunning(false); setSwElapsedSec(0); setSwLaps([]); }}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBn ? 'রিসেট' : 'Reset'}</span>
              </button>
              {onLogManualStudy && (
                <button
                  type="button"
                  disabled={swElapsedSec < 30}
                  onClick={handleSaveStopwatch}
                  className="fm-btn-primary px-3 py-1.5 text-xs flex items-center gap-1 ml-auto cursor-pointer disabled:opacity-45"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isBn ? 'আজকের পড়ায় সেভ' : "Save to Today's Study"}</span>
                </button>
              )}
            </div>
            {swLaps.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                {swLaps.map((lap, i) => (
                  <span key={`${lap}-${i}`} className="px-2 py-0.5 rounded border" style={{ borderColor: 'var(--fm-line)' }}>
                    L{swLaps.length - i}: {formatStopwatch(lap)}
                  </span>
                ))}
              </div>
            )}
            {swSavedToast && (
              <div className="text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
                {swSavedToast}
              </div>
            )}
          </div>
        </section>

        {/* Strict Schedule Builder & Guards */}
        <section className="xl:col-span-5 fm-card p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <CalendarClock className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'দৈনিক স্ট্রিক্ট টাইম-ব্লক' : 'Daily Strict Time-Blocks'}</span>
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'ফজর-পরবর্তী স্টাডি ব্লক অটো-সিঙ্ক থাকে।'
                : 'Includes automatic Post-Fajr study block synced to local Fajr time.'}
            </p>
          </div>

          <form onSubmit={handleCreateSchedule} className="space-y-3 p-4 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <input
              type="text"
              value={schedTitle}
              onChange={(e) => setSchedTitle(e.target.value)}
              placeholder={isBn ? 'শিডিউলের নাম (যেমন: ফজরের পর বায়োলজি)' : 'Block title (e.g., Fajr Biology Lock)'}
              className="fm-input w-full px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'শুরু' : 'Start'}
                </label>
                <input
                  type="time"
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                  className="fm-input w-full px-2 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'শেষ' : 'End'}
                </label>
                <input
                  type="time"
                  value={schedEnd}
                  onChange={(e) => setSchedEnd(e.target.value)}
                  className="fm-input w-full px-2 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মিনিট' : 'Duration'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={720}
                  value={schedDurationInput}
                  onChange={(e) => setSchedDurationInput(e.target.value)}
                  onBlur={() => setSchedDurationInput(String(parsedSchedDuration))}
                  className="fm-input w-full px-2 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <select
                value={schedSubject}
                onChange={(e) => setSchedSubject(e.target.value)}
                className="fm-input flex-1 px-2.5 py-2 text-xs"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button type="submit" className="fm-btn-primary px-3.5 py-2 text-xs cursor-pointer">
                {isBn ? 'শিডিউল যোগ' : 'Save Slot'}
              </button>
            </div>
          </form>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {state.schedules.map((slot) => (
              <div
                key={slot.id}
                className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                style={{
                  background: 'var(--fm-input)',
                  borderColor: slot.isAutoFajr ? 'var(--fm-green)' : 'var(--fm-line)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate flex items-center gap-1.5">
                    {slot.isAutoFajr && <MoonStar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fm-green)' }} />}
                    <span className="truncate">{slot.title}</span>
                  </div>
                  <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                    {slot.startTime}–{slot.endTime} · {slot.subject} · {slot.durationMinutes}m
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onStartSession({
                        subject: slot.subject,
                        task: slot.title,
                        focusMinutes: slot.durationMinutes,
                        mode: focusMode,
                        strictScheduleMode: true,
                      })
                    }
                    className="fm-btn-secondary px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                    style={{ color: 'var(--fm-cyan)' }}
                  >
                    {isBn ? 'চালু' : 'Launch'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSchedule(slot.id)}
                    className="px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer"
                    style={{
                      borderColor: 'var(--fm-line)',
                      color: slot.enabled ? 'var(--fm-green)' : 'var(--fm-muted)',
                    }}
                  >
                    {slot.enabled ? 'ON' : 'OFF'}
                  </button>
                  {!slot.isAutoFajr && (
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(slot.id)}
                      className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fm-red)' }}
                      aria-label="Delete schedule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            className="p-3 rounded-xl border text-[11px] flex items-start gap-2"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fm-gold)' }} />
            <span>
              {isBn
                ? 'এক্সিট গেটে ৩ বার ভুল উত্তর দিলে এক্সিট কিছুক্ষণ লক থাকবে এবং পেজ রিলোড করলেও প্রশ্ন পরিবর্তন হবে না।'
                : '3 consecutive wrong Exit Gate answers lock early exit temporarily, and reloading the page restores the exact same question.'}
            </span>
          </div>
        </section>
      </div>
        </>
      )}
    </div>
  );
};
