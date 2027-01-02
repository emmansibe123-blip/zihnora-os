import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Calculator,
  CheckCheck,
  ClipboardCheck,
  Command,
  FileCheck2,
  Home,
  Lock,
  Maximize2,
  Megaphone,
  Menu,
  MoonStar,
  PanelLeftOpen,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicLevel,
  AcademicMode,
  ActiveSession,
  AmbientSoundType,
  BookItem,
  ChapterTopic,
  CreatorContentPack,
  DashboardWidgetPrefs,
  DigitalNote,
  DistractionReason,
  EntertainStats,
  ExpenseEntry,
  FlashcardItem,
  FocusModeType,
  FocusmateState,
  HabitDefinition,
  JournalEntry,
  LibraryBook,
  LocalAccount,
  MistakeEntry,
  MockTestResult,
  NavSection,
  PersonalGoal,
  PriorityLevel,
  QuranHifzState,
  ReviewEntry,
  SalahName,
  SalahSettings,
  ScholarLeaderboardEntry,
  Settings,
  StrictScheduleSlot,
  StudentProfile,
  StudyResource,
  StudyTask,
  ThemeId,
  WellnessDayLog,
} from './types';
import {
  CREATOR_ADMIN_LOCAL_HASH_KEY,
  LAST_CLOUD_UID_KEY,
  STORAGE_KEY,
  addDaysToDateKey,
  calculateStreak,
  canFreezeYesterday,
  createAutoFajrSchedule,
  createEmptyDay,
  createEmptySalahLog,
  createEmptyWellnessLog,
  createInitialState,
  daysUntilDate,
  downloadTextFile,
  formatSecondsClock,
  getActiveAuthUserId,
  getDateKey,
  getRecentDateKeys,
  hashPasscode,
  loadLocalAccounts,
  loadState,
  mergeCloudAndLocalWorkspace,
  mergeWithDefaults,
  resolveBreakMinutes,
  saveCustomBatches,
  saveLocalAccounts,
  saveState,
  setActiveAuthUserId,
} from './utils/storage';
import { loadLiveStateFromIDB, saveLiveStateToIDB } from './utils/idb';
import { applyPerformanceTierClasses, resolvePerformanceTier } from './utils/performance';
import { applyTheme, THEMES } from './data/themes';
import {
  ADHAN_STREAM_URL,
  ambientEngine,
  playChime,
  recitationPlayer,
  requestNotificationPermission,
  showBrowserNotification,
} from './utils/audio';
import { computeSalahTimes, formatDecimalHour } from './utils/salah';
import { ALAFASY_SURAHS, getAlafasyBanglaDualSurahUrl } from './data/iqChallenges';
import { ACHIEVEMENT_BADGES, getPresetChaptersForMode } from './data/academicData';

import { Sidebar } from './components/Sidebar';
import { LockScreen } from './components/LockScreen';
import { AuthGateway } from './components/AuthGateway';
import { EntryTransition } from './components/EntryTransition';
import { CustomCursor } from './components/CustomCursor';
import { CommandPalette } from './components/CommandPalette';
import { Dashboard } from './components/Dashboard';
import { FocusRoom } from './components/FocusRoom';
import { FocusOverlay } from './components/FocusOverlay';
import { SalahHub, type SalahTab } from './components/SalahHub';
import { StudyPlanner } from './components/StudyPlanner';
import { LifeManager } from './components/LifeManager';
import { AIAssistant } from './components/AIAssistant';
import { Insights } from './components/Insights';
import { ChallengeArena } from './components/ChallengeArena';
import { EntertainmentHub } from './components/EntertainmentHub';
import { StudentProfileView } from './components/StudentProfile';
import { EngineRoadmap } from './components/EngineRoadmap';
import { SettingsView } from './components/SettingsView';
import { CommunityHub } from './components/community/CommunityHub';
import { ZihnoraLogo } from './components/ZihnoraLogo';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ZIHNORA_VERSION, ZIHNORA_VERSION_HIGHLIGHTS } from './data/version';
import { AppUpdatePopup, type AppUpdateNotificationPayload } from './components/AppUpdatePopup';
import { CreatorContentPopup, markCreatorPackSeen } from './components/CreatorContentPopup';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { LibraryHub } from './components/LibraryHub';
import { DEFAULT_VOCABULARY_PROGRESS, VocabularyHub } from './components/VocabularyHub';
import { FloatingScroller } from './components/FloatingScroller';
import { ScientificCalculator } from './components/ScientificCalculator';
import { DigitalScholarIdCard } from './components/DigitalScholarIdCard';
import { BackgroundEffects } from './components/BackgroundEffects';
import { triggerCelebrateConfetti } from './utils/confetti';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  consumeGoogleRedirectResult,
  deleteCreatorPackFromFirestore,
  deleteLibraryBookFromFirestore,
  isVerifiedCreatorUser,
  loadFullWorkspaceFromFirestore,
  publishCreatorPackToFirestore,
  publishLibraryBookToFirestore,
  recordStudentAttendanceLogin,
  recordStudentAttendanceLogout,
  signOutFirebase,
  subscribeCreatorPacks,
  subscribeCustomBatches,
  subscribeExamResults,
  subscribeLibraryBooks,
  subscribeLiveAnnouncement,
  subscribeMyExamResults,
  subscribeScholarLeaderboard,
  syncFullWorkspaceToFirestore,
  syncScholarLeaderboardEntry,
  syncStudyWorkspaceSummary,
  syncUserProfileToFirestore,
  type CreatorContentAlert,
  type ExamResultRecord,
  type LiveAnnouncement,
} from './firebase';

interface AppNotificationItem {
  id: string;
  kind: 'update' | 'notice' | 'pack' | 'result' | 'submission';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  actionLabel?: string;
  action?: () => void;
}

function withUnlockedAchievements(next: FocusmateState): FocusmateState {
  let bonusXp = 0;
  const unlocked = [...next.unlockedAchievements];
  for (const badge of ACHIEVEMENT_BADGES) {
    if (!unlocked.includes(badge.id) && badge.check(next)) {
      unlocked.push(badge.id);
      bonusXp += badge.xpReward;
    }
  }
  if (bonusXp === 0 && unlocked.length === next.unlockedAchievements.length) {
    return next;
  }
  return {
    ...next,
    xp: next.xp + bonusXp,
    unlockedAchievements: unlocked,
  };
}

