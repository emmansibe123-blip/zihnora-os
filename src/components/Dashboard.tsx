import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BellRing,
  BookOpen,
  Bookmark,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Download,
  Droplets,
  Flame,
  HeartPulse,
  Layers,
  MapPin,
  Megaphone,
  MoonStar,
  Pause,
  Play,
  RefreshCw,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  Target,
  User,
  Users,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import type {
  DashboardWidgetPrefs,
  FocusmateState,
  NavSection,
  SalahSettings,
  ScholarLeaderboardEntry,
} from '../types';
import {
  subscribeLiveAnnouncement,
  type ExamResultRecord,
  type LiveAnnouncement,
} from '../firebase';
import {
  calculateStreak,
  canFreezeYesterday,
  createEmptyDay,
  createEmptySalahLog,
  createEmptyWellnessLog,
  daysUntilDate,
  formatFocusDuration,
  formatSecondsClock,
  getDateKey,
  getMonthlyFreezeStatus,
  getRecentDateKeys,
} from '../utils/storage';
import {
  CURATED_DAILY_AYAHS,
  MOTIVATIONAL_QUOTES,
  VERIFIED_HADITHS,
  getAlafasyAyahUrl,
  getDailyHadith,
  getDailyMotivation,
} from '../data/iqChallenges';
import { resolveSalahSkyPhase } from '../data/themes';
import { computeSmartProductivityScore } from '../data/academicData';
import { CITY_PRESETS, getNextSalah } from '../utils/salah';
import {
  ADHAN_STREAM_URL,
  playChime,
  quranSequencePlayer,
  recitationPlayer,
} from '../utils/audio';
import {
  detectLocationByIP,
  fetchLiveWeather,
  getCachedWeather,
  reverseGeocodeCity,
  type LiveWeatherData,
} from '../utils/weather';
import { StudyHeatmap } from './StudyHeatmap';

interface DashboardProps {
  state: FocusmateState;
  isAdmin?: boolean;
  livePeers?: ScholarLeaderboardEntry[];
  onUseStreakFreeze?: () => void;
  onNavigate: (nav: NavSection) => void;
  onOpenSurah?: (surahNum: number) => void;
  onQuickStartFocus: (minutes?: number) => void;
  onToggleTask: (taskId: string) => void;
  onExportBackup: () => void;
  onToggleWidget?: (key: keyof DashboardWidgetPrefs) => void;
  onToggleBookmarkReflection?: (reflectionId: string) => void;
  onUpdateSalahSettings?: (patch: Partial<SalahSettings>) => void;
  onOpenCreatorStudio?: () => void;
  pendingExamSubmissions?: ExamResultRecord[];
  onOpenCreatorExamResults?: () => void;
  onOpenLiveExamHall?: () => void;
}

const tickSubscribers = new Set<(now: Date) => void>();
let sharedTickInterval: number | null = null;
let visibilityListenerAttached = false;

function notifyTickSubscribers() {
  if (typeof document !== 'undefined' && document.hidden) return;
  const now = new Date();
  tickSubscribers.forEach((cb) => cb(now));
}

function handleTickVisibilityChange() {
  if (typeof document !== 'undefined' && !document.hidden) {
    const now = new Date();
    tickSubscribers.forEach((cb) => cb(now));
  }
}

function useSecondTick(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    tickSubscribers.add(setNow);
    if (sharedTickInterval === null) {
      sharedTickInterval = window.setInterval(notifyTickSubscribers, 1000);
    }
    if (!visibilityListenerAttached && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleTickVisibilityChange);
      visibilityListenerAttached = true;
    }
    return () => {
      tickSubscribers.delete(setNow);
      if (tickSubscribers.size === 0) {
        if (sharedTickInterval !== null) {
          window.clearInterval(sharedTickInterval);
          sharedTickInterval = null;
        }
        if (visibilityListenerAttached && typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleTickVisibilityChange);
          visibilityListenerAttached = false;
        }
      }
    };
  }, []);
  return now;
}

const HeroNextSalahCountdown: React.FC<{
  salahSettings: FocusmateState['salahSettings'];
  isBn: boolean;
  onTestAdhan: () => void;
  onOpenSalah: () => void;
}> = ({ salahSettings, isBn, onTestAdhan, onOpenSalah }) => {
  const tickNow = useSecondTick();
  const nextSalah = useMemo(() => getNextSalah(tickNow, salahSettings), [tickNow, salahSettings]);

  return (
    <div
      className="p-4 rounded-2xl border flex flex-col justify-between gap-2.5"
      style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
            <MoonStar className="w-3.5 h-3.5 shrink-0" />
            <span>{isBn ? 'পরবর্তী সালাত' : 'Next Salah'}</span>
          </div>
          <div className="font-display text-lg font-extrabold truncate mt-0.5" style={{ color: 'var(--fm-text)' }}>
            {isBn ? nextSalah.nameBn : nextSalah.name} · {nextSalah.timeFormatted}
          </div>
        </div>
        <button
          type="button"
          onClick={onTestAdhan}
          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          title={isBn ? 'আযান টেস্ট' : 'Play Adhan chime'}
        >
          <BellRing className="w-3 h-3" style={{ color: 'var(--fm-gold)' }} />
          <span>{isBn ? 'আযান' : 'Adhan'}</span>
        </button>
      </div>

      <div className="flex items-baseline justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--fm-line)' }}>
        <span className="font-mono-num text-2xl font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
          {formatSecondsClock(nextSalah.secondsRemaining)}
        </span>
        <button
          type="button"
          onClick={onOpenSalah}
          className="text-[11px] font-bold hover:underline cursor-pointer whitespace-nowrap"
          style={{ color: 'var(--fm-accent)' }}
        >
          {isBn ? 'সালাত হাব →' : 'Salah Hub →'}
        </button>
      </div>
    </div>
  );
};

