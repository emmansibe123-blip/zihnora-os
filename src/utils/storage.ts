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
    titleEn: 'Class 6–8 Foundation Batch 26',
    titleBn: '৬ষ্ঠ–৮ম শ্রেণি ফাউন্ডেশন ব্যাচ ২৬',
    level: 'junior',
  },
  {
    code: 'ZHN-SSC26',
    tag: 'SSC Power Batch 26',
    titleEn: 'SSC Board Full Prep Batch 26',
    titleBn: 'এসএসসি বোর্ড প্রস্তুতি ব্যাচ ২৬',
    level: 'ssc',
  },
  {
    code: 'ZHN-SSC27',
    tag: 'SSC Power Batch 27',
    titleEn: 'SSC Board Full Prep Batch 27',
    titleBn: 'এসএসসি বোর্ড প্রস্তুতি ব্যাচ ২৭',
    level: 'ssc',
  },
  {
    code: 'ZHN-HSC26',
    tag: 'HSC Academic 26',
    titleEn: 'HSC Science & Core Batch 26',
    titleBn: 'এইচএসসি একাডেমিক ব্যাচ ২৬',
    level: 'hsc',
  },
  {
    code: 'ZHN-HSC27',
    tag: 'HSC Academic 27',
    titleEn: 'HSC Science & Core Batch 27',
    titleBn: 'এইচএসসি একাডেমিক ব্যাচ ২৭',
    level: 'hsc',
  },
  {
    code: 'ZHN-HSC28',
    tag: 'HSC Academic 28',
    titleEn: 'HSC Science & Core Batch 28',
    titleBn: 'এইচএসসি একাডেমিক ব্যাচ ২৮',
    level: 'hsc',
  },
  {
    code: 'ZHN-MED26',
    tag: 'Admission Special 26',
    titleEn: 'Medical & Engineering Admission Batch 26',
    titleBn: 'মেডিকেল ও ইঞ্জিনিয়ারিং এডমিশন ব্যাচ ২৬',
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

export function normalizeBatchToken(rawCode: string): string {
  return rawCode
    .trim()
    .toUpperCase()
    .replace(/^(ZIHNORA|ZHN)[-\s_]*/, '')
    .replace(/[\s_-]+/g, '');
}

export function matchBatchCode(rawCode: string): BatchCatalogItem | null {
  const cleaned = rawCode.trim().toUpperCase();
  if (!cleaned || cleaned.length < 3) return null;

  const all = getAllBatches();
  const exact = all.find(
    (b) => b.code.toUpperCase() === cleaned || b.tag.toUpperCase() === cleaned
  );
  if (exact) return exact;

  const normInput = normalizeBatchToken(cleaned);
  const byNorm = all.find(
    (b) => normalizeBatchToken(b.code) === normInput || normalizeBatchToken(b.tag) === normInput
  );
  if (byNorm) return byNorm;

  // Dynamic zero-limit parser: supports ANY batch year (e.g. HSC27, HSC28, HSC2029, SSC28, JR27, MED28, ENG27, VAR28)
  const dynMatch = normInput.match(/^(HSC|SSC|JR|JUNIOR|CLASS[6-8]|MED|MEDICAL|ENG|ENGINEERING|AD|ADM|ADMISSION|VAR|VARSITY)(\d{2,4})$/);
  if (dynMatch) {
    const rawPrefix = dynMatch[1];
    const yearSuffix = dynMatch[2].slice(-2);
    if (rawPrefix === 'HSC') {
      return {
        code: `ZHN-HSC${yearSuffix}`,
        tag: `HSC Batch ${yearSuffix}`,
        titleEn: `HSC Academic Batch ${yearSuffix}`,
        titleBn: `এইচএসসি ২০২${yearSuffix.startsWith('2') ? yearSuffix.slice(1) : yearSuffix} (ব্যাচ ${yearSuffix})`,
        level: 'hsc',
      };
    }
    if (rawPrefix === 'SSC') {
      return {
        code: `ZHN-SSC${yearSuffix}`,
        tag: `SSC Batch ${yearSuffix}`,
        titleEn: `SSC Board Prep Batch ${yearSuffix}`,
        titleBn: `এসএসসি ব্যাচ ${yearSuffix}`,
        level: 'ssc',
      };
    }
    if (rawPrefix === 'JR' || rawPrefix === 'JUNIOR' || rawPrefix.startsWith('CLASS')) {
      return {
        code: `ZHN-JR${yearSuffix}`,
        tag: `Junior Batch ${yearSuffix}`,
        titleEn: `Class 6–8 Foundation Batch ${yearSuffix}`,
        titleBn: `৬ষ্ঠ–৮ম শ্রেণি ব্যাচ ${yearSuffix}`,
        level: 'junior',
      };
    }
    return {
      code: `ZHN-${rawPrefix.slice(0, 3)}${yearSuffix}`,
      tag: `Admission Batch ${yearSuffix}`,
      titleEn: `Admission Special Batch ${yearSuffix}`,
      titleBn: `এডমিশন স্পেশাল ব্যাচ ${yearSuffix}`,
      level: 'admission',
    };
  }

  // Also allow matching any valid custom prefixed code like ZHN-CUSTOM27 or ZIHNORA-BATCHX
  if (/^(ZHN|ZIHNORA)-[A-Z0-9_-]{3,24}$/.test(cleaned)) {
    const inferredLevel: AcademicLevel = cleaned.includes('SSC')
      ? 'ssc'
      : cleaned.includes('JR') || cleaned.includes('JUNIOR')
        ? 'junior'
        : cleaned.includes('MED') || cleaned.includes('ENG') || cleaned.includes('ADM')
          ? 'admission'
          : 'hsc';
    return {
      code: cleaned,
      tag: cleaned,
      titleEn: `Batch ${cleaned}`,
      titleBn: `ব্যাচ অ্যাক্সেস (${cleaned})`,
      level: inferredLevel,
    };
  }

  return null;
}

export function isBatchUnlockedForStudent(
  packBatchTag: string | undefined,
  unlockedBatches: string[],
  isAdmin: boolean
): boolean {
  if (isAdmin) return false;
  if (!packBatchTag || packBatchTag === 'Public' || packBatchTag === 'Public / All') return false;
  const packNorm = normalizeBatchToken(packBatchTag);
  const meta = getAllBatches().find(
    (b) =>
      b.code === packBatchTag ||
      b.tag === packBatchTag ||
      normalizeBatchToken(b.code) === packNorm ||
      normalizeBatchToken(b.tag) === packNorm
  );
  const hasMatch = unlockedBatches.some((ub) => {
    if (ub === packBatchTag) return true;
    const ubNorm = normalizeBatchToken(ub);
    if (ubNorm === packNorm) return true;
    if (meta && (ub === meta.code || ub === meta.tag || ubNorm === normalizeBatchToken(meta.code))) {
      return true;
    }
    return false;
  });
  return !hasMatch;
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
  autoLockMinutes: 0,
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
  performanceMode: 'auto',
  highContrast: false,
  fontScale: 'normal',
  autoSalahSky: true,
  skyPhaseOverride: 'auto',
  doodlePattern: false,
  doodleOpacity: 0.22,
  bgAnimationEnabled: true,
  bgAnimationEffect: 'auto',
  bgAnimationIntensity: 'medium',
  bgParticleDensity: 60,
  bgAnimationSpeed: 1,
  snowAccumulationEnabled: true,
  snowCursorInteraction: true,
  snowThickness: 'medium',
  snowIntensity: 'medium',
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
    streakFreezeDates: [],
    xp: 0,
    unlockedAchievements: [],
    bookmarkedReflections: [],
    vocabularyProgress: undefined,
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

  const rawTheme = String(parsed.settings?.theme ?? DEFAULT_SETTINGS.theme);
  const LEGACY_THEME_MAP: Record<string, Settings['theme']> = {
    'nordic-slate': 'apple-light',
    'warm-paper': 'doodle-cream',
    'matcha-botanical': 'enchanted-forest',
    'emerald-focus': 'enchanted-forest',
    'espresso-leather': 'royal-madinah',
    'warm-sunset': 'royal-madinah',
    'arctic-mist': 'winter-atmosphere',
    'aurora-purple': 'aurora-dreams',
    'cyber-neon': 'cyber-matrix',
  };
  const VALID_THEME_SET = new Set<string>([
    'midnight-blue',
    'aurora-dreams',
    'winter-atmosphere',
    'cosmic-universe',
    'cyber-matrix',
    'enchanted-forest',
    'neural-network',
    'doodle-cream',
    'doodle-charcoal',
    'apple-light',
    'royal-madinah',
    'obsidian-graphite',
    'ocean-glass',
  ]);
  const resolvedTheme: Settings['theme'] = VALID_THEME_SET.has(rawTheme)
    ? (rawTheme as Settings['theme'])
    : LEGACY_THEME_MAP[rawTheme] ?? 'midnight-blue';

  const rawDensity = Number(parsed.settings?.bgParticleDensity);
  const clampedDensity = Number.isFinite(rawDensity)
    ? Math.max(20, Math.min(100, rawDensity))
    : DEFAULT_SETTINGS.bgParticleDensity;
  const rawSpeed = Number(parsed.settings?.bgAnimationSpeed);
  const clampedSpeed = Number.isFinite(rawSpeed)
    ? Math.max(0.4, Math.min(2.0, rawSpeed))
    : DEFAULT_SETTINGS.bgAnimationSpeed;
  const rawAutoLock = Number(parsed.settings?.autoLockMinutes);
  const clampedAutoLock = Number.isFinite(rawAutoLock)
    ? Math.max(0, Math.min(240, rawAutoLock))
    : DEFAULT_SETTINGS.autoLockMinutes;

  const validLevels = new Set(['low', 'medium', 'high']);
  const rawSnowThickness = String(parsed.settings?.snowThickness ?? DEFAULT_SETTINGS.snowThickness);
  const rawSnowIntensity = String(parsed.settings?.snowIntensity ?? DEFAULT_SETTINGS.snowIntensity);
  const isDoodleTheme = resolvedTheme === 'doodle-cream' || resolvedTheme === 'doodle-charcoal';

  const mergedSettings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    theme: resolvedTheme,
    doodlePattern: isDoodleTheme
      ? parsed.settings?.doodlePattern !== false
      : Boolean(parsed.settings?.doodlePattern === true && (rawTheme === 'doodle-cream' || rawTheme === 'doodle-charcoal')),
    bgParticleDensity: clampedDensity,
    bgAnimationSpeed: clampedSpeed,
    autoLockMinutes: clampedAutoLock,
    snowAccumulationEnabled: parsed.settings?.snowAccumulationEnabled !== false,
    snowCursorInteraction: parsed.settings?.snowCursorInteraction !== false,
    snowThickness: validLevels.has(rawSnowThickness)
      ? (rawSnowThickness as Settings['snowThickness'])
      : 'medium',
    snowIntensity: validLevels.has(rawSnowIntensity)
      ? (rawSnowIntensity as Settings['snowIntensity'])
      : 'medium',
    unlockedBatches: Array.isArray(parsed.settings?.unlockedBatches)
      ? parsed.settings.unlockedBatches.filter(
          (code) => String(code).trim().toUpperCase() !== 'ZHN-ACS26'
        )
      : [],
    userRole: parsed.settings?.userRole === 'admin' ? 'admin' : 'user',
    performanceMode:
      parsed.settings?.performanceMode === 'high' ||
      parsed.settings?.performanceMode === 'balanced' ||
      parsed.settings?.performanceMode === 'low'
        ? parsed.settings.performanceMode
        : 'auto',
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
    streakFreezeDates: Array.isArray(parsed.streakFreezeDates) ? parsed.streakFreezeDates : [],
    xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    bookmarkedReflections: Array.isArray(parsed.bookmarkedReflections) ? parsed.bookmarkedReflections : [],
    vocabularyProgress:
      parsed.vocabularyProgress && typeof parsed.vocabularyProgress === 'object'
        ? parsed.vocabularyProgress
        : undefined,
  };
}

