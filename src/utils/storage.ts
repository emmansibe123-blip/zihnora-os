import type {
  AcademicLevel,
  DashboardWidgetPrefs,
  DayStats,
  FocusModeType,
  FocusmateState,
  HabitDefinition,
  LocalAccount,
  QuranHifzState,
  SalahDayLog,
  SalahSettings,
  Settings,
  StrictScheduleSlot,
  StudentProfile,
  WellnessDayLog,
} from '../types';
import { computeSalahTimes, DEFAULT_SALAH_SETTINGS, formatDecimalHour } from './salah';

export const STORAGE_KEY = 'focusmate_v4_state';
export const LEGACY_STORAGE_KEY = 'focusmate_pro';
export const ACCOUNTS_STORAGE_KEY = 'zihnora_accounts_v1';
export const ACTIVE_SESSION_AUTH_KEY = 'zihnora_auth_session_v1';
export const CREATOR_ADMIN_LOCAL_HASH_KEY = 'zihnora_creator_admin_hash_v1';

export interface BatchCatalogItem {
  code: string;
  tag: string;
  titleEn: string;
  titleBn: string;
  level: AcademicLevel;
}

export const BATCH_CATALOG: BatchCatalogItem[] = [
  {
    code: 'ZHN-JR26',
    tag: 'Junior Foundation 26',
    titleEn: 'Class 6–8 Science & Math Core Batch',
    titleBn: '৬ষ্ঠ–৮ম শ্রেণি ফাউন্ডেশন ব্যাচ',
    level: 'junior',
  },
  {
    code: 'ZHN-SSC26',
    tag: 'SSC Power Batch 26',
    titleEn: 'SSC Board Full Prep & CQ-MCQ Batch',
    titleBn: 'এসএসসি বোর্ড পূর্ণাঙ্গ প্রস্তুতি ব্যাচ',
    level: 'ssc',
  },
  {
    code: 'ZHN-HSC26',
    tag: 'HSC Academic 26',
    titleEn: 'HSC Science Physics-Chem-Bio-Math Batch',
    titleBn: 'এইচএসসি সায়েন্স একাডেমিক ব্যাচ',
    level: 'hsc',
  },
  {
    code: 'ZHN-MED26',
    tag: 'Admission Special 26',
    titleEn: 'Medical & Engineering Admission Master Batch',
    titleBn: 'মেডিকেল ও ইঞ্জিনিয়ারিং এডমিশন ব্যাচ',
    level: 'admission',
  },
];

const CUSTOM_BATCHES_STORAGE_KEY = 'zihnora_custom_batches';

export function loadCustomBatches(): BatchCatalogItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BATCHES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (b: BatchCatalogItem) => b?.code?.toUpperCase() !== 'ZHN-ACS26'
        );
      }
    }
  } catch {}
  return [];
}

export function saveCustomBatches(batches: BatchCatalogItem[]): void {
  try {
    localStorage.setItem(CUSTOM_BATCHES_STORAGE_KEY, JSON.stringify(batches));
  } catch {}
}

export function getAllBatches(): BatchCatalogItem[] {
  const custom = loadCustomBatches();
  const existingCodes = new Set(BATCH_CATALOG.map((b) => b.code.toUpperCase()));
  const extra = custom.filter((b) => !existingCodes.has(b.code.toUpperCase()));
  return [...BATCH_CATALOG, ...extra];
}

export function matchBatchCode(rawCode: string): BatchCatalogItem | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;
  const all = getAllBatches();
  return all.find((b) => b.code.toUpperCase() === normalized) ?? null;
}

export const DEFAULT_SUBJECTS: string[] = [
  'Physics',
  'Chemistry',
  'Biology',
  'Higher Mathematics',
  'English',
  'Bangla',
  'ICT',
];