const NextSalahCard: React.FC<{
  salahSettings: FocusmateState['salahSettings'];
  isBn: boolean;
  fullWidth: boolean;
  onTestAdhan: () => void;
  onNavigate: (nav: NavSection) => void;
}> = ({ salahSettings, isBn, fullWidth, onTestAdhan, onNavigate }) => {
  const tickNow = useSecondTick();
  const nextSalah = useMemo(() => getNextSalah(tickNow, salahSettings), [tickNow, salahSettings]);

  return (
    <div className={`${fullWidth ? 'xl:col-span-12' : 'xl:col-span-5'} fm-card p-6 flex flex-col justify-between gap-4`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
            {isBn ? 'পরবর্তী সালাত' : 'Next Salah'}
          </div>
          <div className="font-display text-2xl font-extrabold mt-0.5">
            {isBn ? nextSalah.nameBn : nextSalah.name} · {nextSalah.timeFormatted}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
            {salahSettings.cityName} · {salahSettings.asrJuristic}
          </div>
        </div>
        <button
          type="button"
          onClick={onTestAdhan}
          className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <BellRing className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
          <span>{isBn ? 'আযান' : 'Adhan'}</span>
        </button>
      </div>

      <div className="py-3 border-y text-center" style={{ borderColor: 'var(--fm-line)' }}>
        <div className="font-mono-num text-3xl sm:text-4xl font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
          {formatSecondsClock(nextSalah.secondsRemaining)}
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => onNavigate('salah')}
          className="fm-btn-secondary flex-1 py-2 px-3 font-semibold cursor-pointer"
        >
          {isBn ? 'সালাত ও সূরা' : 'Salah & Surahs'}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('focus')}
          className="fm-btn-secondary py-2 px-3 font-semibold flex items-center gap-1.5 cursor-pointer"
          style={{ color: 'var(--fm-gold)' }}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{isBn ? 'ফোকাস লক' : 'Focus Lock'}</span>
        </button>
      </div>
    </div>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({
  state,
  isAdmin: isAdminProp = false,
  livePeers = [],
  onUseStreakFreeze,
  onNavigate,
  onOpenSurah,
  onQuickStartFocus,
  onToggleTask,
  onExportBackup,
  onToggleWidget,
  onToggleBookmarkReflection,
  onUpdateSalahSettings,
  onOpenCreatorStudio,
  pendingExamSubmissions = [],
  onOpenCreatorExamResults,
  onOpenLiveExamHall,
}) => {
  const isBn = state.settings.language === 'bn';
  const isAdmin = Boolean(isAdminProp);
  const [liveNotice, setLiveNotice] = useState<LiveAnnouncement | null>(null);
  const [dismissedNoticeKey, setDismissedNoticeKey] = useState<string | null>(() => {
    try {
      return localStorage.getItem('zihnora_dismissed_live_notice_key');
    } catch {
      return null;
    }
  });
  const [dismissedNoticeAt, setDismissedNoticeAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('zihnora_dismissed_live_notice_at') || '0') || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const unsub = subscribeLiveAnnouncement((notice) => {
      setLiveNotice(notice);
    });
    const onSyncDismiss = () => {
      try {
        setDismissedNoticeKey(localStorage.getItem('zihnora_dismissed_live_notice_key'));
        setDismissedNoticeAt(
          Number(localStorage.getItem('zihnora_dismissed_live_notice_at') || '0') || 0
        );
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener('zihnora:live-notice-dismissed', onSyncDismiss);
    return () => {
      unsub();
      window.removeEventListener('zihnora:live-notice-dismissed', onSyncDismiss);
    };
  }, []);
  const todayKey = getDateKey();
  const todayStats = state.days[todayKey] ?? createEmptyDay();
  const todaySalah = state.salahLogs[todayKey] ?? createEmptySalahLog();
  const todayWellness = state.wellnessLogs[todayKey] ?? createEmptyWellnessLog();
  const todayHabitsDone = state.habitLogs[todayKey] ?? [];
  const widgets = state.settings.dashboardWidgets;
  const streak = calculateStreak(state.days, state.streakFreezeDates ?? []);
  const freezeStatus = useMemo(
    () => getMonthlyFreezeStatus(state.streakFreezeDates ?? []),
    [state.streakFreezeDates]
  );
  const freezeCheck = useMemo(
    () => canFreezeYesterday(state.days, state.streakFreezeDates ?? []),
    [state.days, state.streakFreezeDates]
  );
  const liveStudyingCount = useMemo(() => {
    const cutoff = Date.now() - 5 * 60 * 1000;
    return livePeers.filter(
      (p) => p.isStudyingNow && (p.studyHeartbeatAt || 0) >= cutoff
    ).length;
  }, [livePeers]);
  const featuredLiveExam = useMemo(() => {
    const nowMs = Date.now();
    const exams = state.creatorPacks.filter(
      (p) => p.packMode === 'exam' && p.status !== 'draft'
    );
    const activeNow = exams.find((p) => {
      const s = p.examSettings?.scheduledAt;
      const c = p.examSettings?.closesAt;
      if (p.examSettings?.allowAnytime) return true;
      if (s && nowMs < s) return false;
      if (c && nowMs > c) return false;
      return true;
    });
    return activeNow ?? exams[0] ?? null;
  }, [state.creatorPacks]);
  const completedSalahCount = (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).filter(
    (p) => todaySalah[p]
  ).length;
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [reflectionTab, setReflectionTab] = useState<'ayah' | 'hadith' | 'motivation' | 'saved'>('ayah');
  const [ayahOffset, setAyahOffset] = useState(0);
  const [hadithOffset, setHadithOffset] = useState(0);
  const [motivationOffset, setMotivationOffset] = useState(0);
  const [shareCopiedId, setShareCopiedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [audioPlayingLabel, setAudioPlayingLabel] = useState(recitationPlayer.currentLabel);
  const [isAudioPlaying, setIsAudioPlaying] = useState(recitationPlayer.isPlaying);
  const [weather, setWeather] = useState<LiveWeatherData | null>(() =>
    getCachedWeather(state.salahSettings.cityName)
  );
  const [weatherLoading, setWeatherLoading] = useState(false);

  const dayKey = getDateKey(now);
  const baseDailyIdx = useMemo(() => {
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return dayOfYear % CURATED_DAILY_AYAHS.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);

  const currentAyahIdx = (baseDailyIdx + ayahOffset + CURATED_DAILY_AYAHS.length) % CURATED_DAILY_AYAHS.length;
  const dailyAyah = CURATED_DAILY_AYAHS[currentAyahIdx];

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-detect city via IP once when user is still on default Dhaka so Weather reflects real region
  useEffect(() => {
    if (!onUpdateSalahSettings) return;
    if (state.salahSettings.cityId !== 'dhaka') return;
    try {
      if (localStorage.getItem('zihnora_loc_autodetected_v1')) return;
    } catch {
      // ignore
    }
    let active = true;
    detectLocationByIP().then((loc) => {
      if (!active || !loc) return;
      try {
        localStorage.setItem('zihnora_loc_autodetected_v1', '1');
      } catch {
        // ignore
      }
      onUpdateSalahSettings({
        cityId: 'auto-ip',
        cityName: loc.cityName,
        latitude: loc.latitude,
        longitude: loc.longitude,
        timezoneOffset: -new Date().getTimezoneOffset() / 60,
      });
    });
    return () => {
      active = false;
    };
  }, [onUpdateSalahSettings, state.salahSettings.cityId]);

  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    fetchLiveWeather(
      state.salahSettings.latitude,
      state.salahSettings.longitude,
      state.salahSettings.cityName
    ).then((w) => {
      if (active) {
        if (w) setWeather(w);
        setWeatherLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [state.salahSettings.latitude, state.salahSettings.longitude, state.salahSettings.cityName]);

  const handleRefreshWeather = async () => {
    setWeatherLoading(true);
    const w = await fetchLiveWeather(
      state.salahSettings.latitude,
      state.salahSettings.longitude,
      state.salahSettings.cityName,
      true
    );
    if (w) setWeather(w);
    setWeatherLoading(false);
  };

  const handleDetectGPSWeather = () => {
    if (!onUpdateSalahSettings) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const tzOffset = -new Date().getTimezoneOffset() / 60;
        const resolvedName =
          (await reverseGeocodeCity(lat, lon)) ||
          `GPS (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
        try {
          localStorage.setItem('zihnora_loc_autodetected_v1', '1');
        } catch {
          // ignore
        }
        onUpdateSalahSettings({
          cityId: 'gps',
          cityName: resolvedName,
          latitude: lat,
          longitude: lon,
          timezoneOffset: tzOffset,
        });
        const w = await fetchLiveWeather(lat, lon, resolvedName, true);
        if (w) setWeather(w);
        setWeatherLoading(false);
      },
      async () => {
        const ipLoc = await detectLocationByIP();
        if (ipLoc) {
          onUpdateSalahSettings({
            cityId: 'auto-ip',
            cityName: ipLoc.cityName,
            latitude: ipLoc.latitude,
            longitude: ipLoc.longitude,
            timezoneOffset: -new Date().getTimezoneOffset() / 60,
          });
        }
        setWeatherLoading(false);
      },
      { timeout: 7000 }
    );
  };

  useEffect(() => {
    return recitationPlayer.subscribe(() => {
      setIsAudioPlaying(recitationPlayer.isPlaying);
      setAudioPlayingLabel(recitationPlayer.currentLabel);
    });
  }, []);

  const dailyHadith = useMemo(() => getDailyHadith(hadithOffset), [hadithOffset]);
  const dailyMotivation = useMemo(() => getDailyMotivation(motivationOffset), [motivationOffset]);
  const bookmarkedIds = state.bookmarkedReflections ?? [];
  const activeSky = useMemo(
    () => resolveSalahSkyPhase(now, state.salahSettings, state.settings.skyPhaseOverride ?? 'auto'),
    [now, state.salahSettings, state.settings.skyPhaseOverride]
  );

  const greetingInfo = useMemo(() => {
    const h = now.getHours();
    const mins = now.getMinutes();
    const hm = h + mins / 60;
    if (isBn) {
      if (hm < 5) return { text: 'রাতের শান্ত অধ্যয়ন', emoji: '' };
      if (hm < 12) return { text: 'সুপ্রভাত', emoji: '' };
      if (hm < 15) return { text: 'শুভ দুপুর', emoji: '' };
      if (hm < 17) return { text: 'শুভ অপরাহ্ণ', emoji: '' };
      if (hm < 19.5) return { text: 'শুভ সন্ধ্যা', emoji: '' };
      return { text: 'শুভ রাত্রি', emoji: '' };
    }
    if (hm < 5) return { text: 'Quiet Midnight Study', emoji: '' };
    if (hm < 12) return { text: 'Good Morning', emoji: '' };
    if (hm < 15) return { text: 'Good Noon', emoji: '' };
    if (hm < 17) return { text: 'Good Afternoon', emoji: '' };
    if (hm < 19.5) return { text: 'Good Evening', emoji: '' };
    return { text: 'Good Night', emoji: '' };
  }, [isBn, now]);

  const dateTimeBanner = useMemo(() => {
    const locale = isBn ? 'bn-BD' : 'en-US';
    const gregorian = now.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const timeStr = now.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const HIJRI_MONTHS_BN = [
      'মহররম',
      'সফর',
      'রবিউল আউয়াল',
      'রবিউস সানি',
      'জমাদিউল আউয়াল',
      'জমাদিউস সানি',
      'রজব',
      'শাবান',
      'রমজান',
      'শাওয়াল',
      'জিলকদ',
      'জিলহজ',
    ];
    const HIJRI_MONTHS_EN = [
      'Muharram',
      'Safar',
      'Rabi al-Awwal',
      'Rabi al-Thani',
      'Jumada al-Awwal',
      'Jumada al-Thani',
      'Rajab',
      'Shaban',
      'Ramadan',
      'Shawwal',
      'Dhul Qadah',
      'Dhul Hijjah',
    ];
    const toBnDigits = (num: number) =>
      String(num).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);

    let hDay = 0;
    let hMonth = 0;
    let hYear = 0;

    try {
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(now);
      const dVal = Number(parts.find((p) => p.type === 'day')?.value || 0);
      const mVal = Number(parts.find((p) => p.type === 'month')?.value || 0);
      const yVal = Number(parts.find((p) => p.type === 'year')?.value || 0);
      const eraVal = (parts.find((p) => p.type === 'era')?.value || '').toUpperCase();
      if (yVal >= 1300 && yVal <= 1700 && mVal >= 1 && mVal <= 12 && dVal >= 1 && dVal <= 30 && eraVal !== 'BC') {
        hDay = dVal;
        hMonth = mVal;
        hYear = yVal;
      }
    } catch {
      // Fall through to tabular Islamic calendar calculation
    }

    if (!hYear) {
      // Deterministic Kuwaiti tabular Islamic algorithm fallback (never produces BC/wrong month)
      const gY = now.getFullYear();
      const gM = now.getMonth() + 1;
      const gD = now.getDate();
      const mAdj = gM < 3 ? gM + 12 : gM;
      const yAdj = gM < 3 ? gY - 1 : gY;
      const a = Math.floor(yAdj / 100);
      const b = 2 - a + Math.floor(a / 4);
      const jd = Math.floor(365.25 * (yAdj + 4716)) + Math.floor(30.6001 * (mAdj + 1)) + gD + b - 1524;
      const l = jd - 1948440 + 10632;
      const n = Math.floor((l - 1) / 10631);
      const l2 = l - 10631 * n + 354;
      const j =
        Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
        Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
      const l3 =
        l2 -
        Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
        Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
        29;
      hMonth = Math.floor((24 * l3) / 709);
      hDay = l3 - Math.floor((709 * hMonth) / 24);
      hYear = 30 * n + j - 30;
    }

    const hijri =
      hMonth >= 1 && hMonth <= 12
        ? isBn
          ? `${toBnDigits(hDay)} ${HIJRI_MONTHS_BN[hMonth - 1]}, ${toBnDigits(hYear)} হিজরি`
          : `${hDay} ${HIJRI_MONTHS_EN[hMonth - 1]}, ${hYear} AH`
        : '';

    return { gregorian, timeStr, hijri };
  }, [isBn, now]);

  const scholarDisplay = useMemo(() => {
    const rawName = (state.studentProfile.fullName || state.settings.ownerName || '').trim();
    const isDefaultPlaceholder =
      !rawName || rawName === 'Student Scholar' || rawName === 'My ZIHNORA Space';
    const xp = state.xp;
    const rank =
      xp >= 1000
        ? isBn ? 'মাস্টার স্কলার' : 'Master Scholar'
        : xp >= 500
          ? isBn ? 'অধ্যবসায়ী সাধক' : 'Dedicated Scholar'
          : xp >= 150
            ? isBn ? 'জ্ঞান অন্বেষী' : 'Knowledge Seeker'
            : isBn ? 'নবাগত অভিযাত্রী' : 'Rising Explorer';
    return isDefaultPlaceholder ? rank : `${rawName} · ${rank}`;
  }, [isBn, state.settings.ownerName, state.studentProfile.fullName, state.xp]);

  const weeklyBars = useMemo(() => {
    const keys = getRecentDateKeys(7);
    const maxMins = Math.max(
      state.settings.dailyTarget,
      ...keys.map((k) => state.days[k]?.focusMinutes ?? 0),
      60
    );
    return keys.map((key) => {
      const dateObj = new Date(`${key}T00:00:00`);
      const label = dateObj.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', { weekday: 'short' });
      const minutes = state.days[key]?.focusMinutes ?? 0;
      const pct = Math.round((minutes / maxMins) * 100);
      return { key, label, minutes, pct };
    });
  }, [isBn, state.days, state.settings.dailyTarget]);

  const targetMetrics = useMemo(() => {
    const dailyTarget = Math.max(1, state.settings.dailyTarget);
    const weeklyTarget = dailyTarget * 7;
    const monthlyTarget = dailyTarget * 30;

    const weekKeys = getRecentDateKeys(7);
    const monthKeys = getRecentDateKeys(30);

    const weeklyDone = weekKeys.reduce((acc, k) => acc + (state.days[k]?.focusMinutes ?? 0), 0);
    const monthlyDone = monthKeys.reduce((acc, k) => acc + (state.days[k]?.focusMinutes ?? 0), 0);

    return {
      dailyDone: todayStats.focusMinutes,
      dailyTarget,
      dailyPct: Math.min(100, Math.round((todayStats.focusMinutes / dailyTarget) * 100)),
      weeklyDone,
      weeklyTarget,
      weeklyPct: Math.min(100, Math.round((weeklyDone / weeklyTarget) * 100)),
      monthlyDone,
      monthlyTarget,
      monthlyPct: Math.min(100, Math.round((monthlyDone / monthlyTarget) * 100)),
    };
  }, [state.days, state.settings.dailyTarget, todayStats.focusMinutes]);

  const topSubjects = useMemo(() => {
    const totals: Record<string, number> = {};
    Object.values(state.days).forEach((d) => {
      Object.entries(d.subjects || {}).forEach(([subj, mins]) => {
        totals[subj] = (totals[subj] ?? 0) + mins;
      });
    });
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [state.days]);

  const nearestExam = useMemo(() => {
    return [...state.exams]
      .filter((e) => daysUntilDate(e.examDate) >= 0)
      .sort((a, b) => daysUntilDate(a.examDate) - daysUntilDate(b.examDate))[0];
  }, [state.exams]);

  const todayTasks = useMemo(() => {
    return state.tasks.filter((t) => !t.done || t.date === todayKey).slice(0, 5);
  }, [state.tasks, todayKey]);

  const dueSpacedCount = useMemo(() => {
    return state.spacedRepetition.filter((item) => item.nextReviewDate <= todayKey).length;
  }, [state.spacedRepetition, todayKey]);

  const smartScore = useMemo(() => computeSmartProductivityScore(state), [state]);

  const getDailyArabicUrls = (ayah = dailyAyah): string[] => {
    if (ayah.id === 'ayah-103-1') {
      return [
        getAlafasyAyahUrl(103, 1),
        getAlafasyAyahUrl(103, 2),
        getAlafasyAyahUrl(103, 3),
      ];
    }
    return [getAlafasyAyahUrl(ayah.surahNum, ayah.ayahNum)];
  };

  const dualAyahLabel = `Alafasy + Bangla · ${dailyAyah.reference}`;
  const banglaAyahLabel = `Bangla Ayah · ${dailyAyah.reference}`;
  const singleAyahLabel = `Mishary Alafasy · ${dailyAyah.reference}`;
  const isPlayingAyahDual = isAudioPlaying && audioPlayingLabel === dualAyahLabel;
  const isPlayingAyahBangla = isAudioPlaying && audioPlayingLabel === banglaAyahLabel;
  const isPlayingSingleAyah = isAudioPlaying && audioPlayingLabel === singleAyahLabel;

  const handleToggleAyahDual = async () => {
    quranSequencePlayer.stop();
    if (isPlayingAyahDual) {
      recitationPlayer.stop();
      return;
    }
    const label = dualAyahLabel;
    const arabicUrls = getDailyArabicUrls(dailyAyah);
    let banglaClip = '';
    try {
      const { DAILY_AYAH_BANGLA_CLIPS } = await import('../data/dailyAyahBanglaClips');
      banglaClip = DAILY_AYAH_BANGLA_CLIPS[dailyAyah.id] ?? '';
    } catch {
      banglaClip = '';
    }
    recitationPlayer.playUrls(
      banglaClip ? [...arabicUrls, banglaClip] : arabicUrls,
      label,
      state.settings.soundVolume,
      () => playChime('focusStart', state.settings, true)
    );
  };

  const handleToggleAyahBanglaOnly = async () => {
    quranSequencePlayer.stop();
    if (isPlayingAyahBangla) {
      recitationPlayer.stop();
      return;
    }
    const label = banglaAyahLabel;
    try {
      const { DAILY_AYAH_BANGLA_CLIPS } = await import('../data/dailyAyahBanglaClips');
      const banglaClip = DAILY_AYAH_BANGLA_CLIPS[dailyAyah.id];
      if (banglaClip) {
        recitationPlayer.playUrl(
          banglaClip,
          label,
          state.settings.soundVolume,
          () => playChime('focusStart', state.settings, true)
        );
        return;
      }
    } catch {
      // ignore
    }
    playChime('focusStart', state.settings, true);
  };

  const handleTogglePlaySingleAyah = () => {
    quranSequencePlayer.stop();
    if (isPlayingSingleAyah) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playUrls(
        getDailyArabicUrls(dailyAyah),
        singleAyahLabel,
        state.settings.soundVolume,
        () => playChime('focusStart', state.settings, true)
      );
    }
  };

  const handleTestAdhan = () => {
    const label = 'Adhan Reminder';
    if (isAudioPlaying && audioPlayingLabel === label) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playUrl(
        ADHAN_STREAM_URL,
        label,
        state.salahSettings.adhanVolume,
        () => playChime('adhanFallback', state.settings, true)
      );
    }
  };

  const liveNoticeKey = liveNotice
    ? `${liveNotice.updatedAt || 0}:${liveNotice.title}:${liveNotice.message}`
    : null;
  const showLiveNotice =
    Boolean(liveNotice?.active) &&
    Boolean(liveNotice?.title || liveNotice?.message) &&
    dismissedNoticeKey !== liveNoticeKey &&
    (liveNotice?.updatedAt || 0) > dismissedNoticeAt;

  const noticeAccent =
    liveNotice?.priority === 'urgent'
      ? {
          bg: 'rgba(255, 107, 107, 0.12)',
          border: 'var(--fm-red)',
          color: 'var(--fm-red)',
          badge: isBn ? 'জরুরি নোটিশ' : 'URGENT',
        }
      : liveNotice?.priority === 'exam'
        ? {
            bg: 'rgba(232, 201, 138, 0.12)',
            border: 'var(--fm-gold)',
            color: 'var(--fm-gold)',
            badge: isBn ? 'এক্সাম নোটিশ' : 'EXAM NOTICE',
          }
        : {
            bg: 'rgba(78, 205, 196, 0.11)',
            border: 'var(--fm-cyan)',
            color: 'var(--fm-cyan)',
            badge: isBn ? 'লাইভ নোটিশ' : 'LIVE NOTICE',
          };

  return (
    <div className="space-y-6">
      {showLiveNotice && liveNotice && (
        <div
          className="px-4 py-3.5 rounded-2xl border flex items-start justify-between gap-3 shadow-sm"
          style={{
            backgroundColor: 'var(--fm-surface)',
            backgroundImage: `linear-gradient(135deg, ${noticeAccent.bg}, transparent)`,
            borderColor: noticeAccent.border,
          }}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className="p-2 rounded-xl shrink-0 mt-0.5"
              style={{ background: 'var(--fm-surface)', color: noticeAccent.color }}
            >
              <Megaphone className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border"
                  style={{
                    borderColor: noticeAccent.border,
                    color: noticeAccent.color,
                    background: 'var(--fm-surface)',
                  }}
                >
                  {noticeAccent.badge}
                </span>
                <span className="text-xs sm:text-sm font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {liveNotice.title}
                </span>
              </div>
              {liveNotice.message && (
                <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--fm-muted)' }}>
                  {liveNotice.message}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!liveNoticeKey || !liveNotice) return;
              const stamp = liveNotice.updatedAt || Date.now();
              setDismissedNoticeKey(liveNoticeKey);
              setDismissedNoticeAt(stamp);
              try {
                localStorage.setItem('zihnora_dismissed_live_notice_key', liveNoticeKey);
                localStorage.setItem('zihnora_dismissed_live_notice_at', String(stamp));
              } catch {
                // ignore storage errors
              }
              window.dispatchEvent(new CustomEvent('zihnora:live-notice-dismissed'));
            }}
            className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: 'var(--fm-muted)' }}
            title={isBn ? 'বন্ধ করুন' : 'Dismiss'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isAdmin && pendingExamSubmissions.length > 0 && (
        <div
          className="px-4 py-3.5 rounded-2xl border space-y-3 shadow-sm"
          style={{
            backgroundColor: 'var(--fm-surface)',
            backgroundImage: 'linear-gradient(135deg, rgba(232, 201, 138, 0.12), transparent)',
            borderColor: 'var(--fm-gold)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="p-2 rounded-xl shrink-0"
                style={{ background: 'var(--fm-surface)', color: 'var(--fm-gold)' }}
              >
                <BellRing className="w-4 h-4 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border"
                    style={{
                      background: 'var(--fm-surface)',
                      borderColor: 'var(--fm-gold)',
                      color: 'var(--fm-gold)',
                    }}
                  >
                    {isBn ? 'লাইভ এক্সাম অ্যালার্ট' : 'LIVE EXAM ALERT'}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {isBn
                      ? `নতুন ${pendingExamSubmissions.length}টি পরীক্ষার উত্তর জমা হয়েছে (রিভিউ বাকি)`
                      : `${pendingExamSubmissions.length} New Exam Submission(s) Awaiting Review`}
                  </span>
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'ছাত্রদের উত্তর ও খাতার ছবি দেখে নম্বর/কমপ্লিমেন্ট যোগ করে রেজাল্ট পাবলিশ করুন।'
                    : 'Inspect student answers / handwritten photos, add compliments, and publish results.'}
                </div>
              </div>
            </div>

            {onOpenCreatorExamResults && (
              <button
                type="button"
                onClick={onOpenCreatorExamResults}
                className="fm-btn-primary px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Award className="w-4 h-4" />
                <span>{isBn ? 'রেজাল্ট শীটে দেখুন ও রিভিউ করুন' : 'Review & Publish Results'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {pendingExamSubmissions.slice(0, 3).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onOpenCreatorExamResults?.()}
                className="p-2.5 rounded-xl border text-left transition hover:opacity-90 cursor-pointer flex items-center justify-between gap-2"
                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                    {sub.studentName}
                  </div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--fm-cyan)' }}>
                    {sub.examTitle} · {sub.subject}
                  </div>
                </div>
                <span
                  className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded-md shrink-0"
                  style={{ background: 'var(--fm-input)', color: 'var(--fm-gold)' }}
                >
                  {sub.contentType === 'cq'
                    ? isBn ? 'CQ' : 'CQ'
                    : `${sub.score}/${sub.maxScore}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}


      {/* Organized 2-Zone Bento Hero: Focus Cockpit (Left) · Salah, Weather, Live Exam & Quick Actions (Right) */}
      <section className="fm-hero fm-hero-atmosphere p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* Left Zone: Greeting, ZIHNORA Title & Primary Daily Focus Ring */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-medium" style={{ color: 'var(--fm-cyan)' }}>
                <span className="font-semibold">{greetingInfo.text}</span>
                <span aria-hidden="true" style={{ color: 'var(--fm-line)' }}>·</span>
                <span className={`${isBn ? 'tabular-nums' : 'font-mono-num tabular-nums'} font-semibold`}>{dateTimeBanner.timeStr}</span>
                <span aria-hidden="true" style={{ color: 'var(--fm-line)' }}>·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="font-semibold hover:underline cursor-pointer text-left break-words"
                  style={{ color: 'var(--fm-gold)' }}
                  title={isBn ? 'প্রোফাইলে আপনার নাম পরিবর্তন করুন' : 'Edit your name in Profile'}
                >
                  {scholarDisplay}
                </button>
              </div>

              <h1
                className={`font-display fm-heading-balance text-2xl sm:text-[30px] font-extrabold leading-tight ${isBn ? 'tracking-normal' : 'tracking-tight'}`}
                style={{ color: 'var(--fm-text)' }}
              >
                <span
                  style={{
                    background: 'linear-gradient(120deg, var(--fm-accent), var(--fm-cyan))',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  ZIHNORA
                </span>
                <span className="font-medium mx-2" style={{ color: 'var(--fm-muted)' }}>—</span>
                <span className="font-semibold text-lg sm:text-[22px]">
                  {isBn ? 'পার্সোনাল গ্রোথ ইঞ্জিন' : 'Your Personal Growth Engine'}
                </span>
              </h1>

              <p
                className="text-xs sm:text-[13px] leading-relaxed max-w-2xl break-words"
                style={{ color: 'color-mix(in srgb, var(--fm-text) 78%, var(--fm-muted))' }}
              >
                “{isBn ? dailyMotivation.bangla : dailyMotivation.english}”
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                <span>{dateTimeBanner.gregorian}</span>
                {dateTimeBanner.hijri && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{dateTimeBanner.hijri}</span>
                  </>
                )}
                {state.settings.autoSalahSky && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('settings')}
                      className="hover:underline cursor-pointer font-medium"
                      style={{ color: 'var(--fm-cyan)' }}
                    >
                      {isBn ? activeSky.labelBn : activeSky.labelEn}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Circular Conic Progress Ring + Focus Action */}
            <div
              className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 sm:gap-5"
              style={{
                background: 'color-mix(in srgb, var(--fm-surface) 88%, transparent)',
                borderColor: 'color-mix(in srgb, var(--fm-accent) 22%, var(--fm-line))',
              }}
            >
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <div
                  className="fm-focus-ring w-20 h-20 sm:w-22 sm:h-22 rounded-full p-1.5 shrink-0 flex items-center justify-center"
                  style={{
                    '--pct': `${targetMetrics.dailyPct}%`,
                    '--fm-ring-color': targetMetrics.dailyPct >= 100 ? 'var(--fm-green)' : 'var(--fm-accent)',
                  } as React.CSSProperties}
                >
                  <div className="fm-focus-inner w-full h-full rounded-full flex flex-col items-center justify-center">
                    <span className="font-mono-num text-base sm:text-lg font-extrabold leading-none" style={{ color: 'var(--fm-text)' }}>
                      {targetMetrics.dailyPct}%
                    </span>
                    <span className="text-[9px] font-bold uppercase mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'আজকের লক্ষ্য' : 'Daily'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 sm:hidden space-y-1">
                  <div className="font-mono-num text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {formatFocusDuration(targetMetrics.dailyDone, isBn)}{' '}
                    <span className="font-medium text-xs" style={{ color: 'var(--fm-muted)' }}>
                      / {formatFocusDuration(targetMetrics.dailyTarget, isBn)}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? `স্কোর ${smartScore.score}/100 · ${state.xp} XP · ${streak} দিন`
                      : `Score ${smartScore.score}/100 · ${state.xp} XP · ${streak}d`}
                  </div>
                </div>
              </div>

              <div className="min-w-0 flex-1 w-full space-y-2.5">
                <div className="hidden sm:block space-y-1">
                  <div className="font-mono-num text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {formatFocusDuration(targetMetrics.dailyDone, isBn)}{' '}
                    <span className="font-medium text-xs" style={{ color: 'var(--fm-muted)' }}>
                      / {formatFocusDuration(targetMetrics.dailyTarget, isBn)}
                    </span>
                  </div>
                  <div className="text-xs font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? `স্মার্ট স্কোর ${smartScore.score}/100 · ${state.xp} XP · ${streak} দিন স্ট্রিক`
                      : `Smart Score ${smartScore.score}/100 · ${state.xp} XP · ${streak}d streak`}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickStartFocus(state.settings.defaultFocusMinutes)}
                    className="fm-btn-primary flex-1 sm:flex-none px-4 py-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {isBn
                        ? `${state.settings.defaultFocusMinutes} মি. ফোকাস শুরু`
                        : `Start ${state.settings.defaultFocusMinutes}m Focus`}
                    </span>
                  </button>
                  {freezeCheck.eligible && onUseStreakFreeze && (
                    <button
                      type="button"
                      onClick={onUseStreakFreeze}
                      className="fm-btn-secondary px-3 py-2.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      style={{ color: 'var(--fm-cyan)', borderColor: 'var(--fm-line)' }}
                      title={
                        isBn
                          ? `মাসিক স্ট্রিক ফ্রিজ বাকি: ${freezeStatus.remaining}/${freezeStatus.limit}`
                          : `Monthly Streak Freezes left: ${freezeStatus.remaining}/${freezeStatus.limit}`
                      }
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                      <span>
                        {isBn
                          ? `স্ট্রিক বাঁচান (${freezeStatus.remaining}/২)`
                          : `Freeze (${freezeStatus.remaining}/2)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Zone: Next Salah + Weather/Exam Pair + Clean Action Strip */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            <HeroNextSalahCountdown
              salahSettings={state.salahSettings}
              isBn={isBn}
              onTestAdhan={() => {
                recitationPlayer.playUrl(
                  ADHAN_STREAM_URL,
                  `Adhan · ${state.salahSettings.cityName}`,
                  state.settings.soundVolume
                );
              }}
              onOpenSalah={() => onNavigate('salah')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Weather Compact Card */}
              <div
                className="p-3.5 rounded-2xl border flex flex-col justify-between gap-2"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-gold)' }}
                    >
                      {weather?.kind === 'sun' ? (
                        <Sun className="w-4 h-4" />
                      ) : weather?.kind === 'cloud' ? (
                        <Cloud className="w-4 h-4" />
                      ) : weather?.kind === 'fog' ? (
                        <CloudFog className="w-4 h-4" />
                      ) : weather?.kind === 'drizzle' ? (
                        <CloudDrizzle className="w-4 h-4" />
                      ) : weather?.kind === 'rain' ? (
                        <CloudRain className="w-4 h-4" />
                      ) : weather?.kind === 'storm' ? (
                        <CloudLightning className="w-4 h-4" />
                      ) : (
                        <CloudSun className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-num text-base font-extrabold leading-none" style={{ color: 'var(--fm-text)' }}>
                        {weather ? `${weather.temperatureC}°C` : '—°C'}
                      </div>
                      <div className="text-[11px] font-medium truncate mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                        {weather
                          ? isBn ? weather.labelBn : weather.labelEn
                          : isBn ? 'লোড হচ্ছে...' : 'Loading...'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {onUpdateSalahSettings && (
                      <button
                        type="button"
                        onClick={handleDetectGPSWeather}
                        className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--fm-cyan)' }}
                        title={isBn ? 'বর্তমান লোকেশন (GPS)' : 'Detect GPS'}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRefreshWeather}
                      className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--fm-muted)' }}
                      title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="text-[11px] flex items-center justify-between gap-1.5 font-mono-num pt-1 border-t" style={{ color: 'var(--fm-muted)', borderColor: 'var(--fm-line)' }}>
                  {onUpdateSalahSettings ? (
                    <select
                      value={
                        CITY_PRESETS.some((c) => c.id === state.salahSettings.cityId)
                          ? state.salahSettings.cityId
                          : '__custom'
                      }
                      onChange={(e) => {
                        const preset = CITY_PRESETS.find((c) => c.id === e.target.value);
                        if (!preset) return;
                        try {
                          localStorage.setItem('zihnora_loc_autodetected_v1', '1');
                        } catch {}
                        onUpdateSalahSettings({
                          cityId: preset.id,
                          cityName: isBn ? preset.nameBn : preset.name,
                          latitude: preset.latitude,
                          longitude: preset.longitude,
                          timezoneOffset: preset.timezoneOffset,
                        });
                      }}
                      aria-label={isBn ? 'শহর নির্বাচন করুন' : 'Select weather city'}
                      className="bg-transparent text-[11px] font-semibold outline-none cursor-pointer max-w-[110px] truncate"
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {!CITY_PRESETS.some((c) => c.id === state.salahSettings.cityId) && (
                        <option value="__custom">{state.salahSettings.cityName}</option>
                      )}
                      {CITY_PRESETS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn : c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="truncate">{state.salahSettings.cityName}</span>
                  )}
                  {weather && (
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Wind className="w-3 h-3" /> {weather.windKmh}km/h
                    </span>
                  )}
                </div>
              </div>

              {/* Live Exam Compact Card */}
              <div
                className="p-3.5 rounded-2xl border flex flex-col justify-between gap-2"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--fm-gold)' }}>
                      <Award className="w-3.5 h-3.5 shrink-0" />
                      <span>{isBn ? 'লাইভ এক্সাম' : 'Live Exam'}</span>
                    </span>
                    {liveStudyingCount > 0 && (
                      <span className="text-[10px] font-mono-num font-bold inline-flex items-center gap-1" style={{ color: 'var(--fm-green)' }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--fm-green)' }} />
                        {liveStudyingCount}
                      </span>
                    )}
                  </div>

                  {featuredLiveExam ? (
                    <div className="font-display text-xs font-extrabold line-clamp-1" style={{ color: 'var(--fm-text)' }}>
                      {featuredLiveExam.title}
                    </div>
                  ) : nearestExam ? (
                    <div className="font-display text-xs font-extrabold line-clamp-1" style={{ color: 'var(--fm-text)' }}>
                      {nearestExam.title} ({daysUntilDate(nearestExam.examDate)}d)
                    </div>
                  ) : (
                    <div className="text-[11px] line-clamp-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'MCQ / CQ টেস্ট হল' : 'MCQ / CQ Test Hall'}
                    </div>
                  )}
                </div>

                {onOpenLiveExamHall && (
                  <button
                    type="button"
                    onClick={onOpenLiveExamHall}
                    className="fm-btn-secondary w-full py-1.5 px-2.5 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}
                  >
                    <span>{isBn ? 'এক্সাম হল খুলুন →' : 'Open Exams →'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Uniform Quick Shortcuts Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="fm-btn-secondary flex-1 py-2 px-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'লাইব্রেরি' : 'Library'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="fm-btn-secondary flex-1 py-2 px-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fm-accent)' }} />
                <span>{isBn ? 'এআই টিউটর' : 'AI Tutor'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="fm-btn-secondary flex-1 py-2 px-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={isBn ? 'থিম স্টুডিও ও ব্যাকগ্রাউন্ড ইফেক্ট' : 'Theme Studio & Effects'}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'থিম স্টুডিও' : 'Themes'}</span>
              </button>
              {isAdmin && onOpenCreatorStudio && (
                <button
                  type="button"
                  onClick={onOpenCreatorStudio}
                  className="fm-btn-secondary flex-1 py-2 px-2.5 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--fm-gold)', borderColor: 'rgba(232, 201, 138, 0.35)' }}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBn ? 'স্টুডিও' : 'Studio'}</span>
                  {pendingExamSubmissions.length > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-extrabold"
                      style={{ background: 'var(--fm-gold)', color: '#111827' }}
                    >
                      {pendingExamSubmissions.length}
                    </span>
                  )}
                </button>
              )}
              {onToggleWidget && (
                <button
                  type="button"
                  onClick={() => setCustomizeOpen((v) => !v)}
                  className="fm-btn-secondary p-2 shrink-0 cursor-pointer"
                  title={isBn ? 'ড্যাশবোর্ড উইজেট কাস্টমাইজ' : 'Customize Dashboard Widgets'}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {customizeOpen && onToggleWidget && (
        <section className="fm-card p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span>{isBn ? 'ড্যাশবোর্ড উইজেট দেখান / লুকান' : 'Customize Visible Dashboard Widgets'}</span>
            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              className="text-xs cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
            >
              {isBn ? 'বন্ধ করুন' : 'Done'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'targetProgress', label: isBn ? 'টার্গেট প্রগ্রেস' : 'Target Progress' },
                { key: 'reflection', label: isBn ? 'দৈনিক আয়াত/হাদিস' : 'Daily Ayah / Hadith' },
                { key: 'nextSalah', label: isBn ? 'পরবর্তী সালাত' : 'Next Salah' },
                { key: 'weeklyTrend', label: isBn ? '৭ দিনের চার্ট' : '7-Day Trend' },
                { key: 'todayTasks', label: isBn ? 'আজকের টাস্ক' : "Today's Tasks" },
                { key: 'topSubjects', label: isBn ? 'বিষয়ভিত্তিক সময়' : 'Top Subjects' },
                { key: 'habitSnapshot', label: isBn ? 'অভ্যাস ও স্বাস্থ্য' : 'Habits & Wellness' },
              ] as { key: keyof DashboardWidgetPrefs; label: string }[]
            ).map((w) => {
              const active = widgets[w.key];
              return (
                <button
                  key={w.key}
                  type="button"
                  onClick={() => onToggleWidget(w.key)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    background: active ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                    borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                    color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  }}
                >
                  {active ? '✓ ' : ''}
                  {w.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4 KPI Cards (Uniform Row Height on Desktop & Mobile) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="fm-card fm-kpi-card p-4 sm:p-5 flex flex-col justify-between min-h-[122px] sm:min-h-[136px] overflow-hidden">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold gap-2" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'আজকের ফোকাস' : "Today's Focus"}</span>
            <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 font-mono-num tabular-nums text-xl sm:text-3xl font-extrabold tracking-tight">
            {formatFocusDuration(todayStats.focusMinutes, isBn)}
          </div>
          <div className="mt-3 space-y-1">
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--fm-line)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${targetMetrics.dailyPct}%`,
                  background: 'linear-gradient(90deg, var(--fm-accent), var(--fm-cyan))',
                }}
              />
            </div>
          </div>
        </div>

        <div className="fm-card fm-kpi-card p-4 sm:p-5 flex flex-col justify-between min-h-[122px] sm:min-h-[136px] overflow-hidden">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold gap-2" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'ধারাবাহিক স্ট্রিক' : 'Study Streak'}</span>
            <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(241, 208, 138, 0.14)', color: 'var(--fm-gold)' }}>
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 font-mono-num tabular-nums text-xl sm:text-3xl font-extrabold tracking-tight">
            {streak} <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'দিন' : 'days'}</span>
          </div>
          <div className="mt-2 text-[11px] sm:text-xs font-mono-num tabular-nums truncate" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? `${todayStats.cycles}টি পূর্ণ সাইকেল` : `${todayStats.cycles} cycles today`}
          </div>
        </div>

        <div className="fm-card fm-kpi-card p-4 sm:p-5 flex flex-col justify-between min-h-[122px] sm:min-h-[136px] overflow-hidden">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold gap-2" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'আজকের সালাত' : "Today's Salah"}</span>
            <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(74, 222, 128, 0.14)', color: 'var(--fm-green)' }}>
              <MoonStar className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <div className="font-mono-num tabular-nums text-xl sm:text-3xl font-extrabold tracking-tight">
              {completedSalahCount}<span className="text-base sm:text-lg" style={{ color: 'var(--fm-muted)' }}>/5</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('salah')}
              className="text-[11px] font-semibold flex items-center gap-0.5 cursor-pointer whitespace-nowrap hover:underline"
              style={{ color: 'var(--fm-green)' }}
            >
              <span>{isBn ? 'হাব' : 'Open'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1" aria-hidden="true">
            {([0, 1, 2, 3, 4] as const).map((i) => (
              <span
                key={i}
                className="h-1.5 flex-1 rounded-full transition-colors duration-200"
                style={{ background: i < completedSalahCount ? 'var(--fm-green)' : 'var(--fm-line)' }}
              />
            ))}
          </div>
        </div>

        <div className="fm-card fm-kpi-card p-4 sm:p-5 flex flex-col justify-between min-h-[122px] sm:min-h-[136px] overflow-hidden">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold gap-2" style={{ color: 'var(--fm-muted)' }}>
            <span className="truncate">{isBn ? 'আসন্ন পরীক্ষা' : 'Nearest Exam'}</span>
            <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(125, 211, 252, 0.14)', color: 'var(--fm-cyan)' }}>
              <CalendarClock className="w-4 h-4" />
            </span>
          </div>
          {nearestExam ? (
            <>
              <div className="mt-2.5 font-mono-num tabular-nums text-xl sm:text-3xl font-extrabold tracking-tight">
                {daysUntilDate(nearestExam.examDate)} <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'দিন' : 'days'}</span>
              </div>
              <div className="mt-2 text-[11px] sm:text-xs truncate" style={{ color: 'var(--fm-muted)' }}>
                {nearestExam.title} · {nearestExam.subject}
              </div>
            </>
          ) : (
            <>
              <div className="mt-2.5 text-sm sm:text-base font-extrabold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কোনো পরীক্ষা নেই' : 'No Exam Set'}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-2 text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap hover:underline"
                style={{ color: 'var(--fm-cyan)' }}
              >
                <span>{isBn ? 'পরীক্ষা যোগ করুন' : 'Add Exam'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </section>

      {/* Clean Target Progress Strip */}
      {widgets.targetProgress && (
        <section className="fm-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold flex items-center gap-2">
              <Target className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'টার্গেট প্রগ্রেস' : 'Target Progress'}</span>
            </h2>
            {dueSpacedCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="text-xs font-bold cursor-pointer"
                style={{ color: 'var(--fm-gold)' }}
              >
                {isBn ? `${dueSpacedCount}টি রিভিউ বাকি →` : `${dueSpacedCount} reviews due →`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1">
            {[
              {
                label: isBn ? 'দৈনিক' : 'Daily',
                done: targetMetrics.dailyDone,
                goal: targetMetrics.dailyTarget,
                pct: targetMetrics.dailyPct,
                color: 'var(--fm-accent)',
              },
              {
                label: isBn ? 'সাপ্তাহিক (৭ দিন)' : 'Weekly (7d)',
                done: targetMetrics.weeklyDone,
                goal: targetMetrics.weeklyTarget,
                pct: targetMetrics.weeklyPct,
                color: 'var(--fm-cyan)',
              },
              {
                label: isBn ? 'মাসিক (৩০ দিন)' : 'Monthly (30d)',
                done: targetMetrics.monthlyDone,
                goal: targetMetrics.monthlyTarget,
                pct: targetMetrics.monthlyPct,
                color: 'var(--fm-green)',
              },
            ].map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{item.label}</span>
                  <span className="font-mono-num font-bold" style={{ color: item.color }}>
                    {formatFocusDuration(item.done, isBn)} / {formatFocusDuration(item.goal, isBn)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--fm-input)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${item.pct}%`,
                      background: `linear-gradient(90deg, ${item.color}, color-mix(in srgb, ${item.color} 70%, var(--fm-cyan)))`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Unified Daily Reflection Carousel (Ayah | Hadith | Motivation | Saved) + Next Salah */}
      {(widgets.reflection || widgets.nextSalah) && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {widgets.reflection && (() => {
            const currentRefId =
              reflectionTab === 'ayah'
                ? dailyAyah.id
                : reflectionTab === 'hadith'
                  ? dailyHadith.id
                  : dailyMotivation.id;
            const isBookmarked = bookmarkedIds.includes(currentRefId);

            const handleShareCurrent = async () => {
              const shareText =
                reflectionTab === 'ayah'
                  ? `${dailyAyah.arabic}\n${dailyAyah.bangla}\n${dailyAyah.english} (${dailyAyah.reference}) — via ZIHNORA`
                  : reflectionTab === 'hadith'
                    ? `${dailyHadith.arabic}\n${dailyHadith.bangla}\n${dailyHadith.english} (${dailyHadith.reference}) — via ZIHNORA`
                    : `${dailyMotivation.bangla}\n${dailyMotivation.english} — ${dailyMotivation.author} (ZIHNORA)`;
              try {
                if (typeof navigator !== 'undefined' && navigator.share) {
                  await navigator.share({ title: 'ZIHNORA Reflection', text: shareText });
                } else {
                  await navigator.clipboard.writeText(shareText);
                }
                setShareCopiedId(currentRefId);
                window.setTimeout(() => setShareCopiedId(null), 2000);
              } catch {
                try {
                  await navigator.clipboard.writeText(shareText);
                  setShareCopiedId(currentRefId);
                  window.setTimeout(() => setShareCopiedId(null), 2000);
                } catch {
                  // Ignore clipboard restrictions
                }
              }
            };

            const handlePrev = () => {
              if (reflectionTab === 'ayah') {
                setAyahOffset((v) => (v - 1 + CURATED_DAILY_AYAHS.length) % CURATED_DAILY_AYAHS.length);
              } else if (reflectionTab === 'hadith') {
                setHadithOffset((v) => (v - 1 + VERIFIED_HADITHS.length) % VERIFIED_HADITHS.length);
              } else {
                setMotivationOffset((v) => (v - 1 + MOTIVATIONAL_QUOTES.length) % MOTIVATIONAL_QUOTES.length);
              }
            };

            const handleNext = () => {
              if (reflectionTab === 'ayah') {
                setAyahOffset((v) => (v + 1) % CURATED_DAILY_AYAHS.length);
              } else if (reflectionTab === 'hadith') {
                setHadithOffset((v) => (v + 1) % VERIFIED_HADITHS.length);
              } else {
                setMotivationOffset((v) => (v + 1) % MOTIVATIONAL_QUOTES.length);
              }
            };

            const allSavedItems = [
              ...CURATED_DAILY_AYAHS.filter((a) => bookmarkedIds.includes(a.id)).map((a) => ({
                id: a.id,
                title: a.reference,
                bn: a.bangla,
                en: a.english,
              })),
              ...VERIFIED_HADITHS.filter((h) => bookmarkedIds.includes(h.id)).map((h) => ({
                id: h.id,
                title: h.reference,
                bn: h.bangla,
                en: h.english,
              })),
              ...MOTIVATIONAL_QUOTES.filter((m) => bookmarkedIds.includes(m.id)).map((m) => ({
                id: m.id,
                title: m.author,
                bn: m.bangla,
                en: m.english,
              })),
            ];

            return (
              <div className={`${widgets.nextSalah ? 'xl:col-span-7' : 'xl:col-span-12'} fm-quote p-4 sm:p-6 flex flex-col justify-between gap-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1 p-1 rounded-lg border overflow-x-auto max-w-full" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    {(
                      [
                        { id: 'ayah' as const, label: isBn ? 'দৈনিক আয়াত' : 'Daily Ayah' },
                        { id: 'hadith' as const, label: isBn ? 'সহীহ হাদিস' : 'Sahih Hadith' },
                        { id: 'motivation' as const, label: isBn ? 'মোটিভেশন' : 'Motivation' },
                        { id: 'saved' as const, label: isBn ? `সেভড (${bookmarkedIds.length})` : `Saved (${bookmarkedIds.length})` },
                      ]
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setReflectionTab(item.id)}
                        className="px-2.5 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        style={{
                          background: reflectionTab === item.id ? 'var(--fm-accent)' : 'transparent',
                          color: reflectionTab === item.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {reflectionTab !== 'saved' && (
                    <div className="flex items-center justify-between sm:justify-end gap-1.5">
                      {reflectionTab === 'ayah' && (
                        <button
                          type="button"
                          onClick={handleToggleAyahDual}
                          className="fm-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {isPlayingAyahDual ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          <span>
                            {isPlayingAyahDual
                              ? isBn ? 'বিরতি' : 'Pause'
                              : isBn ? 'আরবি + বাংলা' : 'Arabic + Bangla'}
                          </span>
                        </button>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handlePrev}
                          className="fm-btn-secondary p-1.5 cursor-pointer"
                          title={isBn ? 'পূর্ববর্তী' : 'Previous'}
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleNext}
                          className="fm-btn-secondary p-1.5 cursor-pointer"
                          title={isBn ? 'পরবর্তী' : 'Next'}
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBookmarkReflection?.(currentRefId)}
                          className="fm-btn-secondary p-1.5 cursor-pointer"
                          style={{ color: isBookmarked ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                          title={isBookmarked ? (isBn ? 'বুকমার্ক সরান' : 'Remove Bookmark') : (isBn ? 'বুকমার্ক করুন' : 'Bookmark')}
                        >
                          <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={handleShareCurrent}
                          className="fm-btn-secondary px-2 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          style={{ color: shareCopiedId === currentRefId ? 'var(--fm-green)' : 'var(--fm-cyan)' }}
                          title={isBn ? 'শেয়ার / কপি করুন' : 'Share or Copy'}
                        >
                          {shareCopiedId === currentRefId ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                          <span>{shareCopiedId === currentRefId ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'শেয়ার' : 'Share')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {reflectionTab === 'ayah' ? (
                  <>
                    <div className="font-arabic text-xl sm:text-2xl leading-[1.85] text-right">
                      {dailyAyah.arabic}
                    </div>
                    <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--fm-line)' }}>
                      <p className="text-sm font-semibold leading-relaxed">{dailyAyah.bangla}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                        {dailyAyah.english} — <span className="font-semibold" style={{ color: 'var(--fm-gold)' }}>{dailyAyah.reference}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleToggleAyahBanglaOnly}
                          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          style={{ color: isPlayingAyahBangla ? 'var(--fm-green)' : 'var(--fm-gold)' }}
                        >
                          {isPlayingAyahBangla ? <Pause className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                          <span>
                            {isPlayingAyahBangla
                              ? isBn ? 'বাংলা বিরতি' : 'Pause Bangla'
                              : isBn ? 'শুধু বাংলা (পুরুষ কণ্ঠ)' : 'Bangla Only (Male)'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleTogglePlaySingleAyah}
                          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          style={{ color: isPlayingSingleAyah ? 'var(--fm-cyan)' : 'var(--fm-text)' }}
                        >
                          {isPlayingSingleAyah ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>
                            {isPlayingSingleAyah
                              ? isBn ? 'আয়াত বিরতি' : 'Pause Ayah'
                              : isBn ? 'শুধু আরবি' : 'Arabic Only'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => (onOpenSurah ? onOpenSurah(dailyAyah.surahNum) : onNavigate('salah'))}
                          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer ml-auto"
                          style={{ color: 'var(--fm-cyan)' }}
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{isBn ? 'সব ১১৪ সূরা ও অনুবাদ →' : 'All 114 Surahs Hub →'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : reflectionTab === 'hadith' ? (
                  <>
                    <div className="font-arabic text-xl sm:text-2xl leading-[1.9] text-right">
                      {dailyHadith.arabic}
                    </div>
                    <div className="space-y-1 border-t pt-3" style={{ borderColor: 'var(--fm-line)' }}>
                      <p className="text-sm font-semibold leading-relaxed">{dailyHadith.bangla}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                        {dailyHadith.english} — <span className="font-semibold" style={{ color: 'var(--fm-cyan)' }}>{dailyHadith.reference}</span> · {dailyHadith.narrator}
                      </p>
                    </div>
                  </>
                ) : reflectionTab === 'motivation' ? (
                  <div className="space-y-3 py-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-gold)' }}>
                      ✦ {dailyMotivation.tag}
                    </div>
                    <p className="text-base sm:text-lg font-bold leading-relaxed">
                      “{dailyMotivation.bangla}”
                    </p>
                    <p className="text-xs leading-relaxed border-t pt-3" style={{ color: 'var(--fm-muted)', borderColor: 'var(--fm-line)' }}>
                      {dailyMotivation.english} — <span className="font-semibold" style={{ color: 'var(--fm-cyan)' }}>{dailyMotivation.author}</span>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {allSavedItems.length === 0 ? (
                      <div className="py-8 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
                        {isBn
                          ? 'এখনো কোনো আয়াত, হাদিস বা উক্তি বুকমার্ক করা হয়নি। উপরে বুকমার্ক আইকনে ক্লিক করে সংরক্ষণ করুন।'
                          : 'No reflections bookmarked yet. Tap the Bookmark icon on any Ayah, Hadith, or Quote to save it here.'}
                      </div>
                    ) : (
                      allSavedItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl border flex items-start justify-between gap-3"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                              {item.title}
                            </div>
                            <div className="text-xs font-semibold leading-relaxed">{item.bn}</div>
                            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{item.en}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleBookmarkReflection?.(item.id)}
                            className="p-1 cursor-pointer shrink-0"
                            style={{ color: 'var(--fm-gold)' }}
                            title={isBn ? 'বুকমার্ক সরান' : 'Remove Bookmark'}
                          >
                            <Bookmark className="w-3.5 h-3.5" fill="currentColor" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Next Salah Live Card */}
          {widgets.nextSalah && (
            <NextSalahCard
              salahSettings={state.salahSettings}
              isBn={isBn}
              fullWidth={!widgets.reflection}
              onTestAdhan={handleTestAdhan}
              onNavigate={onNavigate}
            />
          )}
        </section>
      )}

      {/* Weekly Trend + Today's Tasks + Top Subjects */}
      {(widgets.weeklyTrend || widgets.todayTasks || widgets.topSubjects) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {widgets.weeklyTrend && (
            <div className="lg:col-span-5 fm-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-extrabold">
              {isBn ? 'গত ৭ দিনের ফোকাস' : '7-Day Focus Trend'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--fm-accent)' }}
            >
              {isBn ? 'বিস্তারিত →' : 'Insights →'}
            </button>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 pt-2">
            {weeklyBars.map((bar) => (
              <div key={bar.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <span className="font-mono-num text-[10px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {formatFocusDuration(bar.minutes, isBn)}
                </span>
                <div className="w-full max-w-[36px] h-28 rounded-xl overflow-hidden flex items-end p-0.5" style={{ background: 'var(--fm-input)' }}>
                  <div
                    className="w-full rounded-lg transition-all duration-300"
                    style={{
                      height: `${Math.max(6, bar.pct)}%`,
                      background:
                        bar.key === todayKey
                          ? 'linear-gradient(180deg, var(--fm-accent), var(--fm-accent-strong))'
                          : 'linear-gradient(180deg, var(--fm-cyan), color-mix(in srgb, var(--fm-cyan) 45%, transparent))',
                      opacity: bar.key === todayKey ? 1 : 0.78,
                    }}
                  />
                </div>
                <span className="text-[11px] font-semibold" style={{ color: bar.key === todayKey ? 'var(--fm-accent)' : 'var(--fm-muted)' }}>
                  {bar.label}
                </span>
              </div>
            ))}
          </div>
            </div>
          )}

          {widgets.todayTasks && (
            <div className="lg:col-span-4 fm-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-extrabold">
                {isBn ? 'আজকের টাস্ক' : "Today's Tasks"}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--fm-accent)' }}
              >
                {isBn ? 'প্ল্যানার →' : 'Planner →'}
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কোনো সক্রিয় টাস্ক নেই।' : 'No active study tasks yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {todayTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onToggleTask(t.id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left cursor-pointer transition-opacity hover:opacity-90"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                  >
                    <CheckCircle2
                      className="w-4 h-4 shrink-0"
                      style={{ color: t.done ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className={`text-xs font-semibold truncate ${t.done ? 'line-through opacity-60' : ''}`}>
                        {t.title}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                        {t.subject} · {t.priority}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('challenges')}
            className="mt-4 fm-btn-secondary w-full py-2 text-xs font-semibold cursor-pointer"
          >
            {isBn ? 'Math · English · IQ অনুশীলন' : 'Practice Arena'}
          </button>
            </div>
          )}

          {widgets.topSubjects && (
            <div className="lg:col-span-3 fm-card p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-extrabold mb-4">
              {isBn ? 'বিষয়ভিত্তিক সময়' : 'Top Subjects'}
            </h2>
            {topSubjects.length === 0 ? (
              <div className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'ফোকাস সেশন শেষে অগ্রগতি দেখা যাবে।'
                  : 'Complete a focus block to see subjects here.'}
              </div>
            ) : (
              <div className="space-y-3">
                {topSubjects.map(([subj, mins]) => {
                  const maxSubj = topSubjects[0][1] || 1;
                  const pct = Math.round((mins / maxSubj) * 100);
                  return (
                    <div key={subj} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate pr-2">{subj}</span>
                        <span className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
                          {formatFocusDuration(mins, isBn)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--fm-input)' }}>
                        <div className="h-full" style={{ width: `${pct}%`, background: 'var(--fm-accent)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate('engine')}
              className="mt-4 fm-btn-secondary w-full py-2 text-xs font-semibold cursor-pointer"
            >
              {isBn ? 'ইঞ্জিন ও রোডম্যাপ →' : 'Engine & Roadmap →'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="mt-4 fm-btn-secondary w-full py-2 text-xs font-semibold cursor-pointer"
            >
              {isBn ? 'সিলেবাস ও নোটস →' : 'Syllabus & Notes →'}
            </button>
          )}
            </div>
          )}
        </section>
      )}

      {/* 52-Week Study Heatmap */}
      <section>
        <StudyHeatmap days={state.days} language={state.settings.language} />
      </section>

      {/* Today's Habits & Wellness Snapshot */}
      {widgets.habitSnapshot && (
        <section className="fm-card fm-card-interactive p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.2), rgba(94, 234, 212, 0.12))',
                color: 'var(--fm-green)',
                border: '1px solid color-mix(in srgb, var(--fm-green) 24%, transparent)',
              }}
            >
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold">
                {isBn ? 'আজকের অভ্যাস ও স্বাস্থ্য সংক্ষেপ' : "Today's Habits & Wellness Snapshot"}
              </h2>
              <div className="text-xs font-mono-num flex flex-wrap items-center gap-3 mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                <span>
                  {isBn ? 'অভ্যাস:' : 'Habits:'} {todayHabitsDone.length}/{state.habits.length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                  {todayWellness.waterGlasses}/8 {isBn ? 'গ্লাস' : 'glasses'}
                </span>
                <span>
                  {isBn ? 'ঘুম:' : 'Sleep:'} {todayWellness.sleepHours}h
                </span>
                <span>
                  {isBn ? 'ব্যায়াম:' : 'Workout:'} {todayWellness.workoutMinutes}m
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('life')}
            className="fm-btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isBn ? 'লাইফ ও অভ্যাস হাব' : 'Open Life Manager'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Find us on Social Media */}
      <section className="fm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'আমাদের সাথে যুক্ত হোন (Find us on)' : 'Find us on'}
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'আপডেট, স্টাডি টিপস ও কমিউনিটি পোস্ট পেতে ফলো করুন।'
              : 'Follow ZIHNORA updates, study guides & announcements.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <a
            href="https://www.facebook.com"
            target="_blank"
            rel="noopener noreferrer"
            className="fm-btn-secondary px-3 py-2 text-xs flex items-center gap-2 hover:border-blue-400"
            aria-label="Facebook"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
              <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
            </svg>
            <span>Facebook</span>
          </a>

          <a
            href="https://www.instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            className="fm-btn-secondary px-3 py-2 text-xs flex items-center gap-2 hover:border-pink-400"
            aria-label="Instagram"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#E4405F" aria-hidden="true">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069ZM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" />
            </svg>
            <span>Instagram</span>
          </a>

          <a
            href="https://x.com"
            target="_blank"
            rel="noopener noreferrer"
            className="fm-btn-secondary px-3 py-2 text-xs flex items-center gap-2 hover:border-slate-300"
            aria-label="Twitter / X"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
            </svg>
            <span>X / Twitter</span>
          </a>

          <a
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
            className="fm-btn-secondary px-3 py-2 text-xs flex items-center gap-2 hover:border-red-400"
            aria-label="YouTube"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="#FF0000" aria-hidden="true">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
            </svg>
            <span>YouTube</span>
          </a>
        </div>
      </section>
    </div>
  );
};
