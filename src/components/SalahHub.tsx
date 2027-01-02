import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Compass,
  HeartHandshake,
  MapPin,
  MoonStar,
  Pause,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AsrJuristic,
  FocusmateState,
  QuranHifzState,
  SalahDayLog,
  SalahMethod,
  SalahName,
  SalahSettings,
} from '../types';
import {
  CITY_PRESETS,
  SALAH_META,
  computeSalahTimes,
  formatDecimalHour,
  getNextSalah,
} from '../utils/salah';
import { createEmptySalahLog, formatSecondsClock, getDateKey, getRecentDateKeys } from '../utils/storage';
import { reverseGeocodeCity } from '../utils/weather';
import {
  ADHAN_STREAM_URL,
  playChime,
  quranSequencePlayer,
  recitationPlayer,
  type QuranPlaybackMode,
} from '../utils/audio';
import {
  ALAFASY_SURAHS,
  BANGLA_AUDIO_SOURCE_INFO,
  BANGLA_QURAN_TRANSLATOR,
  OFFLINE_SURAH_TRANSLATIONS,
  VERIFIED_HADITHS,
  getAlafasyAyahUrl,
  getAlafasyBanglaDualSurahUrl,
  getAlafasySurahUrlCandidates,
  getBanglaSurahAudioUrl,
  getDailyHadith,
  type SurahAyahTranslation,
} from '../data/iqChallenges';
import { ADHKAR_LIBRARY } from '../data/academicData';

interface SalahHubProps {
  state: FocusmateState;
  initialTab?: SalahTab;
  initialSurahNum?: number | null;
  onConsumeInitialTarget?: () => void;
  onUpdateSalahSettings: (patch: Partial<SalahSettings>) => void;
  onToggleSalahDone: (dateKey: string, salah: SalahName) => void;
  onUpdateJamaahCount: (dateKey: string, delta: number) => void;
  onSelectSurah: (surahNum: number) => void;
  onToggleAdhkarDone: (dateKey: string, adhkarId: string) => void;
  onUpdateQuranHifz: (updater: (prev: QuranHifzState) => QuranHifzState) => void;
}

const SALAH_ORDER: SalahName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
export type SalahTab = 'salah' | 'adhkar' | 'quran' | 'audio';