export const CORRUPTED_BACKUP_KEY = 'focusmate_corrupted_backup_v1';

export function loadState(): FocusmateState {
  const fallback = createInitialState();
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return mergeWithDefaults(parsed as Partial<FocusmateState>);
      }
      if (!localStorage.getItem(CORRUPTED_BACKUP_KEY)) {
        localStorage.setItem(CORRUPTED_BACKUP_KEY, raw);
      }
      console.warn('[ZIHNORA] Saved state was not a valid object; backed up raw payload.');
      return fallback;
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
  } catch (err) {
    if (raw) {
      try {
        if (!localStorage.getItem(CORRUPTED_BACKUP_KEY)) {
          localStorage.setItem(CORRUPTED_BACKUP_KEY, raw);
        }
      } catch {
        // Ignore backup write failures
      }
    }
    console.warn('[ZIHNORA] Failed to load saved state; falling back to defaults.', err);
  }
  return fallback;
}

const LOCAL_STATE_SAVED_AT_KEY = 'zihnora_state_saved_at';
export const LAST_CLOUD_UID_KEY = 'zihnora_last_cloud_uid';

export function getLocalStateSavedAt(): number {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_SAVED_AT_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

export function saveState(state: FocusmateState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(LOCAL_STATE_SAVED_AT_KEY, String(Date.now()));
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    const message = isQuota
      ? 'Browser storage is full. Please export a backup and free space.'
      : 'Could not save changes to browser storage.';
    console.warn('[ZIHNORA] saveState failed:', err);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zihnora:storage-error', { detail: { message } }));
    }
  }
}

