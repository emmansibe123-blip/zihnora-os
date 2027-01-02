import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  ChartLine,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flame,
  ImageDown,
  MoonStar,
  PieChart,
  Printer,
  Save,
  Share2,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react';
import type { FocusmateState, ReviewEntry } from '../types';
import {
  calculateStreak,
  createEmptySalahLog,
  downloadTextFile,
  formatFocusDuration,
  getDateKey,
  getRecentDateKeys,
} from '../utils/storage';
import {
  buildWeeklyShareText,
  downloadWeeklyReportPng,
  type WeeklyReportCardPayload,
} from '../utils/weeklyReportCard';

interface InsightsProps {
  state: FocusmateState;
  onSaveReview: (review: Partial<ReviewEntry>) => void;
}

export const Insights: React.FC<InsightsProps> = ({ state, onSaveReview }) => {
  const isBn = state.settings.language === 'bn';
  const todayKey = getDateKey();

  const [nextWeekGoal, setNextWeekGoal] = useState(state.review.nextWeekGoal);
  const [weeklyReflection, setWeeklyReflection] = useState(state.review.weeklyReflection);
  const [monthlyGoal, setMonthlyGoal] = useState(state.review.monthlyGoal ?? '');
  const [monthlyReflection, setMonthlyReflection] = useState(state.review.monthlyReflection ?? '');
  const [reviewSaved, setReviewSaved] = useState(false);
  const [weeklyCopied, setWeeklyCopied] = useState(false);

  useEffect(() => {
    setNextWeekGoal(state.review.nextWeekGoal);
    setWeeklyReflection(state.review.weeklyReflection);
    setMonthlyGoal(state.review.monthlyGoal ?? '');
    setMonthlyReflection(state.review.monthlyReflection ?? '');
  }, [state.review]);

  const summary = useMemo(() => {
    const keys7 = getRecentDateKeys(7);
    const keys30 = getRecentDateKeys(30);
    const weeklyMins = keys7.reduce((acc, k) => acc + (state.days[k]?.focusMinutes ?? 0), 0);
    const monthlyMins = keys30.reduce((acc, k) => acc + (state.days[k]?.focusMinutes ?? 0), 0);
    const totalAllMins = Object.values(state.days).reduce((acc, d) => acc + d.focusMinutes, 0);
    const totalSessions = Object.values(state.days).reduce((acc, d) => acc + d.sessions, 0);
    const totalCycles = Object.values(state.days).reduce((acc, d) => acc + d.cycles, 0);
    const streak = calculateStreak(state.days, state.streakFreezeDates ?? []);
    const longestStreak = Math.max(streak, state.longestStreakEver || 0);

    let longestSession = 0;
    let bestDayMins = 0;
    let bestDayKey = '';
    for (const [key, day] of Object.entries(state.days)) {
      if (day.longestSession > longestSession) longestSession = day.longestSession;
      if (day.focusMinutes > bestDayMins) {
        bestDayMins = day.focusMinutes;
        bestDayKey = key;
      }
    }

    return {
      weeklyMins,
      monthlyMins,
      totalAllMins,
      totalSessions,
      totalCycles,
      streak,
      longestStreak,
      longestSession,
      bestDayMins,
      bestDayKey,
    };
  }, [state.days, state.longestStreakEver, state.streakFreezeDates]);

  const weeklyChart = useMemo(() => {
    const keys = getRecentDateKeys(7);
    const maxVal = Math.max(
      state.settings.dailyTarget,
      ...keys.map((k) => state.days[k]?.focusMinutes ?? 0),
      60
    );
    return keys.map((key) => {
      const d = new Date(`${key}T00:00:00`);
      const label = d.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', { weekday: 'short' });
      const minutes = state.days[key]?.focusMinutes ?? 0;
      const pct = Math.round((minutes / maxVal) * 100);
      return { key, label, minutes, pct };
    });
  }, [isBn, state.days, state.settings.dailyTarget]);

  const monthlyChart = useMemo(() => {
    const keys = getRecentDateKeys(30);
    const maxVal = Math.max(
      state.settings.dailyTarget,
      ...keys.map((k) => state.days[k]?.focusMinutes ?? 0),
      60
    );
    return keys.map((key) => {
      const minutes = state.days[key]?.focusMinutes ?? 0;
      const pct = Math.round((minutes / maxVal) * 100);
      return { key, dayNum: key.slice(8), minutes, pct };
    });
  }, [state.days, state.settings.dailyTarget]);

  const subjectDistribution = useMemo(() => {
    const totals: Record<string, number> = {};
    let grandTotal = 0;
    Object.values(state.days).forEach((d) => {
      Object.entries(d.subjects || {}).forEach(([subj, mins]) => {
        totals[subj] = (totals[subj] ?? 0) + mins;
        grandTotal += mins;
      });
    });
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([subject, mins]) => ({
        subject,
        mins,
        pct: grandTotal > 0 ? Math.round((mins / grandTotal) * 100) : 0,
      }));
  }, [state.days]);

  const heatmapKeys = useMemo(() => getRecentDateKeys(84), []);

  const salahMonthlyCount = useMemo(() => {
    const keys = getRecentDateKeys(30);
    return keys.reduce((acc, k) => {
      const log = state.salahLogs[k] ?? createEmptySalahLog();
      return (
        acc +
        (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).filter((p) => log[p]).length
      );
    }, 0);
  }, [state.salahLogs]);

  const reviewMetrics = useMemo(() => {
    const doneTasks = state.tasks.filter((t) => t.done);
    const pendingTasks = state.tasks.filter((t) => !t.done);
    const dailyGoal = Math.max(1, state.settings.dailyTarget);
    const weeklyGoal = dailyGoal * 7;
    const monthlyGoal = dailyGoal * 30;
    return {
      doneCount: doneTasks.length,
      pendingCount: pendingTasks.length,
      weeklyPct: Math.min(100, Math.round((summary.weeklyMins / weeklyGoal) * 100)),
      monthlyPct: Math.min(100, Math.round((summary.monthlyMins / monthlyGoal) * 100)),
      weeklyGoal,
      monthlyGoal,
    };
  }, [state.settings.dailyTarget, state.tasks, summary.monthlyMins, summary.weeklyMins]);

  const weakTopicDetector = useMemo(() => {
    const map: Record<string, { subject: string; reasonCount: number; labels: string[] }> = {};
    const addSignal = (subject: string, label: string, weight = 1) => {
      if (!map[subject]) map[subject] = { subject, reasonCount: 0, labels: [] };
      map[subject].reasonCount += weight;
      if (!map[subject].labels.includes(label)) {
        map[subject].labels.push(label);
      }
    };

    state.chapters
      .filter((c) => c.progressPercent < 50)
      .forEach((c) => addSignal(c.subject, `${c.chapterName} (${c.progressPercent}%)`, 2));

    state.mistakes
      .filter((m) => !m.resolved)
      .forEach((m) => addSignal(m.subject, m.topic || 'Unresolved mistake', 2));

    state.spacedRepetition
      .filter((sr) => sr.wrongCount >= 1)
      .forEach((sr) => addSignal(sr.kind, `${sr.wrongCount}x Arena miss`, sr.wrongCount));

    return Object.values(map)
      .sort((a, b) => b.reasonCount - a.reasonCount)
      .slice(0, 6);
  }, [state.chapters, state.mistakes, state.spacedRepetition]);

  const consistencyMetrics = useMemo(() => {
    const recent = state.history.slice(0, 30);
    const totalLeaves = recent.reduce((acc, s) => acc + (s.tabLeaveCount ?? 0), 0);
    const totalAway = recent.reduce((acc, s) => acc + (s.totalAwaySeconds ?? 0), 0);
    const completedCycles = recent.filter((s) => s.cycleCompleted).length;
    const avgScore =
      recent.length === 0
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              Math.round(
                100 -
                  (totalLeaves / recent.length) * 12 -
                  (totalAway / Math.max(1, recent.length * 60)) * 8 +
                  (completedCycles / recent.length) * 5
              )
            )
          );

    const reasons: Record<string, number> = {};
    state.distractionLogs.forEach((d) => {
      reasons[d.reason] = (reasons[d.reason] ?? 0) + 1;
    });

    const mockAvg =
      state.mockTests.length > 0
        ? Math.round(
            state.mockTests.reduce((acc, m) => acc + (m.score / Math.max(1, m.total)) * 100, 0) /
              state.mockTests.length
          )
        : null;

    return {
      avgScore,
      totalLeaves,
      totalAway,
      reasonEntries: Object.entries(reasons).sort((a, b) => b[1] - a[1]),
      mockAvg,
    };
  }, [state.distractionLogs, state.history, state.mockTests]);

  const handleSaveReviewForm = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReview({
      nextWeekGoal: nextWeekGoal.trim(),
      weeklyReflection: weeklyReflection.trim(),
      monthlyGoal: monthlyGoal.trim(),
      monthlyReflection: monthlyReflection.trim(),
      updatedAt: Date.now(),
    });
    setReviewSaved(true);
    window.setTimeout(() => setReviewSaved(false), 2000);
  };

  const handleExportCSV = () => {
    const header = 'Date,Subject,Task,Mode,FocusMinutes,BreakMinutes,CycleCompleted,TabLeaves,AwaySeconds\n';
    const rows = state.history
      .map(
        (h) =>
          `${h.date},"${h.subject.replace(/"/g, '""')}","${h.task.replace(/"/g, '""')}",${h.mode ?? 'pomodoro'},${h.focusMinutes},${h.breakMinutes},${h.cycleCompleted},${h.tabLeaveCount ?? 0},${h.totalAwaySeconds ?? 0}`
      )
      .join('\n');
    downloadTextFile('zihnora-study-history.csv', header + rows, 'text/csv;charset=utf-8');
  };

  const handleExportMarkdown = () => {
    const md = [
      `# ZIHNORA Study Report — ${state.studentProfile.fullName}`,
      `- Target Exam: ${state.studentProfile.targetExam || '—'}`,
      `- College / School: ${state.studentProfile.hscCollege || state.studentProfile.sscSchool || '—'}`,
      `- Total Focus Minutes (All Time): ${summary.totalAllMins} min`,
      `- Last 7 Days: ${summary.weeklyMins} min | Last 30 Days: ${summary.monthlyMins} min`,
      `- Current Streak: ${summary.streak} days (Best: ${summary.longestStreak} days)`,
      `- Longest Session: ${summary.longestSession} min`,
      `- 30-Day Salah Logged: ${salahMonthlyCount}/150`,
      '',
      '## Next Week Goal & Reflection',
      `- Goal: ${state.review.nextWeekGoal || '—'}`,
      `- Reflection: ${state.review.weeklyReflection || '—'}`,
      '',
      '## Recent Sessions',
      ...state.history
        .slice(0, 25)
        .map(
          (h) =>
            `- ${h.date}: **${h.subject}** — ${h.focusMinutes}m (${h.mode ?? 'pomodoro'}, leaves: ${h.tabLeaveCount ?? 0})`
        ),
    ].join('\n');
    downloadTextFile('zihnora-study-report.md', md, 'text/markdown;charset=utf-8');
  };

  const weeklyReportPayload: WeeklyReportCardPayload = useMemo(() => {
    const keys7 = getRecentDateKeys(7);
    const dailyGoal = Math.max(1, state.settings.dailyTarget);
    const targetHitDays = keys7.filter(
      (k) => (state.days[k]?.focusMinutes ?? 0) >= dailyGoal
    ).length;
    const salahCompleted7d = keys7.reduce((acc, k) => {
      const log = state.salahLogs[k] ?? createEmptySalahLog();
      return (
        acc +
        (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).filter((p) => log[p]).length
      );
    }, 0);
    const recentMocks = state.mockTests.filter((m) => keys7.includes(m.date));
    const avgExamPercent =
      recentMocks.length > 0
        ? Math.round(
            recentMocks.reduce(
              (acc, m) => acc + (m.score / Math.max(1, m.total)) * 100,
              0
            ) / recentMocks.length
          )
        : consistencyMetrics.mockAvg;

    const subjectTotals7d: Record<string, number> = {};
    keys7.forEach((k) => {
      Object.entries(state.days[k]?.subjects || {}).forEach(([subj, mins]) => {
        subjectTotals7d[subj] = (subjectTotals7d[subj] ?? 0) + mins;
      });
    });
    const topSubjects = Object.entries(subjectTotals7d)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([subj, minutes]) => ({ subject: subj, minutes }));

    const primaryBatch =
      state.settings.unlockedBatches && state.settings.unlockedBatches.length > 0
        ? state.settings.unlockedBatches[state.settings.unlockedBatches.length - 1]
        : state.settings.academicLevel.toUpperCase();

    return {
      studentName: state.studentProfile.fullName || state.settings.ownerName || 'ZIHNORA Scholar',
      targetExam: state.studentProfile.targetExam || state.settings.academicLevel.toUpperCase(),
      batchTag: primaryBatch,
      weekLabel: `${keys7[0]} – ${keys7[keys7.length - 1]}`,
      totalMinutes: summary.weeklyMins,
      dailyTargetMinutes: dailyGoal,
      targetHitDays,
      streakDays: summary.streak,
      salahCompleted7d,
      salahTotal7d: 35,
      avgExamPercent,
      examsTaken7d: recentMocks.length,
      xp: state.xp,
      topSubjects,
      isBn,
    };
  }, [
    consistencyMetrics.mockAvg,
    isBn,
    state.days,
    state.mockTests,
    state.salahLogs,
    state.settings.academicLevel,
    state.settings.dailyTarget,
    state.settings.ownerName,
    state.settings.unlockedBatches,
    state.studentProfile.fullName,
    state.studentProfile.targetExam,
    state.xp,
    summary.streak,
    summary.weeklyMins,
  ]);

  const handleShareWeeklySummary = async () => {
    const shareText = buildWeeklyShareText(weeklyReportPayload);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: isBn ? 'ZIHNORA সাপ্তাহিক প্রগ্রেস রিপোর্ট' : 'ZIHNORA Weekly Progress Report',
          text: shareText,
        });
        return;
      } catch {
        // fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard?.writeText(shareText);
      setWeeklyCopied(true);
      window.setTimeout(() => setWeeklyCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <section className="no-print fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <ChartLine className="w-6 h-6" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? 'স্টাডি ইনসাইটস ও রেকর্ড' : 'Study Insights & Records'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'সাপ্তাহিক, মাসিক, দুর্বল টপিক ও প্রিন্ট রিপোর্ট' : 'Weekly, monthly, weak-topic radar, and PDF report'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadWeeklyReportPng(weeklyReportPayload)}
            className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}
          >
            <ImageDown className="w-3.5 h-3.5" />
            <span>{isBn ? 'অভিভাবক রিপোর্ট (PNG)' : 'Parent Report (PNG)'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShareWeeklySummary()}
            className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              borderColor: weeklyCopied ? 'var(--fm-green)' : 'var(--fm-cyan)',
              color: weeklyCopied ? 'var(--fm-green)' : 'var(--fm-cyan)',
            }}
          >
            {weeklyCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>
              {weeklyCopied
                ? isBn ? 'কপি হয়েছে ✓' : 'Copied ✓'
                : isBn ? 'শেয়ার / কপি সারাংশ' : 'Share / Copy'}
            </span>
          </button>
          {state.settings.userRole === 'admin' && (
            <>
              <button
                type="button"
                onClick={handleExportCSV}
                className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isBn ? 'রিপোর্ট (.md)' : 'Report (.md)'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="fm-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isBn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
          </button>
        </div>
      </section>

      {/* Personal Records Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="fm-card fm-card-interactive fm-kpi-card p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-bold uppercase flex items-center justify-between gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'সর্বোচ্চ দীর্ঘ সেশন' : 'Longest Session'}</span>
            <span
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                background: 'var(--fm-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--fm-accent) 28%, transparent)',
                color: 'var(--fm-accent)',
              }}
            >
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono-num tabular-nums text-xl sm:text-2xl font-extrabold mt-2.5">
            {formatFocusDuration(summary.longestSession, isBn)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? `মোট সাইকেল: ${summary.totalCycles}` : `${summary.totalCycles} total cycles`}
          </div>
        </div>

        <div className="fm-card fm-card-interactive fm-kpi-card p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-bold uppercase flex items-center justify-between gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'সেরা দিন (Best Day)' : 'Best Single Day'}</span>
            <span
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--fm-cyan) 14%, transparent)',
                borderColor: 'color-mix(in srgb, var(--fm-cyan) 28%, transparent)',
                color: 'var(--fm-cyan)',
              }}
            >
              <Trophy className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono-num tabular-nums text-xl sm:text-2xl font-extrabold mt-2.5" style={{ color: 'var(--fm-cyan)' }}>
            {formatFocusDuration(summary.bestDayMins, isBn)}
          </div>
          <div className="text-[11px] font-mono-num mt-1" style={{ color: 'var(--fm-muted)' }}>
            {summary.bestDayKey || '—'}
          </div>
        </div>

        <div className="fm-card fm-card-interactive fm-kpi-card p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-bold uppercase flex items-center justify-between gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'বর্তমান / সেরা স্ট্রিক' : 'Streak (Now / Best)'}</span>
            <span
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--fm-gold) 14%, transparent)',
                borderColor: 'color-mix(in srgb, var(--fm-gold) 28%, transparent)',
                color: 'var(--fm-gold)',
              }}
            >
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono-num tabular-nums text-xl sm:text-2xl font-extrabold mt-2.5" style={{ color: 'var(--fm-gold)' }}>
            {summary.streak}d <span className="text-sm" style={{ color: 'var(--fm-muted)' }}>/ {summary.longestStreak}d</span>
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? `মোট ফোকাস: ${(summary.totalAllMins / 60).toFixed(1)}h` : `All time: ${(summary.totalAllMins / 60).toFixed(1)}h`}
          </div>
        </div>

        <div className="fm-card fm-card-interactive fm-kpi-card p-4 sm:p-5">
          <div className="text-[11px] sm:text-xs font-bold uppercase flex items-center justify-between gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? '৩০ দিনে সালাত' : '30d Salah'}</span>
            <span
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--fm-green) 14%, transparent)',
                borderColor: 'color-mix(in srgb, var(--fm-green) 28%, transparent)',
                color: 'var(--fm-green)',
              }}
            >
              <MoonStar className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono-num tabular-nums text-xl sm:text-2xl font-extrabold mt-2.5" style={{ color: 'var(--fm-green)' }}>
            {salahMonthlyCount}/150
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? `${summary.totalSessions}টি সেশন সম্পন্ন` : `${summary.totalSessions} focus blocks`}
          </div>
        </div>
      </section>

      {/* Weekly Chart + Monthly Chart */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold">
                {isBn ? 'সাপ্তাহিক ফোকাস চার্ট (৭ দিন)' : 'Weekly Focus Chart (7 Days)'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {formatFocusDuration(summary.weeklyMins, isBn)} / {formatFocusDuration(reviewMetrics.weeklyGoal, isBn)} ({reviewMetrics.weeklyPct}%)
              </p>
            </div>
            <Target className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
          </div>

          <div className="h-44 flex items-end justify-between gap-2 pt-2">
            {weeklyChart.map((bar) => (
              <div key={bar.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="font-mono-num text-[10px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {formatFocusDuration(bar.minutes, isBn)}
                </span>
                <div className="w-full max-w-[36px] h-28 rounded-lg overflow-hidden flex items-end" style={{ background: 'var(--fm-input)' }}>
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${Math.max(4, bar.pct)}%`,
                      background:
                        bar.key === todayKey
                          ? 'linear-gradient(180deg, var(--fm-cyan), var(--fm-accent))'
                          : 'var(--fm-accent-strong)',
                    }}
                  />
                </div>
                <span className="text-[11px] font-semibold" style={{ color: bar.key === todayKey ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}>
                  {bar.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold">
                {isBn ? 'মাসিক ফোকাস চার্ট (৩০ দিন)' : 'Monthly Focus Chart (30 Days)'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {formatFocusDuration(summary.monthlyMins, isBn)} / {formatFocusDuration(reviewMetrics.monthlyGoal, isBn)} ({reviewMetrics.monthlyPct}%)
              </p>
            </div>
            <Award className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
          </div>

          <div className="h-44 flex items-end gap-1 pt-2">
            {monthlyChart.map((bar) => (
              <div
                key={bar.key}
                title={`${bar.key}: ${formatFocusDuration(bar.minutes, isBn)}`}
                className="flex-1 flex flex-col items-center justify-end h-full gap-1"
              >
                <div className="w-full h-32 rounded-sm overflow-hidden flex items-end" style={{ background: 'var(--fm-input)' }}>
                  <div
                    className="w-full rounded-t-sm transition-all"
                    style={{
                      height: `${Math.max(4, bar.pct)}%`,
                      background: bar.key === todayKey ? 'var(--fm-cyan)' : 'var(--fm-accent)',
                    }}
                  />
                </div>
                <span className="text-[9px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                  {Number(bar.dayNum) % 5 === 0 || bar.key === todayKey ? bar.dayNum : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subject-wise Distribution + Daily & Weekly Review */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 fm-card p-6 space-y-4">
          <h2 className="font-display text-base font-extrabold flex items-center gap-2">
            <PieChart className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
            <span>{isBn ? 'বিষয়ভিত্তিক সময় বণ্টন' : 'Subject-Wise Distribution'}</span>
          </h2>

          {subjectDistribution.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'এখনো কোনো বিষয়ের ফোকাস ডেটা নেই।' : 'Complete a focus block to view subject share.'}
            </div>
          ) : (
            <div className="space-y-3">
              {subjectDistribution.map((item) => (
                <div key={item.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold truncate pr-2">{item.subject}</span>
                    <span className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
                      {formatFocusDuration(item.mins, isBn)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--fm-input)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, item.pct)}%`,
                        background: 'linear-gradient(90deg, var(--fm-accent), var(--fm-cyan))',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daily & Weekly Review + Next Week Goal */}
        <div className="xl:col-span-7 fm-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
              <span>{isBn ? 'দৈনিক ও সাপ্তাহিক রিভিউ (কী পড়া হলো · কী বাকি)' : 'Daily & Weekly Study Review'}</span>
            </h2>
            {reviewSaved && (
              <span className="text-xs font-bold flex items-center gap-1" style={{ color: 'var(--fm-green)' }}>
                <Check className="w-3.5 h-3.5" /> {isBn ? 'সংরক্ষিত' : 'Saved'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'সম্পন্ন টাস্ক' : 'Completed Tasks'}</div>
              <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: 'var(--fm-green)' }}>
                {reviewMetrics.doneCount}
              </div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'বাকি থাকা টাস্ক' : 'Remaining Pending'}</div>
              <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: 'var(--fm-gold)' }}>
                {reviewMetrics.pendingCount}
              </div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'সাপ্তাহিক লক্ষ্য পূরণ' : 'Weekly Target Hit'}</div>
              <div className="font-mono-num text-lg font-extrabold mt-1" style={{ color: 'var(--fm-cyan)' }}>
                {reviewMetrics.weeklyPct}%
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveReviewForm} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'আগামী সপ্তাহের প্রধান লক্ষ্য (Next Week Goal)' : 'Next Week Primary Study Goal'}
              </label>
              <input
                type="text"
                value={nextWeekGoal}
                onChange={(e) => setNextWeekGoal(e.target.value)}
                placeholder={isBn ? 'যেমন: পদার্থবিজ্ঞান ৩টি অধ্যায় শেষ করা ও ৫০টি MCQ' : 'e.g., Finish Physics Ch. 4-6 & 50 practice problems'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সাপ্তাহিক আত্ম-মূল্যায়ন (Reflection)' : 'Weekly Reflection & Weak Spots'}
              </label>
              <textarea
                rows={2}
                value={weeklyReflection}
                onChange={(e) => setWeeklyReflection(e.target.value)}
                placeholder={isBn ? 'এই সপ্তাহে কী ভালো হয়েছে এবং কোথায় মনোযোগ বাড়াতে হবে...' : 'What went well and what slowed you down this week...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মাসিক লক্ষ্য (Monthly Goal)' : 'Monthly Target Goal'}
                </label>
                <input
                  type="text"
                  value={monthlyGoal}
                  onChange={(e) => setMonthlyGoal(e.target.value)}
                  placeholder={isBn ? 'যেমন: সম্পূর্ণ বায়োলজি রিভিশন ও ৬টি মডেল টেস্ট' : 'e.g., Complete Biology 1st Paper + 6 mock tests'}
                  className="fm-input w-full px-3.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'মাসিক পর্যালোচনা' : 'Monthly Reflection'}
                </label>
                <input
                  type="text"
                  value={monthlyReflection}
                  onChange={(e) => setMonthlyReflection(e.target.value)}
                  placeholder={isBn ? 'মাসিক অগ্রগতির সারসংক্ষেপ...' : 'Key monthly insight...'}
                  className="fm-input w-full px-3.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" className="fm-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                <span>{isBn ? 'রিভিউ ও লক্ষ্য সেভ করুন' : 'Save Review & Goal'}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Weak Topic Detector + Focus Consistency & Mock Test Analytics */}
      <section className="no-print grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'দুর্বল বিষয় ও টপিক শনাক্তকারী' : 'Weak Topic & Subject Detector'}</span>
            </h2>
            <span className="text-xs font-mono-num" style={{ color: 'var(--fm-muted)' }}>
              {weakTopicDetector.length} {isBn ? 'সতর্কতা' : 'flagged'}
            </span>
          </div>

          {weakTopicDetector.length === 0 ? (
            <div className="text-xs py-4" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'কোনো বড় দুর্বলতা শনাক্ত হয়নি। অধ্যায়, মিসটেক নোটবুক বা অ্যারেনা থেকে অটো-বিশ্লেষণ হয়।'
                : 'No weak spots flagged yet. Signals appear from chapters <50%, unresolved mistakes, or Arena misses.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {weakTopicDetector.map((w) => (
                <div
                  key={w.subject}
                  className="p-3 rounded-xl border space-y-1"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{w.subject}</span>
                    <span className="font-mono-num" style={{ color: 'var(--fm-gold)' }}>
                      {isBn ? `অগ্রাধিকার স্কোর ${w.reasonCount}` : `Priority ${w.reasonCount}`}
                    </span>
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                    {w.labels.slice(0, 3).join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-6 fm-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? 'ফোকাস কনসিস্টেন্সি ও মক টেস্ট' : 'Focus Consistency & Mock Tests'}</span>
            </h2>
            <span className="font-mono-num text-sm font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
              {consistencyMetrics.avgScore}/100
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'ট্যাব ত্যাগ' : 'Tab Leaves'}</div>
              <div className="font-mono-num text-base font-extrabold mt-1">{consistencyMetrics.totalLeaves}</div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'বাইরে সময়' : 'Away Time'}</div>
              <div className="font-mono-num text-base font-extrabold mt-1">{consistencyMetrics.totalAway}s</div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div style={{ color: 'var(--fm-muted)' }}>{isBn ? 'মক টেস্ট গড়' : 'Mock Avg'}</div>
              <div className="font-mono-num text-base font-extrabold mt-1" style={{ color: 'var(--fm-green)' }}>
                {consistencyMetrics.mockAvg !== null ? `${consistencyMetrics.mockAvg}%` : '—'}
              </div>
            </div>
          </div>

          {consistencyMetrics.reasonEntries.length > 0 && (
            <div className="text-xs space-y-1.5">
              <div className="font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'মনোযোগ ভঙ্গের কারণ:' : 'Top Distraction Causes:'}
              </div>
              <div className="flex flex-wrap gap-2">
                {consistencyMetrics.reasonEntries.map(([reason, count]) => (
                  <span
                    key={reason}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-mono-num"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                  >
                    {reason}: {count}x
                  </span>
                ))}
              </div>
            </div>
          )}

          {state.mockTests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সাম্প্রতিক মক টেস্ট:' : 'Recent Mock Results:'}
              </div>
              {state.mockTests.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2 rounded-lg border flex items-center justify-between text-xs"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <span className="truncate font-semibold">{m.title}</span>
                  <span className="font-mono-num font-bold" style={{ color: 'var(--fm-green)' }}>
                    {m.score}/{m.total}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 84-Day Consistency Heatmap */}
      <section className="fm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold">
              {isBn ? '৮৪ দিনের (১২ সপ্তাহ) কনসিস্টেন্সি হিটম্যাপ' : '12-Week (84-Day) Consistency Heatmap'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'প্রতিটি বক্স একদিনের ফোকাস ঘনত্ব নির্দেশ করে' : 'Each cell reflects daily focus intensity'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 md:grid-cols-[repeat(21,minmax(0,1fr))] gap-1.5">
          {heatmapKeys.map((key) => {
            const mins = state.days[key]?.focusMinutes ?? 0;
            const target = Math.max(30, state.settings.dailyTarget);
            const ratio = mins / target;
            const bg =
              mins === 0
                ? 'var(--fm-input)'
                : ratio >= 1
                  ? 'var(--fm-cyan)'
                  : ratio >= 0.5
                    ? 'var(--fm-accent)'
                    : 'var(--fm-accent-soft)';
            return (
              <div
                key={key}
                title={`${key}: ${formatFocusDuration(mins, isBn)}`}
                className="aspect-square rounded-md border"
                style={{ background: bg, borderColor: 'var(--fm-line)' }}
              />
            );
          })}
        </div>
      </section>

      {/* Session History */}
      <section className="fm-card p-6 space-y-4">
        <h2 className="font-display text-base font-extrabold">
          {isBn ? 'সম্পন্ন সেশন তালিকা' : 'Recent Session History'}
        </h2>
        {state.history.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'এখনো কোনো সম্পন্ন সেশন রেকর্ড নেই।' : 'Complete a focus block to populate session history.'}
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {state.history.slice(0, 30).map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div>
                  <span className="font-bold">{item.subject}</span>
                  {item.task && <span style={{ color: 'var(--fm-muted)' }}> · {item.task}</span>}
                  <div className="text-[11px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                    {item.date} · {item.mode === 'deep-work' ? 'Deep Work' : 'Pomodoro'}
                    {(item.tabLeaveCount ?? 0) > 0 &&
                      ` · ${item.tabLeaveCount} leave(s) (${item.totalAwaySeconds ?? 0}s away)`}
                  </div>
                </div>
                <div className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
                  {item.focusMinutes}m {item.breakMinutes > 0 ? `+ ${item.breakMinutes}m break` : '(no break)'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Print-Only Academic & Productivity Report */}
      <section id="printable-insights-report" className="hidden print:block fm-card p-8 space-y-5">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-widest">
              ZIHNORA ANALYTICS REPORT
            </div>
            <h2 className="text-2xl font-extrabold mt-1">
              {state.studentProfile.fullName || state.settings.ownerName}
            </h2>
            <div className="text-xs">{state.studentProfile.targetExam} · Printed {todayKey}</div>
          </div>
          <div className="text-right font-mono-num text-xs">
            <div>Streak: {summary.streak}d (Best {summary.longestStreak}d)</div>
            <div>Consistency: {consistencyMetrics.avgScore}/100</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 border rounded-lg">
            <div>7-Day Focus</div>
            <strong className="text-base">{summary.weeklyMins}m</strong>
          </div>
          <div className="p-3 border rounded-lg">
            <div>30-Day Focus</div>
            <strong className="text-base">{summary.monthlyMins}m</strong>
          </div>
          <div className="p-3 border rounded-lg">
            <div>All-Time Focus</div>
            <strong className="text-base">{(summary.totalAllMins / 60).toFixed(1)}h</strong>
          </div>
          <div className="p-3 border rounded-lg">
            <div>30d Salah</div>
            <strong className="text-base">{salahMonthlyCount}/150</strong>
          </div>
        </div>

        {subjectDistribution.length > 0 && (
          <div className="text-xs space-y-1.5">
            <h3 className="font-extrabold uppercase">Subject Distribution</h3>
            {subjectDistribution.map((s) => (
              <div key={s.subject} className="flex justify-between border-b py-1">
                <span>{s.subject}</span>
                <span className="font-mono-num">{s.mins}m ({s.pct}%)</span>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs space-y-1">
          <h3 className="font-extrabold uppercase">Goals & Reflections</h3>
          <div><strong>Next Week Goal:</strong> {state.review.nextWeekGoal || '—'}</div>
          <div><strong>Weekly Reflection:</strong> {state.review.weeklyReflection || '—'}</div>
          <div><strong>Monthly Goal:</strong> {state.review.monthlyGoal || '—'}</div>
        </div>
      </section>
    </div>
  );
};
