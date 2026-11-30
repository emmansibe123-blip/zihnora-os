export type ItemImplStatus = 'live' | 'partial' | 'planned';

export interface RoadmapFeatureItem {
  title: string;
  status: ItemImplStatus;
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  title: string;
  titleBn: string;
  stageRef: number;
  items: RoadmapFeatureItem[];
}

export interface ExecutionStage {
  stageNumber: number;
  title: string;
  titleBn: string;
  status: 'completed' | 'in-progress' | 'pending';
  summary: string;
  summaryBn: string;
  completedNotes: string[];
  pendingNotes: string[];
}

export interface AuditLogEntry {
  id: string;
  area: string;
  issue: string;
  resolution: string;
  status: 'fixed' | 'verified';
}

export const STAGE_1_AUDIT_FINDINGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    area: 'UI Density & Visual Hierarchy',
    issue: 'Redundant uppercase kickers, verbose card subtitles, and duplicated Quran/Hadith/Breathing panels across Dashboard and Arena caused visual clutter.',
    resolution: 'Streamlined headings, unified Daily Ayah & Hadith into a tabbed reflection card on Dashboard, and removed duplicate panels from Challenge Arena.',
    status: 'fixed',
  },
  {
    id: 'aud-2',
    area: 'System Engine & Master Roadmap',
    issue: 'No dedicated in-app workspace existed to inspect ZIHNORA architecture, audit findings, and the 13-phase roadmap.',
    resolution: 'Added the Engine & Roadmap workspace with live LocalStorage diagnostics, Stage 1–10 tracker, and searchable 13-phase checklist.',
    status: 'fixed',
  },
  {
    id: 'aud-3',
    area: 'Entertainment Timer Cleanup',
    issue: 'Memory Pattern Matrix scheduled window timeouts without cleanup on view switch.',
    resolution: 'Added timeout ref registry and unmount cleanup in EntertainmentHub.',
    status: 'fixed',
  },
  {
    id: 'aud-4',
    area: 'Focus Schedule Input Validation',
    issue: 'Clearing the schedule duration input could produce 0 or NaN before submit.',
    resolution: 'Added strict numeric clamping (5–720m) on blur and submit in FocusRoom.',
    status: 'fixed',
  },
  {
    id: 'aud-5',
    area: 'Backup Restore Hardening',
    issue: 'Imported JSON backups needed stricter validation for theme IDs, schedules, and numeric bounds.',
    resolution: 'Hardened handleImportBackup in App.tsx with safe fallbacks while preserving all user records.',
    status: 'fixed',
  },
  {
    id: 'aud-6',
    area: 'Global Command Search',
    issue: 'Ctrl+K only searched navigation, themes, and Surahs—not user tasks, exams, or syllabus chapters.',
    resolution: 'Extended CommandPalette to search live user tasks, upcoming exams, chapters, and Engine roadmap stages.',
    status: 'fixed',
  },
];