function mergeById<T extends { id: string; updatedAt?: number; createdAt?: number }>(
  localArr: T[],
  cloudArr: T[],
  preferCloudOnTie: boolean
): T[] {
  const map = new Map<string, T>();
  for (const item of cloudArr) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of localArr) {
    if (!item || !item.id) continue;
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
    } else {
      const localTs = Number(item.updatedAt ?? item.createdAt ?? 0);
      const cloudTs = Number(existing.updatedAt ?? existing.createdAt ?? 0);
      if (localTs > cloudTs) {
        map.set(item.id, item);
      } else if (cloudTs > localTs) {
        map.set(item.id, existing);
      } else {
        map.set(item.id, preferCloudOnTie ? existing : item);
      }
    }
  }
  return Array.from(map.values());
}

export function mergeCloudAndLocalWorkspace(
  localRaw: FocusmateState,
  cloudSnapshot: Partial<FocusmateState> | null,
  options: {
    cloudClientUpdatedAt: number;
    legacySummary?: { xp: number; totalFocusMinutes: number; unlockedBatches: string[] };
    replaceLocalForDifferentUser?: boolean;
    isCreator?: boolean;
  }
): FocusmateState {
  const local = mergeWithDefaults(localRaw);
  const { cloudClientUpdatedAt, legacySummary, replaceLocalForDifferentUser, isCreator } = options;

  if (!cloudSnapshot) {
    if (!legacySummary) return local;
    const unionBatches = Array.from(
      new Set([...(local.settings.unlockedBatches || []), ...(legacySummary.unlockedBatches || [])])
    );
    return {
      ...local,
      xp: Math.max(local.xp, legacySummary.xp || 0),
      settings: {
        ...local.settings,
        unlockedBatches: unionBatches,
        ...(isCreator !== undefined ? { userRole: isCreator ? 'admin' : 'user' } : {}),
      },
    };
  }

  const cloud = mergeWithDefaults(cloudSnapshot);
  if (replaceLocalForDifferentUser) {
    return {
      ...cloud,
      creatorPacks: local.creatorPacks,
      activeSession: null,
      settings: {
        ...cloud.settings,
        ...(isCreator !== undefined ? { userRole: isCreator ? 'admin' : 'user' } : {}),
      },
    };
  }

  const localSavedAt = getLocalStateSavedAt();
  const isFreshLocal =
    Object.keys(local.days).length === 0 &&
    local.tasks.length === 0 &&
    local.chapters.length === 0 &&
    local.digitalNotes.length === 0 &&
    local.flashcards.length === 0 &&
    local.xp === 0;
  const preferCloud = isFreshLocal || cloudClientUpdatedAt >= localSavedAt;

  // Merge days non-destructively (max per date + max per subject)
  const mergedDays: Record<string, DayStats> = { ...cloud.days };
  for (const [dateKey, lDay] of Object.entries(local.days)) {
    const cDay = mergedDays[dateKey];
    if (!cDay) {
      mergedDays[dateKey] = lDay;
    } else {
      const mergedSubjects: Record<string, number> = { ...(cDay.subjects || {}) };
      for (const [subj, mins] of Object.entries(lDay.subjects || {})) {
        mergedSubjects[subj] = Math.max(mergedSubjects[subj] || 0, mins || 0);
      }
      mergedDays[dateKey] = {
        focusMinutes: Math.max(cDay.focusMinutes || 0, lDay.focusMinutes || 0),
        breakMinutes: Math.max(cDay.breakMinutes || 0, lDay.breakMinutes || 0),
        sessions: Math.max(cDay.sessions || 0, lDay.sessions || 0),
        cycles: Math.max(cDay.cycles || 0, lDay.cycles || 0),
        longestSession: Math.max(cDay.longestSession || 0, lDay.longestSession || 0),
        subjects: mergedSubjects,
      };
    }
  }

  // Merge Salah logs (logical OR so completed prayers never vanish)
  const mergedSalahLogs: Record<string, SalahDayLog> = { ...cloud.salahLogs };
  for (const [dateKey, lLog] of Object.entries(local.salahLogs)) {
    const cLog = mergedSalahLogs[dateKey];
    if (!cLog) {
      mergedSalahLogs[dateKey] = lLog;
    } else {
      mergedSalahLogs[dateKey] = {
        Fajr: Boolean(cLog.Fajr || lLog.Fajr),
        Dhuhr: Boolean(cLog.Dhuhr || lLog.Dhuhr),
        Asr: Boolean(cLog.Asr || lLog.Asr),
        Maghrib: Boolean(cLog.Maghrib || lLog.Maghrib),
        Isha: Boolean(cLog.Isha || lLog.Isha),
        jamaahCount: Math.max(cLog.jamaahCount || 0, lLog.jamaahCount || 0),
      };
    }
  }

  // Merge date-keyed string arrays (adhkarLogs & habitLogs)
  const mergeStringListRecord = (
    a: Record<string, string[]>,
    b: Record<string, string[]>
  ): Record<string, string[]> => {
    const out: Record<string, string[]> = { ...a };
    for (const [k, arr] of Object.entries(b)) {
      out[k] = Array.from(new Set([...(out[k] || []), ...(arr || [])]));
    }
    return out;
  };

  const mergedProfile: StudentProfile = { ...local.studentProfile };
  for (const [k, v] of Object.entries(cloud.studentProfile) as Array<[keyof StudentProfile, unknown]>) {
    const localVal = mergedProfile[k];
    const cloudHasValue = v !== null && v !== undefined && String(v).trim() !== '';
    const localIsDefault =
      localVal === null ||
      localVal === undefined ||
      String(localVal).trim() === '' ||
      (k === 'fullName' && localVal === 'Student Scholar');
    if (cloudHasValue && (preferCloud || localIsDefault)) {
      (mergedProfile as unknown as Record<string, unknown>)[k] = v;
    }
  }

  const baseSettings = preferCloud ? cloud.settings : local.settings;
  const unionBatches = Array.from(
    new Set([
      ...(local.settings.unlockedBatches || []),
      ...(cloud.settings.unlockedBatches || []),
    ])
  );

  const mergedQuranHifz: QuranHifzState = {
    juzCompleted: Array.from(
      new Set([...(cloud.quranHifz?.juzCompleted || []), ...(local.quranHifz?.juzCompleted || [])])
    ),
    lastSurahRead: preferCloud
      ? cloud.quranHifz?.lastSurahRead || local.quranHifz?.lastSurahRead || 1
      : local.quranHifz?.lastSurahRead || cloud.quranHifz?.lastSurahRead || 1,
    hifzRevisions: mergeById(
      local.quranHifz?.hifzRevisions || [],
      cloud.quranHifz?.hifzRevisions || [],
      preferCloud
    ),
    ramadanDaysDone: Array.from(
      new Set([...(cloud.quranHifz?.ramadanDaysDone || []), ...(local.quranHifz?.ramadanDaysDone || [])])
    ),
    naflToday: preferCloud ? cloud.quranHifz.naflToday : local.quranHifz.naflToday,
  };

  return mergeWithDefaults({
    ...(preferCloud ? cloud : local),
    days: mergedDays,
    history: mergeById(local.history, cloud.history, preferCloud)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 300),
    tasks: mergeById(local.tasks, cloud.tasks, preferCloud),
    notes: mergeById(local.notes, cloud.notes, preferCloud),
    exams: mergeById(local.exams, cloud.exams, preferCloud),
    chapters: mergeById(local.chapters, cloud.chapters, preferCloud),
    flashcards: mergeById(local.flashcards, cloud.flashcards, preferCloud),
    digitalNotes: mergeById(local.digitalNotes, cloud.digitalNotes, preferCloud),
    mistakes: mergeById(local.mistakes, cloud.mistakes, preferCloud),
    mockTests: mergeById(local.mockTests, cloud.mockTests, preferCloud),
    resources: mergeById(local.resources, cloud.resources, preferCloud),
    creatorPacks: local.creatorPacks,
    contentVersion: Math.max(local.contentVersion || 1, cloud.contentVersion || 1),
    distractionLogs: mergeById(local.distractionLogs, cloud.distractionLogs, preferCloud).slice(0, 200),
    spacedRepetition: mergeById(local.spacedRepetition, cloud.spacedRepetition, preferCloud),
    review:
      (cloud.review?.updatedAt || 0) > (local.review?.updatedAt || 0) ? cloud.review : local.review,
    customSubjects: Array.from(new Set([...(local.customSubjects || []), ...(cloud.customSubjects || [])])),
    schedules: mergeById(local.schedules, cloud.schedules, preferCloud),
    salahLogs: mergedSalahLogs,
    adhkarLogs: mergeStringListRecord(cloud.adhkarLogs || {}, local.adhkarLogs || {}),
    quranHifz: mergedQuranHifz,
    salahSettings: preferCloud ? cloud.salahSettings : local.salahSettings,
    habits: mergeById(local.habits, cloud.habits, preferCloud),
    habitLogs: mergeStringListRecord(cloud.habitLogs || {}, local.habitLogs || {}),
    wellnessLogs: preferCloud
      ? { ...local.wellnessLogs, ...cloud.wellnessLogs }
      : { ...cloud.wellnessLogs, ...local.wellnessLogs },
    goals: mergeById(local.goals, cloud.goals, preferCloud),
    journals: mergeById(local.journals, cloud.journals, preferCloud),
    books: mergeById(local.books, cloud.books, preferCloud),
    expenses: mergeById(local.expenses, cloud.expenses, preferCloud),
    studentProfile: mergedProfile,
    entertainStats: {
      memoryBestLevel: Math.max(local.entertainStats.memoryBestLevel || 0, cloud.entertainStats.memoryBestLevel || 0),
      stroopBestScore: Math.max(local.entertainStats.stroopBestScore || 0, cloud.entertainStats.stroopBestScore || 0),
      triviaCorrect: Math.max(local.entertainStats.triviaCorrect || 0, cloud.entertainStats.triviaCorrect || 0),
      breathingSessions: Math.max(local.entertainStats.breathingSessions || 0, cloud.entertainStats.breathingSessions || 0),
    },
    settings: {
      ...baseSettings,
      unlockedBatches: unionBatches,
      ...(isCreator !== undefined ? { userRole: isCreator ? 'admin' : 'user' } : {}),
    },
    activeSession: local.activeSession,
    longestStreakEver: Math.max(local.longestStreakEver || 0, cloud.longestStreakEver || 0),
    streakFreezeDates: Array.from(
      new Set([...(local.streakFreezeDates || []), ...(cloud.streakFreezeDates || [])])
    ),
    xp: Math.max(local.xp || 0, cloud.xp || 0),
    unlockedAchievements: Array.from(
      new Set([...(local.unlockedAchievements || []), ...(cloud.unlockedAchievements || [])])
    ),
    bookmarkedReflections: Array.from(
      new Set([...(local.bookmarkedReflections || []), ...(cloud.bookmarkedReflections || [])])
    ),
    vocabularyProgress: (() => {
      const l = local.vocabularyProgress;
      const c = cloud.vocabularyProgress;
      if (!l && !c) return undefined;
      if (!l) return c;
      if (!c) return l;
      const mergedDates: Record<string, string[]> = { ...(c.dailyCompletedDates || {}) };
      for (const [dk, arr] of Object.entries(l.dailyCompletedDates || {})) {
        mergedDates[dk] = Array.from(new Set([...(mergedDates[dk] || []), ...(arr || [])]));
      }
      return {
        savedIds: Array.from(new Set([...(l.savedIds || []), ...(c.savedIds || [])])),
        favouriteIds: Array.from(new Set([...(l.favouriteIds || []), ...(c.favouriteIds || [])])),
        difficultIds: Array.from(new Set([...(l.difficultIds || []), ...(c.difficultIds || [])])),
        learnedIds: Array.from(new Set([...(l.learnedIds || []), ...(c.learnedIds || [])])),
        recentIds: Array.from(new Set([...(l.recentIds || []), ...(c.recentIds || [])])).slice(0, 40),
        dailyTarget: Math.max(l.dailyTarget || 10, c.dailyTarget || 10),
        dailyCompletedDates: mergedDates,
        practiceTotalAttempted: Math.max(l.practiceTotalAttempted || 0, c.practiceTotalAttempted || 0),
        practiceTotalCorrect: Math.max(l.practiceTotalCorrect || 0, c.practiceTotalCorrect || 0),
        lastPracticedDate:
          (l.lastPracticedDate || '') >= (c.lastPracticedDate || '')
            ? l.lastPracticedDate || ''
            : c.lastPracticedDate || '',
        streakDays: Math.max(l.streakDays || 0, c.streakDays || 0),
      };
    })(),
  });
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