export const FOCUS_PRESETS = [15, 25, 30, 35, 45, 60, 90, 120, 180, 240];

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetPrefs = {
  targetProgress: true,
  reflection: true,
  nextSalah: true,
  weeklyTrend: true,
  todayTasks: true,
  topSubjects: true,
  habitSnapshot: true,
};

export const DEFAULT_HABITS: HabitDefinition[] = [
  { id: 'hab-quran', name: 'Daily Quran Reading', nameBn: 'দৈনিক কুরআন তিলাওয়াত', targetPerWeek: 7, createdAt: 1 },
  { id: 'hab-water', name: '8 Glasses Hydration', nameBn: '৮ গ্লাস পানি পান', targetPerWeek: 7, createdAt: 2 },
  { id: 'hab-recall', name: 'Active Recall / Revision', nameBn: 'অ্যাক্টিভ রিকল রিভিশন', targetPerWeek: 6, createdAt: 3 },
];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'midnight-blue',
  language: 'en',
  dailyTarget: 120,
  defaultFocusMinutes: 35,
  defaultFocusMode: 'pomodoro',
  breakMode: 'auto',
  customBreakMinutes: 10,
  soundEnabled: true,
  soundVolume: 0.75,
  focusStartSound: true,
  breakStartSound: true,
  sessionAlarm: true,
  breakAlarm: true,
  ambientSound: 'off',
  ambientVolume: 0.45,
  notificationsEnabled: true,
  fullscreenOnFocus: true,
  exitChallengeEnabled: true,
  challengeCategory: 'Random',
  challengeDifficulty: 'Advanced',
  ownerName: 'My ZIHNORA Space',
  onlyMeLockEnabled: false,
  passcodeHash: null,
  lockOnOpen: true,
  customCursorEnabled: true,
  animationsEnabled: true,
  selectedSurahNumber: 1,
  academicMode: 'hsc',
  academicLevel: 'hsc',
  userRole: 'user',
  unlockedBatches: [],
  customAppName: 'ZIHNORA',
  customAccentHex: null,
  reducedMotion: false,
  highContrast: false,
  fontScale: 'normal',
  autoSalahSky: true,
  skyPhaseOverride: 'auto',
  dashboardWidgets: { ...DEFAULT_DASHBOARD_WIDGETS },
};

export const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  fullName: 'Student Scholar',
  email: '',
  phone: '',
  dateOfBirth: '',
  gender: 'Male',
  bloodGroup: 'O+',
  nationality: 'Bangladeshi',
  religion: 'Islam',
  presentAddress: '',
  permanentAddress: '',
  targetExam: 'Medical / Engineering Admission',
  motto: 'Discipline today shapes tomorrow.',
  avatarDataUrl: null,
  joinedAt: new Date().toLocaleDateString('en-CA'),
  academicLevel: 'hsc',

  sscBoard: 'Dhaka',
  sscGroup: 'Science',
  sscYear: '2024',
  sscRoll: '',
  sscReg: '',
  sscGpa: '',
  sscSchool: '',

  hscBoard: 'Dhaka',
  hscGroup: 'Science',
  hscYear: '2026',
  hscRoll: '',
  hscReg: '',
  hscGpa: '',
  hscCollege: '',

  fatherName: '',
  fatherOccupation: '',
  fatherPhone: '',
  motherName: '',
  motherOccupation: '',
  motherPhone: '',
  guardianName: '',
  emergencyContact: '',
  homeDistrict: 'Dhaka',
};

