import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Droplets,
  Dumbbell,
  HeartPulse,
  Moon,
  NotebookPen,
  Plus,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  BookItem,
  ExpenseEntry,
  FocusmateState,
  HabitDefinition,
  JournalEntry,
  MoodLevel,
  PersonalGoal,
  WellnessDayLog,
} from '../types';
import { ACHIEVEMENT_BADGES } from '../data/academicData';
import { createEmptyWellnessLog, getDateKey } from '../utils/storage';

interface LifeManagerProps {
  state: FocusmateState;
  onToggleHabitToday: (habitId: string) => void;
  onAddHabit: (habit: Omit<HabitDefinition, 'id' | 'createdAt'>) => void;
  onDeleteHabit: (id: string) => void;
  onUpdateWellnessToday: (patch: Partial<WellnessDayLog>) => void;
  onAddGoal: (goal: Omit<PersonalGoal, 'id' | 'createdAt'>) => void;
  onUpdateGoal: (id: string, patch: Partial<PersonalGoal>) => void;
  onDeleteGoal: (id: string) => void;
  onSaveJournal: (entry: Omit<JournalEntry, 'id' | 'updatedAt'>) => void;
  onAddBook: (book: Omit<BookItem, 'id' | 'updatedAt'>) => void;
  onUpdateBook: (id: string, patch: Partial<BookItem>) => void;
  onDeleteBook: (id: string) => void;
  onAddExpense: (entry: Omit<ExpenseEntry, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
}

type LifeTab = 'wellness' | 'goals' | 'journal' | 'budget';

export const LifeManager: React.FC<LifeManagerProps> = ({
  state,
  onToggleHabitToday,
  onAddHabit,
  onDeleteHabit,
  onUpdateWellnessToday,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onSaveJournal,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onAddExpense,
  onDeleteExpense,
}) => {
  const isBn = state.settings.language === 'bn';
  const todayKey = getDateKey();
  const [tab, setTab] = useState<LifeTab>('wellness');

  // Habits & Wellness
  const [habitName, setHabitName] = useState('');
  const todayHabits = state.habitLogs[todayKey] ?? [];
  const wellness = state.wellnessLogs[todayKey] ?? createEmptyWellnessLog();

  // Goals
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<PersonalGoal['category']>('Academic');
  const [goalDeadline, setGoalDeadline] = useState(todayKey);

  // Journal & Books
  const todayJournal = state.journals.find((j) => j.date === todayKey);
  const [jMood, setJMood] = useState<MoodLevel>(todayJournal?.mood ?? wellness.mood);
  const [jHighlight, setJHighlight] = useState(todayJournal?.highlight ?? '');
  const [jGratitude, setJGratitude] = useState(todayJournal?.gratitude ?? '');
  const [jNotes, setJNotes] = useState(todayJournal?.notes ?? '');
  const [jSavedNotice, setJSavedNotice] = useState(false);

  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookPages, setBookPages] = useState('200');