export const MONTHLY_FREEZE_LIMIT = 2;

export function calculateStreak(
  days: Record<string, DayStats>,
  streakFreezeDates: string[] = []
): number {
  const freezeSet = new Set(streakFreezeDates);
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 366; i++) {
    const key = getDateKey(cursor);
    const stat = days[key];
    if (stat && stat.sessions > 0) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (freezeSet.has(key)) {
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function getMonthlyFreezeStatus(
  streakFreezeDates: string[] = [],
  referenceDate = new Date()
): { used: number; remaining: number; limit: number; monthPrefix: string } {
  const monthPrefix = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
  const used = Array.from(new Set(streakFreezeDates)).filter((d) => d.startsWith(monthPrefix)).length;
  return {
    used,
    remaining: Math.max(0, MONTHLY_FREEZE_LIMIT - used),
    limit: MONTHLY_FREEZE_LIMIT,
    monthPrefix,
  };
}

export function canFreezeYesterday(
  days: Record<string, DayStats>,
  streakFreezeDates: string[] = [],
  referenceDate = new Date()
): { eligible: boolean; yesterdayKey: string; remaining: number; potentialStreak: number } {
  const todayKey = getDateKey(referenceDate);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const { remaining } = getMonthlyFreezeStatus(streakFreezeDates, referenceDate);
  const yesterdaySessions = days[yesterdayKey]?.sessions ?? 0;
  const alreadyFrozen = streakFreezeDates.includes(yesterdayKey);
  if (remaining <= 0 || yesterdaySessions > 0 || alreadyFrozen) {
    return { eligible: false, yesterdayKey, remaining, potentialStreak: calculateStreak(days, streakFreezeDates) };
  }
  const withFreeze = calculateStreak(days, [...streakFreezeDates, yesterdayKey]);
  const withoutFreeze = calculateStreak(days, streakFreezeDates);
  return {
    eligible: withFreeze > withoutFreeze,
    yesterdayKey,
    remaining,
    potentialStreak: withFreeze,
  };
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