export default function App() {
  const [state, setState] = useState<FocusmateState>(() => loadState());
  const [accounts, setAccounts] = useState<LocalAccount[]>(() => loadLocalAccounts());
  const [authVisible, setAuthVisible] = useState<boolean>(() => !getActiveAuthUserId());
  const [locked, setLocked] = useState<boolean>(() => {
    const initial = loadState();
    return Boolean(
      initial.settings.onlyMeLockEnabled &&
        initial.settings.passcodeHash &&
        initial.settings.lockOnOpen
    );
  });

  const [deepLinkLive] = useState<{ liveId: string | null; inviteCode: string }>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const liveId = (sp.get('live') || '').trim() || null;
      const inviteCode = (sp.get('code') || '').trim();
      return { liveId, inviteCode };
    } catch {
      return { liveId: null, inviteCode: '' };
    }
  });
  const [activeNav, setActiveNav] = useState<NavSection>(() =>
    deepLinkLive.liveId ? 'community' : 'dashboard'
  );
  const [studyTargetPackId, setStudyTargetPackId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  useEffect(() => {
    const mainEl = document.getElementById('zihnora-main-scroll');
    if (mainEl) {
      mainEl.scrollTo({ top: 0 });
    }
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0 });
    }
  }, [activeNav]);
  const [adhanBanner, setAdhanBanner] = useState<string | null>(null);
  const [salahDeepTarget, setSalahDeepTarget] = useState<{
    tab: SalahTab;
    surahNum: number;
  } | null>(null);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [entryTransitionName, setEntryTransitionName] = useState<string | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [timerMinimized, setTimerMinimized] = useState(false);
  const [scholarCardOpen, setScholarCardOpen] = useState(false);
  const [creatorStudioOpen, setCreatorStudioOpen] = useState(false);
  const [creatorStudioInitialTab, setCreatorStudioInitialTab] = useState<
    'editor' | 'results' | 'notice' | 'library' | undefined
  >(undefined);
  const [libraryBooks, setLibraryBooks] = useState<LibraryBook[]>([]);
  const [creatorExamResults, setCreatorExamResults] = useState<ExamResultRecord[]>([]);
  const [scholarRows, setScholarRows] = useState<ScholarLeaderboardEntry[]>([]);
  const [newExamToast, setNewExamToast] = useState<ExamResultRecord | null>(null);
  const [publishedResultToast, setPublishedResultToast] = useState<ExamResultRecord | null>(null);
  const [globalLiveNotice, setGlobalLiveNotice] = useState<LiveAnnouncement | null>(null);
  const [dismissedNoticeAt, setDismissedNoticeAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('zihnora_dismissed_live_notice_at') || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [notifications, setNotifications] = useState<AppNotificationItem[]>(() => [
    {
      id: `app-welcome-${ZIHNORA_VERSION}`,
      kind: 'update',
      title: `ZIHNORA v${ZIHNORA_VERSION} Live`,
      body:
        state.settings.language === 'bn'
          ? ZIHNORA_VERSION_HIGHLIGHTS.bn
          : ZIHNORA_VERSION_HIGHLIGHTS.en,
      timestamp: Date.now(),
      read: true,
      actionLabel: state.settings.language === 'bn' ? 'বিস্তারিত দেখুন' : "What's New",
      action: () => window.dispatchEvent(new CustomEvent('zihnora:open-whats-new')),
    },
  ]);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const examSubInitRef = useRef(false);
  const seenExamIdsRef = useRef<Set<string>>(new Set());
  const seenCloudPackIdsRef = useRef<Set<string>>(new Set());
  const myResultsInitRef = useRef(false);
  const myResultStatusRef = useRef<Map<string, { published: boolean; reviewedAt: number }>>(new Map());
  const seenNoticeStampRef = useRef<number>(0);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [fbAuthReady, setFbAuthReady] = useState(false);
  const [hydratedCloudUid, setHydratedCloudUid] = useState<string | null>(null);
  const cloudHydratingUidRef = useRef<string | null>(null);
  const latestStateRef = useRef<FocusmateState>(state);
  latestStateRef.current = state;
  const loginTrackedUidRef = useRef<string | null>(null);
  const [activeAuthId, setActiveAuthId] = useState<string | null>(() => getActiveAuthUserId());

  const pushNotification = useCallback((item: AppNotificationItem) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === item.id)) {
        return prev.map((n) => (n.id === item.id ? { ...item, read: n.read && item.read } : n));
      }
      return [item, ...prev].slice(0, 30);
    });
  }, []);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const [quickLockModalOpen, setQuickLockModalOpen] = useState(false);
  const [quickPassInput, setQuickPassInput] = useState('');
  const [quickLockErr, setQuickLockErr] = useState<string | null>(null);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('zihnora_sidebar_open');
      return stored !== null ? stored === 'true' : true;
    } catch {
      return true;
    }
  });

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('zihnora_sidebar_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleDesktopSidebar]);

  // Hardware-Adaptive Performance Tier (prevents backdrop-blur & full-page repaint lag on i5-4200U / Intel HD)
  const performanceTier = useMemo(
    () => resolvePerformanceTier(state.settings.performanceMode, state.settings.reducedMotion),
    [state.settings.performanceMode, state.settings.reducedMotion]
  );

  useEffect(() => {
    applyPerformanceTierClasses(performanceTier);
  }, [performanceTier]);

  const triggeredAdhanRef = useRef<Set<string>>(new Set());

  // IndexedDB Auto-Recovery if localStorage was wiped by browser
  useEffect(() => {
    let mounted = true;
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        loadLiveStateFromIDB().then((mirror) => {
          if (mounted && mirror && mirror.settings) {
            setState(mergeWithDefaults(mirror));
          }
        });
      }
    } catch {
      // ignore
    }
    return () => {
      mounted = false;
    };
  }, []);

  // Sync state to localStorage + throttled IndexedDB Vault live mirror
  useEffect(() => {
    saveState(state);
    const id = window.setTimeout(() => {
      void saveLiveStateToIDB(state);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [state]);

  // Firebase Auth listener + Google redirect completion check
  useEffect(() => {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') {
      setFbAuthReady(true);
      return;
    }

    void consumeGoogleRedirectResult().then((redirectUser) => {
      if (redirectUser) {
        const isCreator = isVerifiedCreatorUser(redirectUser);
        setFbUser(redirectUser);
        setActiveAuthUserId(redirectUser.uid);
        setActiveAuthId(redirectUser.uid);
        setAuthVisible(false);
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ownerName: redirectUser.displayName || prev.settings.ownerName,
            userRole: isCreator ? 'admin' : 'user',
          },
          studentProfile: {
            ...prev.studentProfile,
            fullName: redirectUser.displayName || prev.studentProfile.fullName,
            email: redirectUser.email || prev.studentProfile.email,
            avatarDataUrl: redirectUser.photoURL || prev.studentProfile.avatarDataUrl,
          },
        }));
      }
    });

    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setFbAuthReady(true);
      if (user) {
        const isCreator = isVerifiedCreatorUser(user);
        setActiveAuthUserId(user.uid);
        setActiveAuthId(user.uid);
        setAuthVisible(false);
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ownerName: user.displayName || prev.settings.ownerName,
            userRole: isCreator ? 'admin' : 'user',
          },
          studentProfile: {
            ...prev.studentProfile,
            fullName: user.displayName || prev.studentProfile.fullName,
            email: user.email || prev.studentProfile.email,
            avatarDataUrl: user.photoURL || prev.studentProfile.avatarDataUrl,
          },
        }));
      }
    });
    return () => unsub();
  }, []);

  // Firestore User Profile & Student Attendance Sync (when authenticated)
  useEffect(() => {
    if (!fbAuthReady || !fbUser) return;
    void syncUserProfileToFirestore(
      fbUser,
      state.settings.academicLevel ?? 'hsc',
      state.studentProfile.phone
    ).catch((err) => {
      console.error(err);
    });
    if (fbUser.email && loginTrackedUidRef.current !== fbUser.uid) {
      loginTrackedUidRef.current = fbUser.uid;
      void recordStudentAttendanceLogin(
        fbUser,
        fbUser.displayName || state.studentProfile.fullName
      ).catch((err) => {
        console.error('Attendance login track error:', err);
      });
    }
  }, [fbAuthReady, fbUser, state.settings.academicLevel, state.studentProfile.phone, state.studentProfile.fullName]);

  // Live Creator Packs, Batches, Presence & Live Announcement Subscription (no reload needed)
  useEffect(() => {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
    const unsubPacks = subscribeCreatorPacks(
      fbUser,
      (cloudPacks) => {
        setState((prev) => {
          const cloudMap = new Map(cloudPacks.map((p) => [p.id, p]));
          const localOnly = prev.creatorPacks.filter(
            (p) => !cloudMap.has(p.id) && !seenCloudPackIdsRef.current.has(p.id)
          );
          seenCloudPackIdsRef.current = new Set(cloudPacks.map((p) => p.id));
          return {
            ...prev,
            creatorPacks: [...cloudPacks, ...localOnly],
          };
        });
      },
      (err) => {
        console.error('Creator packs sync error:', err);
      }
    );
    const unsubBatches = subscribeCustomBatches((cloudBatches) => {
      if (cloudBatches.length > 0) {
        saveCustomBatches(cloudBatches);
      }
    });
    const unsubScholarRows = subscribeScholarLeaderboard((rows) => {
      setScholarRows(rows);
    });
    const unsubLiveNotice = subscribeLiveAnnouncement((notice) => {
      if (!notice || !notice.active) {
        setGlobalLiveNotice(null);
        return;
      }
      setGlobalLiveNotice(notice);
      const stamp = notice.updatedAt || Date.now();
      if (stamp > seenNoticeStampRef.current) {
        const isFirstLoad = seenNoticeStampRef.current === 0;
        seenNoticeStampRef.current = stamp;
        const langBn = latestStateRef.current.settings.language === 'bn';
        pushNotification({
          id: `live-notice-${stamp}`,
          kind: 'notice',
          title: notice.title || (langBn ? 'লাইভ নোটিশ' : 'Live Notice'),
          body: notice.message || '',
          timestamp: stamp,
          read: isFirstLoad,
          actionLabel: langBn ? 'ড্যাশবোর্ড দেখুন' : 'View Dashboard',
          action: () => {
            setActiveNav('dashboard');
            setNotifDrawerOpen(false);
          },
        });
        if (!isFirstLoad) {
          playChime('focusStart', latestStateRef.current.settings, false);
          showBrowserNotification(
            notice.title || (langBn ? 'ZIHNORA লাইভ নোটিশ' : 'ZIHNORA Live Notice'),
            notice.message || '',
            latestStateRef.current.settings.notificationsEnabled
          );
        }
      }
    });
    const unsubLibraryBooks = subscribeLibraryBooks(
      (books) => {
        setLibraryBooks(books);
      },
      (err) => {
        console.error('Library books sync error:', err);
      }
    );
    const onSyncNoticeDismiss = () => {
      try {
        setDismissedNoticeAt(
          Number(localStorage.getItem('zihnora_dismissed_live_notice_at') || '0') || 0
        );
      } catch {}
    };
    window.addEventListener('zihnora:live-notice-dismissed', onSyncNoticeDismiss);
    return () => {
      unsubPacks();
      unsubBatches();
      unsubScholarRows();
      unsubLiveNotice();
      unsubLibraryBooks();
      window.removeEventListener('zihnora:live-notice-dismissed', onSyncNoticeDismiss);
    };
  }, [fbUser, pushNotification]);

  // Real-Time Exam Result Published Alerts for Students across ALL views (no reload needed)
  useEffect(() => {
    if (!fbAuthReady || !fbUser) {
      myResultsInitRef.current = false;
      myResultStatusRef.current.clear();
      setPublishedResultToast(null);
      return;
    }
    const unsubMyResults = subscribeMyExamResults(fbUser, (rows) => {
      const langBn = latestStateRef.current.settings.language === 'bn';
      if (!myResultsInitRef.current) {
        rows.forEach((r) => {
          myResultStatusRef.current.set(r.id, {
            published: Boolean(r.resultPublished),
            reviewedAt: r.reviewedAt || 0,
          });
        });
        myResultsInitRef.current = true;
        return;
      }

      const newlyPublished = rows.find((r) => {
        if (!r.resultPublished) return false;
        const prev = myResultStatusRef.current.get(r.id);
        return !prev || !prev.published || (r.reviewedAt || 0) > prev.reviewedAt;
      });

      rows.forEach((r) => {
        myResultStatusRef.current.set(r.id, {
          published: Boolean(r.resultPublished),
          reviewedAt: r.reviewedAt || 0,
        });
      });

      if (newlyPublished) {
        setPublishedResultToast(newlyPublished);
        pushNotification({
          id: `result-pub-${newlyPublished.id}-${newlyPublished.reviewedAt || Date.now()}`,
          kind: 'result',
          title: langBn ? '🎉 ফলাফল প্রকাশিত হয়েছে!' : '🎉 Exam Result Published!',
          body: `${newlyPublished.examTitle} · ${newlyPublished.score}/${newlyPublished.maxScore} (${newlyPublished.percentage}%)`,
          timestamp: newlyPublished.reviewedAt || Date.now(),
          read: false,
          actionLabel: langBn ? 'ফলাফল ও কার্ড দেখুন' : 'View Result Card',
          action: () => {
            setStudyTargetPackId(newlyPublished.packId);
            setActiveNav('exam');
            setNotifDrawerOpen(false);
          },
        });
        playChime('focusStart', latestStateRef.current.settings, false);
        showBrowserNotification(
          langBn ? '🎉 পরীক্ষার ফলাফল প্রকাশিত হয়েছে!' : '🎉 Exam Result Published!',
          `${newlyPublished.examTitle}: ${newlyPublished.score}/${newlyPublished.maxScore} (${newlyPublished.percentage}%)`,
          latestStateRef.current.settings.notificationsEnabled
        );
      }
    });
    return () => unsubMyResults();
  }, [fbAuthReady, fbUser, pushNotification]);

  // Cloud Workspace Hydration on Sign-In (restores ALL user progress BEFORE cloud writes begin)
  useEffect(() => {
    if (!fbAuthReady || !fbUser) {
      if (fbAuthReady && !fbUser) {
        setHydratedCloudUid(null);
        cloudHydratingUidRef.current = null;
      }
      return;
    }
    if (hydratedCloudUid === fbUser.uid || cloudHydratingUidRef.current === fbUser.uid) {
      return;
    }

    let cancelled = false;
    cloudHydratingUidRef.current = fbUser.uid;
    const isCreator = isVerifiedCreatorUser(fbUser);

    void loadFullWorkspaceFromFirestore(fbUser)
      .then((cloudRes) => {
        if (cancelled) return;
        let lastCloudUid: string | null = null;
        try {
          lastCloudUid = localStorage.getItem(LAST_CLOUD_UID_KEY);
        } catch {}
        const replaceForDiffUser = Boolean(lastCloudUid && lastCloudUid !== fbUser.uid);

        if (cloudRes.snapshot || cloudRes.legacySummary) {
          setState((prev) => {
            const merged = mergeCloudAndLocalWorkspace(prev, cloudRes.snapshot, {
              cloudClientUpdatedAt: cloudRes.clientUpdatedAt,
              legacySummary: cloudRes.legacySummary,
              replaceLocalForDifferentUser: replaceForDiffUser,
              isCreator,
            });
            return {
              ...merged,
              settings: {
                ...merged.settings,
                ownerName: fbUser.displayName || merged.settings.ownerName,
                userRole: isCreator ? 'admin' : 'user',
              },
              studentProfile: {
                ...merged.studentProfile,
                fullName:
                  merged.studentProfile.fullName && merged.studentProfile.fullName !== 'Student Scholar'
                    ? merged.studentProfile.fullName
                    : fbUser.displayName || 'Student Scholar',
                email: fbUser.email || merged.studentProfile.email,
                avatarDataUrl: merged.studentProfile.avatarDataUrl || fbUser.photoURL || null,
              },
            };
          });
        }
        try {
          localStorage.setItem(LAST_CLOUD_UID_KEY, fbUser.uid);
        } catch {}
        setHydratedCloudUid(fbUser.uid);
      })
      .catch((err) => {
        console.warn('Cloud hydration fallback:', err);
        if (!cancelled) {
          setHydratedCloudUid(fbUser.uid);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fbAuthReady, fbUser, hydratedCloudUid]);

  const lastSyncedWorkspaceSigRef = useRef<string>('');
  const lastSyncedSummarySigRef = useRef<string>('');
  const lastSyncedLeaderSigRef = useRef<string>('');
  const syncBaselineHydratedUidRef = useRef<string | null>(null);

  // Throttled Full Firestore Workspace Sync + Batch Weekly Leaderboard Sync (no-op guarded for quota)
  useEffect(() => {
    if (!fbAuthReady || !fbUser || hydratedCloudUid !== fbUser.uid) return;
    const totalMinutes = Object.values(state.days).reduce(
      (sum, d) => sum + (d?.focusMinutes || 0),
      0
    );
    const recent7Keys = new Set(getRecentDateKeys(7));
    const weeklyFocusMinutes = Array.from(recent7Keys).reduce(
      (sum, k) => sum + (state.days[k]?.focusMinutes || 0),
      0
    );
    const weeklyExamScore = Math.round(
      state.mockTests
        .filter((m) => recent7Keys.has(m.date))
        .reduce((sum, m) => sum + Math.max(0, Number(m.score) || 0), 0) * 100
    ) / 100;
    const primaryBatchTag =
      state.settings.unlockedBatches && state.settings.unlockedBatches.length > 0
        ? state.settings.unlockedBatches[state.settings.unlockedBatches.length - 1]
        : 'Public';

    const isStudyingNow = Boolean(
      state.activeSession && state.activeSession.pausedAt === null && state.activeSession.phase === 'focus'
    );
    const studySubject = isStudyingNow ? state.activeSession?.subject || '' : '';
    const displayName =
      state.studentProfile.fullName || fbUser.displayName || state.settings.ownerName || 'Scholar';
    const academicLevel = state.settings.academicLevel || 'hsc';

    // Build signature excluding cloud-fed creatorPacks so incoming pack snapshots never echo-write back
    let workspaceSig = '';
    try {
      const { creatorPacks: _ignoredPacks, ...syncableState } = state;
      void _ignoredPacks;
      workspaceSig = JSON.stringify(syncableState);
    } catch {
      workspaceSig = `${state.xp}:${totalMinutes}:${state.mockTests.length}`;
    }
    const summarySig = JSON.stringify({
      xp: state.xp,
      totalMinutes,
      batches: state.settings.unlockedBatches ?? [],
    });
    const leaderSig = JSON.stringify({
      displayName,
      primaryBatchTag,
      academicLevel,
      weeklyFocusMinutes,
      weeklyExamScore,
      totalExamsTaken: state.mockTests.length,
      xp: state.xp,
      isStudyingNow,
      studySubject,
    });

    // Seed baseline right after hydration so we don't immediately rewrite what we just loaded from cloud
    if (syncBaselineHydratedUidRef.current !== fbUser.uid) {
      syncBaselineHydratedUidRef.current = fbUser.uid;
      lastSyncedWorkspaceSigRef.current = workspaceSig;
      lastSyncedSummarySigRef.current = summarySig;
      lastSyncedLeaderSigRef.current = leaderSig;
      return;
    }

    const needWorkspace = workspaceSig !== lastSyncedWorkspaceSigRef.current;
    const needSummary = summarySig !== lastSyncedSummarySigRef.current;
    const needLeader = leaderSig !== lastSyncedLeaderSigRef.current;
    if (!needWorkspace && !needSummary && !needLeader) return;

    const id = window.setTimeout(() => {
      if (needSummary) {
        lastSyncedSummarySigRef.current = summarySig;
        void syncStudyWorkspaceSummary(fbUser, {
          xp: state.xp,
          totalFocusMinutes: totalMinutes,
          unlockedBatches: state.settings.unlockedBatches ?? [],
        }).catch((err) => {
          console.error(err);
        });
      }
      if (needWorkspace) {
        lastSyncedWorkspaceSigRef.current = workspaceSig;
        void syncFullWorkspaceToFirestore(fbUser, state).catch((err) => {
          console.error(err);
        });
      }
      if (needLeader) {
        lastSyncedLeaderSigRef.current = leaderSig;
        void syncScholarLeaderboardEntry(fbUser, {
          displayName,
          batchTag: primaryBatchTag,
          academicLevel,
          weeklyFocusMinutes,
          weeklyExamScore,
          totalExamsTaken: state.mockTests.length,
          xp: state.xp,
          isStudyingNow,
          studySubject,
          studyHeartbeatAt: isStudyingNow ? Date.now() : 0,
        });
      }
    }, 15_000);
    return () => window.clearTimeout(id);
  }, [fbAuthReady, fbUser, hydratedCloudUid, state]);

  // Live Study Presence Heartbeat (every 90s while focusing, plus immediate ping on session state change)
  useEffect(() => {
    if (!fbAuthReady || !fbUser || hydratedCloudUid !== fbUser.uid) return;
    const isStudying = Boolean(
      state.activeSession && state.activeSession.pausedAt === null && state.activeSession.phase === 'focus'
    );

    const pushPresence = (studying: boolean) => {
      const s = latestStateRef.current;
      const recent7Keys = new Set(getRecentDateKeys(7));
      const weeklyFocusMinutes = Array.from(recent7Keys).reduce(
        (sum, k) => sum + (s.days[k]?.focusMinutes || 0),
        0
      );
      const weeklyExamScore =
        Math.round(
          s.mockTests
            .filter((m) => recent7Keys.has(m.date))
            .reduce((sum, m) => sum + Math.max(0, Number(m.score) || 0), 0) * 100
        ) / 100;
      const primaryBatchTag =
        s.settings.unlockedBatches && s.settings.unlockedBatches.length > 0
          ? s.settings.unlockedBatches[s.settings.unlockedBatches.length - 1]
          : 'Public';

      void syncScholarLeaderboardEntry(fbUser, {
        displayName:
          s.studentProfile.fullName || fbUser.displayName || s.settings.ownerName || 'Scholar',
        batchTag: primaryBatchTag,
        academicLevel: s.settings.academicLevel || 'hsc',
        weeklyFocusMinutes,
        weeklyExamScore,
        totalExamsTaken: s.mockTests.length,
        xp: s.xp,
        isStudyingNow: studying,
        studySubject: studying ? s.activeSession?.subject || '' : '',
        studyHeartbeatAt: studying ? Date.now() : 0,
      });
    };

    pushPresence(isStudying);
    if (!isStudying) return;
    const hbId = window.setInterval(() => {
      if (document.visibilityState === 'visible') pushPresence(true);
    }, 900_000);
    return () => window.clearInterval(hbId);
  }, [
    fbAuthReady,
    fbUser,
    hydratedCloudUid,
    state.activeSession?.id,
    state.activeSession?.pausedAt,
    state.activeSession?.phase,
    state.activeSession?.subject,
  ]);

  // Immediate cloud flush when hiding/leaving tab so nothing is lost
  useEffect(() => {
    if (!fbAuthReady || !fbUser || hydratedCloudUid !== fbUser.uid) return;
    const flushNow = () => {
      if (document.visibilityState === 'hidden') {
        void syncFullWorkspaceToFirestore(fbUser, latestStateRef.current);
      }
    };
    document.addEventListener('visibilitychange', flushNow);
    return () => document.removeEventListener('visibilitychange', flushNow);
  }, [fbAuthReady, fbUser, hydratedCloudUid]);

  useEffect(() => {
    const syncTheme = () => {
      applyTheme(state.settings.theme, {
        customAccentHex: state.settings.customAccentHex,
        highContrast: state.settings.highContrast,
        reducedMotion: state.settings.reducedMotion,
        fontScale: state.settings.fontScale,
        autoSalahSky: state.settings.autoSalahSky,
        skyPhaseOverride: state.settings.skyPhaseOverride,
        salahSettings: state.salahSettings,
        doodlePattern: state.settings.doodlePattern,
        doodleOpacity: state.settings.doodleOpacity,
      });
    };
    syncTheme();
    const id = window.setInterval(syncTheme, 60_000);
    return () => window.clearInterval(id);
  }, [
    state.settings.theme,
    state.settings.customAccentHex,
    state.settings.highContrast,
    state.settings.reducedMotion,
    state.settings.fontScale,
    state.settings.autoSalahSky,
    state.settings.skyPhaseOverride,
    state.settings.doodlePattern,
    state.settings.doodleOpacity,
    state.salahSettings,
  ]);

  // Ambient engine lifecycle
  useEffect(() => {
    if (state.activeSession && !state.activeSession.pausedAt) {
      ambientEngine.start(state.settings.ambientSound, state.settings.ambientVolume);
    } else if (!state.activeSession && state.settings.ambientSound !== 'off') {
      ambientEngine.start(state.settings.ambientSound, state.settings.ambientVolume);
    } else {
      ambientEngine.stop();
    }
  }, [state.activeSession, state.settings.ambientSound, state.settings.ambientVolume]);

  useEffect(() => {
    return () => {
      ambientEngine.stop();
      recitationPlayer.stop();
    };
  }, []);

  useEffect(() => {
    const handleStorageError = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      setStorageWarning(
        detail?.message ||
          (state.settings.language === 'bn'
            ? 'ব্রাউজার স্টোরেজ পূর্ণ হয়ে গেছে। ব্যাকআপ নিয়ে জায়গা খালি করুন।'
            : 'Browser storage is full. Please export a backup and free space.')
      );
    };
    window.addEventListener('zihnora:storage-error', handleStorageError);
    return () => window.removeEventListener('zihnora:storage-error', handleStorageError);
  }, [state.settings.language]);

  // Optional Auto-Lock on inactivity when Workspace Lock is enabled
  useEffect(() => {
    const autoMins = Number(state.settings.autoLockMinutes ?? 0);
    if (
      !state.settings.onlyMeLockEnabled ||
      !state.settings.passcodeHash ||
      !Number.isFinite(autoMins) ||
      autoMins < 1 ||
      locked ||
      state.activeSession
    ) {
      return;
    }

    const timeoutMs = autoMins * 60_000;
    let lastActivity = Date.now();
    const touch = () => {
      lastActivity = Date.now();
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'touchstart', 'pointerdown'];
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));

    const checker = window.setInterval(() => {
      if (Date.now() - lastActivity >= timeoutMs) {
        setLocked(true);
      }
    }, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      window.clearInterval(checker);
    };
  }, [
    state.settings.onlyMeLockEnabled,
    state.settings.passcodeHash,
    state.settings.autoLockMinutes,
    state.activeSession,
    locked,
  ]);

  // Global Ctrl+K / Cmd+K launcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Active Focus/Break session completion helpers
  const recordCompletedFocus = useCallback((sess: ActiveSession, countCycleImmediately = false) => {
    const dateKey = getDateKey();
    setState((prev) => {
      const existingDay = prev.days[dateKey] ?? createEmptyDay();
      const updatedDay = {
        ...existingDay,
        focusMinutes: existingDay.focusMinutes + sess.focusDurationMinutes,
        sessions: existingDay.sessions + 1,
        cycles: existingDay.cycles + (countCycleImmediately ? 1 : 0),
        longestSession: Math.max(existingDay.longestSession, sess.focusDurationMinutes),
        subjects: {
          ...existingDay.subjects,
          [sess.subject]:
            (existingDay.subjects[sess.subject] ?? 0) + sess.focusDurationMinutes,
        },
      };

      const nextDays = { ...prev.days, [dateKey]: updatedDay };
      const currentStreak = calculateStreak(nextDays);

      return withUnlockedAchievements({
        ...prev,
        days: nextDays,
        xp: prev.xp + 25,
        longestStreakEver: Math.max(prev.longestStreakEver || 0, currentStreak),
        history: [
          {
            id: sess.id,
            date: dateKey,
            timestamp: Date.now(),
            subject: sess.subject,
            task: sess.task,
            mode: sess.mode ?? 'pomodoro',
            focusMinutes: sess.focusDurationMinutes,
            breakMinutes: sess.breakDurationMinutes,
            cycleCompleted: countCycleImmediately,
            tabLeaveCount: sess.tabLeaveCount ?? 0,
            totalAwaySeconds: sess.totalAwaySeconds ?? 0,
          },
          ...prev.history.slice(0, 299),
        ],
      });
    });
  }, []);

  const recordCompletedBreak = useCallback((sess: ActiveSession) => {
    const dateKey = getDateKey();
    setState((prev) => {
      const existingDay = prev.days[dateKey] ?? createEmptyDay();
      const updatedDay = {
        ...existingDay,
        breakMinutes: existingDay.breakMinutes + sess.breakDurationMinutes,
        cycles: existingDay.cycles + 1,
      };
      const updatedHistory = prev.history.map((h) =>
        h.id === sess.id ? { ...h, cycleCompleted: true } : h
      );
      return {
        ...prev,
        days: { ...prev.days, [dateKey]: updatedDay },
        history: updatedHistory,
      };
    });
  }, []);

  useEffect(() => {
    if (!state.activeSession) {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const sess = state.activeSession;
      if (!sess) return;

      if (sess.pausedAt !== null) {
        const pausedRemaining = Math.max(0, Math.ceil((sess.endsAt - sess.pausedAt) / 1000));
        setRemainingSeconds(pausedRemaining);
        return;
      }

      const secs = Math.max(0, Math.ceil((sess.endsAt - Date.now()) / 1000));
      setRemainingSeconds(secs);

      if (secs <= 0) {
        if (sess.phase === 'focus') {
          const isDeepWork = sess.mode === 'deep-work' || sess.breakDurationMinutes <= 0;
          recordCompletedFocus(sess, isDeepWork);
          playChime('sessionComplete', state.settings);

          if (isDeepWork) {
            showBrowserNotification(
              'ZIHNORA Deep Work Complete',
              `${sess.focusDurationMinutes}m ${sess.subject} deep work block complete!`,
              state.settings.notificationsEnabled
            );
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            }
            setState((prev) => ({ ...prev, activeSession: null }));
          } else {
            showBrowserNotification(
              'ZIHNORA Focus Complete',
              `${sess.focusDurationMinutes}m ${sess.subject} complete. Break (${sess.breakDurationMinutes}m) started!`,
              state.settings.notificationsEnabled
            );
            const breakSecs = sess.breakDurationMinutes * 60;
            setState((prev) => {
              if (!prev.activeSession || prev.activeSession.id !== sess.id) return prev;
              return {
                ...prev,
                activeSession: {
                  ...prev.activeSession,
                  phase: 'break',
                  totalSeconds: breakSecs,
                  startedAt: Date.now(),
                  endsAt: Date.now() + breakSecs * 1000,
                },
              };
            });
            playChime('breakStart', state.settings);
          }
        } else {
          recordCompletedBreak(sess);
          playChime('breakComplete', state.settings);
          showBrowserNotification(
            'ZIHNORA Break Finished',
            'Break complete — ready for your next deep focus block.',
            state.settings.notificationsEnabled
          );
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
          setState((prev) => ({ ...prev, activeSession: null }));
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [recordCompletedBreak, recordCompletedFocus, state.activeSession, state.settings]);

  // Automatic Salah, Adhan & Auto Prayer Pause Loop (checks every 15 seconds)
  useEffect(() => {
    const checkSalah = () => {
      const now = new Date();
      const dateKey = getDateKey(now);
      const times = computeSalahTimes(now, state.salahSettings);
      const currentHour = now.getHours() + now.getMinutes() / 60;
      const leadHours = state.salahSettings.reminderMinutesBefore / 60;
      const prayers: SalahName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

      for (const prayer of prayers) {
        const targetHour = times[prayer];

        // Pre-reminder
        const preKey = `${dateKey}-${prayer}-pre`;
        if (
          state.salahSettings.adhanEnabled &&
          leadHours > 0 &&
          Math.abs(currentHour - (targetHour - leadHours)) < 1 / 60 &&
          !triggeredAdhanRef.current.has(preKey)
        ) {
          triggeredAdhanRef.current.add(preKey);
          const msg =
            state.settings.language === 'bn'
              ? `${prayer} ওয়াক্তের ${state.salahSettings.reminderMinutesBefore} মিনিট বাকি (${formatDecimalHour(targetHour)})`
              : `${prayer} Salah in ${state.salahSettings.reminderMinutesBefore} min (${formatDecimalHour(targetHour)})`;
          setAdhanBanner(msg);
          showBrowserNotification('ZIHNORA Salah Reminder', msg, state.settings.notificationsEnabled);
        }

        // Exact Adhan time & Auto Prayer Pause
        const exactKey = `${dateKey}-${prayer}-adhan`;
        if (
          Math.abs(currentHour - targetHour) < 1 / 60 &&
          !triggeredAdhanRef.current.has(exactKey)
        ) {
          triggeredAdhanRef.current.add(exactKey);
          const msg =
            state.settings.language === 'bn'
              ? `আযান: ${prayer} ওয়াক্ত শুরু হয়েছে (${formatDecimalHour(targetHour)})`
              : `Adhan Time: ${prayer} has begun (${formatDecimalHour(targetHour)})`;
          setAdhanBanner(msg);
          showBrowserNotification('ZIHNORA Adhan', msg, state.settings.notificationsEnabled);

          if (state.salahSettings.adhanEnabled) {
            recitationPlayer.playUrl(
              ADHAN_STREAM_URL,
              `Adhan · ${prayer}`,
              state.salahSettings.adhanVolume,
              () => playChime('adhanFallback', state.settings, true)
            );
          }

          if (state.salahSettings.autoPrayerPause) {
            setState((prev) => {
              if (
                !prev.activeSession ||
                prev.activeSession.phase !== 'focus' ||
                prev.activeSession.pausedAt !== null
              ) {
                return prev;
              }
              return {
                ...prev,
                activeSession: {
                  ...prev.activeSession,
                  pausedAt: Date.now(),
                  pausedReason: 'salah',
                },
              };
            });
          }
        }
      }
    };

    const id = window.setInterval(checkSalah, 15000);
    return () => window.clearInterval(id);
  }, [state.salahSettings, state.settings]);

  // State updaters
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const updateSalahSettings = useCallback((patch: Partial<SalahSettings>) => {
    setState((prev) => {
      const nextSalah = { ...prev.salahSettings, ...patch };
      const freshFajr = createAutoFajrSchedule(nextSalah);
      const hasFajr = prev.schedules.some((s) => s.id === 'sched-auto-fajr' || s.isAutoFajr);
      const nextSchedules = hasFajr
        ? prev.schedules.map((s) =>
            s.id === 'sched-auto-fajr' || s.isAutoFajr
              ? { ...freshFajr, enabled: s.enabled, subject: s.subject }
              : s
          )
        : [freshFajr, ...prev.schedules];
      return {
        ...prev,
        salahSettings: nextSalah,
        schedules: nextSchedules,
      };
    });
  }, []);

  const startFocusSession = useCallback(
    (opts: {
      subject: string;
      task: string;
      focusMinutes: number;
      mode?: FocusModeType;
      strictScheduleMode: boolean;
    }) => {
      if (state.settings.notificationsEnabled) {
        requestNotificationPermission();
      }
      const mode: FocusModeType = opts.mode ?? state.settings.defaultFocusMode ?? 'pomodoro';
      const clampedMins = Math.max(5, Math.min(720, Math.round(opts.focusMinutes)));
      const breakMins = resolveBreakMinutes(clampedMins, state.settings, mode);
      const totalSeconds = clampedMins * 60;
      const nowMs = Date.now();

      if (mode !== 'online-class' && opts.strictScheduleMode && state.settings.fullscreenOnFocus) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }

      playChime('focusStart', state.settings);
      setTimerMinimized(false);

      setState((prev) => ({
        ...prev,
        activeSession: {
          id: `sess-${nowMs}`,
          mode,
          phase: 'focus',
          subject: opts.subject,
          task: opts.task,
          focusDurationMinutes: clampedMins,
          breakDurationMinutes: breakMins,
          totalSeconds,
          startedAt: nowMs,
          endsAt: nowMs + totalSeconds * 1000,
          strictScheduleMode: mode === 'online-class' ? false : opts.strictScheduleMode,
          tabLeaveCount: 0,
          totalAwaySeconds: 0,
          awayStartedAt: null,
          pausedAt: null,
          pausedReason: null,
          exitAttemptsLeft: 3,
          exitLockUntil: null,
        },
      }));
    },
    [state.settings]
  );

  const handleQuickStartFocus = (mins = state.settings.defaultFocusMinutes) => {
    startFocusSession({
      subject: state.customSubjects[0] ?? 'Physics',
      task: state.settings.language === 'bn' ? 'ডিপ ফোকাস ব্লক' : 'Deep Focus Block',
      focusMinutes: mins,
      mode: state.settings.defaultFocusMode,
      strictScheduleMode: false,
    });
  };

  const handleResumeSession = useCallback(() => {
    setState((prev) => {
      if (!prev.activeSession || prev.activeSession.pausedAt === null) return prev;
      const pausedMs = Math.max(0, Date.now() - prev.activeSession.pausedAt);
      return {
        ...prev,
        activeSession: {
          ...prev.activeSession,
          endsAt: prev.activeSession.endsAt + pausedMs,
          pausedAt: null,
          pausedReason: null,
        },
      };
    });
  }, []);

  const handleTogglePauseSession = useCallback(() => {
    setState((prev) => {
      const sess = prev.activeSession;
      if (!sess) return prev;
      if (sess.pausedAt !== null) {
        const pausedMs = Math.max(0, Date.now() - sess.pausedAt);
        return {
          ...prev,
          activeSession: {
            ...sess,
            endsAt: sess.endsAt + pausedMs,
            pausedAt: null,
            pausedReason: null,
          },
        };
      }
      if (sess.strictScheduleMode) return prev;
      return {
        ...prev,
        activeSession: {
          ...sess,
          pausedAt: Date.now(),
          pausedReason: 'manual',
        },
      };
    });
  }, []);

  const handleTabLeave = useCallback(() => {
    setState((prev) => {
      if (
        !prev.activeSession ||
        !prev.activeSession.strictScheduleMode ||
        prev.activeSession.mode === 'online-class' ||
        prev.activeSession.phase !== 'focus' ||
        prev.activeSession.pausedAt !== null
      ) {
        return prev;
      }
      if (prev.activeSession.awayStartedAt !== null) return prev;
      return {
        ...prev,
        activeSession: {
          ...prev.activeSession,
          tabLeaveCount: (prev.activeSession.tabLeaveCount ?? 0) + 1,
          awayStartedAt: Date.now(),
        },
      };
    });
  }, []);

  const handleTabReturn = useCallback(() => {
    setState((prev) => {
      if (!prev.activeSession || prev.activeSession.awayStartedAt === null) {
        return prev;
      }
      const deltaSec = Math.max(
        1,
        Math.round((Date.now() - prev.activeSession.awayStartedAt) / 1000)
      );
      return {
        ...prev,
        activeSession: {
          ...prev.activeSession,
          totalAwaySeconds: (prev.activeSession.totalAwaySeconds ?? 0) + deltaSec,
          awayStartedAt: null,
        },
      };
    });
  }, []);

  const handleUpdateGateState = useCallback(
    (patch: {
      activeChallengeKind?: 'Mathematics' | 'English' | 'IQ';
      activeChallengeId?: string;
      exitAttemptsLeft?: number;
      exitLockUntil?: number | null;
    }) => {
      setState((prev) => {
        if (!prev.activeSession) return prev;
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            ...patch,
          },
        };
      });
    },
    []
  );

  const handleRecordSpacedRepetitionResult = useCallback(
    (kind: 'Mathematics' | 'English' | 'IQ', challengeId: string, correct: boolean) => {
      const todayKey = getDateKey();
      setState((prev) => {
        const existingIdx = prev.spacedRepetition.findIndex(
          (item) => item.kind === kind && item.challengeId === challengeId
        );

        if (!correct) {
          const nextReviewDate = addDaysToDateKey(todayKey, 1);
          if (existingIdx >= 0) {
            const updated = [...prev.spacedRepetition];
            updated[existingIdx] = {
              ...updated[existingIdx],
              stageDays: 1,
              nextReviewDate,
              wrongCount: updated[existingIdx].wrongCount + 1,
              lastReviewedAt: Date.now(),
            };
            return { ...prev, spacedRepetition: updated };
          }
          return {
            ...prev,
            spacedRepetition: [
              {
                id: `sr-${kind}-${challengeId}`,
                kind,
                challengeId,
                stageDays: 1,
                nextReviewDate,
                wrongCount: 1,
                lastReviewedAt: Date.now(),
              },
              ...prev.spacedRepetition,
            ],
          };
        }

        // Advance spaced repetition: 1 -> 3 -> 7 -> 15 -> 30 -> graduate (+15 XP)
        if (existingIdx >= 0) {
          const item = prev.spacedRepetition[existingIdx];
          const nextStageMap: Record<1 | 3 | 7 | 15 | 30, 3 | 7 | 15 | 30 | null> = {
            1: 3,
            3: 7,
            7: 15,
            15: 30,
            30: null,
          };
          const nextStage = nextStageMap[item.stageDays];
          if (nextStage) {
            const updated = [...prev.spacedRepetition];
            updated[existingIdx] = {
              ...item,
              stageDays: nextStage,
              nextReviewDate: addDaysToDateKey(todayKey, nextStage),
              lastReviewedAt: Date.now(),
            };
            return { ...prev, xp: prev.xp + 15, spacedRepetition: updated };
          }
          return {
            ...prev,
            xp: prev.xp + 25,
            spacedRepetition: prev.spacedRepetition.filter((_, idx) => idx !== existingIdx),
          };
        }

        return { ...prev, xp: prev.xp + 10 };
      });
    },
    []
  );

  const handleAutoGeneratePlan = useCallback((): number => {
    const todayKey = getDateKey();
    const upcomingExams = state.exams
      .filter((e) => daysUntilDate(e.examDate) >= 0)
      .sort((a, b) => daysUntilDate(a.examDate) - daysUntilDate(b.examDate));

    if (upcomingExams.length === 0) return 0;

    const newTasks: StudyTask[] = [];
    upcomingExams.slice(0, 3).forEach((exam, idx) => {
      const daysLeft = daysUntilDate(exam.examDate);
      const taskTitle =
        daysLeft <= 3
          ? `[Auto] ${exam.title}: Final Revision & Past Questions (${daysLeft}d left)`
          : `[Auto] ${exam.title}: Core Practice & Weak Topic Drill (${daysLeft}d left)`;

      const duplicate = state.tasks.some(
        (t) => t.date === todayKey && t.subject === exam.subject && t.title.includes(exam.title)
      );
      if (!duplicate) {
        newTasks.push({
          id: `task-auto-${Date.now()}-${idx}`,
          title: taskTitle,
          subject: exam.subject,
          priority: daysLeft <= 7 ? 'High' : 'Medium',
          date: todayKey,
          done: false,
          createdAt: Date.now() + idx,
        });
      }
    });

    if (newTasks.length > 0) {
      setState((prev) => ({
        ...prev,
        tasks: [...newTasks, ...prev.tasks],
      }));
    }
    return newTasks.length;
  }, [state.exams, state.tasks]);

  const handleAuthenticated = (account: LocalAccount, isNewSignup: boolean) => {
    if (isNewSignup) {
      const nextAccounts = [account, ...accounts];
      setAccounts(nextAccounts);
      saveLocalAccounts(nextAccounts);
    }
    setActiveAuthUserId(account.id);
    setActiveAuthId(account.id);
    const hasVerifiedCreatorHash =
      account.id === 'creator-admin' &&
      account.role === 'admin' &&
      typeof window !== 'undefined' &&
      Boolean(localStorage.getItem(CREATOR_ADMIN_LOCAL_HASH_KEY));
    const resolvedCreatorRole =
      (fbUser && isVerifiedCreatorUser(fbUser)) || hasVerifiedCreatorHash;

    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ownerName: account.fullName,
        userRole: resolvedCreatorRole ? 'admin' : 'user',
      },
      studentProfile: {
        ...prev.studentProfile,
        fullName: account.fullName,
        email: account.email || (account.contact.includes('@') ? account.contact : prev.studentProfile.email),
        phone: !account.contact.includes('@') && account.contact ? account.contact : prev.studentProfile.phone,
        avatarDataUrl: account.avatarDataUrl ?? prev.studentProfile.avatarDataUrl,
      },
    }));
    setActiveNav('dashboard');
    setAuthVisible(false);
    setEntryTransitionName(account.fullName || 'Scholar');
    setWelcomeBanner(null);
  };

  const handleSignOut = useCallback(() => {
    const currentFbUser = fbUser;
    if (currentFbUser && hydratedCloudUid === currentFbUser.uid) {
      void syncFullWorkspaceToFirestore(currentFbUser, latestStateRef.current).catch(() => {});
    }
    setHydratedCloudUid(null);
    cloudHydratingUidRef.current = null;
    loginTrackedUidRef.current = null;
    setActiveAuthUserId(null);
    setActiveAuthId(null);
    try {
      localStorage.removeItem(CREATOR_ADMIN_LOCAL_HASH_KEY);
    } catch {}
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        userRole: 'user',
        ownerName:
          prev.settings.ownerName.toLowerCase().includes('mansibe') ||
          prev.studentProfile.email?.toLowerCase().trim() === 'emmansibe123@gmail.com'
            ? 'My ZIHNORA Space'
            : prev.settings.ownerName,
      },
      studentProfile:
        prev.studentProfile.email?.toLowerCase().trim() === 'emmansibe123@gmail.com'
          ? {
              ...prev.studentProfile,
              fullName: 'Student Scholar',
              email: '',
              avatarDataUrl: null,
            }
          : prev.studentProfile,
    }));
    setCreatorStudioOpen(false);
    setAuthVisible(true);
    if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
      if (currentFbUser && currentFbUser.emailVerified) {
        void recordStudentAttendanceLogout(currentFbUser)
          .catch(() => {})
          .finally(() => {
            void signOutFirebase().catch(() => {});
          });
      } else {
        void signOutFirebase().catch(() => {});
      }
    }
  }, [fbUser, hydratedCloudUid]);

  const handleLogManualStudy = useCallback((minutes: number, subj: string, label: string) => {
    const dateKey = getDateKey();
    const clamped = Math.max(1, Math.min(720, Math.round(minutes)));
    setState((prev) => {
      const existingDay = prev.days[dateKey] ?? createEmptyDay();
      const updatedDay = {
        ...existingDay,
        focusMinutes: existingDay.focusMinutes + clamped,
        sessions: existingDay.sessions + 1,
        longestSession: Math.max(existingDay.longestSession, clamped),
        subjects: {
          ...existingDay.subjects,
          [subj]: (existingDay.subjects[subj] ?? 0) + clamped,
        },
      };
      const nextDays = { ...prev.days, [dateKey]: updatedDay };
      return withUnlockedAchievements({
        ...prev,
        days: nextDays,
        xp: prev.xp + 15,
        longestStreakEver: Math.max(prev.longestStreakEver || 0, calculateStreak(nextDays)),
        history: [
          {
            id: `sw-${Date.now()}`,
            date: dateKey,
            timestamp: Date.now(),
            subject: subj,
            task: label,
            mode: 'deep-work',
            focusMinutes: clamped,
            breakMinutes: 0,
            cycleCompleted: true,
          },
          ...prev.history.slice(0, 299),
        ],
      });
    });
  }, []);

  const handleRedeemBatchCode = useCallback((batchTag: string, level: AcademicLevel) => {
    setState((prev) => {
      const cur = prev.settings.unlockedBatches;
      const nextBatches = cur.includes(batchTag) ? cur : [...cur, batchTag];
      return {
        ...prev,
        settings: {
          ...prev.settings,
          unlockedBatches: nextBatches,
          academicLevel: level,
        },
      };
    });
    return true;
  }, []);

  const routeToPackSection = useCallback((packId: string) => {
    setStudyTargetPackId(packId);
    if (packId.startsWith('__live_exams__')) {
      setActiveNav('exam');
      return;
    }
    const matched = latestStateRef.current.creatorPacks.find((p) => p.id === packId);
    const isStudySheet =
      matched &&
      (matched.packMode === 'study' ||
        (!matched.packMode && (matched.contentType !== 'mcq' || matched.items.length > 40)) ||
        matched.contentType === 'sq' ||
        matched.contentType === 'note');
    setActiveNav(isStudySheet ? 'planner' : 'exam');
  }, []);

  const handleSaveCreatorPack = useCallback(
    (pack: CreatorContentPack) => {
      const stamp = pack.updatedAt || Date.now();
      markCreatorPackSeen(pack.id, stamp);
      setState((prev) => {
        const exists = prev.creatorPacks.some((p) => p.id === pack.id);
        return {
          ...prev,
          contentVersion: (prev.contentVersion ?? 1) + 1,
          creatorPacks: exists
            ? prev.creatorPacks.map((p) => (p.id === pack.id ? pack : p))
            : [pack, ...prev.creatorPacks],
        };
      });
      if (pack.status !== 'draft') {
        const langBn = latestStateRef.current.settings.language === 'bn';
        pushNotification({
          id: `pack-self-${pack.id}-${stamp}`,
          kind: 'pack',
          title: langBn ? '✅ কনটেন্ট পাবলিশ / আপডেট হয়েছে' : '✅ Content Published / Updated',
          body: `${pack.title} · ${pack.subject} (${pack.items.length} ${langBn ? 'প্রশ্ন' : 'items'})`,
          timestamp: stamp,
          read: false,
          actionLabel: langBn ? 'এক্সাম সেন্টারে দেখুন' : 'Open in Exam Hub',
          action: () => {
            routeToPackSection(pack.id);
            setNotifDrawerOpen(false);
          },
        });
      }
      if (fbUser && isVerifiedCreatorUser(fbUser)) {
        void publishCreatorPackToFirestore(pack, fbUser).catch((err) => {
          console.error(err);
        });
      }
    },
    [fbUser, pushNotification, routeToPackSection]
  );

  const handleDeleteCreatorPack = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        creatorPacks: prev.creatorPacks.filter((p) => p.id !== id),
      }));
      if (fbUser && isVerifiedCreatorUser(fbUser)) {
        void deleteCreatorPackFromFirestore(id, fbUser).catch((err) => {
          console.error(err);
        });
      }
    },
    [fbUser]
  );

  const handleSaveLibraryBook = useCallback(
    async (book: LibraryBook) => {
      setLibraryBooks((prev) => {
        const exists = prev.some((b) => b.id === book.id);
        return exists ? prev.map((b) => (b.id === book.id ? book : b)) : [book, ...prev];
      });
      if (fbUser && isVerifiedCreatorUser(fbUser)) {
        await publishLibraryBookToFirestore(book, fbUser);
      }
    },
    [fbUser]
  );

  const handleDeleteLibraryBook = useCallback(
    async (id: string) => {
      setLibraryBooks((prev) => prev.filter((b) => b.id !== id));
      if (fbUser && isVerifiedCreatorUser(fbUser)) {
        await deleteLibraryBookFromFirestore(id, fbUser);
      }
    },
    [fbUser]
  );

  const handleContinueGuest = () => {
    setActiveAuthUserId('guest');
    setActiveAuthId('guest');
    try {
      localStorage.removeItem(CREATOR_ADMIN_LOCAL_HASH_KEY);
    } catch {}
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        userRole: 'user',
        ownerName: prev.settings.ownerName.toLowerCase().includes('mansibe')
          ? 'My ZIHNORA Space'
          : prev.settings.ownerName,
      },
      studentProfile:
        prev.studentProfile.email?.toLowerCase().trim() === 'emmansibe123@gmail.com'
          ? { ...prev.studentProfile, fullName: 'Student Scholar', email: '', avatarDataUrl: null }
          : prev.studentProfile,
    }));
    setActiveNav('dashboard');
    setAuthVisible(false);
    setEntryTransitionName(state.settings.language === 'bn' ? 'গেস্ট স্কলার' : 'Guest Scholar');
    setWelcomeBanner(null);
  };

  const handleVerifyLock = async (passcode: string): Promise<boolean> => {
    const hash = await hashPasscode(passcode);
    if (hash === state.settings.passcodeHash) {
      setLocked(false);
      return true;
    }
    return false;
  };

  const handleExportBackup = () => {
    const nowMs = Date.now();
    const nextState = { ...state, lastBackupAt: nowMs };
    setState(nextState);
    downloadTextFile(
      `zihnora-data-backup-${getDateKey()}.json`,
      JSON.stringify(nextState, null, 2),
      'application/json;charset=utf-8'
    );
    setWelcomeBanner(
      state.settings.language === 'bn'
        ? 'পড়াশোনার ডেটা ব্যাকআপ ডাউনলোড হয়েছে! (এটি সেটিংস থেকে রিস্টোর করার ডেটা ফাইল)'
        : 'Study data backup saved! (Importable later from Preferences > Restore)'
    );
    window.setTimeout(() => setWelcomeBanner(null), 5000);
  };

  const handleImportBackup = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || !parsed.settings) return false;
      const merged = mergeWithDefaults(parsed as Partial<FocusmateState>);
      const validThemes = new Set<string>(THEMES.map((t) => t.id));
      if (!validThemes.has(merged.settings.theme)) {
        merged.settings.theme = 'midnight-blue';
      }
      merged.settings.dailyTarget = Math.max(15, Math.min(720, Number(merged.settings.dailyTarget) || 120));
      merged.settings.defaultFocusMinutes = Math.max(5, Math.min(720, Number(merged.settings.defaultFocusMinutes) || 35));
      merged.settings.soundVolume = Math.max(0, Math.min(1, Number(merged.settings.soundVolume) ?? 0.75));
      merged.settings.ambientVolume = Math.max(0, Math.min(1, Number(merged.settings.ambientVolume) ?? 0.45));
      setState(merged);
      return true;
    } catch {
      return false;
    }
  };

  const handleToggleTask = useCallback((taskId: string) => {
    const targetBefore = latestStateRef.current.tasks.find((t) => t.id === taskId);
    if (targetBefore && !targetBefore.done) {
      triggerCelebrateConfetti();
    }
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const markingDone = !target.done;
      const nextTasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        if (markingDone && (t.recurring === 'daily' || t.recurring === 'weekly')) {
          return { ...t, done: true, recurring: 'none' as const };
        }
        return { ...t, done: markingDone };
      });
      if (markingDone && (target.recurring === 'daily' || target.recurring === 'weekly')) {
        nextTasks.unshift({
          ...target,
          id: `task-${Date.now()}`,
          done: false,
          date: addDaysToDateKey(target.date, target.recurring === 'weekly' ? 7 : 1),
          createdAt: Date.now(),
        });
      }
      return {
        ...prev,
        xp: markingDone ? prev.xp + 10 : prev.xp,
        tasks: nextTasks,
      };
    });
  }, []);

  const todayKey = getDateKey();
  const todayMinutes = state.days[todayKey]?.focusMinutes ?? 0;
  const streak = useMemo(
    () => calculateStreak(state.days, state.streakFreezeDates ?? []),
    [state.days, state.streakFreezeDates]
  );

  const handleUseStreakFreeze = useCallback(() => {
    setState((prev) => {
      const check = canFreezeYesterday(prev.days, prev.streakFreezeDates ?? []);
      if (!check.eligible) return prev;
      const nextFreezes = Array.from(new Set([...(prev.streakFreezeDates ?? []), check.yesterdayKey]));
      const nextStreak = calculateStreak(prev.days, nextFreezes);
      return {
        ...prev,
        streakFreezeDates: nextFreezes,
        longestStreakEver: Math.max(prev.longestStreakEver, nextStreak),
      };
    });
    setWelcomeBanner(
      state.settings.language === 'bn'
        ? 'স্ট্রিক ফ্রিজ সক্রিয় হয়েছে! গতকালের স্ট্রিক সুরক্ষিত থাকলো।'
        : 'Streak Freeze applied! Your yesterday streak has been protected.'
    );
    window.setTimeout(() => setWelcomeBanner(null), 4000);
  }, [state.settings.language]);

  const isBn = state.settings.language === 'bn';
  const hasLocalCreatorHash =
    typeof window !== 'undefined' && Boolean(localStorage.getItem(CREATOR_ADMIN_LOCAL_HASH_KEY));
  const isAdmin = fbUser
    ? isVerifiedCreatorUser(fbUser)
    : activeAuthId === 'creator-admin' &&
      hasLocalCreatorHash &&
      state.settings.userRole === 'admin';
  const brandTitle = 'ZIHNORA';

  const pendingExamSubmissions = useMemo(
    () => creatorExamResults.filter((r) => !r.resultPublished),
    [creatorExamResults]
  );

  // Real-time Exam Submission Notifications for Verified Creator
  useEffect(() => {
    if (!fbAuthReady || !fbUser || !isVerifiedCreatorUser(fbUser)) {
      setCreatorExamResults([]);
      setNewExamToast(null);
      examSubInitRef.current = false;
      seenExamIdsRef.current.clear();
      return;
    }

    const unsub = subscribeExamResults(
      fbUser,
      (rows) => {
        setCreatorExamResults(rows);
        if (!examSubInitRef.current) {
          rows.forEach((r) => seenExamIdsRef.current.add(r.id));
          examSubInitRef.current = true;
          return;
        }
        const newlyArrived = rows.find(
          (r) => !r.resultPublished && !seenExamIdsRef.current.has(r.id)
        );
        rows.forEach((r) => seenExamIdsRef.current.add(r.id));
        if (newlyArrived) {
          const langBn = latestStateRef.current.settings.language === 'bn';
          setNewExamToast(newlyArrived);
          pushNotification({
            id: `creator-sub-${newlyArrived.id}`,
            kind: 'submission',
            title: langBn ? '📝 নতুন পরীক্ষা জমা হয়েছে!' : '📝 New Exam Submitted!',
            body: `${newlyArrived.studentName} — ${newlyArrived.examTitle} (${newlyArrived.subject})`,
            timestamp: newlyArrived.submittedAt || Date.now(),
            read: false,
            actionLabel: langBn ? 'রিভিউ করুন' : 'Review Submission',
            action: () => {
              setNewExamToast(null);
              setCreatorStudioInitialTab('results');
              setCreatorStudioOpen(true);
              setNotifDrawerOpen(false);
            },
          });
          playChime('focusStart', latestStateRef.current.settings, false);
          showBrowserNotification(
            langBn ? 'নতুন পরীক্ষা জমা হয়েছে!' : 'New Exam Submitted!',
            `${newlyArrived.studentName} — ${newlyArrived.examTitle} (${newlyArrived.subject})`,
            latestStateRef.current.settings.notificationsEnabled
          );
        }
      },
      (err) => {
        console.warn('Creator live exam alert listener error:', err);
      }
    );

    return () => unsub();
  }, [fbAuthReady, fbUser, pushNotification]);

  // Enforce verified creator role & guard Creator-only views + clean non-strict tab counters
  useEffect(() => {
    if (fbAuthReady && !isAdmin && state.settings.userRole === 'admin') {
      updateSettings({ userRole: 'user' });
    }
    if (!isAdmin && activeNav === 'engine') {
      setActiveNav('dashboard');
    }
    if (!isAdmin && creatorStudioOpen) {
      setCreatorStudioOpen(false);
    }
    if (
      state.activeSession &&
      (!state.activeSession.strictScheduleMode || state.activeSession.mode === 'online-class') &&
      ((state.activeSession.tabLeaveCount ?? 0) > 0 ||
        (state.activeSession.totalAwaySeconds ?? 0) > 0 ||
        state.activeSession.awayStartedAt !== null)
    ) {
      setState((prev) =>
        prev.activeSession
          ? {
              ...prev,
              activeSession: {
                ...prev.activeSession,
                tabLeaveCount: 0,
                totalAwaySeconds: 0,
                awayStartedAt: null,
              },
            }
          : prev
      );
    }
  }, [fbAuthReady, isAdmin, state.settings.userRole, state.activeSession, activeNav, creatorStudioOpen, updateSettings]);

  if (authVisible) {
    return (
      <>
        <CustomCursor enabled={state.settings.customCursorEnabled} />
        <AuthGateway
          language={state.settings.language}
          accounts={accounts}
          onAuthenticated={handleAuthenticated}
          onContinueGuest={handleContinueGuest}
          onToggleLanguage={() => updateSettings({ language: isBn ? 'en' : 'bn' })}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen md:h-dvh flex flex-col md:flex-row relative md:overflow-hidden">
      <BackgroundEffects
        themeId={state.settings.theme}
        enabled={state.settings.bgAnimationEnabled !== false && state.settings.animationsEnabled !== false}
        effect={state.settings.bgAnimationEffect ?? 'auto'}
        intensity={state.settings.bgAnimationIntensity ?? 'medium'}
        density={state.settings.bgParticleDensity ?? 60}
        speed={state.settings.bgAnimationSpeed ?? 1}
        reducedMotion={Boolean(state.settings.reducedMotion)}
        customAccentHex={state.settings.customAccentHex}
        snowAccumulationEnabled={state.settings.snowAccumulationEnabled !== false}
        snowCursorInteraction={state.settings.snowCursorInteraction !== false}
        snowThickness={state.settings.snowThickness ?? 'medium'}
        snowIntensity={state.settings.snowIntensity ?? 'medium'}
        performanceTier={performanceTier}
      />
      <CustomCursor enabled={state.settings.customCursorEnabled} />
      <OfflineIndicator language={state.settings.language} />

      <AnimatePresence>
        {welcomeBanner && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="no-print fixed top-6 left-1/2 -translate-x-1/2 z-[250] fm-card p-4 sm:p-5 flex items-center gap-3.5 shadow-2xl max-w-md w-full mx-4 border-2"
            style={{ borderColor: 'var(--fm-accent)', background: 'var(--fm-surface)' }}
          >
            <ZihnoraLogo size={42} animated={state.settings.animationsEnabled !== false} />
            <div className="flex-1 min-w-0">
              <h4 className="font-display text-sm font-extrabold" style={{ color: 'var(--fm-accent)' }}>
                {isBn ? 'স্বাগতম!' : 'Welcome Back!'}
              </h4>
              <p className="text-xs truncate" style={{ color: 'var(--fm-text)' }}>
                {welcomeBanner}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {storageWarning && (
        <div
          role="alert"
          className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-[260] fm-card px-4 py-3 flex items-center gap-3 shadow-2xl max-w-md w-[calc(100%-2rem)] border"
          style={{ borderColor: 'var(--fm-gold)', background: 'var(--fm-surface)' }}
        >
          <span className="text-xs font-semibold flex-1" style={{ color: 'var(--fm-text)' }}>
            {storageWarning}
          </span>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            className="text-xs font-bold px-2 py-1 rounded-lg cursor-pointer shrink-0"
            style={{ color: 'var(--fm-gold)', background: 'var(--fm-input)' }}
          >
            {isBn ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      <AnimatePresence>
        {entryTransitionName && (
          <EntryTransition
            ownerName={entryTransitionName}
            language={state.settings.language}
            reducedMotion={state.settings.reducedMotion}
            onComplete={() => setEntryTransitionName(null)}
          />
        )}
      </AnimatePresence>

      {locked && (
        <LockScreen
          ownerName={state.studentProfile.fullName || state.settings.ownerName}
          language={state.settings.language}
          reducedMotion={state.settings.reducedMotion}
          animationsEnabled={state.settings.animationsEnabled !== false}
          avatarDataUrl={state.studentProfile.avatarDataUrl}
          onVerify={handleVerifyLock}
        />
      )}

      {state.activeSession && (state.activeSession.strictScheduleMode || !timerMinimized) && (
        <FocusOverlay
          session={state.activeSession}
          remainingSeconds={remainingSeconds}
          settings={state.settings}
          onSkipBreak={() => {
            if (state.activeSession) {
              recordCompletedBreak(state.activeSession);
            }
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            }
            setTimerMinimized(false);
            setState((prev) => ({ ...prev, activeSession: null }));
          }}
          onExitConfirmed={() => {
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            }
            setTimerMinimized(false);
            setState((prev) => ({ ...prev, activeSession: null }));
          }}
          onResumeSession={handleResumeSession}
          onTogglePauseSession={handleTogglePauseSession}
          onMinimizeSession={
            !state.activeSession.strictScheduleMode ? () => setTimerMinimized(true) : undefined
          }
          onSaveQuickNote={(text, subject) => {
            setState((prev) => ({
              ...prev,
              notes: [
                {
                  id: `note-${Date.now()}`,
                  text,
                  subject,
                  createdAt: Date.now(),
                },
                ...prev.notes,
              ],
            }));
          }}
          onSetAmbient={(type: AmbientSoundType) => updateSettings({ ambientSound: type })}
          onTabLeave={handleTabLeave}
          onTabReturn={handleTabReturn}
          onLogDistraction={(reason: DistractionReason, awaySeconds: number) =>
            setState((prev) => ({
              ...prev,
              distractionLogs: [
                {
                  id: `dist-${Date.now()}`,
                  timestamp: Date.now(),
                  date: getDateKey(),
                  subject: prev.activeSession?.subject ?? 'General',
                  reason,
                  awaySeconds,
                },
                ...prev.distractionLogs.slice(0, 199),
              ],
            }))
          }
          onUpdateGateState={handleUpdateGateState}
          onRecordWrongChallenge={(kind, challengeId) =>
            handleRecordSpacedRepetitionResult(kind, challengeId, false)
          }
        />
      )}

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        language={state.settings.language}
        tasks={state.tasks}
        exams={state.exams}
        chapters={state.chapters}
        digitalNotes={state.digitalNotes}
        flashcards={state.flashcards}
        goals={state.goals}
        habits={state.habits}
        onNavigate={setActiveNav}
        onSelectTheme={(theme: ThemeId) =>
          updateSettings({
            theme,
            doodlePattern: theme === 'doodle-cream' || theme === 'doodle-charcoal',
            bgAnimationEffect: 'auto',
          })
        }
        onQuickStartFocus={handleQuickStartFocus}
        onPlaySurah={(surahNum) => {
          const track = ALAFASY_SURAHS.find((s) => s.surahNum === surahNum);
          updateSettings({ selectedSurahNumber: surahNum });
          recitationPlayer.playUrl(
            getAlafasyBanglaDualSurahUrl(surahNum),
            `Alafasy + Bangla · ${track?.nameEn ?? `Surah ${surahNum}`}`,
            state.settings.soundVolume,
            () => playChime('focusStart', state.settings, true)
          );
        }}
        onOpenCalculator={() => setCalcOpen(true)}
        onOpenScholarCard={() => setScholarCardOpen(true)}
        onToggleSidebar={toggleDesktopSidebar}
        sidebarOpen={desktopSidebarOpen}
      />

      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        appName={brandTitle}
        ownerName={state.studentProfile.fullName || state.settings.ownerName}
        avatarDataUrl={state.studentProfile.avatarDataUrl}
        streak={streak}
        todayMinutes={todayMinutes}
        onlyMeEnabled={Boolean(state.settings.onlyMeLockEnabled && state.settings.passcodeHash)}
        soundEnabled={state.settings.soundEnabled}
        isAdmin={isAdmin}
        language={state.settings.language}
        onToggleLanguage={() => updateSettings({ language: isBn ? 'en' : 'bn' })}
        onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
        onLockNow={() => {
          if (state.settings.onlyMeLockEnabled && state.settings.passcodeHash) {
            setLocked(true);
          } else {
            setQuickPassInput('');
            setQuickLockErr(null);
            setQuickLockModalOpen(true);
          }
        }}
        onSignOut={handleSignOut}
        onOpenCreatorStudio={() => {
          setCreatorStudioInitialTab('editor');
          setCreatorStudioOpen(true);
        }}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenThemeSettings={() => setActiveNav('settings')}
        currentTheme={state.settings.theme}
        doodlePattern={state.settings.doodlePattern !== false}
        onSelectTheme={(theme: ThemeId) =>
          updateSettings({
            theme,
            doodlePattern: theme === 'doodle-cream' || theme === 'doodle-charcoal',
            bgAnimationEffect: 'auto',
          })
        }
        onToggleDoodlePattern={() =>
          updateSettings({ doodlePattern: !(state.settings.doodlePattern !== false) })
        }
        onExportAppBackup={handleExportBackup}
        onOpenCalculator={() => setCalcOpen(true)}
        onOpenScholarCard={() => setScholarCardOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        desktopOpen={desktopSidebarOpen}
        onCloseDesktop={() => setDesktopSidebarOpen(false)}
      />

      <div
        id="zihnora-main-scroll"
        className="relative z-10 flex-1 min-w-0 flex flex-col md:h-dvh md:overflow-y-auto md:overflow-x-hidden md:overscroll-contain"
      >
        {/* Desktop Top Utility Bar (always accessible for Sidebar toggle, Calculator, Theme Studio & Notifications) */}
        <div
          className="no-print hidden md:flex items-center justify-between gap-3 px-6 py-2.5 border-b backdrop-blur-xs sticky top-0 z-20"
          style={{
            background: 'color-mix(in srgb, var(--fm-sidebar) 92%, transparent)',
            borderColor: 'var(--fm-line)',
          }}
        >
          <div className="flex items-center gap-2">
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={toggleDesktopSidebar}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors hover:opacity-90 whitespace-nowrap"
                style={{
                  background: 'var(--fm-surface-2)',
                  borderColor: 'var(--fm-line)',
                  color: 'var(--fm-text)',
                }}
                title={isBn ? 'সাইডবার খুলুন' : 'Open sidebar'}
              >
                <PanelLeftOpen className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
                <span>{isBn ? 'সাইডবার খুলুন' : 'Open Sidebar'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('zihnora:open-whats-new'))}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors hover:border-[var(--fm-accent)] whitespace-nowrap"
              style={{
                background: 'var(--fm-input)',
                borderColor: 'var(--fm-line)',
                color: 'var(--fm-cyan)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>v{ZIHNORA_VERSION} {isBn ? 'নতুন কী আছে?' : "What's New"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && pendingExamSubmissions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCreatorStudioInitialTab('results');
                  setCreatorStudioOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{
                  background: 'rgba(232, 201, 138, 0.14)',
                  borderColor: 'var(--fm-gold)',
                  color: 'var(--fm-gold)',
                }}
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>
                  {isBn
                    ? `${pendingExamSubmissions.length}টি পেন্ডিং উত্তরপত্র`
                    : `${pendingExamSubmissions.length} Pending Reviews`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCalcOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors hover:border-[var(--fm-accent)] whitespace-nowrap"
              style={{
                background: 'var(--fm-surface-2)',
                borderColor: 'var(--fm-line)',
                color: 'var(--fm-cyan)',
              }}
              title={isBn ? 'স্মার্ট ক্যালকুলেটর খুলুন' : 'Open Calculator'}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{isBn ? 'ক্যালকুলেটর' : 'Calculator'}</span>
            </button>
            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer hover:opacity-90 whitespace-nowrap"
              style={{
                background: unreadNotifCount > 0 ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                borderColor: unreadNotifCount > 0 ? 'var(--fm-accent)' : 'var(--fm-line)',
                color: unreadNotifCount > 0 ? 'var(--fm-accent)' : 'var(--fm-text)',
              }}
              aria-label={isBn ? 'বিজ্ঞপ্তি ইনবক্স' : 'Notifications Inbox'}
            >
              <Bell className="w-4 h-4" />
              <span>{isBn ? 'বিজ্ঞপ্তি' : 'Updates'}</span>
              {unreadNotifCount > 0 && (
                <span
                  className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none"
                  style={{ background: 'var(--fm-red)', color: '#ffffff' }}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Header (compact for thumb-zone bottom bar budget) */}
        <header
          className="no-print md:hidden sticky top-0 z-40 flex items-center justify-between gap-2 px-3 py-2 border-b shadow-sm"
          style={{
            background: 'var(--fm-surface)',
            borderColor: 'var(--fm-line)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-lg border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--fm-line)' }}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <ZihnoraLogo size={26} animated={state.settings.animationsEnabled !== false} />
            <span className="font-display font-extrabold text-sm tracking-tight truncate">{brandTitle}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              className="relative fm-btn-secondary p-2 cursor-pointer"
              style={{
                borderColor: unreadNotifCount > 0 ? 'var(--fm-accent)' : undefined,
                color: unreadNotifCount > 0 ? 'var(--fm-accent)' : undefined,
              }}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center"
                  style={{ background: 'var(--fm-red)', color: '#ffffff' }}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCalcOpen(true)}
              className="fm-btn-secondary p-2 cursor-pointer"
              style={{ color: 'var(--fm-cyan)' }}
              aria-label="Calculator"
              title={isBn ? 'ক্যালকুলেটর' : 'Calculator'}
            >
              <Calculator className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="fm-btn-secondary p-2 cursor-pointer"
              aria-label="Command palette"
            >
              <Command className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleQuickStartFocus()}
              className="fm-btn-primary px-3 py-2 text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{state.settings.defaultFocusMinutes}m</span>
            </button>
          </div>
        </header>

        {/* Global Real-Time Live Notice Bar (visible on ANY tab when Creator sends a notice) */}
        {globalLiveNotice?.active &&
          (globalLiveNotice.updatedAt || 0) > dismissedNoticeAt &&
          activeNav !== 'dashboard' && (
            <div
              className="no-print mx-4 sm:mx-8 mt-3 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 shadow-sm"
              style={{
                backgroundColor: 'var(--fm-surface)',
                backgroundImage:
                  globalLiveNotice.priority === 'urgent'
                    ? 'linear-gradient(135deg, rgba(248, 113, 113, 0.14), rgba(248, 113, 113, 0.06))'
                    : 'linear-gradient(135deg, var(--fm-accent-soft), transparent)',
                borderColor:
                  globalLiveNotice.priority === 'urgent' ? 'var(--fm-red)' : 'var(--fm-gold)',
              }}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <Megaphone
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{
                    color:
                      globalLiveNotice.priority === 'urgent' ? 'var(--fm-red)' : 'var(--fm-gold)',
                  }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {globalLiveNotice.title}
                  </div>
                  {globalLiveNotice.message && (
                    <div className="text-[11px] line-clamp-2" style={{ color: 'var(--fm-muted)' }}>
                      {globalLiveNotice.message}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const stamp = globalLiveNotice.updatedAt || Date.now();
                  const key = `${globalLiveNotice.updatedAt || 0}:${globalLiveNotice.title}:${globalLiveNotice.message}`;
                  setDismissedNoticeAt(stamp);
                  try {
                    localStorage.setItem('zihnora_dismissed_live_notice_key', key);
                    localStorage.setItem('zihnora_dismissed_live_notice_at', String(stamp));
                  } catch {}
                  window.dispatchEvent(new CustomEvent('zihnora:live-notice-dismissed'));
                }}
                className="p-1.5 rounded-lg cursor-pointer shrink-0"
                style={{ color: 'var(--fm-muted)' }}
                aria-label="Dismiss live notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

        {/* Persistent Mini Focus Timer Bar (visible everywhere when Focus Lock is OFF & minimized) */}
        {state.activeSession && !state.activeSession.strictScheduleMode && timerMinimized && (
          <div
            className="no-print sticky top-0 z-30 border-b px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-xs"
            style={{
              background: 'color-mix(in srgb, var(--fm-surface) 94%, transparent)',
              borderColor: state.activeSession.pausedAt ? 'var(--fm-gold)' : 'var(--fm-cyan)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Timer
                className="w-4 h-4 shrink-0"
                style={{ color: state.activeSession.pausedAt ? 'var(--fm-gold)' : 'var(--fm-cyan)' }}
              />
              <span className="font-mono-num text-sm sm:text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                {formatSecondsClock(remainingSeconds)}
              </span>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-md border truncate max-w-[160px]"
                style={{
                  background: 'var(--fm-input)',
                  borderColor: 'var(--fm-line)',
                  color: state.activeSession.pausedAt ? 'var(--fm-gold)' : 'var(--fm-cyan)',
                }}
              >
                {state.activeSession.pausedAt
                  ? isBn ? 'পজ করা আছে' : 'Paused'
                  : state.activeSession.phase === 'break'
                    ? isBn ? 'ব্রেক' : 'Break'
                    : state.activeSession.subject}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePauseSession}
                className="fm-btn-primary px-3 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {state.activeSession.pausedAt ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>
                  {state.activeSession.pausedAt
                    ? isBn ? 'চালু' : 'Resume'
                    : isBn ? 'পজ' : 'Pause'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTimerMinimized(false)}
                className="fm-btn-secondary px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span className="hidden sm:inline">{isBn ? 'বড় করুন' : 'Expand'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen?.().catch(() => {});
                  }
                  setTimerMinimized(false);
                  setState((prev) => ({ ...prev, activeSession: null }));
                }}
                className="fm-btn-secondary px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--fm-red)' }}
              >
                <Square className="w-3 h-3" />
                <span>{isBn ? 'বন্ধ' : 'Off'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Adhan Reminder Banner */}
        {adhanBanner && (
          <div
            className="no-print mx-4 sm:mx-8 mt-4 p-3.5 rounded-xl border flex items-center justify-between gap-3"
            style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-gold)' }}
          >
            <div className="flex items-center gap-2.5 text-xs font-bold">
              <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-gold)' }} />
              <span>{adhanBanner}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveNav('salah');
                  setAdhanBanner(null);
                }}
                className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <MoonStar className="w-3 h-3" />
                <span>{isBn ? 'সালাত হাব' : 'Salah Hub'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  recitationPlayer.stop();
                  setAdhanBanner(null);
                }}
                className="text-xs font-bold px-2 cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-3.5 py-4 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-[1360px] w-full mx-auto">
          <div key={activeNav} className="fm-fade-up">
          {activeNav !== 'dashboard' && (() => {
            const NAV_TITLES: Record<NavSection, { en: string; bn: string }> = {
              dashboard: { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
              community: { en: 'ZIHNORA Social', bn: 'জিহনোরা সোশ্যাল' },
              focus: { en: 'Focus Room', bn: 'ফোকাস রুম' },
              salah: { en: 'Salah & Quran', bn: 'সালাত ও কুরআন' },
              planner: { en: 'Study Planner', bn: 'স্টাডি প্ল্যানার' },
              exam: { en: 'Exam Hall', bn: 'এক্সাম হল' },
              library: { en: 'Digital Library', bn: 'ডিজিটাল লাইব্রেরি' },
              vocabulary: { en: 'Vocabulary Master', bn: 'ভোকাবুলারি মাস্টার' },
              ai: { en: 'AI Study Tutor', bn: 'এআই স্টাডি টিউটর' },
              life: { en: 'Life & Habits', bn: 'জীবন ও অভ্যাস' },
              challenges: { en: 'Practice & Quiz', bn: 'অনুশীলন ও কুইজ' },
              entertain: { en: 'Focus Break & Games', bn: 'রিল্যাক্স জোন' },
              insights: { en: 'Insights & Analytics', bn: 'বিশ্লেষণ ও রিপোর্ট' },
              engine: { en: 'Study Engine', bn: 'স্টাডি ইঞ্জিন' },
              profile: { en: 'Student Profile', bn: 'শিক্ষার্থী প্রোফাইল' },
              settings: { en: 'Settings & Lock', bn: 'সেটিংস ও লক' },
            };
            const navTitle = NAV_TITLES[activeNav] ?? { en: activeNav, bn: activeNav };
            return (
              <div
                className="no-print mb-5 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border"
                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveNav('dashboard')}
                  className="fm-btn-secondary px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--fm-accent)' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ড্যাশবোর্ডে ফিরুন' : 'Back to Dashboard'}</span>
                </button>
                <span className="text-xs font-display font-bold tracking-wide" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? navTitle.bn : navTitle.en}
                </span>
              </div>
            );
          })()}

          {activeNav === 'dashboard' && (
            <Dashboard
              state={state}
              isAdmin={isAdmin}
              livePeers={scholarRows}
              onUseStreakFreeze={handleUseStreakFreeze}
              onNavigate={setActiveNav}
              onOpenSurah={(surahNum) => {
                setSalahDeepTarget({ tab: 'audio', surahNum });
                setActiveNav('salah');
              }}
              onQuickStartFocus={handleQuickStartFocus}
              onToggleTask={handleToggleTask}
              onExportBackup={handleExportBackup}
              onToggleWidget={(key: keyof DashboardWidgetPrefs) =>
                updateSettings({
                  dashboardWidgets: {
                    ...state.settings.dashboardWidgets,
                    [key]: !state.settings.dashboardWidgets[key],
                  },
                })
              }
              onToggleBookmarkReflection={(reflectionId: string) =>
                setState((prev) => {
                  const cur = prev.bookmarkedReflections ?? [];
                  const exists = cur.includes(reflectionId);
                  return {
                    ...prev,
                    bookmarkedReflections: exists
                      ? cur.filter((id) => id !== reflectionId)
                      : [reflectionId, ...cur],
                  };
                })
              }
              onUpdateSalahSettings={(patch) =>
                setState((prev) => ({
                  ...prev,
                  salahSettings: { ...prev.salahSettings, ...patch },
                }))
              }
              onOpenCreatorStudio={() => {
                setCreatorStudioInitialTab('editor');
                setCreatorStudioOpen(true);
              }}
              pendingExamSubmissions={pendingExamSubmissions}
              onOpenCreatorExamResults={() => {
                setCreatorStudioInitialTab('results');
                setCreatorStudioOpen(true);
              }}
              onOpenLiveExamHall={() => {
                setStudyTargetPackId(`__live_exams__:${Date.now()}`);
                setActiveNav('exam');
              }}
            />
          )}

          {activeNav === 'focus' && (
            <FocusRoom
              state={state}
              livePeers={scholarRows}
              onUseStreakFreeze={handleUseStreakFreeze}
              onStartSession={startFocusSession}
              onAddCustomSubject={(name) =>
                setState((prev) =>
                  prev.customSubjects.includes(name)
                    ? prev
                    : { ...prev, customSubjects: [...prev.customSubjects, name] }
                )
              }
              onSetAmbient={(type) => updateSettings({ ambientSound: type })}
              onUpdateSettings={updateSettings}
              onAddSchedule={(slot: Omit<StrictScheduleSlot, 'id'>) =>
                setState((prev) => ({
                  ...prev,
                  schedules: [
                    ...prev.schedules,
                    { ...slot, id: `sched-${Date.now()}` },
                  ],
                }))
              }
              onToggleSchedule={(id) =>
                setState((prev) => ({
                  ...prev,
                  schedules: prev.schedules.map((s) =>
                    s.id === id ? { ...s, enabled: !s.enabled } : s
                  ),
                }))
              }
              onDeleteSchedule={(id) =>
                setState((prev) => ({
                  ...prev,
                  schedules: prev.schedules.filter((s) => s.id !== id),
                }))
              }
              onSelectSurah={(surahNum) => updateSettings({ selectedSurahNumber: surahNum })}
              onLogManualStudy={handleLogManualStudy}
            />
          )}

          {activeNav === 'salah' && (
            <SalahHub
              state={state}
              initialTab={salahDeepTarget?.tab}
              initialSurahNum={salahDeepTarget?.surahNum}
              onConsumeInitialTarget={() => setSalahDeepTarget(null)}
              onUpdateSalahSettings={updateSalahSettings}
              onToggleSalahDone={(dateKey, salah) =>
                setState((prev) => {
                  const existing = prev.salahLogs[dateKey] ?? createEmptySalahLog();
                  const nextDone = !existing[salah];
                  return withUnlockedAchievements({
                    ...prev,
                    xp: nextDone ? prev.xp + 5 : prev.xp,
                    salahLogs: {
                      ...prev.salahLogs,
                      [dateKey]: { ...existing, [salah]: nextDone },
                    },
                  });
                })
              }
              onUpdateJamaahCount={(dateKey, delta) =>
                setState((prev) => {
                  const existing = prev.salahLogs[dateKey] ?? createEmptySalahLog();
                  const nextVal = Math.max(0, Math.min(5, (existing.jamaahCount ?? 0) + delta));
                  return {
                    ...prev,
                    salahLogs: {
                      ...prev.salahLogs,
                      [dateKey]: { ...existing, jamaahCount: nextVal },
                    },
                  };
                })
              }
              onSelectSurah={(surahNum) => updateSettings({ selectedSurahNumber: surahNum })}
              onToggleAdhkarDone={(dateKey, adhkarId) =>
                setState((prev) => {
                  const existing = prev.adhkarLogs[dateKey] ?? [];
                  const exists = existing.includes(adhkarId);
                  return {
                    ...prev,
                    adhkarLogs: {
                      ...prev.adhkarLogs,
                      [dateKey]: exists
                        ? existing.filter((id) => id !== adhkarId)
                        : [...existing, adhkarId],
                    },
                  };
                })
              }
              onUpdateQuranHifz={(updater: (prev: QuranHifzState) => QuranHifzState) =>
                setState((prev) => ({
                  ...prev,
                  quranHifz: updater(prev.quranHifz),
                }))
              }
            />
          )}

          {(activeNav === 'planner' || activeNav === 'exam') && (
            <StudyPlanner
              state={state}
              sectionMode={activeNav === 'exam' ? 'exam' : 'planner'}
              onNavigateToExam={() => {
                setStudyTargetPackId(`__live_exams__:${Date.now()}`);
                setActiveNav('exam');
              }}
              onAddTask={(title, subject, priority: PriorityLevel, date, recurring = 'none') =>
                setState((prev) => ({
                  ...prev,
                  tasks: [
                    {
                      id: `task-${Date.now()}`,
                      title,
                      subject,
                      priority,
                      date,
                      done: false,
                      recurring,
                      createdAt: Date.now(),
                    },
                    ...prev.tasks,
                  ],
                }))
              }
              onEditTask={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
                }))
              }
              onToggleTask={handleToggleTask}
              onDeleteTask={(id) =>
                setState((prev) => ({
                  ...prev,
                  tasks: prev.tasks.filter((t) => t.id !== id),
                }))
              }
              onReorderTask={(id, direction) =>
                setState((prev) => {
                  const idx = prev.tasks.findIndex((t) => t.id === id);
                  if (idx < 0) return prev;
                  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
                  if (targetIdx < 0 || targetIdx >= prev.tasks.length) return prev;
                  const next = [...prev.tasks];
                  [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
                  return { ...prev, tasks: next };
                })
              }
              onAddExam={(title, subject, examDate) =>
                setState((prev) => ({
                  ...prev,
                  exams: [
                    ...prev.exams,
                    {
                      id: `exam-${Date.now()}`,
                      title,
                      subject,
                      examDate,
                      createdAt: Date.now(),
                    },
                  ],
                }))
              }
              onDeleteExam={(id) =>
                setState((prev) => ({
                  ...prev,
                  exams: prev.exams.filter((e) => e.id !== id),
                }))
              }
              onAutoGeneratePlan={handleAutoGeneratePlan}
              onAddChapter={(subject, chapterName, lecturesTotal = 10, lectureAvgMinutes = 45) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    chapters: [
                      {
                        id: `chap-${Date.now()}`,
                        subject,
                        chapterName,
                        progressPercent: 0,
                        status: 'not-started',
                        lecturesTotal,
                        lecturesCompleted: 0,
                        lectureAvgMinutes,
                        updatedAt: Date.now(),
                      },
                      ...prev.chapters,
                    ],
                  })
                )
              }
              onUpdateChapter={(id, patch: Partial<Omit<ChapterTopic, 'id'>>) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    chapters: prev.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
                  })
                )
              }
              onDeleteChapter={(id) =>
                setState((prev) => ({
                  ...prev,
                  chapters: prev.chapters.filter((c) => c.id !== id),
                }))
              }
              onSetAcademicMode={(mode: AcademicMode) => updateSettings({ academicMode: mode })}
              onSetAcademicLevel={(level: AcademicLevel) => updateSettings({ academicLevel: level })}
              onRedeemBatchCode={handleRedeemBatchCode}
              onLoadPresetChapters={(mode: AcademicMode) => {
                const presets = getPresetChaptersForMode(mode);
                let addedCount = 0;
                setState((prev) => {
                  const existingKeys = new Set(
                    prev.chapters.map((c) => `${c.subject}::${c.chapterName}`.toLowerCase())
                  );
                  const fresh: ChapterTopic[] = [];
                  presets.forEach((p, idx) => {
                    const key = `${p.subject}::${p.chapterName}`.toLowerCase();
                    if (!existingKeys.has(key)) {
                      fresh.push({
                        id: `chap-preset-${Date.now()}-${idx}`,
                        subject: p.subject,
                        chapterName: p.chapterName,
                        progressPercent: 0,
                        status: 'not-started',
                        lecturesTotal: p.lecturesTotal,
                        lecturesCompleted: 0,
                        lectureAvgMinutes: p.lectureAvgMinutes,
                        updatedAt: Date.now() + idx,
                      });
                    }
                  });
                  addedCount = fresh.length;
                  return {
                    ...prev,
                    settings: { ...prev.settings, academicMode: mode },
                    chapters: [...fresh, ...prev.chapters],
                  };
                });
                return addedCount;
              }}
              onConvertNoteToTask={(noteId) =>
                setState((prev) => {
                  const note = prev.notes.find((n) => n.id === noteId);
                  if (!note) return prev;
                  return {
                    ...prev,
                    notes: prev.notes.map((n) =>
                      n.id === noteId ? { ...n, convertedToTask: true } : n
                    ),
                    tasks: [
                      {
                        id: `task-${Date.now()}`,
                        title: note.text,
                        subject: note.subject,
                        priority: 'Medium',
                        date: getDateKey(),
                        done: false,
                        createdAt: Date.now(),
                      },
                      ...prev.tasks,
                    ],
                  };
                })
              }
              onDeleteNote={(noteId) =>
                setState((prev) => ({
                  ...prev,
                  notes: prev.notes.filter((n) => n.id !== noteId),
                }))
              }
              onAddFlashcard={(item: Omit<FlashcardItem, 'id' | 'createdAt' | 'reviewCount'>) =>
                setState((prev) => ({
                  ...prev,
                  flashcards: [
                    {
                      ...item,
                      id: `fc-${Date.now()}`,
                      reviewCount: 0,
                      createdAt: Date.now(),
                    },
                    ...prev.flashcards,
                  ],
                }))
              }
              onUpdateFlashcard={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  flashcards: prev.flashcards.map((f) => (f.id === id ? { ...f, ...patch } : f)),
                }))
              }
              onDeleteFlashcard={(id) =>
                setState((prev) => ({
                  ...prev,
                  flashcards: prev.flashcards.filter((f) => f.id !== id),
                }))
              }
              onSaveDigitalNote={(note: Omit<DigitalNote, 'id' | 'updatedAt'>, existingId?: string) =>
                setState((prev) => {
                  if (existingId) {
                    return {
                      ...prev,
                      digitalNotes: prev.digitalNotes.map((n) =>
                        n.id === existingId ? { ...n, ...note, updatedAt: Date.now() } : n
                      ),
                    };
                  }
                  return {
                    ...prev,
                    digitalNotes: [
                      { ...note, id: `dnote-${Date.now()}`, updatedAt: Date.now() },
                      ...prev.digitalNotes,
                    ],
                  };
                })
              }
              onDeleteDigitalNote={(id) =>
                setState((prev) => ({
                  ...prev,
                  digitalNotes: prev.digitalNotes.filter((n) => n.id !== id),
                }))
              }
              onAddMistake={(entry: Omit<MistakeEntry, 'id' | 'createdAt'>) =>
                setState((prev) => ({
                  ...prev,
                  mistakes: [
                    { ...entry, id: `mistake-${Date.now()}`, createdAt: Date.now() },
                    ...prev.mistakes,
                  ],
                }))
              }
              onToggleMistakeResolved={(id) =>
                setState((prev) => ({
                  ...prev,
                  mistakes: prev.mistakes.map((m) =>
                    m.id === id ? { ...m, resolved: !m.resolved } : m
                  ),
                }))
              }
              onDeleteMistake={(id) =>
                setState((prev) => ({
                  ...prev,
                  mistakes: prev.mistakes.filter((m) => m.id !== id),
                }))
              }
              onRecordMockTest={(res: Omit<MockTestResult, 'id'>) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    xp: prev.xp + 20,
                    mockTests: [{ ...res, id: `mock-${Date.now()}` }, ...prev.mockTests],
                  })
                )
              }
              onAddResource={(res: Omit<StudyResource, 'id' | 'addedAt'>) =>
                setState((prev) => ({
                  ...prev,
                  resources: [
                    { ...res, id: `res-${Date.now()}`, addedAt: Date.now() },
                    ...prev.resources,
                  ],
                }))
              }
              onDeleteResource={(id) =>
                setState((prev) => ({
                  ...prev,
                  resources: prev.resources.filter((r) => r.id !== id),
                }))
              }
              targetPackId={studyTargetPackId}
              authUser={fbUser}
              livePeers={scholarRows}
            />
          )}

          {activeNav === 'library' && (
            <LibraryHub
              language={state.settings.language}
              books={libraryBooks}
              isAdmin={isAdmin}
              fbUser={fbUser}
              onRequestSignIn={() => setAuthVisible(true)}
              onOpenCreatorLibraryUpload={() => {
                setCreatorStudioInitialTab('library');
                setCreatorStudioOpen(true);
              }}
            />
          )}

          {activeNav === 'vocabulary' && (
            <VocabularyHub
              language={state.settings.language}
              progress={state.vocabularyProgress}
              onUpdateProgress={(updater) =>
                setState((prev) => ({
                  ...prev,
                  vocabularyProgress: updater(
                    prev.vocabularyProgress || DEFAULT_VOCABULARY_PROGRESS
                  ),
                }))
              }
            />
          )}

          {activeNav === 'ai' && (
            <AIAssistant
              state={state}
              onSaveToNotebook={(note) =>
                setState((prev) => ({
                  ...prev,
                  digitalNotes: [
                    { ...note, id: `dnote-${Date.now()}`, updatedAt: Date.now() },
                    ...prev.digitalNotes,
                  ],
                }))
              }
              onAddFlashcard={(item: Omit<FlashcardItem, 'id' | 'createdAt' | 'reviewCount'>) =>
                setState((prev) => ({
                  ...prev,
                  flashcards: [
                    {
                      ...item,
                      id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      reviewCount: 0,
                      createdAt: Date.now(),
                    },
                    ...prev.flashcards,
                  ],
                }))
              }
              onAddMistake={(entry: Omit<MistakeEntry, 'id' | 'createdAt'>) =>
                setState((prev) => ({
                  ...prev,
                  mistakes: [
                    {
                      ...entry,
                      id: `mistake-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      createdAt: Date.now(),
                    },
                    ...prev.mistakes,
                  ],
                }))
              }
              onAddTask={(title, subject, priority: PriorityLevel, date) =>
                setState((prev) => ({
                  ...prev,
                  tasks: [
                    {
                      id: `task-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      title,
                      subject,
                      priority,
                      date,
                      done: false,
                      recurring: 'none',
                      createdAt: Date.now(),
                    },
                    ...prev.tasks,
                  ],
                }))
              }
              onAddChapter={(subject, chapterName, lecturesTotal = 10, lectureAvgMinutes = 45) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    chapters: [
                      {
                        id: `chap-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        subject,
                        chapterName,
                        progressPercent: 0,
                        status: 'not-started',
                        lecturesTotal,
                        lecturesCompleted: 0,
                        lectureAvgMinutes,
                        updatedAt: Date.now(),
                      },
                      ...prev.chapters,
                    ],
                  })
                )
              }
            />
          )}

          {activeNav === 'life' && (
            <LifeManager
              state={state}
              onToggleHabitToday={(habitId) => {
                const key = getDateKey();
                const existsBefore = (latestStateRef.current.habitLogs[key] ?? []).includes(habitId);
                if (!existsBefore) triggerCelebrateConfetti();
                setState((prev) => {
                  const cur = prev.habitLogs[key] ?? [];
                  const exists = cur.includes(habitId);
                  return {
                    ...prev,
                    xp: exists ? prev.xp : prev.xp + 5,
                    habitLogs: {
                      ...prev.habitLogs,
                      [key]: exists ? cur.filter((id) => id !== habitId) : [...cur, habitId],
                    },
                  };
                });
              }}
              onAddHabit={(habit: Omit<HabitDefinition, 'id' | 'createdAt'>) =>
                setState((prev) => ({
                  ...prev,
                  habits: [
                    ...prev.habits,
                    { ...habit, id: `hab-${Date.now()}`, createdAt: Date.now() },
                  ],
                }))
              }
              onDeleteHabit={(id) =>
                setState((prev) => ({
                  ...prev,
                  habits: prev.habits.filter((h) => h.id !== id),
                }))
              }
              onUpdateWellnessToday={(patch: Partial<WellnessDayLog>) =>
                setState((prev) => {
                  const key = getDateKey();
                  const existing = prev.wellnessLogs[key] ?? createEmptyWellnessLog();
                  return {
                    ...prev,
                    wellnessLogs: {
                      ...prev.wellnessLogs,
                      [key]: { ...existing, ...patch },
                    },
                  };
                })
              }
              onAddGoal={(goal: Omit<PersonalGoal, 'id' | 'createdAt'>) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    goals: [
                      { ...goal, id: `goal-${Date.now()}`, createdAt: Date.now() },
                      ...prev.goals,
                    ],
                  })
                )
              }
              onUpdateGoal={(id, patch) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
                  })
                )
              }
              onDeleteGoal={(id) =>
                setState((prev) => ({
                  ...prev,
                  goals: prev.goals.filter((g) => g.id !== id),
                }))
              }
              onSaveJournal={(entry: Omit<JournalEntry, 'id' | 'updatedAt'>) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    journals: [
                      { ...entry, id: `jnl-${Date.now()}`, updatedAt: Date.now() },
                      ...prev.journals.filter((j) => j.date !== entry.date),
                    ],
                  })
                )
              }
              onAddBook={(book: Omit<BookItem, 'id' | 'updatedAt'>) =>
                setState((prev) => ({
                  ...prev,
                  books: [
                    { ...book, id: `book-${Date.now()}`, updatedAt: Date.now() },
                    ...prev.books,
                  ],
                }))
              }
              onUpdateBook={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  books: prev.books.map((b) =>
                    b.id === id ? { ...b, ...patch, updatedAt: Date.now() } : b
                  ),
                }))
              }
              onDeleteBook={(id) =>
                setState((prev) => ({
                  ...prev,
                  books: prev.books.filter((b) => b.id !== id),
                }))
              }
              onAddExpense={(entry: Omit<ExpenseEntry, 'id'>) =>
                setState((prev) => ({
                  ...prev,
                  expenses: [{ ...entry, id: `exp-${Date.now()}` }, ...prev.expenses],
                }))
              }
              onDeleteExpense={(id) =>
                setState((prev) => ({
                  ...prev,
                  expenses: prev.expenses.filter((e) => e.id !== id),
                }))
              }
            />
          )}

          {activeNav === 'insights' && (
            <Insights
              state={state}
              onSaveReview={(patch: Partial<ReviewEntry>) =>
                setState((prev) => ({
                  ...prev,
                  review: { ...prev.review, ...patch },
                }))
              }
            />
          )}

          {activeNav === 'challenges' && (
            <ChallengeArena
              state={state}
              onRecordChallengeResult={handleRecordSpacedRepetitionResult}
              onRecordTimedMock={(res: Omit<MockTestResult, 'id'>) =>
                setState((prev) =>
                  withUnlockedAchievements({
                    ...prev,
                    xp: prev.xp + 20,
                    mockTests: [{ ...res, id: `mock-${Date.now()}` }, ...prev.mockTests],
                  })
                )
              }
            />
          )}

          {activeNav === 'entertain' && (
            <EntertainmentHub
              state={state}
              onUpdateStats={(patch: Partial<EntertainStats>) =>
                setState((prev) => ({
                  ...prev,
                  entertainStats: { ...prev.entertainStats, ...patch },
                }))
              }
              onSetAmbient={(type) => updateSettings({ ambientSound: type })}
              onSetAmbientVolume={(vol) => updateSettings({ ambientVolume: vol })}
            />
          )}

          {activeNav === 'profile' && (
            <StudentProfileView
              state={state}
              onUpdateProfile={(patch: Partial<StudentProfile>) =>
                setState((prev) => ({
                  ...prev,
                  studentProfile: { ...prev.studentProfile, ...patch },
                }))
              }
            />
          )}

          {activeNav === 'engine' && isAdmin && (
            <EngineRoadmap state={state} onNavigate={setActiveNav} />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              state={state}
              isAdmin={isAdmin}
              onUpdateSettings={updateSettings}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetAllData={() => setState(createInitialState())}
              onOpenAuthGateway={handleSignOut}
            />
          )}

          {activeNav === 'community' && (
            <CommunityHub
              language={state.settings.language}
              fbUser={fbUser}
              isAdmin={isAdmin}
              isFocusSessionActive={Boolean(
                state.activeSession &&
                  state.activeSession.phase === 'focus' &&
                  state.activeSession.pausedAt === null
              )}
              todayFocusMinutes={todayMinutes}
              streakDays={streak}
              ownerName={state.studentProfile.fullName || state.settings.ownerName}
              avatarUrl={state.studentProfile.avatarDataUrl || fbUser?.photoURL || null}
              academicLevel={state.settings.academicLevel}
              favouriteSubjects={state.customSubjects}
              scholarRows={scholarRows}
              initialLiveRoomIdFromUrl={deepLinkLive.liveId}
              initialLiveInviteCodeFromUrl={deepLinkLive.inviteCode}
              onRequestSignIn={() => setAuthVisible(true)}
            />
          )}
          </div>
        </main>

        <footer
          className="no-print px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-4 border-t text-center text-[11px] tracking-wide space-y-1"
          style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
        >
          <p className="font-semibold" style={{ color: 'var(--fm-text)' }}>
            © 2026 ZIHNORA | Created by Ertisham Mottaki Mansibe (EM Mansibe)
          </p>
          <p>
            Main Concept Builder: Ertisham Mottaki Mansibe · AI-Assisted Development: Google AI Studio
          </p>
        </footer>
        {!state.activeSession && <FloatingScroller language={state.settings.language} />}

        {/* Floating 2026 Liquid Glass Dynamic Pill Mobile Navigation Bar (hidden in Community to prevent double bottom-bar overlap) */}
        {activeNav !== 'community' && (
        <nav
          aria-label="Mobile quick navigation"
          className="no-print md:hidden fixed bottom-2.5 left-3 right-3 z-40 rounded-2xl fm-dynamic-pill pb-safe"
        >
          <div className="grid grid-cols-5 items-stretch max-w-lg mx-auto p-1 gap-1">
            {[
              {
                id: 'dashboard' as NavSection,
                label: isBn ? 'হোম' : 'Home',
                icon: <Home className="w-[18px] h-[18px]" />,
                onTap: () => setActiveNav('dashboard'),
              },
              {
                id: 'focus' as NavSection,
                label: isBn ? 'ফোকাস' : 'Focus',
                icon: <Timer className="w-[18px] h-[18px]" />,
                onTap: () => setActiveNav('focus'),
              },
              {
                id: 'community' as NavSection,
                label: isBn ? 'কমিউনিটি' : 'Community',
                icon: <Users className="w-[18px] h-[18px]" />,
                onTap: () => setActiveNav('community'),
              },
              {
                id: 'library' as NavSection,
                label: isBn ? 'লাইব্রেরি' : 'Library',
                icon: <BookOpen className="w-[18px] h-[18px]" />,
                onTap: () => setActiveNav('library'),
              },
              {
                id: 'salah' as NavSection,
                label: isBn ? 'সালাত' : 'Salah',
                icon: <MoonStar className="w-[18px] h-[18px]" />,
                onTap: () => setActiveNav('salah'),
              },
            ].map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onTap}
                  className="min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all relative"
                  style={{
                    color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                    background: active ? 'var(--fm-accent-soft)' : 'transparent',
                    boxShadow: active ? 'inset 0 1px 0 rgba(255,255,255,0.16)' : 'none',
                  }}
                >
                  {item.icon}
                  <span className="text-[10px] font-bold whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
        )}
      </div>

      <AppUpdatePopup
        language={state.settings.language}
        localContentVersion={state.contentVersion}
        onAppUpdateEvent={(payload: AppUpdateNotificationPayload) => {
          const langBn = latestStateRef.current.settings.language === 'bn';
          pushNotification({
            id: `app-upd-${payload.version}-${payload.updatedAt}`,
            kind: 'update',
            title: payload.needsReload
              ? langBn
                ? `🚀 নতুন ভার্সন v${payload.version} এসেছে!`
                : `🚀 New Version v${payload.version} Available!`
              : langBn
                ? `✨ অ্যাপের নতুন পরিবর্তন (v${payload.version})`
                : `✨ Latest App Changelog (v${payload.version})`,
            body: langBn ? payload.notesBn : payload.notesEn,
            timestamp: payload.updatedAt,
            read: false,
            actionLabel: langBn ? 'বিস্তারিত / আপডেট' : 'View / Update',
            action: () => {
              setNotifDrawerOpen(false);
              window.dispatchEvent(new CustomEvent('zihnora:open-whats-new'));
            },
          });
        }}
      />
      <CreatorContentPopup
        language={state.settings.language}
        isAdmin={isAdmin}
        authReady={fbAuthReady}
        onOpenPack={(targetId) => routeToPackSection(targetId)}
        onContentAlert={(alert: CreatorContentAlert, isFromCreatorSelf) => {
          const langBn = latestStateRef.current.settings.language === 'bn';
          pushNotification({
            id: `pack-alert-${alert.packId}-${alert.timestamp}`,
            kind: 'pack',
            title: isFromCreatorSelf
              ? langBn
                ? '📢 নতুন কনটেন্ট সকল ছাত্রদের কাছে পাঠানো হয়েছে'
                : '📢 Content Live for All Students'
              : langBn
                ? '📚 নতুন স্টাডি / লাইভ এক্সাম প্রকাশিত হয়েছে!'
                : '📚 New Study / Live Exam Published!',
            body: `${alert.title} · ${alert.subject} (${alert.itemCount} ${langBn ? 'প্রশ্ন' : 'items'})`,
            timestamp: alert.timestamp || Date.now(),
            read: Boolean(isFromCreatorSelf),
            actionLabel: langBn ? 'এখনই খুলুন' : 'Open Now',
            action: () => {
              markCreatorPackSeen(alert.packId, alert.timestamp);
              routeToPackSection(alert.packId);
              setNotifDrawerOpen(false);
            },
          });
        }}
      />

      {creatorStudioOpen && isAdmin && (
        <CreatorStudioModal
          language={state.settings.language}
          packs={state.creatorPacks}
          libraryBooks={libraryBooks}
          creatorUser={fbUser}
          cloudSyncReady={Boolean(fbUser && isVerifiedCreatorUser(fbUser))}
          initialTab={creatorStudioInitialTab}
          onSavePack={handleSaveCreatorPack}
          onDeletePack={handleDeleteCreatorPack}
          onSaveLibraryBook={handleSaveLibraryBook}
          onDeleteLibraryBook={handleDeleteLibraryBook}
          onClose={() => {
            setCreatorStudioOpen(false);
            setCreatorStudioInitialTab(undefined);
          }}
        />
      )}

      {/* Real-Time Published Exam Result Toast for Students across ALL pages */}
      {!isAdmin && publishedResultToast && (
        <div
          className="no-print fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-[254] max-w-sm w-[calc(100vw-2rem)] fm-card p-4 border shadow-2xl space-y-2.5 animate-in fade-in slide-in-from-bottom-4 duration-200"
          style={{ borderColor: 'var(--fm-green)', background: 'var(--fm-surface)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="p-2 rounded-xl shrink-0"
                style={{ background: 'rgba(52, 211, 153, 0.16)', color: 'var(--fm-green)' }}
              >
                <Award className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-green)' }}>
                  {isBn ? '🎉 ফলাফল প্রকাশিত হয়েছে!' : '🎉 Exam Result Published!'}
                </div>
                <div className="text-xs sm:text-sm font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                  {publishedResultToast.examTitle}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPublishedResultToast(null)}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close result toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
            <strong style={{ color: 'var(--fm-gold)' }}>
              {publishedResultToast.score}/{publishedResultToast.maxScore} ({publishedResultToast.percentage}%)
            </strong>
            {publishedResultToast.creatorComment ? ` · "${publishedResultToast.creatorComment}"` : ''}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const targetId = publishedResultToast.packId;
                setPublishedResultToast(null);
                routeToPackSection(targetId);
              }}
              className="fm-btn-primary flex-1 py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফলাফল ও কার্ড দেখুন' : 'View Result Card'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPublishedResultToast(null)}
              className="fm-btn-secondary py-2 px-3 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'পরে' : 'Later'}
            </button>
          </div>
        </div>
      )}

      {isAdmin && newExamToast && (
        <div
          className="no-print fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-[255] max-w-sm w-[calc(100vw-2rem)] fm-card p-4 border shadow-2xl space-y-2.5 animate-in fade-in slide-in-from-bottom-4 duration-200"
          style={{ borderColor: 'var(--fm-gold)', background: 'var(--fm-surface)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="p-2 rounded-xl shrink-0"
                style={{ background: 'rgba(232, 201, 138, 0.16)', color: 'var(--fm-gold)' }}
              >
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-gold)' }}>
                  {isBn ? 'নতুন পরীক্ষা জমা হয়েছে!' : 'New Exam Submitted!'}
                </div>
                <div className="text-xs sm:text-sm font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                  {newExamToast.studentName}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNewExamToast(null)}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
            <strong style={{ color: 'var(--fm-cyan)' }}>{newExamToast.examTitle}</strong> · {newExamToast.subject}{' '}
            ({newExamToast.contentType === 'cq'
              ? isBn ? 'লিখিত CQ' : 'Written CQ'
              : `${newExamToast.score}/${newExamToast.maxScore}`})
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setNewExamToast(null);
                setCreatorStudioInitialTab('results');
                setCreatorStudioOpen(true);
              }}
              className="fm-btn-primary flex-1 py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{isBn ? 'এখনই রিভিউ করুন' : 'Review Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => setNewExamToast(null)}
              className="fm-btn-secondary py-2 px-3 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'পরে' : 'Later'}
            </button>
          </div>
        </div>
      )}

      {/* Global Real-Time Notifications & Live Changes Inbox Drawer */}
      {notifDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-[265] bg-black/60 backdrop-blur-xs flex justify-end"
          onClick={() => setNotifDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md h-full border-l p-5 flex flex-col gap-4 overflow-y-auto shadow-2xl"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                <div>
                  <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'বিজ্ঞপ্তি ও লাইভ পরিবর্তন' : 'Live Updates & Notifications'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'রিলোড ছাড়াই সকল আপডেট, নোটিশ ও ফলাফল এখানে জমা হয়'
                      : 'All live updates, creator notices & exam results arrive here automatically'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(false)}
                className="p-2 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setNotifDrawerOpen(false);
                  window.dispatchEvent(new CustomEvent('zihnora:open-whats-new'));
                }}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--fm-cyan)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isBn ? `v${ZIHNORA_VERSION} নতুন পরিবর্তন` : `v${ZIHNORA_VERSION} Changelog`}</span>
              </button>
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                  }
                  className="text-xs font-bold flex items-center gap-1 cursor-pointer hover:underline whitespace-nowrap"
                  style={{ color: 'var(--fm-accent)' }}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{isBn ? 'সব পড়া হয়েছে' : 'Mark all read'}</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5 flex-1">
              {notifications.length === 0 ? (
                <div className="p-6 rounded-xl border text-center text-xs" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  {isBn ? 'এখনো কোনো নতুন বিজ্ঞপ্তি নেই।' : 'No notifications yet.'}
                </div>
              ) : (
                notifications.map((item) => {
                  const accent =
                    item.kind === 'result'
                      ? 'var(--fm-green)'
                      : item.kind === 'notice'
                        ? 'var(--fm-gold)'
                        : item.kind === 'submission'
                          ? 'var(--fm-red)'
                          : item.kind === 'pack'
                            ? 'var(--fm-accent)'
                            : 'var(--fm-cyan)';
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border space-y-2 transition"
                      style={{
                        background: item.read ? 'var(--fm-input)' : 'var(--fm-accent-soft)',
                        borderColor: item.read ? 'var(--fm-line)' : accent,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.kind === 'result' && <Award className="w-4 h-4 shrink-0" style={{ color: accent }} />}
                          {item.kind === 'notice' && <Megaphone className="w-4 h-4 shrink-0" style={{ color: accent }} />}
                          {item.kind === 'pack' && <BookOpen className="w-4 h-4 shrink-0" style={{ color: accent }} />}
                          {item.kind === 'submission' && <FileCheck2 className="w-4 h-4 shrink-0" style={{ color: accent }} />}
                          {item.kind === 'update' && <Sparkles className="w-4 h-4 shrink-0" style={{ color: accent }} />}
                          <span className="text-xs font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-num shrink-0" style={{ color: 'var(--fm-muted)' }}>
                          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {item.body && (
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                          {item.body}
                        </p>
                      )}
                      {item.action && item.actionLabel && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifications((prev) =>
                              prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
                            );
                            item.action?.();
                          }}
                          className="fm-btn-primary px-3 py-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          {item.actionLabel}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <ScientificCalculator
        language={state.settings.language}
        isOpen={calcOpen}
        onClose={() => setCalcOpen(false)}
      />

      <DigitalScholarIdCard
        state={state}
        language={state.settings.language}
        isOpen={scholarCardOpen}
        onClose={() => setScholarCardOpen(false)}
      />

      {quickLockModalOpen && (
        <div className="no-print fixed inset-0 z-[260] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="fm-card w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                <Lock className="w-4 h-4" />
                <span>{isBn ? 'পার্সোনাল স্ক্রিন লক সেট করুন' : 'Set Personal Screen Lock'}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuickLockModalOpen(false)}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'আপনার ZIHNORA ওয়ার্কস্পেস লক করতে কমপক্ষে ৪ অক্ষরের একটি ব্যক্তিগত পাসকোড দিন।'
                : 'Enter a 4+ character personal passcode to enable and immediately lock your ZIHNORA workspace.'}
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (quickPassInput.trim().length < 4) {
                  setQuickLockErr(
                    isBn ? 'কমপক্ষে ৪ অক্ষরের পাসকোড দিন।' : 'Passcode must be at least 4 characters.'
                  );
                  return;
                }
                const hash = await hashPasscode(quickPassInput);
                updateSettings({ onlyMeLockEnabled: true, passcodeHash: hash });
                setQuickPassInput('');
                setQuickLockModalOpen(false);
                setLocked(true);
              }}
              className="space-y-3"
            >
              <input
                type="password"
                value={quickPassInput}
                onChange={(e) => setQuickPassInput(e.target.value)}
                placeholder={isBn ? 'পাসকোড লিখুন (কমপক্ষে ৪ অক্ষর)...' : 'Enter passcode (min 4 chars)...'}
                className="fm-input w-full px-3.5 py-2.5 text-xs"
                autoFocus
              />
              {quickLockErr && (
                <div className="text-xs font-semibold" style={{ color: 'var(--fm-red)' }}>
                  {quickLockErr}
                </div>
              )}
              <button
                type="submit"
                className="fm-btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isBn ? 'সেভ করে এখনই লক করুন' : 'Save & Lock Now'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