export const EXECUTION_STAGES: ExecutionStage[] = [
  {
    stageNumber: 1,
    title: 'Existing App Audit & Bug Fixes',
    titleBn: 'বিদ্যমান অ্যাপ অডিট ও বাগ ফিক্স',
    status: 'completed',
    summary: 'Full codebase inspection, UI decluttering, timer/input bug fixes, backup hardening, and Engine Roadmap hub.',
    summaryBn: 'সম্পূর্ণ কোডবেস অডিট, বাড়তি লেখা অপসারণ, বাগ ফিক্স এবং ইঞ্জিন রোডম্যাপ যুক্ত।',
    completedNotes: [
      'Audited all components, data banks, audio engine, and storage layer',
      'Removed cluttered text, uppercase eyebrow labels, and duplicate Arena panels',
      'Fixed Memory Matrix timeout cleanup and FocusRoom duration clamping',
      'Launched Engine & Roadmap module with live storage diagnostics',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 2,
    title: 'Core Architecture & Data Management',
    titleBn: 'কোর আর্কিটেকচার ও ডেটা ম্যানেজমেন্ট',
    status: 'completed',
    summary: 'IndexedDB vault for PDFs/snapshots, customizable Dashboard widgets, Smart Productivity Score, and custom branding.',
    summaryBn: 'বড় ডেটার জন্য IndexedDB, ভার্সন হিস্টোরি, স্মার্ট স্কোর ও কাস্টম উইজেট চালু।',
    completedNotes: [
      'IndexedDB zihnora_vault_db with snapshot history (12 latest) & binary resource store',
      'Customizable Dashboard widget toggles & Smart Productivity Score (0–100)',
      'Custom App Title, Accent Color Picker, Reduced Motion, High Contrast & Text Scale',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 3,
    title: 'Academic Management & Medical Admission Mode',
    titleBn: 'একাডেমিক ও মেডিকেল অ্যাডমিশন মোড',
    status: 'completed',
    summary: 'HSC & Medical syllabus packs, lecture duration calculator, flashcards, digital notebook, MCQ/CQ practice & mistake notebook.',
    summaryBn: 'HSC ও মেডিকেল সিলেবাস, লেকচার ট্র্যাকার, ফ্ল্যাশকার্ড, MCQ/CQ ও মিস্টেক নোটবুক চালু।',
    completedNotes: [
      'HSC & Medical Admission 1-click preset syllabus packs + lecture duration calculator',
      'Flashcards & Active Recall deck with 1 / 3 / 7 / 15 / 30d spaced review',
      'Digital Notebook, Mistake Notebook, Interactive MCQ/CQ Practice & IndexedDB File Library',
      'Recurring daily/weekly tasks + task priority reordering & exam countdown generator',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 4,
    title: 'Math, English & IQ Arena',
    titleBn: 'গণিত, ইংরেজি ও আইকিউ অ্যারেনা',
    status: 'completed',
    summary: 'Step-by-step solutions, Easy-to-Expert levels, Timed 5-Question Sprint Mode, and 1–30d Spaced Repetition.',
    summaryBn: 'ধাপে ধাপে সমাধান, ৫টি স্তর, টাইমড স্প্রিন্ট চ্যালেঞ্জ ও ১–৩০ দিনের রিপিটেশন।',
    completedNotes: [
      'Full 5-tier difficulty system: Easy, Medium, Advanced, Very Hard & Expert',
      'Timed 5-Question Sprint Mode with automatic mock-test score recording',
      'Expandable step-by-step solution breakdowns & 1 -> 3 -> 7 -> 15 -> 30d queue',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 5,
    title: 'Focus & Productivity System',
    titleBn: 'ফোকাস ও ডিপ ওয়ার্ক সিস্টেম',
    status: 'completed',
    summary: '5–720m Pomodoro & Deep Work, Custom Break, Ambient Noise, Distraction tagging, Consistency Score & Challenge Exit Gate.',
    summaryBn: '৫–৭২০ মি. ফোকাস, ডিপ ওয়ার্ক, ডিস্ট্র্যাকশন লগ, কনসিস্টেন্সি স্কোর ও এক্সিট গেট।',
    completedNotes: [
      '5–720m timer, Deep Work mode, and custom break configuration',
      'Strict anti-tab-switch detection, distraction cause tagging & Focus Consistency Score',
      '3-strike reload-persisted Exit Gate & Post-Fajr study block',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 6,
    title: 'Islamic Lifestyle System',
    titleBn: 'ইসলামিক লাইফস্টাইল সিস্টেম',
    status: 'completed',
    summary: '5-Waqt Salah, Jama’ah, Adhan & Auto Prayer Pause, Authentic Adhkar, Quran 30-Juz & Hifz Revision, Nafl & Ramadan planner.',
    summaryBn: '৫ ওয়াক্ত সালাত, যিকির, ৩০ পারা কুরআন, হিফজ রিভিশন, নফল ও রমজান প্ল্যানার।',
    completedNotes: [
      'Accurate 5-Waqt calculator (GPS/City/Method/Asr) + Adhan & Auto Prayer Pause',
      'Morning, Evening & After-Salah Adhkar checklists with classical Hadith sources',
      '30-Juz Quran completion grid, Hifz revision tracker, digital Tasbih & Ramadan 30d grid',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 7,
    title: 'Personal Life Management',
    titleBn: 'ব্যক্তিগত জীবন ও অভ্যাস ব্যবস্থাপনা',
    status: 'completed',
    summary: 'Daily habits, sleep & water intake logs, workout tracker, mood journal, reading shelf, goals, XP badges & budget tracker.',
    summaryBn: 'দৈনিক অভ্যাস, ঘুম ও পানি ট্র্যাকার, জার্নাল, বই, লক্ষ্য ও বাজেট ম্যানেজার।',
    completedNotes: [
      'Custom Habit Tracker + Sleep, Hydration, Mood & Workout wellness logs',
      'Personal Goals, Daily Gratitude Journal & Book Reading Shelf',
      'Personal Expense/Allowance Ledger & XP Achievement Badge System',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 8,
    title: 'AI Assistant & Advanced Analytics',
    titleBn: 'এআই অ্যাসিস্ট্যান্ট ও অ্যাডভান্সড অ্যানালিটিক্স',
    status: 'completed',
    summary: 'Server-side Gemini API study assistant (Bangla-first explanations, note & MCQ generator) + PDF/CSV reports & weak topic detector.',
    summaryBn: 'সার্ভার-সাইড Gemini AI স্টাডি অ্যাসিস্ট্যান্ট, দুর্বল টপিক শনাক্ত ও PDF রিপোর্ট।',
    completedNotes: [
      'Express proxy (/api/health & /api/ai/assist) with Gemini 4 Hydrogen for explain, notes, MCQ & strategy',
      '1-click Save AI notes directly into Digital Notebook',
      'Weak Subject Detector, Distraction Breakdown, Mock Test Analytics & Printable PDF Report',
    ],
    pendingNotes: [],
  },
  {
    stageNumber: 9,
    title: 'Backend, Vault Encryption & Cloud Readiness',
    titleBn: 'ব্যাকএন্ড, এনক্রিপশন ভল্ট ও ক্লাউড প্রস্তুতি',
    status: 'in-progress',
    summary: 'Express backend proxy, PBKDF2 + AES-GCM .zihnora encrypted vault, and IndexedDB snapshots live; multi-device Cloud DB/Auth awaits Firebase/Cloud SQL provisioning when needed.',
    summaryBn: 'Express প্রক্সি, AES-GCM এনক্রিপ্টেড ভল্ট ও IndexedDB চালু; ক্লাউড সিঙ্ক ভবিষ্যতের জন্য প্রস্তুত।',
    completedNotes: [
      'Local SHA-256 passcode lock & local multi-profile Auth Gateway',
      'PBKDF2 + AES-GCM 256 password-encrypted .zihnora vault export & restore',
      'IndexedDB local snapshot history & Base64 device transfer Sync Code',
      'Express TypeScript backend serving Vite & Gemini AI proxy on port 3000',
    ],
    pendingNotes: [
      'Optional remote multi-device Cloud DB & Auth (provision Firebase or Cloud SQL whenever ready for public launch)',
    ],
  },
  {
    stageNumber: 10,
    title: 'PWA, Offline Support & Optimization',
    titleBn: 'পিডব্লিউএ, অফলাইন ও অপটিমাইজেশন',
    status: 'completed',
    summary: 'Installable PWA shell, Service Worker update toast, React ErrorBoundary, standalone offline HTML export & accessibility lite controls.',
    summaryBn: 'ইনস্টলযোগ্য PWA, আপডেট নোটিফিকেশন, এরর রিকভারি, অফলাইন HTML ও লাইট মোড।',
    completedNotes: [
      'Installable PWA manifest, Workbox runtime caching & SW update reload prompt',
      'React ErrorBoundary recovery shield with 1-click Emergency JSON export',
      'Standalone offline single-file HTML bundle generator (zihnora-offline.html)',
      'Reduced Motion, High Contrast & Large Font Size accessibility controls',
    ],
    pendingNotes: [],
  },
];

export const MASTER_ROADMAP_PHASES: RoadmapPhase[] = [
  {
    id: 'phase-1',
    phaseNumber: 1,
    title: 'Core Dashboard & Personalization',
    titleBn: 'কোর ড্যাশবোর্ড ও পার্সোনালাইজেশন',
    stageRef: 2,
    items: [
      { title: 'Smart Dashboard & Daily Study Overview', status: 'live' },
      { title: 'Daily Focus Time, Streak & Target Tracker', status: 'live' },
      { title: 'Weekly & Monthly Progress Tracking', status: 'live' },
      { title: "Today's Tasks & Upcoming Exam Countdowns", status: 'live' },
      { title: 'Five Daily Salah Overview & Quick Actions', status: 'live' },
      { title: 'Personalized Greeting & Daily Motivation (Quran/Hadith)', status: 'live' },
      { title: 'Daily Habit Overview & Smart Productivity Score', status: 'live' },
      { title: 'Customizable Dashboard Widgets', status: 'live' },
    ],
  },
  {
    id: 'phase-2',
    phaseNumber: 2,
    title: 'Advanced Academic Management',
    titleBn: 'উন্নত একাডেমিক ম্যানেজমেন্ট',
    stageRef: 3,
    items: [
      { title: 'Daily Study Planner (Edit, Reorder, Recurring & Filters)', status: 'live' },
      { title: 'Chapter-wise Progress Tracker', status: 'live' },
      { title: 'Spaced Repetition System (1 / 3 / 7 / 15 / 30 Days)', status: 'live' },
      { title: 'Smart Study Task Generator from Exam Countdowns', status: 'live' },
      { title: 'Complete HSC & Medical Admission Preset Modes', status: 'live' },
      { title: 'Lecture Completion & Duration Calculator', status: 'live' },
      { title: 'Flashcard Maker & Active Recall System', status: 'live' },
      { title: 'Digital Notebook, MCQ/CQ Practice, Mistake Notebook & PDF Library', status: 'live' },
    ],
  },
  {
    id: 'phase-3',
    phaseNumber: 3,
    title: 'Advanced Math, English & IQ Arena',
    titleBn: 'গণিত, ইংরেজি ও আইকিউ অ্যারেনা',
    stageRef: 4,
    items: [
      { title: 'Mathematics Arena (Algebra, Calculus, Geometry, Vector, Matrix)', status: 'live' },
      { title: 'English Mastery (Grammar, Transformation, Vocabulary, Idioms)', status: 'live' },
      { title: 'IQ & Logical Reasoning (Series, Coding, Clock, Spatial, Deduction)', status: 'live' },
      { title: 'Easy / Medium / Advanced / Very Hard / Expert Tiers + Solutions', status: 'live' },
      { title: 'Timed 5-Question Sprint Challenge Mode', status: 'live' },
    ],
  },
  {
    id: 'phase-4',
    phaseNumber: 4,
    title: 'Advanced Focus & Deep Work',
    titleBn: 'ফোকাস ও ডিপ ওয়ার্ক সিস্টেম',
    stageRef: 5,
    items: [
      { title: 'Pomodoro, Custom Focus (5–720m) & Deep Work Mode', status: 'live' },
      { title: 'Custom Break Management & Smart Break Suggestions', status: 'live' },
      { title: 'Subject-wise Tracking, History & Automatic Saving', status: 'live' },
      { title: 'Ambient Sounds & Mishary Alafasy Playback', status: 'live' },
      { title: 'Strict Focus Lock, Fullscreen Mode & Tab-Leave Tracking', status: 'live' },
      { title: '3-Strike Reload-Persisted Challenge Exit Gate', status: 'live' },
      { title: 'Daily/Weekly Schedules & Auto Post-Fajr Study Block', status: 'live' },
      { title: 'Distraction Reason Tagging & Focus Consistency Score', status: 'live' },
    ],
  },
  {
    id: 'phase-5',
    phaseNumber: 5,
    title: 'Islamic Lifestyle & Worship Management',
    titleBn: 'ইসলামিক লাইফস্টাইল ও ইবাদত',
    stageRef: 6,
    items: [
      { title: "Five Daily Salah Tracker, Jama'ah & Adhan Reminders", status: 'live' },
      { title: 'Auto Prayer Pause During Active Study', status: 'live' },
      { title: 'Verified Daily Quran Ayah & Sahih Hadith (Referenced)', status: 'live' },
      { title: 'Mishary Alafasy Curated Surah Library', status: 'live' },
      { title: 'Morning / Evening / After-Salah Adhkar & Dua Library', status: 'live' },
      { title: 'Quran 30-Juz Completion, Hifz Revision, Ramadan & Nafl Trackers', status: 'live' },
    ],
  },
  {
    id: 'phase-6',
    phaseNumber: 6,
    title: 'Personal Life Management',
    titleBn: 'ব্যক্তিগত জীবন ও অভ্যাস',
    stageRef: 7,
    items: [
      { title: 'Daily Reflection, Weekly & Monthly Self-Review', status: 'live' },
      { title: 'Daily Habit, Sleep, Water & Workout Trackers', status: 'live' },
      { title: 'Mood Journal, Book Collection & Expense/Budget Manager', status: 'live' },
      { title: 'Goal Planner & Personal XP Achievement System', status: 'live' },
    ],
  },
  {
    id: 'phase-7',
    phaseNumber: 7,
    title: 'Intelligent Study Assistant',
    titleBn: 'ইন্টেলিজেন্ট স্টাডি অ্যাসিস্ট্যান্ট',
    stageRef: 8,
    items: [
      { title: 'Server-side Gemini AI Study & Topic Explanation Assistant', status: 'live' },
      { title: 'Bangla-first Learning, Smart Notes & 1-Click Save to Notebook', status: 'live' },
      { title: 'AI Interactive MCQ Generator & Personalized Strategy Advisor', status: 'live' },
    ],
  },
  {
    id: 'phase-8',
    phaseNumber: 8,
    title: 'Advanced Analytics & Reports',
    titleBn: 'অ্যাডভান্সড অ্যানালিটিক্স ও রিপোর্ট',
    stageRef: 8,
    items: [
      { title: '7-Day Weekly & 30-Day Monthly Charts', status: 'live' },
      { title: '84-Day Heatmap, Subject Distribution & Personal Records', status: 'live' },
      { title: 'CSV Data Export & Markdown Study Report', status: 'live' },
      { title: 'Weak Topic Detector, Mock Exam Analysis & Printable PDF Report', status: 'live' },
    ],
  },
  {
    id: 'phase-9',
    phaseNumber: 9,
    title: 'User Profile & Personalization',
    titleBn: 'ইউজার প্রোফাইল ও পার্সোনালাইজেশন',
    stageRef: 2,
    items: [
      { title: 'Personal, SSC, HSC & Family Profile Form + Printable PDF Sheet', status: 'live' },
      { title: 'Custom Profile Picture, Bangla/English & 7 Visual Themes', status: 'live' },
      { title: 'Master Volume Slider, Notification Toggle & Custom Cursor', status: 'live' },
      { title: 'Custom App Name, Accent Color Picker & Accessibility Controls', status: 'live' },
    ],
  },
  {
    id: 'phase-10',
    phaseNumber: 10,
    title: 'Data, Backup & Security',
    titleBn: 'ডেটা, ব্যাকআপ ও নিরাপত্তা',
    stageRef: 9,
    items: [
      { title: 'Reliable LocalStorage + Legacy Migration + Auto-Saving', status: 'live' },
      { title: 'JSON Export/Import, Sync Code & 7-Day Backup Reminders', status: 'live' },
      { title: 'SHA-256 Passcode Lock & Local Account Vault', status: 'live' },
      { title: 'IndexedDB Store, Snapshot History & AES-GCM Encrypted Vault', status: 'live' },
      { title: 'Multi-Device Cloud Sync (Ready when Firebase / Cloud SQL provisioned)', status: 'planned' },
    ],
  },
  {
    id: 'phase-11',
    phaseNumber: 11,
    title: 'PWA & Offline Experience',
    titleBn: 'পিডব্লিউএ ও অফলাইন অভিজ্ঞতা',
    stageRef: 10,
    items: [
      { title: 'Installable PWA + Service Worker + Offline App Shell', status: 'live' },
      { title: 'Audio & Font Asset Caching + Standalone Offline HTML Bundle', status: 'live' },
      { title: 'Responsive Mobile, Tablet & Desktop Layouts', status: 'live' },
      { title: 'App Update Notification & Error Recovery Boundary', status: 'live' },
    ],
  },
  {
    id: 'phase-12',
    phaseNumber: 12,
    title: 'Premium UI/UX Redesign',
    titleBn: 'প্রিমিয়াম UI/UX ডিজাইন',
    stageRef: 1,
    items: [
      { title: 'Clean Uncluttered Dashboard, Sidebar & Mobile Navigation', status: 'live' },
      { title: 'Bangla (Hind Siliguri) + English (Plus Jakarta Sans) Typography', status: 'live' },
      { title: 'Command Palette (Ctrl+K) & Global Search', status: 'live' },
      { title: 'Confirmation Dialogs, Empty States & Subtle Micro-Interactions', status: 'live' },
    ],
  },
  {
    id: 'phase-13',
    phaseNumber: 13,
    title: 'Advanced Ecosystem Features',
    titleBn: 'অ্যাডভান্সড ইকোসিস্টেম ফিচার',
    stageRef: 10,
    items: [
      { title: 'Global Search across Tasks, Exams, Chapters, Notes & Goals', status: 'live' },
      { title: 'Engine & Total Roadmap Workspace', status: 'live' },
      { title: 'Task Priority Management & Auto-Scheduling', status: 'live' },
      { title: 'Task Reordering, Recurring Tasks, Study Goals & XP Achievements', status: 'live' },
    ],
  },
];