export const SalahHub: React.FC<SalahHubProps> = ({
  state,
  initialTab,
  initialSurahNum,
  onConsumeInitialTarget,
  onUpdateSalahSettings,
  onToggleSalahDone,
  onUpdateJamaahCount,
  onSelectSurah,
  onToggleAdhkarDone,
  onUpdateQuranHifz,
}) => {
  const isBn = state.settings.language === 'bn';
  const [tab, setTab] = useState<SalahTab>(initialTab ?? 'salah');
  const [now, setNow] = useState(() => new Date());
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [hadithOffset, setHadithOffset] = useState(0);
  const [adhkarCategory, setAdhkarCategory] = useState<'all' | 'morning' | 'evening' | 'after-salah' | 'study'>('all');

  // Hifz revision input
  const [hifzSurah, setHifzSurah] = useState('');
  const [hifzRange, setHifzRange] = useState('');

  const [playingLabel, setPlayingLabel] = useState(recitationPlayer.currentLabel);
  const [isPlaying, setIsPlaying] = useState(recitationPlayer.isPlaying);
  const [audioMsg, setAudioMsg] = useState<string | null>(recitationPlayer.errorMessage);

  // 114-Surah Search & Bangla Translation Reader
  const [surahQuery, setSurahQuery] = useState('');
  const [surahFilter, setSurahFilter] = useState<'all' | 'offline' | 'online' | 'Meccan' | 'Medinan'>('all');
  const initialSurah = initialSurahNum || state.quranHifz.lastSurahRead || 1;
  const [readerSurahNum, setReaderSurahNum] = useState<number>(initialSurah);

  useEffect(() => {
    if (initialTab || initialSurahNum) {
      if (initialTab) setTab(initialTab);
      if (initialSurahNum) {
        setReaderSurahNum(initialSurahNum);
        onSelectSurah(initialSurahNum);
      }
      onConsumeInitialTarget?.();
    }
  }, [initialTab, initialSurahNum, onConsumeInitialTarget, onSelectSurah]);
  const [translatorId, setTranslatorId] = useState<'bn.bengali' | 'bn.hoque'>('bn.bengali');
  const [readerAyahs, setReaderAyahs] = useState<SurahAyahTranslation[]>(
    () => OFFLINE_SURAH_TRANSLATIONS[initialSurah] ?? []
  );
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [readerSourceNote, setReaderSourceNote] = useState<string>('offline');

  // Verse-by-Verse Arabic + Bangla Sequence Playback
  const [seqMode, setSeqMode] = useState<QuranPlaybackMode>('arabic-bangla');
  const [seqPlaying, setSeqPlaying] = useState(quranSequencePlayer.isPlaying);
  const [seqSurahNum, setSeqSurahNum] = useState(quranSequencePlayer.activeSurahNum);
  const [seqAyahNum, setSeqAyahNum] = useState(quranSequencePlayer.activeAyahNum);
  const [seqPhase, setSeqPhase] = useState(quranSequencePlayer.phase);
  const [seqMsg, setSeqMsg] = useState(quranSequencePlayer.statusMessage);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return recitationPlayer.subscribe(() => {
      setIsPlaying(recitationPlayer.isPlaying);
      setPlayingLabel(recitationPlayer.currentLabel);
      setAudioMsg(recitationPlayer.errorMessage);
    });
  }, []);

  useEffect(() => {
    return quranSequencePlayer.subscribe(() => {
      setSeqPlaying(quranSequencePlayer.isPlaying);
      setSeqSurahNum(quranSequencePlayer.activeSurahNum);
      setSeqAyahNum(quranSequencePlayer.activeAyahNum);
      setSeqPhase(quranSequencePlayer.phase);
      setSeqMsg(quranSequencePlayer.statusMessage);
    });
  }, []);

  useEffect(() => {
    if (!seqPlaying || seqSurahNum !== readerSurahNum || !seqAyahNum) return;
    const el = document.getElementById(`surah-ayah-${seqSurahNum}-${seqAyahNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [seqPlaying, seqSurahNum, seqAyahNum, readerSurahNum]);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `zihnora_quran_tr_v1_${translatorId}_${readerSurahNum}`;

    // 1. Instant offline bundle for Muhiuddin Khan (default Bangladeshi edition)
    if (translatorId === 'bn.bengali' && OFFLINE_SURAH_TRANSLATIONS[readerSurahNum]) {
      setReaderAyahs(OFFLINE_SURAH_TRANSLATIONS[readerSurahNum]);
      setReaderLoading(false);
      setReaderError(null);
      setReaderSourceNote('bundled');
      return;
    }

    // 2. Check localStorage cache
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as SurahAyahTranslation[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setReaderAyahs(parsed);
          setReaderLoading(false);
          setReaderError(null);
          setReaderSourceNote('cached');
          return;
        }
      }
    } catch {
      // ignore localStorage read errors
    }

    // 3. Live fetch from AlQuran Cloud API (CORS enabled)
    setReaderLoading(true);
    setReaderError(null);
    setReaderAyahs([]);
    fetch(`https://api.alquran.cloud/v1/surah/${readerSurahNum}/editions/quran-uthmani,${translatorId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Network error');
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        const arList = json?.data?.[0]?.ayahs;
        const bnList = json?.data?.[1]?.ayahs;
        if (!Array.isArray(arList) || !Array.isArray(bnList)) {
          throw new Error('Unexpected response');
        }
        const merged: SurahAyahTranslation[] = arList.map((a: { numberInSurah: number; text: string }, idx: number) => ({
          num: a.numberInSurah,
          arabic: String(a.text || '').replace(/^\uFEFF/, '').trim(),
          bangla: String(bnList[idx]?.text || '').trim(),
        }));
        setReaderAyahs(merged);
        setReaderSourceNote('live');
        try {
          window.localStorage.setItem(cacheKey, JSON.stringify(merged));
        } catch {
          // storage quota full; ignore cache write
        }
      })
      .catch(() => {
        if (cancelled) return;
        setReaderError(
          isBn
            ? 'এই সূরার পূর্ণ অনুবাদ লোড করতে ইন্টারনেট সংযোগ প্রয়োজন। অফলাইনে ১৬টি সূরা সরাসরি পড়া যাবে।'
            : 'Internet connection required to load this Surah translation. 16 Surahs are preloaded offline.'
        );
      })
      .finally(() => {
        if (!cancelled) setReaderLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [readerSurahNum, translatorId, isBn]);

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    return ALAFASY_SURAHS.filter((s) => {
      const isOff = Boolean(OFFLINE_SURAH_TRANSLATIONS[s.surahNum]);
      if (surahFilter === 'offline' && !isOff) return false;
      if (surahFilter === 'online' && isOff) return false;
      if ((surahFilter === 'Meccan' || surahFilter === 'Medinan') && s.revelation !== surahFilter) return false;
      if (!q) return true;
      return (
        String(s.surahNum) === q ||
        s.nameEn.toLowerCase().includes(q) ||
        s.nameBn.toLowerCase().includes(q) ||
        s.arabicName.includes(q)
      );
    });
  }, [surahFilter, surahQuery]);

  const offlineSurahs = useMemo(
    () => filteredSurahs.filter((s) => Boolean(OFFLINE_SURAH_TRANSLATIONS[s.surahNum])),
    [filteredSurahs]
  );
  const onlineOnlySurahs = useMemo(
    () => filteredSurahs.filter((s) => !OFFLINE_SURAH_TRANSLATIONS[s.surahNum]),
    [filteredSurahs]
  );

  useEffect(() => {
    if (filteredSurahs.length === 0) return;
    const isStillInFilter = filteredSurahs.some((s) => s.surahNum === readerSurahNum);
    if (!isStillInFilter) {
      const nextNum = filteredSurahs[0].surahNum;
      setReaderSurahNum(nextNum);
      onSelectSurah(nextNum);
    }
  }, [filteredSurahs, readerSurahNum, onSelectSurah]);

  const activeReaderSurah = useMemo(
    () => ALAFASY_SURAHS.find((s) => s.surahNum === readerSurahNum) ?? ALAFASY_SURAHS[0],
    [readerSurahNum]
  );

  const todayKey = getDateKey(now);
  const todayLog: SalahDayLog = state.salahLogs[todayKey] ?? createEmptySalahLog();
  const times = useMemo(() => computeSalahTimes(now, state.salahSettings), [now, state.salahSettings]);
  const nextSalah = useMemo(() => getNextSalah(now, state.salahSettings), [now, state.salahSettings]);
  const dailyHadith = useMemo(() => getDailyHadith(hadithOffset), [hadithOffset]);

  const weeklySalahStats = useMemo(() => {
    const keys = getRecentDateKeys(7);
    let totalDone = 0;
    const rows = keys.map((k) => {
      const log = state.salahLogs[k] ?? createEmptySalahLog();
      const count = SALAH_ORDER.filter((s) => log[s]).length;
      totalDone += count;
      return { key: k, count, log };
    });
    return { rows, totalDone, maxPossible: 35 };
  }, [state.salahLogs]);

  const handleUseGPS = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus(isBn ? 'ব্রাউজার লোকেশন সাপোর্ট করে না।' : 'Geolocation unsupported by browser.');
      return;
    }
    setGpsStatus(isBn ? 'লোকেশন খোঁজা হচ্ছে...' : 'Detecting coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const tzOffset = -new Date().getTimezoneOffset() / 60;
        const resolvedName =
          (await reverseGeocodeCity(pos.coords.latitude, pos.coords.longitude)) ||
          `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`;
        try {
          localStorage.setItem('zihnora_loc_autodetected_v1', '1');
        } catch {
          // ignore
        }
        onUpdateSalahSettings({
          cityId: 'gps',
          cityName: resolvedName,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timezoneOffset: tzOffset,
        });
        setGpsStatus(isBn ? `অবস্থান সেট হয়েছে: ${resolvedName}` : `Live GPS applied: ${resolvedName}`);
      },
      () => {
        setGpsStatus(isBn ? 'লোকেশন অনুমতি মেলেনি; শহর নির্বাচন করুন।' : 'Permission denied; select a city preset.');
      }
    );
  };

  const handleCitySelect = (cityId: string) => {
    const preset = CITY_PRESETS.find((c) => c.id === cityId);
    if (!preset) return;
    onUpdateSalahSettings({
      cityId: preset.id,
      cityName: isBn ? preset.nameBn : preset.name,
      latitude: preset.latitude,
      longitude: preset.longitude,
      timezoneOffset: preset.timezoneOffset,
    });
  };

  const handlePlayAdhan = () => {
    const label = 'Adhan · Makkah';
    quranSequencePlayer.stop();
    if (isPlaying && playingLabel === label) {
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

  const handlePlaySurahDual = (surahNum: number, name: string) => {
    setReaderSurahNum(surahNum);
    onSelectSurah(surahNum);
    quranSequencePlayer.stop();
    const label = `Alafasy + Bangla · ${name}`;
    if (isPlaying && playingLabel === label) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playUrl(
        getAlafasyBanglaDualSurahUrl(surahNum),
        label,
        state.settings.soundVolume,
        () => playChime('focusStart', state.settings, true)
      );
    }
  };

  const handlePlaySurahArabicOnly = (surahNum: number, name: string) => {
    setReaderSurahNum(surahNum);
    onSelectSurah(surahNum);
    quranSequencePlayer.stop();
    const label = `Mishary Alafasy · ${name}`;
    if (isPlaying && playingLabel === label) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playCandidates(
        getAlafasySurahUrlCandidates(surahNum),
        label,
        state.settings.soundVolume,
        () => playChime('focusStart', state.settings, true)
      );
    }
  };

  const handlePlaySurahBangla = (surahNum: number, name: string) => {
    setReaderSurahNum(surahNum);
    onSelectSurah(surahNum);
    quranSequencePlayer.stop();
    const label = `IOM Bangla · ${name}`;
    if (isPlaying && playingLabel === label) {
      recitationPlayer.stop();
    } else {
      recitationPlayer.playUrl(
        getBanglaSurahAudioUrl(surahNum),
        label,
        state.settings.soundVolume,
        () => playChime('focusStart', state.settings, true)
      );
    }
  };

  const handleStartSequence = (startAyahNum = 1, overrideMode?: QuranPlaybackMode) => {
    if (!readerAyahs.length) return;
    const modeToUse = overrideMode ?? seqMode;
    onSelectSurah(activeReaderSurah.surahNum);
    const targetSurahNum = activeReaderSurah.surahNum;

    const items = readerAyahs.map((a) => ({
      num: a.num,
      arabicUrl: getAlafasyAyahUrl(targetSurahNum, a.num),
      banglaText: a.bangla,
    }));
    quranSequencePlayer.startSequence(
      targetSurahNum,
      items,
      startAyahNum,
      modeToUse,
      state.settings.soundVolume
    );
  };

  const todayCount = SALAH_ORDER.filter((s) => todayLog[s]).length;
  const fajrBlockTime = formatDecimalHour(times.Fajr + 20 / 60);
  const doneAdhkarToday = state.adhkarLogs[todayKey] ?? [];
  const naflToday =
    state.quranHifz.naflToday.dateKey === todayKey
      ? state.quranHifz.naflToday
      : { dateKey: todayKey, tahajjud: false, duha: false, witr: false, charity: false, dhikrCount: 0 };

  const visibleAdhkar = useMemo(
    () =>
      ADHKAR_LIBRARY.filter(
        (d) => adhkarCategory === 'all' || d.category === adhkarCategory
      ),
    [adhkarCategory]
  );

  return (
    <div className="space-y-6">
      {/* Header & Segmented Tabs */}
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <h1 className={`font-display text-2xl sm:text-3xl font-extrabold ${isBn ? 'tracking-normal' : 'tracking-tight'}`}>
            {isBn
              ? `পরবর্তী সালাত: ${nextSalah.nameBn} (${nextSalah.timeFormatted})`
              : `Next Salah: ${nextSalah.name} at ${nextSalah.timeFormatted}`}
          </h1>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {state.salahSettings.cityName} · {state.salahSettings.method} ·{' '}
            {state.salahSettings.asrJuristic === 'Salafi'
              ? isBn
                ? 'সালাফি / আহলে হাদিস'
                : 'Salafi / Ahle Hadith'
              : state.salahSettings.asrJuristic}{' '}
            · {isBn ? `ফজর ব্লক: ${fajrBlockTime}` : `Post-Fajr Block: ${fajrBlockTime}`} ·{' '}
            <span className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
              {formatSecondsClock(nextSalah.secondsRemaining)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            {(
              [
                { id: 'salah', label: isBn ? 'সালাত ও আযান' : 'Salah & Adhan' },
                { id: 'adhkar', label: isBn ? `যিকির (${doneAdhkarToday.length}/${ADHKAR_LIBRARY.length})` : `Adhkar (${doneAdhkarToday.length})` },
                { id: 'quran', label: isBn ? 'কুরআন ও হিফজ' : 'Quran & Hifz' },
                { id: 'audio', label: isBn ? '১১৪ সূরা ও অনুবাদ' : '114 Surahs & Bangla' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
                style={{
                  background: tab === item.id ? 'var(--fm-accent)' : 'transparent',
                  color: tab === item.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePlayAdhan}
            className="fm-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {isPlaying && playingLabel === 'Adhan · Makkah' ? (
              <>
                <Square className="w-3.5 h-3.5" />
                <span>{isBn ? 'থামান' : 'Stop Adhan'}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'আযান' : 'Play Adhan'}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {audioMsg && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
        >
          {audioMsg}
        </div>
      )}

      {/* TAB 1: SALAH & ADHAN */}
      {tab === 'salah' && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 fm-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold">
                  {isBn ? 'আজকের ৫ ওয়াক্ত সালাত ও ট্র্যাকার' : "Today's 5-Waqt Timetable & Tracker"}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? `সূর্যোদয়: ${formatDecimalHour(times.Sunrise)} · আজ আদায় হয়েছে ${todayCount}/৫ ওয়াক্ত`
                    : `Sunrise: ${formatDecimalHour(times.Sunrise)} · Logged ${todayCount}/5 prayers today`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span style={{ color: 'var(--fm-muted)' }}>{isBn ? 'জামাত:' : "Jama'ah:"}</span>
                <button
                  type="button"
                  onClick={() => onUpdateJamaahCount(todayKey, -1)}
                  className="fm-btn-secondary px-2 py-1 font-mono-num cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono-num font-bold px-1">{todayLog.jamaahCount ?? 0}</span>
                <button
                  type="button"
                  onClick={() => onUpdateJamaahCount(todayKey, 1)}
                  className="fm-btn-secondary px-2 py-1 font-mono-num cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {SALAH_ORDER.map((name) => {
                const isNext = nextSalah.name === name && !nextSalah.isTomorrow;
                const done = todayLog[name];
                const meta = SALAH_META[name];
                return (
                  <div
                    key={name}
                    className="p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all hover:border-[var(--fm-accent)]/50"
                    style={{
                      background: isNext
                        ? 'linear-gradient(120deg, var(--fm-accent-soft) 0%, var(--fm-surface-2) 100%)'
                        : done
                          ? 'color-mix(in srgb, var(--fm-green) 8%, var(--fm-input))'
                          : 'var(--fm-input)',
                      borderColor: isNext
                        ? 'var(--fm-accent)'
                        : done
                          ? 'color-mix(in srgb, var(--fm-green) 36%, var(--fm-line))'
                          : 'var(--fm-line)',
                    }}
                  >
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleSalahDone(todayKey, name)}
                        className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0"
                        style={{
                          background: done ? 'rgba(74, 222, 128, 0.16)' : 'var(--fm-surface)',
                          borderColor: done ? 'var(--fm-green)' : 'var(--fm-line)',
                        }}
                        aria-label={`Mark ${name} completed`}
                      >
                        <CheckCircle2
                          className="w-5 h-5 transition-colors"
                          style={{ color: done ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                        />
                      </button>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-[15px]">
                            {isBn ? `${meta.bn} (${meta.en})` : meta.en}
                          </span>
                          {isNext && (
                            <span
                              className={`text-[10px] font-extrabold uppercase ${isBn ? 'tracking-normal' : 'tracking-[0.12em]'}`}
                              style={{ color: 'var(--fm-accent)' }}
                            >
                              · {isBn ? 'পরবর্তী ওয়াক্ত' : 'NEXT'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                          {meta.rakats}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className="font-mono-num tabular-nums text-lg font-extrabold"
                        style={{ color: isNext ? 'var(--fm-accent)' : 'var(--fm-text)' }}
                      >
                        {formatDecimalHour(times[name])}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: done ? 'var(--fm-green)' : 'var(--fm-muted)' }}>
                        {done ? (isBn ? 'আদায় সম্পন্ন' : 'Completed') : isBn ? 'বাকি আছে' : 'Pending'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold">{isBn ? 'গত ৭ দিনের সালাত ধারাবাহিকতা' : '7-Day Salah Consistency'}</span>
                <span className="font-mono-num font-bold" style={{ color: 'var(--fm-green)' }}>
                  {weeklySalahStats.totalDone}/{weeklySalahStats.maxPossible}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {weeklySalahStats.rows.map((r) => (
                  <div
                    key={r.key}
                    className="p-2 rounded-lg border text-center"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                  >
                    <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                      {r.key.slice(5)}
                    </div>
                    <div
                      className="font-mono-num text-xs font-extrabold mt-0.5"
                      style={{ color: r.count === 5 ? 'var(--fm-green)' : 'var(--fm-text)' }}
                    >
                      {r.count}/5
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t space-y-2" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`text-[11px] font-extrabold uppercase flex items-center gap-1.5 ${isBn ? 'tracking-normal' : 'tracking-wider'}`}
                  style={{ color: 'var(--fm-gold)' }}
                >
                  <BookMarked className="w-3.5 h-3.5" />
                  <span>{isBn ? 'সহীহ হাদিস · রেফারেন্সসহ' : 'VERIFIED HADITH · REFERENCED'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setHadithOffset((v) => (v + 1) % VERIFIED_HADITHS.length)}
                  className="fm-btn-secondary px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isBn ? 'পরবর্তী' : 'Next'}</span>
                </button>
              </div>
              <div className="font-arabic text-lg leading-loose text-right">{dailyHadith.arabic}</div>
              <p className="text-xs font-semibold">{dailyHadith.bangla}</p>
              <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {dailyHadith.english} — <strong style={{ color: 'var(--fm-cyan)' }}>{dailyHadith.reference}</strong> ({dailyHadith.narrator})
              </p>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-5">
            <div className="fm-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold flex items-center gap-2">
                  <Compass className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                  <span>{isBn ? 'অবস্থান ও আযান সেটিংস' : 'Location & Adhan Reminders'}</span>
                </h2>
                <button
                  type="button"
                  onClick={handleUseGPS}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
                  <span>{isBn ? 'জিপিএস অবস্থান' : 'Use GPS'}</span>
                </button>
              </div>

              {gpsStatus && <div className="text-xs" style={{ color: 'var(--fm-cyan)' }}>{gpsStatus}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'শহর নির্বাচন' : 'City Preset'}
                  </label>
                  <select
                    value={state.salahSettings.cityId}
                    onChange={(e) => handleCitySelect(e.target.value)}
                    className="fm-input w-full px-3 py-2 text-xs"
                  >
                    {state.salahSettings.cityId === 'gps' && (
                      <option value="gps">{state.salahSettings.cityName}</option>
                    )}
                    {CITY_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'হিসাব পদ্ধতি' : 'Method'}
                  </label>
                  <select
                    value={state.salahSettings.method}
                    onChange={(e) => onUpdateSalahSettings({ method: e.target.value as SalahMethod })}
                    className="fm-input w-full px-3 py-2 text-xs"
                  >
                    <option value="Karachi">Karachi (Bangladesh / South Asia)</option>
                    <option value="MWL">Muslim World League</option>
                    <option value="ISNA">ISNA (North America)</option>
                    <option value="Makkah">Umm al-Qura (Makkah)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'মাজহাব / মানহাজ (আসর ও ওয়াক্ত)' : 'Mazhab / Manhaj (Asr & Timing)'}
                  </label>
                  <select
                    value={state.salahSettings.asrJuristic}
                    onChange={(e) => onUpdateSalahSettings({ asrJuristic: e.target.value as AsrJuristic })}
                    className="fm-input w-full px-3 py-2 text-xs"
                  >
                    <option value="Salafi">
                      {isBn ? 'সালাফি / আহলে হাদিস (১× ছায়া · আওয়াল ওয়াক্ত)' : 'Salafi / Ahle Hadith (1x Shadow · Early Sunnah)'}
                    </option>
                    <option value="Hanafi">
                      {isBn ? 'হানাফি (২× ছায়া · প্রচলিত)' : 'Hanafi (2x Shadow)'}
                    </option>
                    <option value="Shafi">
                      {isBn ? 'শাফেয়ী / জমহুর (১× ছায়া)' : 'Shafi / Jamhoor (1x Shadow)'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'পূর্ব-সতর্কতা (মিনিট)' : 'Pre-Reminder'}
                  </label>
                  <select
                    value={state.salahSettings.reminderMinutesBefore}
                    onChange={(e) =>
                      onUpdateSalahSettings({ reminderMinutesBefore: Number(e.target.value) })
                    }
                    className="fm-input w-full px-3 py-2 text-xs"
                  >
                    <option value={0}>{isBn ? 'ঠিক ওয়াক্তে' : 'At Adhan time'}</option>
                    <option value={5}>{isBn ? '৫ মিনিট আগে' : '5 min before'}</option>
                    <option value={10}>{isBn ? '১০ মিনিট আগে' : '10 min before'}</option>
                    <option value={15}>{isBn ? '১৫ মিনিট আগে' : '15 min before'}</option>
                  </select>
                </div>
              </div>

              {state.salahSettings.asrJuristic === 'Salafi' && (
                <div
                  className="p-3 rounded-xl border text-[11px] leading-relaxed"
                  style={{
                    background: 'var(--fm-accent-soft)',
                    borderColor: 'var(--fm-accent)',
                    color: 'var(--fm-text)',
                  }}
                >
                  {isBn
                    ? 'সালাফি / আহলে হাদিস মানহাজ সক্রিয়: আসর ১× ছায়ায় (আওয়াল ওয়াক্ত), যোহর ও মাগরিব সুন্নাহভিত্তিক প্রাথমিক ওয়াক্ত অনুযায়ী নির্ধারিত হয়েছে।'
                    : 'Salafi / Ahle Hadith Manhaj active: Asr follows the 1x shadow (early Sunnah) ruling, with prompt Zawal Dhuhr and sunset Maghrib timings.'}
                </div>
              )}

              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Bell className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                    <span>{isBn ? 'স্বয়ংক্রিয় আযান ও নোটিফিকেশন' : 'Auto Adhan & Alert'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSalahSettings({ adhanEnabled: !state.salahSettings.adhanEnabled })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
                    style={{
                      background: state.salahSettings.adhanEnabled ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                      borderColor: 'var(--fm-line)',
                      color: state.salahSettings.adhanEnabled ? 'var(--fm-green)' : 'var(--fm-muted)',
                    }}
                  >
                    {state.salahSettings.adhanEnabled ? (isBn ? 'চালু' : 'Enabled') : isBn ? 'বন্ধ' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <PauseCircle className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
                    <div>
                      <div>{isBn ? 'সালাত এলে ফোকাস অটো-পজ' : 'Auto Prayer Pause During Focus'}</div>
                      <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'আযানের সময় ফোকাস টাইমার নিজে থেকেই পজ হবে' : 'Automatically pauses active study session at Adhan time'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSalahSettings({ autoPrayerPause: !state.salahSettings.autoPrayerPause })
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer shrink-0"
                    style={{
                      background: state.salahSettings.autoPrayerPause ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                      borderColor: 'var(--fm-line)',
                      color: state.salahSettings.autoPrayerPause ? 'var(--fm-green)' : 'var(--fm-muted)',
                    }}
                  >
                    {state.salahSettings.autoPrayerPause ? (isBn ? 'চালু' : 'Enabled') : isBn ? 'বন্ধ' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: AUTHENTIC ADHKAR & DUAS */}
      {tab === 'adhkar' && (
        <section className="space-y-4">
          <div className="fm-card p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <HeartHandshake className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'দৈনিক মাসনূন যিকির ও দোয়া' : 'Authentic Daily Adhkar & Duas'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: isBn ? 'সব' : 'All' },
                  { id: 'morning', label: isBn ? 'সকাল' : 'Morning' },
                  { id: 'evening', label: isBn ? 'সন্ধ্যা' : 'Evening' },
                  { id: 'after-salah', label: isBn ? 'সালাত শেষে' : 'After Salah' },
                  { id: 'study', label: isBn ? 'জ্ঞান ও পড়া' : 'Study Duas' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAdhkarCategory(c.id)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    background: adhkarCategory === c.id ? 'var(--fm-accent)' : 'var(--fm-input)',
                    color: adhkarCategory === c.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                    borderColor: 'var(--fm-line)',
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleAdhkar.map((item) => {
              const done = doneAdhkarToday.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="fm-card p-5 space-y-3"
                  style={{ borderColor: done ? 'var(--fm-green)' : undefined }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                        {isBn ? item.titleBn : item.titleEn} · {item.repeatTarget}x
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                        {item.reference}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleAdhkarDone(todayKey, item.id)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      style={{ color: done ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{done ? (isBn ? 'পাঠ সম্পন্ন' : 'Completed') : (isBn ? 'সম্পন্ন' : 'Mark Done')}</span>
                    </button>
                  </div>
                  <div className="font-arabic text-xl leading-[1.9] text-right">{item.arabic}</div>
                  <p className="text-xs font-semibold leading-relaxed">{item.bangla}</p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {item.english}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: QURAN 30-JUZ, HIFZ REVISION, NAFL & RAMADAN */}
      {tab === 'quran' && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-6">
            {/* 30 Juz Completion Grid */}
            <div className="fm-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                  <BookOpen className="w-5 h-5" style={{ color: 'var(--fm-green)' }} />
                  <span>{isBn ? 'কুরআন খতম ও ৩০ পারা ট্র্যাকার' : 'Quran Completion (30 Juz)'}</span>
                </h2>
                <span className="font-mono-num text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                  {state.quranHifz.juzCompleted.length}/30 Juz
                </span>
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => {
                  const done = state.quranHifz.juzCompleted.includes(juz);
                  return (
                    <button
                      key={juz}
                      type="button"
                      onClick={() =>
                        onUpdateQuranHifz((prev) => ({
                          ...prev,
                          juzCompleted: done
                            ? prev.juzCompleted.filter((j) => j !== juz)
                            : [...prev.juzCompleted, juz].sort((a, b) => a - b),
                        }))
                      }
                      className="py-2 rounded-lg border font-mono-num text-xs font-bold cursor-pointer"
                      style={{
                        background: done ? 'var(--fm-green)' : 'var(--fm-input)',
                        color: done ? '#0b1322' : 'var(--fm-text)',
                        borderColor: done ? 'var(--fm-green)' : 'var(--fm-line)',
                      }}
                    >
                      {juz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ramadan 30-Day Ibadah Planner */}
            <div className="fm-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold flex items-center gap-2">
                  <MoonStar className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                  <span>{isBn ? 'রমজান ৩০ দিন সিয়াম ও তারাবিহ ট্র্যাকার' : 'Ramadan 30-Day Planner'}</span>
                </h2>
                <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                  {state.quranHifz.ramadanDaysDone.length}/30
                </span>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
                  const done = state.quranHifz.ramadanDaysDone.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        onUpdateQuranHifz((prev) => ({
                          ...prev,
                          ramadanDaysDone: done
                            ? prev.ramadanDaysDone.filter((d) => d !== day)
                            : [...prev.ramadanDaysDone, day].sort((a, b) => a - b),
                        }))
                      }
                      className="py-2 rounded-lg border font-mono-num text-xs font-bold cursor-pointer"
                      style={{
                        background: done ? 'var(--fm-gold)' : 'var(--fm-input)',
                        color: done ? '#0b1322' : 'var(--fm-text)',
                        borderColor: done ? 'var(--fm-gold)' : 'var(--fm-line)',
                      }}
                    >
                      R{day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-6">
            {/* Nafl & Tasbih Counter */}
            <div className="fm-card p-6 space-y-4">
              <h2 className="font-display text-base font-extrabold">
                {isBn ? 'আজকের নফল ইবাদত ও তাসবিহ' : "Today's Nafl & Dhikr Counter"}
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { key: 'tahajjud' as const, label: isBn ? 'তাহাজ্জুদ' : 'Tahajjud' },
                    { key: 'duha' as const, label: isBn ? 'চাশত (দুহা)' : 'Duha (Chasht)' },
                    { key: 'witr' as const, label: isBn ? 'বিতর সালাত' : 'Witr Prayer' },
                    { key: 'charity' as const, label: isBn ? 'সদকা / দান' : 'Daily Sadaqah' },
                  ]
                ).map((item) => {
                  const active = naflToday[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onUpdateQuranHifz((prev) => ({
                          ...prev,
                          naflToday: {
                            ...naflToday,
                            dateKey: todayKey,
                            [item.key]: !active,
                          },
                        }))
                      }
                      className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: active ? 'var(--fm-green)' : 'var(--fm-line)',
                        color: active ? 'var(--fm-green)' : 'var(--fm-text)',
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl border flex items-center justify-between" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div>
                  <div className="text-xs font-bold">{isBn ? 'ডিজিটাল তাসবিহ' : 'Digital Tasbih'}</div>
                  <div className="font-mono-num text-2xl font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                    {naflToday.dhikrCount}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateQuranHifz((prev) => ({
                        ...prev,
                        naflToday: { ...naflToday, dateKey: todayKey, dhikrCount: 0 },
                      }))
                    }
                    className="fm-btn-secondary px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'রিসেট' : 'Reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateQuranHifz((prev) => ({
                        ...prev,
                        naflToday: {
                          ...naflToday,
                          dateKey: todayKey,
                          dhikrCount: naflToday.dhikrCount + 1,
                        },
                      }))
                    }
                    className="fm-btn-primary px-5 py-2 text-xs font-extrabold cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>

            {/* Hifz Revision Log */}
            <div className="fm-card p-6 space-y-3">
              <h2 className="font-display text-base font-extrabold">
                {isBn ? 'হিফজ ও মুরাজআ (Revision) লগ' : 'Hifz Memorization & Revision'}
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!hifzSurah.trim()) return;
                  onUpdateQuranHifz((prev) => ({
                    ...prev,
                    hifzRevisions: [
                      {
                        id: `hifz-${Date.now()}`,
                        surah: hifzSurah.trim(),
                        ayahRange: hifzRange.trim() || 'Full Surah',
                        lastRevised: todayKey,
                      },
                      ...prev.hifzRevisions,
                    ],
                  }));
                  setHifzSurah('');
                  setHifzRange('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={hifzSurah}
                  onChange={(e) => setHifzSurah(e.target.value)}
                  placeholder={isBn ? 'সূরা নাম...' : 'Surah...'}
                  className="fm-input flex-1 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={hifzRange}
                  onChange={(e) => setHifzRange(e.target.value)}
                  placeholder={isBn ? 'আয়াত (১-২০)' : 'Ayahs'}
                  className="fm-input w-24 px-2.5 py-2 text-xs"
                />
                <button type="submit" className="fm-btn-primary px-3 py-2 text-xs cursor-pointer">
                  <Plus className="w-4 h-4" />
                </button>
              </form>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {state.quranHifz.hifzRevisions.map((h) => (
                  <div key={h.id} className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                    <div>
                      <div className="font-bold">{h.surah} ({h.ayahRange})</div>
                      <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                        Revised: {h.lastRevised}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuranHifz((prev) => ({
                            ...prev,
                            hifzRevisions: prev.hifzRevisions.map((item) =>
                              item.id === h.id ? { ...item, lastRevised: todayKey } : item
                            ),
                          }))
                        }
                        className="fm-btn-secondary px-2 py-1 text-[10px] font-bold cursor-pointer"
                        style={{ color: 'var(--fm-green)' }}
                      >
                        {isBn ? 'আজ পড়া' : 'Revised'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuranHifz((prev) => ({
                            ...prev,
                            hifzRevisions: prev.hifzRevisions.filter((item) => item.id !== h.id),
                          }))
                        }
                        className="p-1 cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: ALL 114 SURAHS — MISHARY ALAFASY AUDIO + BANGLADESHI BANGLA TRANSLATION */}
      {tab === 'audio' && (
        <section className="space-y-5">
          <div className="fm-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                  <MoonStar className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                  <span>
                    {isBn
                      ? 'আল-কুরআন (১১৪ সূরা) · মিশারি আল-আফাসি তিলাওয়াত ও বাংলা অনুবাদ'
                      : 'Holy Quran (114 Surahs) · Mishary Alafasy Audio & Bangla Translation'}
                  </span>
                </h2>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? `বাংলা অনুবাদ: ${BANGLA_QURAN_TRANSLATOR.nameBn} (বাংলাদেশ) · ১৬টি সূরা অফলাইনে এবং সব ১১৪টি সূরা অনলাইনে পড়া ও শোনা যাবে`
                    : `Bangla Translation: ${BANGLA_QURAN_TRANSLATOR.nameEn} · 16 Surahs bundled offline & all 114 Surahs online`}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'অডিও নোট: মিশারি রশিদ আল-আফাসির তিলাওয়াত পাবলিক কুরআন CDN (MP3Quran/EveryAyah) থেকে ব্যক্তিগত ও শিক্ষামূলক ব্যবহারের জন্য যুক্ত; বাণিজ্যিক (Commercial) অ্যাপের জন্য স্বত্বাধিকারীর অনুমতি প্রয়োজন।'
                    : 'Audio Source Note: Mishary Rashid Alafasy streams via public Quran CDNs (MP3Quran/EveryAyah) for personal & educational study — not blanket royalty-free for commercial monetization.'}
                </p>
              </div>
              {(isPlaying || seqPlaying) && (
                <button
                  type="button"
                  onClick={() => {
                    recitationPlayer.stop();
                    quranSequencePlayer.stop();
                  }}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                  style={{ color: 'var(--fm-red)' }}
                >
                  {isBn ? 'সব অডিও থামান' : 'Stop All Audio'}
                </button>
              )}
            </div>

            {/* Search & Separated Offline / Online / Revelation Filter */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
                <input
                  type="text"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder={isBn ? 'সূরা খুঁজুন (নাম বা নম্বর ১-১১৪)...' : 'Search Surah (name or number 1-114)...'}
                  className="fm-input w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                {(
                  [
                    { id: 'all', label: isBn ? 'সব (১১৪)' : 'All (114)' },
                    { id: 'offline', label: isBn ? 'অফলাইন (১৬)' : 'Offline (16)' },
                    { id: 'online', label: isBn ? 'অনলাইন (৯৮)' : 'Online (98)' },
                    { id: 'Meccan', label: isBn ? 'মাক্কী' : 'Meccan' },
                    { id: 'Medinan', label: isBn ? 'মাদানী' : 'Medinan' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSurahFilter(f.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                    style={{
                      background: surahFilter === f.id ? 'var(--fm-accent)' : 'transparent',
                      color: surahFilter === f.id ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Separated Offline (16) & Online (98) Surahs List */}
            <div className="xl:col-span-5 fm-card p-4 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? `${filteredSurahs.length}টি সূরা` : `${filteredSurahs.length} Surahs`}
                </span>
                <span className="text-[11px]" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? 'পড়তে ক্লিক · শুনতে ▶' : 'Click to read · ▶ to listen'}
                </span>
              </div>

              <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
                {offlineSurahs.length > 0 && (
                  <>
                    <div
                      className="px-2 py-1 rounded-lg text-[11px] font-extrabold flex items-center justify-between"
                      style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-green)' }}
                    >
                      <span>{isBn ? `অফলাইনে সংরক্ষিত সূরা (${offlineSurahs.length}টি)` : `Offline Bundled Surahs (${offlineSurahs.length})`}</span>
                      <span>{isBn ? 'ইন্টারনেট ছাড়াই পড়া যাবে' : 'Instant Offline'}</span>
                    </div>
                    {offlineSurahs.map((surah) => {
                      const label = `Alafasy + Bangla · ${surah.nameEn}`;
                      const activeAudio = isPlaying && playingLabel === label;
                      const activeReader = readerSurahNum === surah.surahNum;
                      return (
                        <div
                          key={surah.surahNum}
                          className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors"
                          style={{
                            background: activeReader ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                            borderColor: activeReader || activeAudio ? 'var(--fm-green)' : 'var(--fm-line)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setReaderSurahNum(surah.surahNum);
                              onSelectSurah(surah.surahNum);
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center font-mono-num text-xs font-bold shrink-0"
                              style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-green)' }}
                            >
                              {surah.surahNum}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold truncate">
                                {isBn ? `${surah.nameBn} (${surah.nameEn})` : `${surah.nameEn} · ${surah.nameBn}`}
                              </div>
                              <div className="text-[10px] flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
                                <span>
                                  {surah.versesCount} {isBn ? 'আয়াত' : 'ayahs'} ·{' '}
                                  {isBn ? (surah.revelation === 'Meccan' ? 'মাক্কী' : 'মাদানী') : surah.revelation}
                                </span>
                                <span style={{ color: 'var(--fm-green)' }}>· {isBn ? 'অফলাইন' : 'Offline'}</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-arabic text-base" style={{ color: 'var(--fm-gold)' }}>
                              {surah.arabicName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePlaySurahDual(surah.surahNum, surah.nameEn)}
                              title={activeAudio ? (isBn ? 'থামান' : 'Pause') : (isBn ? 'আরবি + বাংলা শুনুন' : 'Play Arabic + Bangla')}
                              className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                              style={{
                                background: activeAudio ? 'var(--fm-accent)' : 'var(--fm-surface-3)',
                                borderColor: 'var(--fm-line)',
                                color: activeAudio ? 'var(--fm-accent-text)' : 'var(--fm-cyan)',
                              }}
                            >
                              {activeAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {onlineOnlySurahs.length > 0 && (
                  <>
                    <div
                      className="px-2 py-1 mt-2 rounded-lg text-[11px] font-extrabold flex items-center justify-between"
                      style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-cyan)' }}
                    >
                      <span>{isBn ? `অনলাইন সূরা তালিকা (${onlineOnlySurahs.length}টি)` : `Online Surahs (${onlineOnlySurahs.length})`}</span>
                      <span>{isBn ? 'একবার খুললে ক্যাশ হবে' : 'Auto-cached on open'}</span>
                    </div>
                    {onlineOnlySurahs.map((surah) => {
                      const label = `Alafasy + Bangla · ${surah.nameEn}`;
                      const activeAudio = isPlaying && playingLabel === label;
                      const activeReader = readerSurahNum === surah.surahNum;
                      return (
                        <div
                          key={surah.surahNum}
                          className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors"
                          style={{
                            background: activeReader ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                            borderColor: activeReader || activeAudio ? 'var(--fm-accent)' : 'var(--fm-line)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setReaderSurahNum(surah.surahNum);
                              onSelectSurah(surah.surahNum);
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center font-mono-num text-xs font-bold shrink-0"
                              style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-accent)' }}
                            >
                              {surah.surahNum}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold truncate">
                                {isBn ? `${surah.nameBn} (${surah.nameEn})` : `${surah.nameEn} · ${surah.nameBn}`}
                              </div>
                              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                                {surah.versesCount} {isBn ? 'আয়াত' : 'ayahs'} ·{' '}
                                {isBn ? (surah.revelation === 'Meccan' ? 'মাক্কী' : 'মাদানী') : surah.revelation}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-arabic text-base" style={{ color: 'var(--fm-gold)' }}>
                              {surah.arabicName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePlaySurahDual(surah.surahNum, surah.nameEn)}
                              title={activeAudio ? (isBn ? 'থামান' : 'Pause') : (isBn ? 'আরবি + বাংলা শুনুন' : 'Play Arabic + Bangla')}
                              className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                              style={{
                                background: activeAudio ? 'var(--fm-accent)' : 'var(--fm-surface-3)',
                                borderColor: 'var(--fm-line)',
                                color: activeAudio ? 'var(--fm-accent-text)' : 'var(--fm-cyan)',
                              }}
                            >
                              {activeAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>

            {/* Right: Arabic + Bangladeshi Bangla Translation Reader & Sequential Reciter */}
            <div className="xl:col-span-7 fm-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-md" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
                      {activeReaderSurah.surahNum}/114
                    </span>
                    <h3 className="font-display text-lg font-extrabold">
                      {isBn
                        ? `সূরা ${activeReaderSurah.nameBn} (${activeReaderSurah.nameEn})`
                        : `Surah ${activeReaderSurah.nameEn} (${activeReaderSurah.nameBn})`}
                    </h3>
                  </div>
                  <div className="text-xs mt-1 flex flex-wrap items-center gap-2" style={{ color: 'var(--fm-muted)' }}>
                    <span>
                      {activeReaderSurah.versesCount} {isBn ? 'আয়াত' : 'verses'} ·{' '}
                      {isBn ? (activeReaderSurah.revelation === 'Meccan' ? 'মাক্কী' : 'মাদানী') : activeReaderSurah.revelation}
                    </span>
                    <span>·</span>
                    <span style={{ color: 'var(--fm-green)' }}>
                      {translatorId === 'bn.bengali'
                        ? isBn
                          ? `অনুবাদ: ${BANGLA_QURAN_TRANSLATOR.nameBn}`
                          : `Translation: ${BANGLA_QURAN_TRANSLATOR.nameEn}`
                        : isBn
                          ? `অনুবাদ: ${BANGLA_QURAN_TRANSLATOR.altNameBn}`
                          : `Translation: ${BANGLA_QURAN_TRANSLATOR.altNameEn}`}
                    </span>
                    {readerSourceNote === 'bundled' && (
                      <span className="text-[10px]" style={{ color: 'var(--fm-cyan)' }}>
                        ({isBn ? 'অফলাইন সংরক্ষিত' : 'Offline Ready'})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={translatorId}
                    onChange={(e) => setTranslatorId(e.target.value as 'bn.bengali' | 'bn.hoque')}
                    className="fm-input px-2.5 py-1.5 text-xs font-semibold"
                    aria-label="Bangla Translator"
                  >
                    <option value="bn.bengali">{BANGLA_QURAN_TRANSLATOR.nameBn}</option>
                    <option value="bn.hoque">{BANGLA_QURAN_TRANSLATOR.altNameBn}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handlePlaySurahDual(activeReaderSurah.surahNum, activeReaderSurah.nameEn)}
                    className="fm-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    title={BANGLA_AUDIO_SOURCE_INFO.credit}
                  >
                    {isPlaying && playingLabel === `Alafasy + Bangla · ${activeReaderSurah.nameEn}` ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{isBn ? 'বিরতি' : 'Pause'}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isBn ? BANGLA_AUDIO_SOURCE_INFO.dualTitleBn : BANGLA_AUDIO_SOURCE_INFO.dualTitleEn}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaySurahBangla(activeReaderSurah.surahNum, activeReaderSurah.nameEn)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--fm-gold)' }}
                    title={BANGLA_AUDIO_SOURCE_INFO.credit}
                  >
                    {isPlaying && playingLabel === `IOM Bangla · ${activeReaderSurah.nameEn}` ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{isBn ? 'বাংলা অডিও থামান' : 'Stop Bangla Audio'}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isBn ? BANGLA_AUDIO_SOURCE_INFO.titleBn : BANGLA_AUDIO_SOURCE_INFO.titleEn}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaySurahArabicOnly(activeReaderSurah.surahNum, activeReaderSurah.nameEn)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isPlaying && playingLabel === `Mishary Alafasy · ${activeReaderSurah.nameEn}` ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{isBn ? 'আরবি বিরতি' : 'Pause Arabic'}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isBn ? 'শুধু আরবি (আফাসি)' : 'Arabic Only'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Verse-by-Verse Sequential Arabic + Bangla Translation Playback Controls */}
              {!readerLoading && readerAyahs.length > 0 && (
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                  style={{ background: 'var(--fm-input)', borderColor: seqPlaying && seqSurahNum === activeReaderSurah.surahNum ? 'var(--fm-cyan)' : 'var(--fm-line)' }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={seqMode}
                      onChange={(e) => setSeqMode(e.target.value as QuranPlaybackMode)}
                      className="fm-input px-2.5 py-1.5 text-xs font-bold"
                      aria-label="Recitation mode"
                    >
                      <option value="arabic-bangla">
                        {isBn ? 'আয়াতভিত্তিক আরবি + বাংলা অনুবাদ' : 'Arabic + Bangla (Ayah by Ayah)'}
                      </option>
                      <option value="bangla-only">
                        {isBn ? 'আয়াতভিত্তিক শুধু বাংলা অনুবাদ' : 'Bangla Translation (Ayah by Ayah)'}
                      </option>
                      <option value="arabic-only">
                        {isBn ? 'আয়াতভিত্তিক শুধু আরবি (আফাসি)' : 'Arabic Only (Ayah by Ayah)'}
                      </option>
                    </select>

                    {seqPlaying && seqSurahNum === activeReaderSurah.surahNum && seqAyahNum && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-cyan)' }}>
                        {seqPhase === 'bangla'
                          ? isBn
                            ? `আয়াত ${seqAyahNum}: বাংলা অনুবাদ শোনানো হচ্ছে...`
                            : `Ayah ${seqAyahNum}: Playing Bangla...`
                          : isBn
                            ? `আয়াত ${seqAyahNum}: আরবি তিলাওয়াত চলছে...`
                            : `Ayah ${seqAyahNum}: Reciting Arabic...`}
                      </span>
                    )}
                  </div>

                  {seqPlaying && seqSurahNum === activeReaderSurah.surahNum ? (
                    <button
                      type="button"
                      onClick={() => quranSequencePlayer.stop()}
                      className="fm-btn-secondary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ color: 'var(--fm-red)' }}
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>{isBn ? 'পাঠ থামান' : 'Stop Recite'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartSequence(1)}
                      className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isBn ? 'আয়াতভিত্তিক শুনুন' : 'Play Ayah-by-Ayah'}</span>
                    </button>
                  )}
                </div>
              )}

              {seqMsg && (
                <div className="px-3 py-2 rounded-lg border text-[11px]" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>
                  {seqMsg}
                </div>
              )}

              {readerLoading && (
                <div className="py-12 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'সূরার আরবি ও বাংলা অনুবাদ লোড হচ্ছে...' : 'Loading Surah Arabic & Bangla translation...'}
                </div>
              )}

              {readerError && !readerLoading && (
                <div className="p-4 rounded-xl border text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>
                  {readerError}
                </div>
              )}

              {!readerLoading && readerAyahs.length > 0 && (
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {readerAyahs.map((ayah) => {
                    const ayahLabel = `Mishary Alafasy · ${activeReaderSurah.nameEn} ${activeReaderSurah.surahNum}:${ayah.num}`;
                    const playingSingleArabic = isPlaying && playingLabel === ayahLabel;
                    const activeInSeq =
                      seqPlaying && seqSurahNum === activeReaderSurah.surahNum && seqAyahNum === ayah.num;

                    return (
                      <div
                        id={`surah-ayah-${activeReaderSurah.surahNum}-${ayah.num}`}
                        key={ayah.num}
                        className="p-4 rounded-xl border space-y-2.5 transition-colors"
                        style={{
                          background: activeInSeq ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                          borderColor: activeInSeq || playingSingleArabic ? 'var(--fm-cyan)' : 'var(--fm-line)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-md"
                              style={{ background: 'var(--fm-surface-3)', color: 'var(--fm-cyan)' }}
                            >
                              {activeReaderSurah.surahNum}:{ayah.num}
                            </span>
                            {activeInSeq && (
                              <span className="text-[10px] font-extrabold" style={{ color: 'var(--fm-green)' }}>
                                {isBn ? 'আরবি তিলাওয়াত চলছে' : 'Reciting Arabic'}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartSequence(ayah.num, 'arabic-bangla')}
                              className="fm-btn-secondary px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              style={{ color: activeInSeq ? 'var(--fm-cyan)' : 'var(--fm-text)' }}
                            >
                              {activeInSeq ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                              <span>{isBn ? 'আরবি + বাংলা (এখান থেকে)' : 'Arabic + Bangla (From here)'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (activeInSeq && seqPhase === 'bangla') {
                                  quranSequencePlayer.stop();
                                } else {
                                  quranSequencePlayer.playSingleBangla(
                                    activeReaderSurah.surahNum,
                                    ayah.num,
                                    ayah.bangla,
                                    state.settings.soundVolume
                                  );
                                }
                              }}
                              className="fm-btn-secondary px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              style={{ color: activeInSeq && seqPhase === 'bangla' ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                            >
                              {activeInSeq && seqPhase === 'bangla' ? <Pause className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                              <span>{isBn ? 'বাংলা অনুবাদ' : 'Bangla Ayah'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (playingSingleArabic) {
                                  recitationPlayer.stop();
                                } else {
                                  quranSequencePlayer.stop();
                                  recitationPlayer.playUrl(
                                    getAlafasyAyahUrl(activeReaderSurah.surahNum, ayah.num),
                                    ayahLabel,
                                    state.settings.soundVolume,
                                    () => playChime('focusStart', state.settings, true)
                                  );
                                }
                              }}
                              className="fm-btn-secondary px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              style={{ color: playingSingleArabic ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}
                            >
                              {playingSingleArabic ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                              <span>{playingSingleArabic ? (isBn ? 'থামান' : 'Stop') : (isBn ? 'শুধু আরবি' : 'Arabic')}</span>
                            </button>
                          </div>
                        </div>

                        <div className="font-arabic text-2xl leading-[2.05] text-right" style={{ color: 'var(--fm-text)' }}>
                          {ayah.arabic}
                        </div>

                        <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--fm-gold)' }}>
                          {ayah.bangla}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