export function createAutoFajrSchedule(salahSettings: SalahSettings): StrictScheduleSlot {
  const times = computeSalahTimes(new Date(), salahSettings);
  const startDec = times.Fajr + 20 / 60;
  const endDec = startDec + 60 / 60;
  const toHHMM = (dec: number) => {
    const mins = Math.round(((dec % 24) + 24) % 24 * 60) % (24 * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  };
  return {
    id: 'sched-auto-fajr',
    title: `Post-Fajr Barakah Study (${formatDecimalHour(startDec)})`,
    subject: 'Higher Mathematics',
    startTime: toHHMM(startDec),
    endTime: toHHMM(endDec),
    durationMinutes: 60,
    strictAntiSwitch: true,
    autoFullscreen: true,
    enabled: true,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    isAutoFajr: true,
  };
}

export const DEFAULT_SCHEDULES: StrictScheduleSlot[] = [
  createAutoFajrSchedule(DEFAULT_SALAH_SETTINGS),
  {
    id: 'sched-evening-core',
    title: 'Evening Problem Solving Lock',
    subject: 'Physics',
    startTime: '19:30',
    endTime: '21:00',
    durationMinutes: 45,
    strictAntiSwitch: true,
    autoFullscreen: true,
    enabled: true,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  },
];

export function createEmptySalahLog(): SalahDayLog {
  return {
    Fajr: false,
    Dhuhr: false,
    Asr: false,
    Maghrib: false,
    Isha: false,
    jamaahCount: 0,
  };
}

export function createEmptyWellnessLog(): WellnessDayLog {
  return {
    sleepHours: 7,
    waterGlasses: 0,
    mood: 'good',
    workoutMinutes: 0,
    workoutType: '',
  };
}

export function createDefaultQuranHifz(): QuranHifzState {
  return {
    juzCompleted: [],
    lastSurahRead: 1,
    hifzRevisions: [],
    ramadanDaysDone: [],
    naflToday: {
      dateKey: new Date().toLocaleDateString('en-CA'),
      tahajjud: false,
      duha: false,
      witr: false,
      charity: false,
      dhikrCount: 0,
    },
  };
}

export function createInitialState(): FocusmateState {
  return {
    days: {},
    history: [],
    tasks: [],
    notes: [],
    exams: [],
    chapters: [],
    flashcards: [],
    digitalNotes: [],
    mistakes: [],
    mockTests: [],
    resources: [],
    creatorPacks: [],
    contentVersion: 1,
    distractionLogs: [],
    spacedRepetition: [],
    review: {
      nextWeekGoal: '',
      weeklyReflection: '',
      monthlyGoal: '',
      monthlyReflection: '',
      updatedAt: Date.now(),
    },
    customSubjects: [],
    schedules: [...DEFAULT_SCHEDULES],
    salahLogs: {},
    adhkarLogs: {},
    quranHifz: createDefaultQuranHifz(),
    salahSettings: { ...DEFAULT_SALAH_SETTINGS, autoPrayerPause: true },
    habits: [...DEFAULT_HABITS],
    habitLogs: {},
    wellnessLogs: {},
    goals: [],
    journals: [],
    books: [],
    expenses: [],
    studentProfile: { ...DEFAULT_STUDENT_PROFILE },
    entertainStats: {
      memoryBestLevel: 0,
      stroopBestScore: 0,
      triviaCorrect: 0,
      breathingSessions: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
    activeSession: null,
    lastBackupAt: null,
    longestStreakEver: 0,
    xp: 0,
    unlockedAchievements: [],
    bookmarkedReflections: [],
  };
}

export function getDateKey(date = new Date()): string {
  return date.toLocaleDateString('en-CA');
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const d = new Date(`${dateKey}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return getDateKey(d);
}

export function createEmptyDay(): DayStats {
  return {
    focusMinutes: 0,
    breakMinutes: 0,
    sessions: 0,
    cycles: 0,
    longestSession: 0,
    subjects: {},
  };
}

export function computeSmartBreakMinutes(focusMinutes: number): number {
  if (focusMinutes <= 45) return 5;
  const approx = Math.round(focusMinutes / 6);
  return Math.max(5, Math.round(approx / 5) * 5);
}

export function resolveBreakMinutes(
  focusMinutes: number,
  settings: Settings,
  modeOverride?: FocusModeType
): number {
  const mode = modeOverride ?? settings.defaultFocusMode;
  if (mode === 'deep-work' || mode === 'online-class') return 0;
  if (settings.breakMode === 'custom') {
    return Math.max(1, Math.min(120, settings.customBreakMinutes));
  }
  return computeSmartBreakMinutes(focusMinutes);
}

export function formatSecondsClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFocusDuration(minutes: number, isBn = false): string {
  const safeMins = Math.max(0, Math.round(minutes));
  if (safeMins >= 60) {
    const hrs = Math.floor(safeMins / 60);
    const rem = safeMins % 60;
    if (isBn) {
      return rem > 0 ? `${hrs} ঘ. ${rem} মি.` : `${hrs} ঘণ্টা`;
    }
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }
  return isBn ? `${safeMins} মি.` : `${safeMins}m`;
}

export function mergeWithDefaults(parsed: Partial<FocusmateState>): FocusmateState {
  const fallback = createInitialState();
  const salahSettings: SalahSettings = {
    ...DEFAULT_SALAH_SETTINGS,
    autoPrayerPause: true,
    ...(parsed.salahSettings ?? {}),
  };
  const existingSchedules: StrictScheduleSlot[] = Array.isArray(parsed.schedules)
    ? parsed.schedules
    : [...DEFAULT_SCHEDULES];
  const hasFajrSlot = existingSchedules.some((s) => s.id === 'sched-auto-fajr' || s.isAutoFajr);
  const syncedSchedules = hasFajrSlot
    ? existingSchedules
    : [createAutoFajrSchedule(salahSettings), ...existingSchedules];

  const mergedSettings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    unlockedBatches: Array.isArray(parsed.settings?.unlockedBatches)
      ? parsed.settings.unlockedBatches.filter(
          (code) => String(code).trim().toUpperCase() !== 'ZHN-ACS26'
        )
      : [],
    userRole: parsed.settings?.userRole === 'admin' ? 'admin' : 'user',
    academicLevel: parsed.settings?.academicLevel ?? (parsed.settings?.academicMode === 'medical' ? 'admission' : 'hsc'),
    dashboardWidgets: {
      ...DEFAULT_DASHBOARD_WIDGETS,
      ...(parsed.settings?.dashboardWidgets ?? {}),
    },
  };

  return {
    days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    exams: Array.isArray(parsed.exams) ? parsed.exams : [],
    chapters: Array.isArray(parsed.chapters) ? parsed.chapters : [],
    flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
    digitalNotes: Array.isArray(parsed.digitalNotes) ? parsed.digitalNotes : [],
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    mockTests: Array.isArray(parsed.mockTests) ? parsed.mockTests : [],
    resources: Array.isArray(parsed.resources) ? parsed.resources : [],
    creatorPacks: Array.isArray(parsed.creatorPacks) ? parsed.creatorPacks : [],
    contentVersion: typeof parsed.contentVersion === 'number' ? parsed.contentVersion : 1,
    distractionLogs: Array.isArray(parsed.distractionLogs) ? parsed.distractionLogs : [],
    spacedRepetition: Array.isArray(parsed.spacedRepetition) ? parsed.spacedRepetition : [],
    review: { ...fallback.review, ...(parsed.review ?? {}) },
    customSubjects: Array.isArray(parsed.customSubjects) ? parsed.customSubjects : [],
    schedules: syncedSchedules,
    salahLogs: parsed.salahLogs && typeof parsed.salahLogs === 'object' ? parsed.salahLogs : {},
    adhkarLogs: parsed.adhkarLogs && typeof parsed.adhkarLogs === 'object' ? parsed.adhkarLogs : {},
    quranHifz: { ...createDefaultQuranHifz(), ...(parsed.quranHifz ?? {}) },
    salahSettings,
    habits: Array.isArray(parsed.habits) && parsed.habits.length > 0 ? parsed.habits : [...DEFAULT_HABITS],
    habitLogs: parsed.habitLogs && typeof parsed.habitLogs === 'object' ? parsed.habitLogs : {},
    wellnessLogs: parsed.wellnessLogs && typeof parsed.wellnessLogs === 'object' ? parsed.wellnessLogs : {},
    goals: Array.isArray(parsed.goals) ? parsed.goals : [],
    journals: Array.isArray(parsed.journals) ? parsed.journals : [],
    books: Array.isArray(parsed.books) ? parsed.books : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    studentProfile: { ...DEFAULT_STUDENT_PROFILE, ...(parsed.studentProfile ?? {}) },
    entertainStats: {
      ...fallback.entertainStats,
      ...(parsed.entertainStats ?? {}),
    },
    settings: mergedSettings,
    activeSession: parsed.activeSession
      ? !parsed.activeSession.strictScheduleMode || parsed.activeSession.mode === 'online-class'
        ? {
            ...parsed.activeSession,
            tabLeaveCount: 0,
            totalAwaySeconds: 0,
            awayStartedAt: null,
          }
        : parsed.activeSession
      : null,
    lastBackupAt: parsed.lastBackupAt ?? null,
    longestStreakEver: parsed.longestStreakEver ?? 0,
    xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    bookmarkedReflections: Array.isArray(parsed.bookmarkedReflections) ? parsed.bookmarkedReflections : [],
  };
}

export function loadState(): FocusmateState {
  const fallback = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return mergeWithDefaults(JSON.parse(raw));
    }

    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const days: Record<string, DayStats> = {};
      if (legacy.days && typeof legacy.days === 'object') {
        for (const [key, val] of Object.entries(legacy.days)) {
          const entry = val as { minutes?: number; sessions?: number };
          days[key] = {
            focusMinutes: entry.minutes ?? 0,
            breakMinutes: 0,
            sessions: entry.sessions ?? 0,
            cycles: entry.sessions ?? 0,
            longestSession: entry.minutes ?? 0,
            subjects: {},
          };
        }
      }
      const tasks = Array.isArray(legacy.tasks)
        ? legacy.tasks.map((t: Record<string, unknown>) => ({
            id: String(t.id ?? Date.now()),
            title: String(t.title ?? ''),
            subject: t.subject === 'Higher Math' ? 'Higher Mathematics' : String(t.subject ?? 'Other'),
            priority: 'Medium' as const,
            date: String(t.date ?? getDateKey()),
            done: Boolean(t.done),
            createdAt: Date.now(),
          }))
        : [];
      return {
        ...fallback,
        days,
        tasks,
        settings: {
          ...DEFAULT_SETTINGS,
          defaultFocusMinutes: legacy.selected ?? 35,
          dailyTarget: legacy.settings?.target ?? 120,
          sessionAlarm: legacy.settings?.alarm ?? true,
          fullscreenOnFocus: legacy.settings?.fullscreen ?? true,
          exitChallengeEnabled: legacy.settings?.exit ?? true,
        },
      };
    }
  } catch {
    // Fallback to initial state if storage is corrupted
  }
  return fallback;
}

export function saveState(state: FocusmateState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalAccounts(): LocalAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalAccounts(accounts: LocalAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore quota errors
  }
}

export function getActiveAuthUserId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SESSION_AUTH_KEY);
  } catch {
    return null;
  }
}

export function setActiveAuthUserId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_SESSION_AUTH_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_SESSION_AUTH_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getRecentDateKeys(count: number): string[] {
  const keys: string[] = [];
  const today = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function calculateStreak(days: Record<string, DayStats>): number {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 366; i++) {
    const key = getDateKey(cursor);
    const stat = days[key];
    if (stat && stat.sessions > 0) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function daysUntilDate(targetDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${targetDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export async function hashPasscode(passcode: string): Promise<string> {
  const input = `focusmate-only-me::${passcode.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export async function compressStudyImageForAI(
  file: Blob
): Promise<{ mimeType: string; data: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        let width = img.width;
        let height = img.height;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve({
          mimeType: 'image/jpeg',
          data: base64,
          previewUrl: dataUrl,
        });
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}