  // Budget
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expKind, setExpKind] = useState<'expense' | 'allowance'>('expense');
  const [expCategory, setExpCategory] = useState<ExpenseEntry['category']>('Books');

  const earnedBadges = useMemo(
    () => ACHIEVEMENT_BADGES.filter((b) => b.check(state)),
    [state]
  );

  const budgetSummary = useMemo(() => {
    let allowance = 0;
    let spent = 0;
    state.expenses.forEach((e) => {
      if (e.kind === 'allowance') allowance += e.amount;
      else spent += e.amount;
    });
    return { allowance, spent, balance: allowance - spent };
  }, [state.expenses]);

  return (
    <div className="space-y-6">
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <HeartPulse className="w-6 h-6" style={{ color: 'var(--fm-green)' }} />
            <span>{isBn ? 'জীবনযাপন, অভ্যাস ও বাজেট' : 'Life, Habits & Personal OS'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `মোট XP: ${state.xp} · অর্জিত ব্যাজ: ${earnedBadges.length}/${ACHIEVEMENT_BADGES.length}`
              : `Total XP: ${state.xp} · Badges Earned: ${earnedBadges.length}/${ACHIEVEMENT_BADGES.length}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-2xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
          {(
            [
              { id: 'wellness', label: isBn ? 'অভ্যাস ও স্বাস্থ্য' : 'Habits & Wellness' },
              { id: 'goals', label: isBn ? 'গোল ও ব্যাজ' : 'Goals & Badges' },
              { id: 'journal', label: isBn ? 'জার্নাল ও বই' : 'Journal & Books' },
              { id: 'budget', label: isBn ? 'বাজেট ও খরচ' : 'Budget & Expense' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all"
              style={{
                background: tab === item.id
                  ? 'linear-gradient(120deg, var(--fm-accent), var(--fm-cyan))'
                  : 'transparent',
                color: tab === item.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: HABITS, SLEEP, WATER & WORKOUT */}
      {tab === 'wellness' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">
                {isBn ? 'দৈনিক অভ্যাস ট্র্যাকার' : 'Daily Habit Checklist'}
              </h2>
              <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
                {todayHabits.length}/{state.habits.length}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!habitName.trim()) return;
                onAddHabit({ name: habitName.trim(), nameBn: habitName.trim(), targetPerWeek: 7 });
                setHabitName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder={isBn ? 'নতুন অভ্যাস যোগ করুন...' : 'Add custom daily habit...'}
                className="fm-input flex-1 px-3 py-2 text-xs"
              />
              <button type="submit" className="fm-btn-primary px-3.5 py-2 text-xs cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-2">
              {state.habits.map((h) => {
                const done = todayHabits.includes(h.id);
                return (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-all hover:border-[var(--fm-accent)]/50"
                    style={{
                      background: done
                        ? 'linear-gradient(120deg, color-mix(in srgb, var(--fm-green) 11%, var(--fm-input)), var(--fm-input))'
                        : 'var(--fm-input)',
                      borderColor: done
                        ? 'color-mix(in srgb, var(--fm-green) 42%, var(--fm-line))'
                        : 'var(--fm-line)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleHabitToday(h.id)}
                      className="flex items-center gap-3 flex-1 text-left cursor-pointer"
                    >
                      <CheckCircle2
                        className="w-5 h-5 shrink-0 transition-transform active:scale-95"
                        style={{ color: done ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                      />
                      <span className="text-xs font-bold">{isBn ? h.nameBn : h.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(h.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer transition-colors"
                      style={{ color: 'var(--fm-red)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="xl:col-span-6 fm-card p-6 space-y-5">
            <h2 className="font-display text-lg font-extrabold">
              {isBn ? 'ঘুম, পানি, মুড ও ব্যায়াম' : 'Sleep, Hydration, Mood & Workout'}
            </h2>

            {/* Sleep */}
            <div className="p-4 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <Moon className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                  <span>{isBn ? 'আজকের ঘুম (ঘণ্টা)' : 'Sleep Hours'}</span>
                </span>
                <span className="font-mono-num" style={{ color: 'var(--fm-cyan)' }}>{wellness.sleepHours}h</span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={0.5}
                value={wellness.sleepHours}
                onChange={(e) => onUpdateWellnessToday({ sleepHours: Number(e.target.value) })}
                className="w-full accent-[var(--fm-cyan)] cursor-pointer"
              />
            </div>

            {/* Water */}
            <div className="p-4 rounded-xl border flex items-center justify-between" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-2 text-xs font-bold">
                <Droplets className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
                <span>{isBn ? 'পানি পান (গ্লাস)' : 'Hydration (Glasses)'}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateWellnessToday({ waterGlasses: Math.max(0, wellness.waterGlasses - 1) })}
                  className="fm-btn-secondary px-2.5 py-1 text-xs font-mono-num cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono-num font-extrabold text-sm w-8 text-center">{wellness.waterGlasses}</span>
                <button
                  type="button"
                  onClick={() => onUpdateWellnessToday({ waterGlasses: wellness.waterGlasses + 1 })}
                  className="fm-btn-primary px-2.5 py-1 text-xs font-mono-num cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Mood & Workout */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="text-xs font-bold">{isBn ? 'আজকের মুড' : 'Daily Mood'}</div>
                <select
                  value={wellness.mood}
                  onChange={(e) => onUpdateWellnessToday({ mood: e.target.value as MoodLevel })}
                  className="fm-input w-full px-2.5 py-1.5 text-xs capitalize"
                >
                  <option value="great">Great / Focused</option>
                  <option value="good">Good / Calm</option>
                  <option value="okay">Okay / Steady</option>
                  <option value="low">Low / Tired</option>
                </select>
              </div>

              <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                  <span>{isBn ? 'ওয়ার্কআউট (মি.)' : 'Workout (min)'}</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={wellness.workoutMinutes}
                  onChange={(e) => onUpdateWellnessToday({ workoutMinutes: Math.max(0, Number(e.target.value) || 0) })}
                  className="fm-input w-full px-2.5 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: PERSONAL GOALS & ACHIEVEMENT BADGES */}
      {tab === 'goals' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Target className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'মাসিক ও ব্যক্তিগত গোল' : 'Personal Goal Planner'}</span>
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!goalTitle.trim()) return;
                onAddGoal({
                  title: goalTitle.trim(),
                  category: goalCategory,
                  deadline: goalDeadline,
                  progressPercent: 0,
                  done: false,
                });
                setGoalTitle('');
              }}
              className="space-y-2.5"
            >
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder={isBn ? 'লক্ষ্য লিখুন (যেমন: বায়োলজি ফুল রিভিশন)...' : 'Goal title (e.g., Complete Organic Chemistry)...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={goalCategory}
                  onChange={(e) => setGoalCategory(e.target.value as PersonalGoal['category'])}
                  className="fm-input px-2.5 py-2 text-xs"
                >
                  <option value="Academic">Academic</option>
                  <option value="Faith">Faith</option>
                  <option value="Health">Health</option>
                  <option value="Skill">Skill</option>
                </select>
                <input
                  type="date"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                  className="fm-input px-2.5 py-2 text-xs font-mono-num"
                />
                <button type="submit" className="fm-btn-primary px-3 py-2 text-xs cursor-pointer">
                  {isBn ? 'গোল যোগ' : 'Add Goal'}
                </button>
              </div>
            </form>

            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {state.goals.length === 0 ? (
                <div className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কোনো পার্সোনাল গোল যুক্ত নেই।' : 'No personal goals added yet.'}
                </div>
              ) : (
                state.goals.map((g) => (
                  <div key={g.id} className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: g.done ? 'var(--fm-green)' : 'var(--fm-line)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold">{g.title}</div>
                        <div className="text-[10px]" style={{ color: 'var(--fm-cyan)' }}>
                          {g.category} · Due {g.deadline}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(g.id)}
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={g.progressPercent}
                        onChange={(e) => {
                          const p = Number(e.target.value);
                          onUpdateGoal(g.id, { progressPercent: p, done: p >= 100 });
                        }}
                        className="flex-1 accent-[var(--fm-green)] cursor-pointer"
                      />
                      <span className="font-mono-num text-xs font-bold w-10 text-right">{g.progressPercent}%</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Award className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'মাইলফলক ও অর্জনসমূহ' : 'Achievement Milestones'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACHIEVEMENT_BADGES.map((b) => {
                const unlocked = b.check(state);
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border space-y-1.5"
                    style={{
                      background: unlocked ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                      borderColor: unlocked ? 'var(--fm-gold)' : 'var(--fm-line)',
                      opacity: unlocked ? 1 : 0.6,
                    }}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span style={{ color: unlocked ? 'var(--fm-gold)' : 'var(--fm-text)' }}>
                        {isBn ? b.titleBn : b.titleEn}
                      </span>
                      <span className="font-mono-num text-[11px]" style={{ color: 'var(--fm-cyan)' }}>
                        +{b.xpReward} XP
                      </span>
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? b.descBn : b.descEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: JOURNAL & BOOK SHELF */}
      {tab === 'journal' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <NotebookPen className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? `দৈনিক জার্নাল (${todayKey})` : `Daily Journal (${todayKey})`}</span>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveJournal({
                  date: todayKey,
                  mood: jMood,
                  highlight: jHighlight.trim(),
                  gratitude: jGratitude.trim(),
                  notes: jNotes.trim(),
                });
                setJSavedNotice(true);
                window.setTimeout(() => setJSavedNotice(false), 2000);
              }}
              className="space-y-3"
            >
              <select
                value={jMood}
                onChange={(e) => setJMood(e.target.value as MoodLevel)}
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="great">Mood: Great</option>
                <option value="good">Mood: Good</option>
                <option value="okay">Mood: Okay</option>
                <option value="low">Mood: Low</option>
              </select>
              <input
                type="text"
                value={jHighlight}
                onChange={(e) => setJHighlight(e.target.value)}
                placeholder={isBn ? 'আজকের সেরা অর্জন / হাইলাইট...' : "Today's key win or highlight..."}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <input
                type="text"
                value={jGratitude}
                onChange={(e) => setJGratitude(e.target.value)}
                placeholder={isBn ? 'শুকরিয়া / কৃতজ্ঞতা (Alhamdulillah for...)' : 'Gratitude (Alhamdulillah for...)'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={jNotes}
                onChange={(e) => setJNotes(e.target.value)}
                placeholder={isBn ? 'ব্যক্তিগত ভাবনা ও নোট...' : 'Personal reflection & thoughts...'}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
              <div className="flex items-center justify-between">
                {jSavedNotice ? (
                  <span className="text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
                    {isBn ? 'জার্নাল সেভ হয়েছে!' : 'Journal saved!'}
                  </span>
                ) : <span />}
                <button type="submit" className="fm-btn-primary px-4 py-2 text-xs cursor-pointer">
                  {isBn ? 'জার্নাল সেভ করুন' : 'Save Entry'}
                </button>
              </div>
            </form>
          </section>

          <section className="xl:col-span-6 fm-card p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <BookOpen className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'পার্সোনাল বুকশেলফ' : 'Reading & Book Collection'}</span>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bookTitle.trim()) return;
                onAddBook({
                  title: bookTitle.trim(),
                  author: bookAuthor.trim() || 'Unknown',
                  category: 'Study / Growth',
                  totalPages: Math.max(10, Number(bookPages) || 200),
                  currentPage: 0,
                  status: 'reading',
                });
                setBookTitle('');
                setBookAuthor('');
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder={isBn ? 'বইয়ের নাম...' : 'Book title...'}
                className="fm-input sm:col-span-5 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                placeholder={isBn ? 'লেখক' : 'Author'}
                className="fm-input sm:col-span-3 px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={bookPages}
                onChange={(e) => setBookPages(e.target.value)}
                placeholder="Pages"
                className="fm-input sm:col-span-2 px-2.5 py-2 text-xs font-mono-num"
              />
              <button type="submit" className="fm-btn-primary sm:col-span-2 py-2 px-3 text-xs cursor-pointer">
                {isBn ? 'যোগ' : 'Add'}
              </button>
            </form>

            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {state.books.length === 0 ? (
                <div className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বুকশেলফে কোনো বই যুক্ত নেই।' : 'No books tracked yet.'}
                </div>
              ) : (
                state.books.map((bk) => (
                  <div key={bk.id} className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold">{bk.title}</div>
                        <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                          {bk.author} · {bk.currentPage}/{bk.totalPages} pages
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteBook(bk.id)}
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={bk.totalPages}
                      value={bk.currentPage}
                      onChange={(e) => {
                        const page = Number(e.target.value);
                        onUpdateBook(bk.id, {
                          currentPage: page,
                          status: page >= bk.totalPages ? 'completed' : 'reading',
                        });
                      }}
                      className="w-full accent-[var(--fm-gold)] cursor-pointer"
                    />
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: STUDENT EXPENSE & BUDGET MANAGER */}
      {tab === 'budget' && (
        <section className="fm-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Wallet className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'স্টুডেন্ট বাজেট ও খরচ হিসাব' : 'Personal Expense & Budget Tracker'}</span>
            </h2>
            <div className="flex flex-wrap gap-3 font-mono-num text-xs">
              <span style={{ color: 'var(--fm-green)' }}>+{budgetSummary.allowance} ৳ In</span>
              <span style={{ color: 'var(--fm-red)' }}>-{budgetSummary.spent} ৳ Out</span>
              <span className="font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                Net: {budgetSummary.balance} ৳
              </span>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(expAmount);
              if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
              onAddExpense({
                title: expTitle.trim(),
                category: expCategory,
                amount: amt,
                date: todayKey,
                kind: expKind,
              });
              setExpTitle('');
              setExpAmount('');
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <input
              type="text"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder={isBn ? 'খাত (যেমন: বই, কোচিং, নাস্তা)...' : 'Description (e.g., Physics guide book)...'}
              className="fm-input sm:col-span-4 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder={isBn ? 'পরিমাণ (৳)' : 'Amount'}
              className="fm-input sm:col-span-2 px-3 py-2 text-xs font-mono-num"
            />
            <select
              value={expKind}
              onChange={(e) => setExpKind(e.target.value as 'expense' | 'allowance')}
              className="fm-input sm:col-span-2 px-2.5 py-2 text-xs"
            >
              <option value="expense">{isBn ? 'খরচ (-)' : 'Expense (-)'}</option>
              <option value="allowance">{isBn ? 'হাতখরচ (+)' : 'Allowance (+)'}</option>
            </select>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseEntry['category'])}
              className="fm-input sm:col-span-2 px-2.5 py-2 text-xs"
            >
              <option value="Books">Books</option>
              <option value="Course">Course</option>
              <option value="Food">Food</option>
              <option value="Transport">Transport</option>
              <option value="Other">Other</option>
            </select>
            <button type="submit" className="fm-btn-primary sm:col-span-2 py-2 px-3 text-xs cursor-pointer">
              {isBn ? 'যোগ করুন' : 'Log'}
            </button>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {state.expenses.length === 0 ? (
              <div className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো কোনো আয় বা খরচের হিসাব যুক্ত নেই।' : 'No budget entries recorded yet.'}
              </div>
            ) : (
              state.expenses.map((item) => (
                <div key={item.id} className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div>
                    <div className="font-bold">{item.title}</div>
                    <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                      {item.date} · {item.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num font-extrabold" style={{ color: item.kind === 'allowance' ? 'var(--fm-green)' : 'var(--fm-red)' }}>
                      {item.kind === 'allowance' ? '+' : '-'}{item.amount} ৳
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(item.id)}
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
        </section>
      )}
    </div>
  );
};
