import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookA,
  BookOpen,
  Calculator,
  CalendarClock,
  ChartLine,
  ClipboardCheck,
  Clock,
  Command,
  Cpu,
  Gamepad2,
  HeartPulse,
  House,
  Layers,
  ListTodo,
  MoonStar,
  NotebookPen,
  Palette,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import type {
  ChapterTopic,
  DigitalNote,
  ExamCountdown,
  FlashcardItem,
  HabitDefinition,
  Language,
  NavSection,
  PersonalGoal,
  StudyTask,
  ThemeId,
} from '../types';
import { THEMES } from '../data/themes';
import { ALAFASY_SURAHS } from '../data/iqChallenges';
import { MASTER_ROADMAP_PHASES } from '../data/roadmapData';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  tasks: StudyTask[];
  exams: ExamCountdown[];
  chapters: ChapterTopic[];
  digitalNotes: DigitalNote[];
  flashcards: FlashcardItem[];
  goals: PersonalGoal[];
  habits: HabitDefinition[];
  onNavigate: (nav: NavSection) => void;
  onSelectTheme: (theme: ThemeId) => void;
  onQuickStartFocus: (minutes: number) => void;
  onPlaySurah: (surahNum: number) => void;
  onOpenCalculator?: () => void;
  onOpenScholarCard?: () => void;
  onToggleSidebar?: () => void;
  sidebarOpen?: boolean;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  language,
  tasks,
  exams,
  chapters,
  digitalNotes,
  flashcards,
  goals,
  habits,
  onNavigate,
  onSelectTheme,
  onQuickStartFocus,
  onPlaySurah,
  onOpenCalculator,
  onOpenScholarCard,
  onToggleSidebar,
  sidebarOpen = true,
}) => {
  const [query, setQuery] = useState('');
  const isBn = language === 'bn';

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const toolItems: CommandItem[] = [
      ...(onToggleSidebar
        ? [
            {
              id: 'cmd-toggle-sidebar',
              title: isBn
                ? sidebarOpen
                  ? 'সাইডবার বন্ধ করুন'
                  : 'সাইডবার খুলুন'
                : sidebarOpen
                  ? 'Close Sidebar'
                  : 'Open Sidebar',
              subtitle: isBn ? 'শর্টকাট: Ctrl+B' : 'Shortcut: Ctrl+B',
              group: isBn ? 'ভিউ' : 'View',
              icon: <PanelLeft className="w-4 h-4" />,
              action: onToggleSidebar,
            },
          ]
        : []),
      ...(onOpenCalculator
        ? [
            {
              id: 'tool-calc',
              title: isBn ? 'সায়েন্টিফিক ক্যালকুলেটর' : 'Scientific Calculator',
              subtitle: isBn ? 'STEM, ত্রিকোণমিতি, লগ, পাওয়ার ও মেমোরি' : 'STEM, Trig, Log, Exponents, DEG/RAD & Memory',
              group: isBn ? 'টুলস' : 'Tools',
              icon: <Calculator className="w-4 h-4" />,
              action: onOpenCalculator,
            },
          ]
        : []),
      ...(onOpenScholarCard
        ? [
            {
              id: 'tool-idcard',
              title: isBn ? 'ডিজিটাল স্কলার আইডি কার্ড' : 'Digital Scholar ID Card',
              subtitle: isBn ? 'হোলোগ্রাফিক স্টুডেন্ট ব্যাজ ও প্রিন্ট কপি' : 'Holographic Student Badge & Print ID',
              group: isBn ? 'টুলস' : 'Tools',
              icon: <ShieldCheck className="w-4 h-4" />,
              action: onOpenScholarCard,
            },
          ]
        : []),
    ];

    const navItems: CommandItem[] = [
      { id: 'nav-dash', title: isBn ? 'ড্যাশবোর্ড' : 'Dashboard Overview', subtitle: 'Home, Smart Score, daily focus & Salah', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <House className="w-4 h-4" />, action: () => onNavigate('dashboard') },
      { id: 'nav-focus', title: isBn ? 'ফোকাস রুম' : 'Focus Room & Schedule', subtitle: 'Timer & strict exit gate', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Clock className="w-4 h-4" />, action: () => onNavigate('focus') },
      { id: 'nav-salah', title: isBn ? 'সালাত, যিকির ও কুরআন' : 'Salah, Adhkar, Hifz & Quran', subtitle: '5-waqt tracker, Adhkar, Juz & Alafasy', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <MoonStar className="w-4 h-4" />, action: () => onNavigate('salah') },
      { id: 'nav-planner', title: isBn ? 'স্টাডি ও একাডেমিক হাব' : 'Study Planner & Academic Hub', subtitle: 'Tasks, Syllabus, Flashcards, Notes & Study Sheets', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <ListTodo className="w-4 h-4" />, action: () => onNavigate('planner') },
      { id: 'nav-exam', title: isBn ? 'লাইভ এক্সাম হল' : 'Live Exam Hall & Merit', subtitle: 'Live MCQ/CQ exams, OMR & real-time leaderboard', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <ClipboardCheck className="w-4 h-4" />, action: () => onNavigate('exam') },
      { id: 'nav-library', title: isBn ? 'বুক লাইব্রেরি (৬ষ্ঠ–১২শ)' : 'Smart Library (Class 6–12)', subtitle: 'Animated 3D bookshelf, PDFs & chapter notes', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <BookOpen className="w-4 h-4" />, action: () => onNavigate('library') },
      { id: 'nav-vocab', title: isBn ? 'ভোকাবুলারি মাস্টার (A–Z)' : 'Vocabulary Master (A–Z)', subtitle: '750+ English-Bangla words, IPA & 7 practice modes', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <BookA className="w-4 h-4" />, action: () => onNavigate('vocabulary') },
      { id: 'nav-ai', title: isBn ? 'এআই স্টাডি টিউটর' : 'AI Study Tutor (Gemini)', subtitle: 'Explain concepts, lecture notes & MCQ generator', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Sparkles className="w-4 h-4" />, action: () => onNavigate('ai') },
      { id: 'nav-community', title: isBn ? 'জিহনোরা সোশ্যাল' : 'ZIHNORA Social', subtitle: 'News Feed, Stories, Friends, Messenger, Groups & Q&A', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Users className="w-4 h-4" />, action: () => onNavigate('community') },
      { id: 'nav-life', title: isBn ? 'জীবন, অভ্যাস ও বাজেট' : 'Life, Habits, Journal & Budget', subtitle: 'Habits, sleep, water, goals, books & expenses', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <HeartPulse className="w-4 h-4" />, action: () => onNavigate('life') },
      { id: 'nav-insights', title: isBn ? 'ইনসাইটস ও রিপোর্ট' : 'Insights, Weak Topics & PDF Report', subtitle: 'Charts, 84-day heatmap & print export', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <ChartLine className="w-4 h-4" />, action: () => onNavigate('insights') },
      { id: 'nav-chal', title: isBn ? 'প্র্যাকটিস অ্যারেনা' : 'Practice Arena (Math/Eng/IQ)', subtitle: 'Easy–Expert drills, Sprint & 1–30d review', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Award className="w-4 h-4" />, action: () => onNavigate('challenges') },
      { id: 'nav-ent', title: isBn ? 'ব্রেইন রিচার্জ' : 'Mind Recharge Hub', subtitle: 'Memory, Stroop & audio', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Gamepad2 className="w-4 h-4" />, action: () => onNavigate('entertain') },
      { id: 'nav-profile', title: isBn ? 'স্টুডেন্ট প্রোফাইল' : 'Student Profile & Print', subtitle: 'Personal, SSC, HSC & Family', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <User className="w-4 h-4" />, action: () => onNavigate('profile') },
      { id: 'nav-engine', title: isBn ? 'ইঞ্জিন ও রোডম্যাপ' : 'Engine & Master Roadmap', subtitle: '13-Phase roadmap & Stage 1–10 status', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Cpu className="w-4 h-4" />, action: () => onNavigate('engine') },
      { id: 'nav-set', title: isBn ? 'সেটিংস ও এনক্রিপ্টেড ভল্ট' : 'Preferences, AES Vault & Snapshots', subtitle: 'Accessibility, themes & encrypted backup', group: isBn ? 'নেভিগেশন' : 'Navigate', icon: <Settings className="w-4 h-4" />, action: () => onNavigate('settings') },
    ];

    const quickFocus: CommandItem[] = [
      { id: 'qf-25', title: isBn ? '২৫ মিনিট ফোকাস শুরু' : 'Start 25m Focus Block', subtitle: 'Pomodoro session', group: isBn ? 'কুইক অ্যাকশন' : 'Actions', icon: <Clock className="w-4 h-4" />, action: () => onQuickStartFocus(25) },
      { id: 'qf-45', title: isBn ? '৪৫ মিনিট ফোকাস শুরু' : 'Start 45m Focus Block', subtitle: 'Extended lock session', group: isBn ? 'কুইক অ্যাকশন' : 'Actions', icon: <Clock className="w-4 h-4" />, action: () => onQuickStartFocus(45) },
    ];

    const taskCmds: CommandItem[] = tasks.slice(0, 15).map((t) => ({
      id: `task-${t.id}`,
      title: t.title,
      subtitle: `${t.subject} · ${t.done ? 'Done' : 'Pending'} · ${t.date}`,
      group: isBn ? 'টাস্ক' : 'Tasks',
      icon: <ListTodo className="w-4 h-4" />,
      action: () => onNavigate('planner'),
    }));

    const examCmds: CommandItem[] = exams.slice(0, 8).map((ex) => ({
      id: `exam-${ex.id}`,
      title: ex.title,
      subtitle: `${ex.subject} · ${ex.examDate}`,
      group: isBn ? 'পরীক্ষা' : 'Exams',
      icon: <CalendarClock className="w-4 h-4" />,
      action: () => onNavigate('planner'),
    }));

    const chapterCmds: CommandItem[] = chapters.slice(0, 12).map((ch) => ({
      id: `chap-${ch.id}`,
      title: ch.chapterName,
      subtitle: `${ch.subject} · ${ch.progressPercent}%`,
      group: isBn ? 'অধ্যায়' : 'Chapters',
      icon: <BookOpen className="w-4 h-4" />,
      action: () => onNavigate('planner'),
    }));

    const roadmapCmds: CommandItem[] = MASTER_ROADMAP_PHASES.map((p) => ({
      id: `rm-${p.id}`,
      title: `Phase ${p.phaseNumber}: ${isBn ? p.titleBn : p.title}`,
      subtitle: `Stage ${p.stageRef} · ${p.items.length} items`,
      group: isBn ? 'রোডম্যাপ' : 'Roadmap',
      icon: <Cpu className="w-4 h-4" />,
      action: () => onNavigate('engine'),
    }));

    const surahCmds: CommandItem[] = ALAFASY_SURAHS.slice(0, 6).map((s) => ({
      id: `surah-${s.surahNum}`,
      title: `${s.nameEn} (${s.nameBn})`,
      subtitle: 'Mishary Rashid Alafasy',
      group: isBn ? 'তিলাওয়াত' : 'Recitation',
      icon: <Volume2 className="w-4 h-4" />,
      action: () => onPlaySurah(s.surahNum),
    }));

    const themeCmds: CommandItem[] = THEMES.map((t) => ({
      id: `theme-${t.id}`,
      title: `${isBn ? 'থিম:' : 'Theme:'} ${isBn ? t.nameBn : t.name}`,
      subtitle: t.description,
      group: isBn ? 'থিম' : 'Themes',
      icon: <Palette className="w-4 h-4" />,
      action: () => onSelectTheme(t.id),
    }));

    const noteCmds: CommandItem[] = digitalNotes.slice(0, 12).map((n) => ({
      id: `dnote-${n.id}`,
      title: n.title,
      subtitle: `${n.subject} · ${n.chapter || 'Note'}`,
      group: isBn ? 'নোটবুক' : 'Notes',
      icon: <NotebookPen className="w-4 h-4" />,
      action: () => onNavigate('planner'),
    }));

    const flashCmds: CommandItem[] = flashcards.slice(0, 10).map((f) => ({
      id: `flash-${f.id}`,
      title: f.front,
      subtitle: `${f.subject} · ${f.stageDays}d deck`,
      group: isBn ? 'ফ্ল্যাশকার্ড' : 'Flashcards',
      icon: <Layers className="w-4 h-4" />,
      action: () => onNavigate('planner'),
    }));

    const goalCmds: CommandItem[] = goals.slice(0, 8).map((g) => ({
      id: `goal-${g.id}`,
      title: g.title,
      subtitle: `${g.category} · ${g.progressPercent}%`,
      group: isBn ? 'লক্ষ্য' : 'Goals',
      icon: <Target className="w-4 h-4" />,
      action: () => onNavigate('life'),
    }));

    const habitCmds: CommandItem[] = habits.slice(0, 8).map((h) => ({
      id: `habit-${h.id}`,
      title: isBn ? h.nameBn : h.name,
      subtitle: `${h.targetPerWeek}x / week`,
      group: isBn ? 'অভ্যাস' : 'Habits',
      icon: <HeartPulse className="w-4 h-4" />,
      action: () => onNavigate('life'),
    }));

    return [
      ...toolItems,
      ...navItems,
      ...quickFocus,
      ...taskCmds,
      ...examCmds,
      ...chapterCmds,
      ...noteCmds,
      ...flashCmds,
      ...goalCmds,
      ...habitCmds,
      ...roadmapCmds,
      ...surahCmds,
      ...themeCmds,
    ];
  }, [
    chapters,
    digitalNotes,
    exams,
    flashcards,
    goals,
    habits,
    isBn,
    onNavigate,
    onOpenCalculator,
    onOpenScholarCard,
    onPlaySurah,
    onQuickStartFocus,
    onSelectTheme,
    onToggleSidebar,
    sidebarOpen,
    tasks,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 11);
    return commands
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.group.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[120] bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="fm-card w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-accent)' }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].action();
                onClose();
              }
            }}
            placeholder={
              isBn
                ? 'অ্যাপ, টাস্ক, পরীক্ষা, অধ্যায় বা রোডম্যাপ খুঁজুন...'
                : 'Search pages, tasks, exams, chapters, or roadmap...'
            }
            className="w-full bg-transparent outline-none text-sm"
            style={{ color: 'var(--fm-text)' }}
          />
          <span
            className="text-[10px] font-mono-num px-2 py-1 rounded border shrink-0"
            style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
          >
            ESC
          </span>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching items found.'}
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors"
                style={{ background: 'transparent' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--fm-accent-soft)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-accent)' }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.title}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--fm-muted)' }}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider shrink-0" style={{ color: 'var(--fm-muted)' }}>
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px]"
          style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
        >
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3" /> ZIHNORA Quick Search
          </span>
          <span>Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
};
