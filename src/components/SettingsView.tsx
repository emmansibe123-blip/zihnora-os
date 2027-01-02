import React, { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Database,
  Download,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  MousePointer2,
  Palette,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  AcademicLevel,
  AcademicMode,
  AnimationIntensity,
  BackgroundEffectType,
  ChallengeCategory,
  ChallengeDifficulty,
  FocusModeType,
  FocusmateState,
  PerformanceMode,
  Settings,
  SkyPhase,
  ThemeId,
} from '../types';
import { detectHardwareProfile, resolvePerformanceTier } from '../utils/performance';
import {
  DARK_STUDY_DOODLE_URI,
  LIGHT_STUDY_DOODLE_URI,
  THEMES,
  type ThemeDefinition,
  resolveSalahSkyPhase,
  resolveThemeDefinition,
} from '../data/themes';
import {
  BACKGROUND_EFFECT_OPTIONS,
  SNOW_UPDATED_EVENT,
  clearPersistedSnow,
  readPersistedSnowPercent,
  readPersistedSnowStats,
} from './BackgroundEffects';
import { BATCH_CATALOG, getAllBatches, hashPasscode, matchBatchCode, setActiveAuthUserId } from '../utils/storage';
import { ZIHNORA_VERSION } from '../data/version';
import { playChime, requestNotificationPermission, showBrowserNotification } from '../utils/audio';
import { AboutZihnoraModal } from './AboutZihnoraModal';
import { ZihnoraLogo } from './ZihnoraLogo';
import { decryptBackupWithPassword, encryptBackupWithPassword } from '../utils/cryptoVault';
import {
  StateSnapshotMeta,
  deleteSnapshotFromIDB,
  listSnapshotsFromIDB,
  saveSnapshotToIDB,
} from '../utils/idb';

interface SettingsViewProps {
  state: FocusmateState;
  isAdmin?: boolean;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onResetAllData: () => void;
  onOpenAuthGateway: () => void;
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  const binary = atob(b64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  isAdmin: isAdminProp,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onOpenAuthGateway,
}) => {
  const s = state.settings;
  const isBn = s.language === 'bn';
  const isAdmin = isAdminProp ?? s.userRole === 'admin';

  const [passInput, setPassInput] = useState('');
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [batchCodeInput, setBatchCodeInput] = useState('');
  const [batchMsg, setBatchMsg] = useState<string | null>(null);
  const [syncInput, setSyncInput] = useState('');
  const [syncCopied, setSyncCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [vaultPassword, setVaultPassword] = useState('');
  const [pendingVaultFileText, setPendingVaultFileText] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<StateSnapshotMeta[]>([]);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [themeFilter, setThemeFilter] = useState<'all' | 'studio' | 'classic' | 'light' | 'dark'>('all');
  const [previewThemeId, setPreviewThemeId] = useState<ThemeId | null>(null);
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [snowDepthPct, setSnowDepthPct] = useState<number>(() => readPersistedSnowPercent());
  const [snowSurfaceCount, setSnowSurfaceCount] = useState<number>(() => readPersistedSnowStats().surfaces);
  const [snowFeedback, setSnowFeedback] = useState<string | null>(null);
  const [settingsCat, setSettingsCat] = useState<'all' | 'appearance' | 'focus' | 'privacy' | 'about'>('all');
  const [settingsSearch, setSettingsSearch] = useState('');
  const qLower = settingsSearch.trim().toLowerCase();
  const showSection = (cat: 'appearance' | 'focus' | 'privacy' | 'about', keywords: string) => {
    if (settingsCat !== 'all' && settingsCat !== cat) return false;
    if (!qLower) return true;
    return keywords.toLowerCase().includes(qLower);
  };

  const activeSky = resolveSalahSkyPhase(new Date(), state.salahSettings, s.skyPhaseOverride ?? 'auto');
  const activeTheme = resolveThemeDefinition(s.theme);
  const previewTheme = previewThemeId ? resolveThemeDefinition(previewThemeId) : activeTheme;
  const studioThemes = THEMES.filter((t) => t.category === 'studio');
  const classicThemes = THEMES.filter((t) => t.category === 'classic');
  const filteredThemes = THEMES.filter((theme) => {
    if (themeFilter === 'studio') return theme.category === 'studio';
    if (themeFilter === 'classic') return theme.category === 'classic';
    if (themeFilter === 'light') return theme.isLight;
    if (themeFilter === 'dark') return !theme.isLight;
    return true;
  });
  const bgAnimEnabled = s.bgAnimationEnabled !== false && s.animationsEnabled !== false;
  const bgEffect = s.bgAnimationEffect ?? 'auto';
  const resolvedEffectId = bgEffect === 'auto' ? activeTheme.defaultEffect : bgEffect;
  const bgIntensity: AnimationIntensity = s.bgAnimationIntensity ?? 'medium';
  const bgDensity = typeof s.bgParticleDensity === 'number' ? s.bgParticleDensity : 60;
  const bgSpeed = typeof s.bgAnimationSpeed === 'number' ? s.bgAnimationSpeed : 1;
  const snowFallActive = bgAnimEnabled && resolvedEffectId === 'snowfall';
  const snowAccumOn = s.snowAccumulationEnabled !== false;
  const snowCursorOn = s.snowCursorInteraction !== false;
  const snowThick: AnimationIntensity = s.snowThickness ?? 'medium';
  const snowInt: AnimationIntensity = s.snowIntensity ?? 'medium';
  const brandTitle = 'ZIHNORA';

  const handleApplyTheme = (theme: ThemeDefinition) => {
    onUpdateSettings({
      theme: theme.id as ThemeId,
      doodlePattern: Boolean(theme.hasDoodle),
      bgAnimationEffect: 'auto',
      bgAnimationEnabled: theme.defaultEffect !== 'none' ? true : s.bgAnimationEnabled,
    });
    setPreviewThemeId(null);
    setThemeFeedback(
      isBn
        ? `থিম প্রয়োগ ও সংরক্ষিত হয়েছে: ${theme.nameBn}`
        : `Theme applied & saved: ${theme.name}`
    );
    window.setTimeout(() => setThemeFeedback(null), 2600);
  };

  const handleClearSnow = () => {
    clearPersistedSnow();
    setSnowDepthPct(0);
    setSnowSurfaceCount(0);
    setSnowFeedback(isBn ? 'সব সারফেসের তুষার পরিষ্কার করা হয়েছে।' : 'All accumulated snow cleared.');
    window.setTimeout(() => setSnowFeedback(null), 2400);
  };

  React.useEffect(() => {
    const onSnowUpdate = (ev: Event) => {
      const custom = ev as CustomEvent<{ percent?: number; surfaces?: number }>;
      if (typeof custom.detail?.percent === 'number') {
        setSnowDepthPct(custom.detail.percent);
      } else {
        setSnowDepthPct(readPersistedSnowPercent());
      }
      if (typeof custom.detail?.surfaces === 'number') {
        setSnowSurfaceCount(custom.detail.surfaces);
      }
    };
    window.addEventListener(SNOW_UPDATED_EVENT, onSnowUpdate);
    return () => window.removeEventListener(SNOW_UPDATED_EVENT, onSnowUpdate);
  }, []);

  React.useEffect(() => {
    listSnapshotsFromIDB().then(setSnapshots);
  }, []);

  const handleSetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim().length < 4) {
      setLockMsg(isBn ? 'কমপক্ষে ৪ অক্ষরের পাসকোড দিন।' : 'Passcode must be at least 4 characters.');
      return;
    }
    const hash = await hashPasscode(passInput);
    onUpdateSettings({ onlyMeLockEnabled: true, passcodeHash: hash });
    setPassInput('');
    setLockMsg(isBn ? 'পার্সোনাল লক সক্রিয় হয়েছে!' : 'Only-Me Passcode Lock enabled!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = onImportBackup(text);
    setBackupMsg(
      ok
        ? isBn ? 'ব্যাকআপ ডেটা সফলভাবে ইমপোর্ট হয়েছে!' : 'Backup restored successfully!'
        : isBn ? 'অবৈধ JSON ব্যাকআপ ফাইল।' : 'Invalid JSON backup file.'
    );
  };

  const handleCopySyncCode = async () => {
    try {
      const code = encodeUtf8Base64(JSON.stringify(state));
      await navigator.clipboard.writeText(code);
      setSyncCopied(true);
      window.setTimeout(() => setSyncCopied(false), 2200);
    } catch {
      setBackupMsg(isBn ? 'ক্লিপবোর্ডে কপি করা যায়নি; JSON ফাইল ডাউনলোড করুন।' : 'Clipboard copy unavailable; use JSON file export.');
    }
  };

  const handleApplySyncCode = () => {
    try {
      if (!syncInput.trim()) return;
      const jsonText = decodeUtf8Base64(syncInput);
      const ok = onImportBackup(jsonText);
      if (ok) {
        setSyncInput('');
        setBackupMsg(isBn ? 'সিঙ্ক কোড থেকে ডেটা পুনরুদ্ধার সফল!' : 'Data restored from Sync Code!');
      } else {
        setBackupMsg(isBn ? 'সঠিক ZIHNORA সিঙ্ক কোড নয়।' : 'Invalid ZIHNORA Sync Code.');
      }
    } catch {
      setBackupMsg(isBn ? 'সিঙ্ক কোড পড়া যায়নি।' : 'Could not decode Sync Code.');
    }
  };

  const handleExportEncryptedVault = async () => {
    try {
      const encrypted = await encryptBackupWithPassword(JSON.stringify(state), vaultPassword);
      const blob = new Blob([encrypted], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zihnora-vault-${new Date().toLocaleDateString('en-CA')}.zihnora`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMsg(isBn ? 'AES-GCM এনক্রিপ্টেড ভল্ট ফাইল সেভ হয়েছে!' : 'Encrypted .zihnora vault exported!');
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Encryption failed');
    }
  };

  const handlePickEncryptedVault = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPendingVaultFileText(text);
    setBackupMsg(isBn ? 'ফাইল লোড হয়েছে — এবার ভল্ট পাসওয়ার্ড দিয়ে Decrypt চাপুন।' : 'Vault file loaded — enter password and click Decrypt.');
  };

  const handleDecryptVault = async () => {
    if (!pendingVaultFileText) return;
    try {
      const plainJson = await decryptBackupWithPassword(pendingVaultFileText, vaultPassword);
      const ok = onImportBackup(plainJson);
      if (ok) {
        setPendingVaultFileText(null);
        setVaultPassword('');
        setBackupMsg(isBn ? 'এনক্রিপ্টেড ভল্ট সফলভাবে পুনরুদ্ধার হয়েছে!' : 'Encrypted vault restored!');
      } else {
        setBackupMsg(isBn ? 'ভল্ট ডেটা পার্স করা যায়নি।' : 'Restored data invalid.');
      }
    } catch {
      setBackupMsg(isBn ? 'ভুল পাসওয়ার্ড বা ক্ষতিগ্রস্ত .zihnora ফাইল।' : 'Wrong password or corrupted .zihnora file.');
    }
  };

  const handleCreateSnapshot = async () => {
    const snap = await saveSnapshotToIDB(
      `Manual Snapshot (${state.history.length} sessions)`,
      state
    );
    if (snap) {
      const list = await listSnapshotsFromIDB();
      setSnapshots(list);
      setBackupMsg(isBn ? 'IndexedDB স্ন্যাপশট সংরক্ষিত হয়েছে!' : 'IndexedDB snapshot saved!');
    }
  };

  return (
    <div className="space-y-6">
      <section className="fm-hero fm-hero-atmosphere p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
            >
              <SettingsIcon className="w-5 h-5" />
            </span>
            <span>{isBn ? 'ZIHNORA সেটিংস ও কন্ট্রোল সেন্টার' : 'Settings & Control Center'}</span>
          </h1>
          <p className="text-xs sm:text-[13px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `থিম, অ্যানিমেশন, সাউন্ড, একাডেমিক স্তর, পাসকোড ও ব্যাকআপ · v${ZIHNORA_VERSION}`
              : `Themes, effects, audio, academic level, privacy & backups · v${ZIHNORA_VERSION}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveAuthUserId(null);
              onUpdateSettings({ userRole: 'user' });
              onOpenAuthGateway();
            }}
            className="fm-btn-primary px-4 py-2.5 text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>{isBn ? 'লগআউট / সাইন ইন' : 'Sign Out / Switch Account'}</span>
          </button>
        </div>
      </section>

      {/* Organized Category Navigation & Quick Search */}
      <div className="fm-card p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 md:pb-0">
          {(
            [
              { id: 'all' as const, en: 'All Settings', bn: 'সব সেটিংস' },
              { id: 'appearance' as const, en: 'Appearance & Effects', bn: 'থিম ও ইফেক্ট' },
              { id: 'focus' as const, en: 'Focus & Audio', bn: 'ফোকাস ও সাউন্ড' },
              { id: 'privacy' as const, en: 'Privacy & Data', bn: 'লক ও ডেটা' },
              { id: 'about' as const, en: 'About', bn: 'পরিচিতি' },
            ] as const
          ).map((tab) => {
            const active = settingsCat === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsCat(tab.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--fm-accent)' : 'transparent',
                  color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>

        <div className="relative md:w-64 shrink-0">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--fm-muted)' }}
          />
          <input
            type="text"
            value={settingsSearch}
            onChange={(e) => setSettingsSearch(e.target.value)}
            placeholder={isBn ? 'সেটিংস খুঁজুন...' : 'Search settings...'}
            className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
            aria-label={isBn ? 'সেটিংস খুঁজুন' : 'Search settings'}
          />
        </div>
      </div>

      {/* About & Project Creator Credits */}
      {showSection('about', 'about creator zihnora version story philosophy পরিচিতি ক্রিয়েটর') && (
      <section className="fm-card p-6 space-y-3">
        <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-accent)' }}>
          <Sparkles className="w-5 h-5" />
          <span>{isBn ? 'প্রজেক্ট পরিচিতি ও ক্রিয়েটর তথ্য' : 'About ZIHNORA & Creators'}</span>
        </h2>
        <div className="p-4 rounded-xl border space-y-2 text-xs leading-relaxed" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
          <p className="font-extrabold text-sm" style={{ color: 'var(--fm-text)' }}>ZIHNORA · v{ZIHNORA_VERSION}</p>
          <p>© 2026 ZIHNORA. All Rights Reserved.</p>
          <p className="font-semibold" style={{ color: 'var(--fm-cyan)' }}>
            Main Concept Builder & Project Creator: Ertisham Mottaki Mansibe (EM Mansibe)
          </p>
          <p>AI-Assisted Development: Google AI Studio</p>
          <p>Concept, Vision & Product Direction: Ertisham Mottaki Mansibe</p>
          <p className="italic pt-1" style={{ color: 'var(--fm-text)' }}>
            Designed with purpose. Built for focus, Salah and learning.
          </p>
          <button
            type="button"
            onClick={() => setAboutModalOpen(true)}
            className="fm-btn-primary w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer mt-3"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isBn ? 'সম্পূর্ণ প্রজেক্টের দর্শন ও ইতিহাস পড়ুন' : 'Read Full Project Philosophy & Story'}</span>
          </button>
        </div>
      </section>
      )}

      {/* Animated Brand Identity & Realistic Theme Studio */}
      {showSection('appearance', 'theme dark light midnight aurora cream doodle color accent animation snow sky salah performance accessibility motion contrast font থিম অ্যানিমেশন রঙ তুষার আকাশ') && (
      <section className="fm-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Palette className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'থিম ও অ্যানিমেটেড অ্যাপ আইডেন্টিটি স্টুডিও' : 'Theme & Animated App Identity Studio'}</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? `থিম স্টুডিও (৭টি প্রিমিয়াম থিম + ৬টি জনপ্রিয় ক্লাসিক থিম) ও লাইভ ব্যাকগ্রাউন্ড ইফেক্ট`
                : `Theme Studio (7 Signature Themes + 6 Curated Classics) with Live Background Effects`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({
                  theme: 'midnight-blue',
                  customAccentHex: null,
                  doodlePattern: false,
                  bgAnimationEnabled: true,
                  bgAnimationEffect: 'auto',
                  bgAnimationIntensity: 'medium',
                  bgParticleDensity: 60,
                  bgAnimationSpeed: 1,
                });
                setPreviewThemeId(null);
                setThemeFeedback(
                  isBn
                    ? 'ডিফল্ট থিমে ফিরে এসেছে: মিডনাইট প্রিমিয়াম'
                    : 'Reset to default theme: Midnight Premium'
                );
                window.setTimeout(() => setThemeFeedback(null), 2600);
              }}
              className="fm-btn-secondary px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title={isBn ? 'ডিফল্ট মিডনাইট প্রিমিয়াম থিমে ফিরুন' : 'Reset to Midnight Premium default'}
            >
              <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'ডিফল্ট থিম' : 'Reset Default'}</span>
            </button>
            <div
              className="px-3 py-1.5 rounded-xl border inline-flex items-center gap-2.5 whitespace-nowrap"
              style={{
                background: 'var(--fm-input)',
                borderColor: 'var(--fm-line)',
              }}
            >
              <Sparkles
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: s.doodlePattern !== false ? 'var(--fm-accent)' : 'var(--fm-muted)' }}
              />
              <span className="text-xs font-bold">
                {isBn ? 'স্টাডি ডুডল' : 'Study Doodle'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={s.doodlePattern !== false}
                onClick={() => onUpdateSettings({ doodlePattern: !(s.doodlePattern !== false) })}
                className="fm-switch"
                style={{
                  background: s.doodlePattern !== false ? 'var(--fm-accent)' : 'var(--fm-surface-3)',
                }}
              >
                <span className="fm-switch-thumb" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ language: isBn ? 'en' : 'bn' })}
              className="fm-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'Switch to English' : 'বাংলা ভাষা চালু করুন'}
            </button>
          </div>
        </div>

        {isAdmin && (
          <div className="p-4 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
              <span>{isBn ? 'ক্রিয়েটর কন্ট্রোল: ডুডল অপাসিটি (স্পষ্টতা)' : 'Creator Control: Study Doodle Opacity'}</span>
              <span className="font-mono-num">{Math.round((s.doodleOpacity ?? 0.22) * 100)}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={1}
              value={Math.round((s.doodleOpacity ?? 0.22) * 100)}
              onChange={(e) => onUpdateSettings({ doodleOpacity: Number(e.target.value) / 100 })}
              className="w-full accent-[var(--fm-accent)] cursor-pointer"
            />
            <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'এই কন্ট্রোল শুধুমাত্র ক্রিয়েটর/অ্যাডমিন দেখতে পাবেন এবং ব্যাকগ্রাউন্ড ডুডলের স্পষ্টতা (স্পষ্ট বা হালকা) নিখুঁতভাবে সেট করতে পারবেন।' : 'Creator-only setting to fine-tune study doodle pattern opacity across the app.'}
            </div>
          </div>
        )}

        {/* Live Animated Logo Showcase + Interactive Mini-Workspace Preview */}
        <div
          className="rounded-2xl border p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
          style={{
            background: 'var(--fm-hero-bg)',
            borderColor: 'var(--fm-line)',
          }}
        >
          {/* Left: Animated ZIHNORA Logo & Brand Identity */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-center sm:items-start lg:items-center text-center sm:text-left lg:text-center gap-4">
            <motion.div
              whileHover={s.reducedMotion ? undefined : { scale: 1.04 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="relative p-3 rounded-2xl border"
              style={{
                background: 'var(--fm-surface)',
                borderColor: 'var(--fm-line)',
                boxShadow: 'var(--fm-shadow)',
              }}
            >
              <ZihnoraLogo
                size={68}
                animated={s.animationsEnabled !== false}
                showHalo={s.animationsEnabled !== false}
              />
            </motion.div>

            <div className="space-y-1.5 min-w-0">
              <div className="font-display text-xl font-extrabold tracking-tight truncate">
                {brandTitle}
              </div>
              <div className="text-xs font-semibold flex flex-wrap items-center justify-center sm:justify-start lg:justify-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                <span>{isBn ? activeTheme.nameBn : activeTheme.name}</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? activeTheme.materialTagBn : activeTheme.materialTag}
                </span>
              </div>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {activeSky.emoji}{' '}
                {isBn
                  ? `সক্রিয় ওয়াক্তের আলো: ${activeSky.labelBn}`
                  : `Sky Atmosphere: ${activeSky.labelEn}`}
              </div>
            </div>
          </div>

          {/* Right: Live Mini-App Cockpit Preview reflecting hovered/selected theme, accent & sky */}
          <div className="lg:col-span-7 space-y-2.5">
            {(() => {
              const pv = previewTheme.vars;
              const isPreviewingOther = previewTheme.id !== activeTheme.id;
              return (
                <>
                  <div
                    className="rounded-xl border overflow-hidden transition-all"
                    style={{
                      backgroundColor: pv['--fm-bg'],
                      backgroundImage: previewTheme.hasDoodle
                        ? previewTheme.isLight
                          ? LIGHT_STUDY_DOODLE_URI
                          : DARK_STUDY_DOODLE_URI
                        : `radial-gradient(ellipse at 70% 0%, ${pv['--fm-bg-glow-1']}, transparent 55%)`,
                      backgroundSize: previewTheme.hasDoodle ? '100px 100px' : '100% 100%',
                      borderColor: pv['--fm-line'],
                      boxShadow: pv['--fm-shadow'],
                    }}
                  >
                    {/* Window Top Bar */}
                    <div
                      className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
                      style={{
                        background: pv['--fm-sidebar'],
                        borderColor: pv['--fm-line'],
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ZihnoraLogo size={20} animated={s.animationsEnabled !== false} />
                        <span className="font-display text-[11px] font-bold truncate" style={{ color: pv['--fm-text'] }}>
                          {brandTitle} · {isBn ? previewTheme.nameBn : previewTheme.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold flex items-center gap-1" style={{ color: pv['--fm-muted'] }}>
                        {previewTheme.isLight ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                        <span>{isPreviewingOther ? (isBn ? 'প্রিভিউ' : 'Preview') : (isBn ? 'সক্রিয়' : 'Active')}</span>
                      </span>
                    </div>

                    {/* Mini Sidebar + Cockpit Content */}
                    <div className="grid grid-cols-12 min-h-[146px]">
                      <div
                        className="col-span-4 border-r p-2.5 space-y-1.5"
                        style={{
                          background: pv['--fm-sidebar'],
                          borderColor: pv['--fm-line'],
                        }}
                      >
                        {[
                          isBn ? 'ওভারভিউ' : 'Overview',
                          isBn ? 'ফোকাস টাইমার' : 'Focus Room',
                          isBn ? 'সালাত ও কুরআন' : 'Salah Hub',
                        ].map((item, idx) => (
                          <div
                            key={item}
                            className="px-2 py-1.5 rounded-lg text-[10px] font-bold truncate"
                            style={{
                              background: idx === 0 ? pv['--fm-accent-soft'] : 'transparent',
                              color: idx === 0 ? pv['--fm-accent'] : pv['--fm-muted'],
                              border: idx === 0 ? `1px solid ${pv['--fm-line']}` : '1px solid transparent',
                            }}
                          >
                            {item}
                          </div>
                        ))}
                      </div>

                      <div className="col-span-8 p-3 space-y-2.5">
                        <div
                          className="rounded-lg border p-2.5 flex items-center justify-between gap-2"
                          style={{
                            background: pv['--fm-surface'],
                            borderColor: pv['--fm-line'],
                          }}
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-semibold" style={{ color: pv['--fm-muted'] }}>
                              {isBn ? 'আজকের লক্ষ্য' : 'Daily Focus Goal'}
                            </div>
                            <div className="font-mono-num text-sm font-extrabold tabular-nums" style={{ color: pv['--fm-text'] }}>
                              {s.defaultFocusMinutes}m · {Math.round(s.dailyTarget / 60 * 10) / 10}h
                            </div>
                          </div>
                          <div
                            className="px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold shrink-0 whitespace-nowrap"
                            style={{
                              background: pv['--fm-accent'],
                              color: pv['--fm-accent-text'],
                            }}
                          >
                            {isBn ? 'ফোকাস শুরু' : 'Start Focus'}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div
                            className="rounded-lg border px-2.5 py-2"
                            style={{ background: pv['--fm-surface-2'], borderColor: pv['--fm-line'] }}
                          >
                            <div className="text-[9px] font-semibold" style={{ color: pv['--fm-muted'] }}>
                              {isBn ? 'সালাত স্ট্রিক' : 'Salah Streak'}
                            </div>
                            <div className="font-mono-num text-xs font-extrabold tabular-nums" style={{ color: pv['--fm-green'] }}>
                              5 / 5
                            </div>
                          </div>
                          <div
                            className="rounded-lg border px-2.5 py-2"
                            style={{ background: pv['--fm-surface-2'], borderColor: pv['--fm-line'] }}
                          >
                            <div className="text-[9px] font-semibold" style={{ color: pv['--fm-muted'] }}>
                              {isBn ? 'ম্যাটেরিয়াল' : 'Surface'}
                            </div>
                            <div className="text-xs font-bold truncate" style={{ color: pv['--fm-cyan'] }}>
                              {isBn ? previewTheme.materialTagBn : previewTheme.materialTag}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2" style={{ color: 'var(--fm-muted)' }}>
                      <span>
                        {isBn ? 'সক্রিয়:' : 'Active:'}{' '}
                        <strong style={{ color: 'var(--fm-text)' }}>{isBn ? activeTheme.nameBn : activeTheme.name}</strong>
                      </span>
                      {s.customAccentHex && (
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ customAccentHex: null })}
                          className="px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer"
                          style={{ borderColor: 'var(--fm-accent)', color: 'var(--fm-accent)', background: 'var(--fm-accent-soft)' }}
                        >
                          {isBn ? 'কাস্টম রঙ রিসেট' : 'Reset Custom Accent'}
                        </button>
                      )}
                    </div>
                    {isPreviewingOther && (
                      <button
                        type="button"
                        onClick={() => handleApplyTheme(previewTheme)}
                        className="fm-btn-primary px-3 py-1 text-[11px] font-extrabold cursor-pointer"
                      >
                        {isBn ? `${previewTheme.nameBn} প্রয়োগ করুন` : `Apply ${previewTheme.name}`}
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
          >
            {(
              [
                { id: 'all' as const, labelBn: `সব (${THEMES.length})`, labelEn: `All (${THEMES.length})` },
                { id: 'studio' as const, labelBn: 'থিম স্টুডিও (৭)', labelEn: 'Theme Studio (7)' },
                { id: 'classic' as const, labelBn: 'জনপ্রিয় ক্লাসিক (৬)', labelEn: 'Curated Classics (6)' },
                { id: 'dark' as const, labelBn: 'ডার্ক', labelEn: 'Dark' },
                { id: 'light' as const, labelBn: 'লাইট', labelEn: 'Light' },
              ]
            ).map((tab) => {
              const active = themeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setThemeFilter(tab.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    background: active ? 'var(--fm-accent)' : 'transparent',
                    color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                  }}
                >
                  {isBn ? tab.labelBn : tab.labelEn}
                </button>
              );
            })}
          </div>
          <div className="text-[11px] font-medium flex items-center gap-1.5" style={{ color: themeFeedback ? 'var(--fm-green)' : 'var(--fm-muted)' }}>
            {themeFeedback ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{themeFeedback}</span>
              </>
            ) : (
              <>
                <Monitor className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'ক্লিক করলেই সাথে সাথে থিম বদলাবে ও সেভ হবে' : 'Instant apply & auto-save on click'}</span>
              </>
            )}
          </div>
        </div>

        {/* Realistic UI Preview Theme Grid (Separated Studio 7 + Classic 6 sections when viewing All) */}
        {(() => {
          const renderThemeCard = (theme: ThemeDefinition) => {
            const active = activeTheme.id === theme.id;
            const tv = theme.vars;
            return (
              <div
                key={theme.id}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setPreviewThemeId(theme.id as ThemeId)}
                onMouseLeave={() => setPreviewThemeId(null)}
                onFocus={() => setPreviewThemeId(theme.id as ThemeId)}
                onClick={() => handleApplyTheme(theme)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleApplyTheme(theme);
                  }
                }}
                className="group rounded-2xl border p-3 text-left cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.985] flex flex-col justify-between gap-2.5"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  boxShadow: active ? '0 0 0 1px var(--fm-accent)' : undefined,
                }}
              >
                <div>
                  {/* Miniature UI Frame rendered with the theme's authentic palette */}
                  <div
                    className="rounded-xl border overflow-hidden mb-3"
                    style={{
                      backgroundColor: tv['--fm-bg'],
                      backgroundImage: theme.hasDoodle
                        ? theme.isLight
                          ? LIGHT_STUDY_DOODLE_URI
                          : DARK_STUDY_DOODLE_URI
                        : undefined,
                      backgroundSize: '84px 84px',
                      borderColor: tv['--fm-line'],
                    }}
                  >
                    <div
                      className="h-5 px-2.5 flex items-center justify-between border-b"
                      style={{ background: tv['--fm-sidebar'], borderColor: tv['--fm-line'] }}
                    >
                      <div className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: tv['--fm-accent'] }} />
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: tv['--fm-cyan'] }} />
                      </div>
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider"
                        style={{ color: tv['--fm-muted'] }}
                      >
                        {isBn ? theme.materialTagBn : theme.materialTag}
                      </span>
                    </div>

                    <div className="p-2.5 grid grid-cols-12 gap-2">
                      <div
                        className="col-span-4 rounded-lg p-1.5 space-y-1 border"
                        style={{ background: tv['--fm-sidebar'], borderColor: tv['--fm-line'] }}
                      >
                        <div className="h-1.5 w-full rounded" style={{ background: tv['--fm-accent'] }} />
                        <div className="h-1.5 w-3/4 rounded opacity-40" style={{ background: tv['--fm-muted'] }} />
                        <div className="h-1.5 w-2/3 rounded opacity-30" style={{ background: tv['--fm-muted'] }} />
                      </div>
                      <div
                        className="col-span-8 rounded-lg p-2 border flex flex-col justify-between gap-2"
                        style={{ background: tv['--fm-hero-bg'], borderColor: tv['--fm-line'] }}
                      >
                        <div className="space-y-1">
                          <div className="h-2 w-2/3 rounded" style={{ background: tv['--fm-text'] }} />
                          <div className="h-1.5 w-1/2 rounded opacity-55" style={{ background: tv['--fm-muted'] }} />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {theme.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="w-2.5 h-2.5 rounded-full border"
                                style={{ background: hex, borderColor: tv['--fm-line'] }}
                              />
                            ))}
                          </div>
                          <span
                            className="h-3.5 px-2 rounded text-[8px] font-extrabold inline-flex items-center"
                            style={{ background: tv['--fm-accent'], color: tv['--fm-accent-text'] }}
                          >
                            ZIHNORA
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Theme Title & Metadata */}
                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <div className="font-display text-sm font-extrabold flex items-center gap-1.5 truncate">
                        <span className="truncate">{isBn ? theme.nameBn : theme.name}</span>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0"
                          style={{
                            borderColor: 'var(--fm-line)',
                            background: 'var(--fm-surface)',
                            color: theme.category === 'studio' ? 'var(--fm-accent)' : 'var(--fm-cyan)',
                          }}
                        >
                          {theme.category === 'studio'
                            ? isBn ? 'স্টুডিও' : 'Studio'
                            : isBn ? 'ক্লাসিক' : 'Classic'}
                        </span>
                      </div>
                      <p className="text-[11px] mt-1 line-clamp-2 leading-snug" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? theme.descriptionBn : theme.description}
                      </p>
                    </div>
                    <div
                      className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                      }}
                    >
                      {active ? <Check className="w-3.5 h-3.5" /> : theme.isLight ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                    </div>
                  </div>
                </div>

                {/* Explicit Apply / Active Action Row */}
                <div
                  className="pt-2 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <span className="text-[10px] font-semibold truncate" style={{ color: 'var(--fm-muted)' }}>
                    {theme.isLight ? (isBn ? 'লাইট থিম' : 'Light') : (isBn ? 'ডার্ক থিম' : 'Dark')}
                    {theme.defaultEffect !== 'none'
                      ? ` · ${BACKGROUND_EFFECT_OPTIONS.find((o) => o.id === theme.defaultEffect)?.[isBn ? 'labelBn' : 'labelEn'] ?? theme.defaultEffect}`
                      : ''}
                  </span>
                  <span
                    className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 transition-colors"
                    style={{
                      background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                      color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                      border: `1px solid ${active ? 'var(--fm-accent)' : 'var(--fm-line)'}`,
                    }}
                  >
                    {active ? (isBn ? 'সক্রিয়' : 'Active') : (isBn ? 'প্রয়োগ করুন' : 'Apply Theme')}
                  </span>
                </div>
              </div>
            );
          };

          if (themeFilter === 'all') {
            return (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-accent)' }}>
                      <Sparkles className="w-4 h-4" />
                      <span>{isBn ? `স্টুডিও থিমসমূহ (${studioThemes.length})` : `Studio Themes (${studioThemes.length})`}</span>
                    </h3>
                    <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'অ্যাটমোস্ফেরিক অ্যানিমেশনসহ ৭টি সিগনেচার থিম' : '7 signature themes with matched ambient effects'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {studioThemes.map(renderThemeCard)}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-cyan)' }}>
                      <Palette className="w-4 h-4" />
                      <span>{isBn ? `ক্লাসিক থিমসমূহ (${classicThemes.length})` : `Classic Themes (${classicThemes.length})`}</span>
                    </h3>
                    <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'প্রতিদিনের পড়াশোনার জন্য ৬টি স্বতন্ত্র ক্লাসিক প্যালেট' : '6 distinct everyday color identities'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {classicThemes.map(renderThemeCard)}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredThemes.map(renderThemeCard)}
            </div>
          );
        })()}

        {/* Background Animations & Atmospheric Effects Controls */}
        <div
          className="p-4 sm:p-5 rounded-2xl border space-y-4"
          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-display font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-accent)' }}>
                <Sparkles className="w-4 h-4" />
                <span>{isBn ? 'ব্যাকগ্রাউন্ড অ্যানিমেশন ও ইফেক্ট কন্ট্রোল' : 'Background Animations & Effects'}</span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? `সক্রিয় ইফেক্ট: ${BACKGROUND_EFFECT_OPTIONS.find((o) => o.id === resolvedEffectId)?.labelBn ?? resolvedEffectId} · সারফেস: ${snowSurfaceCount} · গড় তুষার: ${snowDepthPct}% · ট্যাব লুকালে পজ হয়`
                  : `Active Effect: ${BACKGROUND_EFFECT_OPTIONS.find((o) => o.id === resolvedEffectId)?.labelEn ?? resolvedEffectId} · Surfaces: ${snowSurfaceCount} · Snow: ${snowDepthPct}% · Auto-pauses when hidden`}
              </p>
              {snowFeedback && (
                <p className="text-[11px] font-bold mt-1 flex items-center gap-1" style={{ color: 'var(--fm-green)' }}>
                  <Check className="w-3.5 h-3.5" />
                  <span>{snowFeedback}</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClearSnow}
                className="fm-btn-secondary px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0 transition-colors"
                title={isBn ? 'সব কার্ডে জমে থাকা তুষার পরিষ্কার করুন' : 'Clear all accumulated snow'}
              >
                <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                <span>
                  {isBn ? 'সব তুষার পরিষ্কার' : 'Clear All Snow'}
                  {snowDepthPct > 0 ? ` (${snowDepthPct}%)` : ''}
                </span>
              </button>
              <div className="inline-flex items-center gap-2.5 pl-3 pr-1.5 py-1 rounded-xl border" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'অ্যানিমেশন' : 'Animations'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bgAnimEnabled}
                  aria-label={isBn ? 'অ্যানিমেশন চালু বা বন্ধ' : 'Toggle background animations'}
                  onClick={() =>
                    onUpdateSettings({
                      bgAnimationEnabled: !bgAnimEnabled,
                      animationsEnabled: !bgAnimEnabled ? true : s.animationsEnabled,
                    })
                  }
                  className="fm-switch"
                  data-on={bgAnimEnabled ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
            </div>
          </div>

          {/* Dedicated Interactive Snow Accumulation & Cursor Physics Controls */}
          <div
            className="p-3.5 rounded-xl border space-y-3"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                <Snowflake className="w-4 h-4" />
                <span>{isBn ? 'ইন্টারঅ্যাকটিভ তুষার ও কার্সার ফিজিক্স কন্ট্রোল' : 'Interactive Surface Snow & Cursor Controls'}</span>
              </div>
              <span className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কার্ডের উপরে হালকা তুষার জমে এবং কার্সার নাড়ালে সরে যায়' : 'Settles softly on card top edges; reacts to cursor & touch'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div
                className="px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2"
                style={{ background: 'var(--fm-input)', borderColor: snowFallActive ? 'var(--fm-accent)' : 'var(--fm-line)' }}
              >
                <span>{isBn ? 'তুষারপাত' : 'Snowfall'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={snowFallActive}
                  aria-label={isBn ? 'তুষারপাত' : 'Snowfall'}
                  onClick={() =>
                    onUpdateSettings({
                      bgAnimationEnabled: true,
                      animationsEnabled: true,
                      bgAnimationEffect: snowFallActive ? 'none' : 'snowfall',
                    })
                  }
                  className="fm-switch"
                  data-on={snowFallActive ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>

              <div
                className="px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2"
                style={{ background: 'var(--fm-input)', borderColor: snowAccumOn ? 'var(--fm-accent)' : 'var(--fm-line)' }}
              >
                <span>{isBn ? 'তুষার জমা' : 'Accumulation'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={snowAccumOn}
                  aria-label={isBn ? 'তুষার জমা' : 'Accumulation'}
                  onClick={() => onUpdateSettings({ snowAccumulationEnabled: !snowAccumOn })}
                  className="fm-switch"
                  data-on={snowAccumOn ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>

              <div
                className="px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2"
                style={{ background: 'var(--fm-input)', borderColor: snowCursorOn ? 'var(--fm-accent)' : 'var(--fm-line)' }}
              >
                <span>{isBn ? 'কার্সার ইফেক্ট' : 'Cursor Interaction'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={snowCursorOn}
                  aria-label={isBn ? 'কার্সার ইফেক্ট' : 'Cursor Interaction'}
                  onClick={() => onUpdateSettings({ snowCursorInteraction: !snowCursorOn })}
                  className="fm-switch"
                  data-on={snowCursorOn ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'তুষারের পুরুত্ব (Thickness)' : 'Accumulation Thickness'}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['low', 'medium', 'high'] as const).map((level) => {
                    const active = snowThick === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onUpdateSettings({ snowThickness: level })}
                        className="py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                        style={{
                          background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                          borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                          color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                        }}
                      >
                        {level === 'low' ? (isBn ? 'কম' : 'Low') : level === 'high' ? (isBn ? 'বেশি' : 'High') : (isBn ? 'মাঝারি' : 'Medium')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'তুষারপাতের তীব্রতা (Intensity)' : 'Snowfall Intensity'}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['low', 'medium', 'high'] as const).map((level) => {
                    const active = snowInt === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onUpdateSettings({ snowIntensity: level })}
                        className="py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                        style={{
                          background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                          borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                          color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                        }}
                      >
                        {level === 'low' ? (isBn ? 'কম' : 'Low') : level === 'high' ? (isBn ? 'বেশি' : 'High') : (isBn ? 'মাঝারি' : 'Medium')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {BACKGROUND_EFFECT_OPTIONS.map((opt) => {
              const selected = bgEffect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      bgAnimationEffect: opt.id as BackgroundEffectType,
                      bgAnimationEnabled: opt.id === 'none' ? false : true,
                    })
                  }
                  className="p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                  style={{
                    background: selected ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                    borderColor: selected ? 'var(--fm-accent)' : 'var(--fm-line)',
                    color: selected ? 'var(--fm-accent)' : 'var(--fm-text)',
                  }}
                >
                  <div className="text-xs font-bold truncate">{isBn ? opt.labelBn : opt.labelEn}</div>
                  <div className="text-[10px] mt-0.5 line-clamp-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? opt.descBn : opt.descEn}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'তীব্রতা (Intensity)' : 'Animation Intensity'}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['low', 'medium', 'high'] as const).map((level) => {
                  const active = bgIntensity === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onUpdateSettings({ bgAnimationIntensity: level })}
                      className="py-1.5 rounded-lg border text-[11px] font-bold capitalize cursor-pointer"
                      style={{
                        background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                      }}
                    >
                      {level === 'low' ? (isBn ? 'কম' : 'Low') : level === 'high' ? (isBn ? 'বেশি' : 'High') : (isBn ? 'মাঝারি' : 'Medium')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span style={{ color: 'var(--fm-muted)' }}>{isBn ? 'পার্টিকেল ঘনত্ব' : 'Particle Density'}</span>
                <span className="font-mono-num" style={{ color: 'var(--fm-accent)' }}>{bgDensity}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={bgDensity}
                onChange={(e) => onUpdateSettings({ bgParticleDensity: Number(e.target.value) })}
                className="w-full accent-[var(--fm-accent)] cursor-pointer"
              />
            </div>

            <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span style={{ color: 'var(--fm-muted)' }}>{isBn ? 'গতি (Speed)' : 'Animation Speed'}</span>
                <span className="font-mono-num" style={{ color: 'var(--fm-cyan)' }}>{bgSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={bgSpeed}
                onChange={(e) => onUpdateSettings({ bgAnimationSpeed: Number(e.target.value) })}
                className="w-full accent-[var(--fm-accent)] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Automatic Salah-Time Dynamic Sky Gradients */}
        <div
          className="p-4 rounded-xl border space-y-3"
          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                <span>{activeSky.emoji}</span>
                <span>
                  {isBn
                    ? 'সালাত-ভিত্তিক স্বয়ংক্রিয় আকাশ ও লাইটিং অটোমেশন'
                    : 'Automatic Salah-Time Dynamic Sky Atmosphere'}
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? `বর্তমান ওয়াক্তের আলো: ${activeSky.labelBn} (ফজর, যোহর, আসর, মাগরিব ও ইশার সাথে স্বয়ংক্রিয়ভাবে বদলায়)`
                  : `Active Sky Glow: ${activeSky.labelEn} (auto-shifts across Fajr, Dhuhr, Asr, Maghrib & Isha)`}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(s.autoSalahSky)}
              aria-label={isBn ? 'সালাত-ভিত্তিক আকাশের আলো' : 'Automatic Salah-Time Dynamic Sky'}
              onClick={() => onUpdateSettings({ autoSalahSky: !s.autoSalahSky })}
              className="fm-switch"
              data-on={s.autoSalahSky ? 'true' : 'false'}
            >
              <span className="fm-switch-thumb" />
            </button>
          </div>

          {s.autoSalahSky && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'আলো প্রিভিউ / মোড:' : 'Sky Mode:'}
              </span>
              {(
                [
                  { id: 'auto' as SkyPhase, label: isBn ? 'অটো (লাইভ সালাত)' : 'Auto (Live Salah)' },
                  { id: 'fajr' as SkyPhase, label: isBn ? '🌌 ফজর' : '🌌 Fajr' },
                  { id: 'dhuhr' as SkyPhase, label: isBn ? '☀️ যোহর' : '☀️ Dhuhr' },
                  { id: 'asr' as SkyPhase, label: isBn ? '🌤️ আসর' : '🌤️ Asr' },
                  { id: 'maghrib' as SkyPhase, label: isBn ? '🌇 মাগরিব' : '🌇 Maghrib' },
                  { id: 'isha' as SkyPhase, label: isBn ? '🌙 ইশা' : '🌙 Isha' },
                ]
              ).map((item) => {
                const active = (s.skyPhaseOverride ?? 'auto') === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateSettings({ skyPhaseOverride: item.id })}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                      borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                      color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Accent Color & Accessibility */}
        <div className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-4" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="space-y-2.5">
            <div className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'থিম অ্যাকসেন্ট কালার (Custom Accent)' : 'Custom Accent Color'}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কাস্টম অ্যাকসেন্ট:' : 'Custom Accent:'}
              </span>
              {['#83a9ff', '#38bdf8', '#4ade80', '#fb923c', '#f472b6', '#facc15'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateSettings({ customAccentHex: hex })}
                  className="w-6 h-6 rounded-full border cursor-pointer"
                  style={{
                    background: hex,
                    borderColor: s.customAccentHex === hex ? '#ffffff' : 'var(--fm-line)',
                  }}
                  title={hex}
                />
              ))}
              <input
                type="color"
                value={s.customAccentHex || '#83a9ff'}
                onChange={(e) => onUpdateSettings({ customAccentHex: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer bg-transparent"
                title="Pick custom accent color"
              />
              {s.customAccentHex && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ customAccentHex: null })}
                  className="text-[11px] font-bold cursor-pointer"
                  style={{ color: 'var(--fm-muted)' }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
              <Eye className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? 'অ্যাক্সেসিবিলিটি ও হার্ডওয়্যার পারফরম্যান্স মোড' : 'Accessibility & Hardware Performance'}</span>
            </div>

            {(() => {
              const hw = detectHardwareProfile();
              const activeMode: PerformanceMode = s.performanceMode ?? 'auto';
              const effectiveTier = resolvePerformanceTier(activeMode, s.reducedMotion);
              return (
                <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold" style={{ color: 'var(--fm-text)' }}>
                      {isBn ? 'রেন্ডারিং পারফরম্যান্স' : 'GPU / Render Tier'}
                    </span>
                    <span className="font-mono-num" style={{ color: 'var(--fm-cyan)' }}>
                      {hw.cores}T{hw.memoryGb ? ` · ${hw.memoryGb}GB` : ''} · {effectiveTier.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'auto' as PerformanceMode, en: 'Auto', bn: 'অটো' },
                        { id: 'high' as PerformanceMode, en: 'High', bn: 'হাই' },
                        { id: 'balanced' as PerformanceMode, en: 'Balanced', bn: 'ব্যালেন্সড' },
                        { id: 'low' as PerformanceMode, en: 'Lite', bn: 'লাইট' },
                      ] as const
                    ).map((opt) => {
                      const active = activeMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ performanceMode: opt.id })}
                          className="py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                          style={{
                            background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                            borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                            color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                          }}
                        >
                          {isBn ? opt.bn : opt.en}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="space-y-1.5 p-3 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between gap-2 py-1 text-xs font-semibold">
                <span>{isBn ? 'পেজ মোশন কমানো (Reduced Motion)' : 'Reduce Page Motion'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(s.reducedMotion)}
                  aria-label="Reduce Page Motion"
                  onClick={() => onUpdateSettings({ reducedMotion: !s.reducedMotion })}
                  className="fm-switch"
                  data-on={s.reducedMotion ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5 border-t text-xs font-semibold" style={{ borderColor: 'var(--fm-line)' }}>
                <span>{isBn ? 'হাই কনট্রাস্ট' : 'High Contrast'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(s.highContrast)}
                  aria-label="High Contrast"
                  onClick={() => onUpdateSettings({ highContrast: !s.highContrast })}
                  className="fm-switch"
                  data-on={s.highContrast ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t text-xs font-semibold" style={{ borderColor: 'var(--fm-line)' }}>
                <span>{isBn ? 'ফন্ট সাইজ (বড় টেক্সট)' : 'Large Text Size'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={s.fontScale === 'large'}
                  aria-label="Large Text Size"
                  onClick={() =>
                    onUpdateSettings({ fontScale: s.fontScale === 'large' ? 'normal' : 'large' })
                  }
                  className="fm-switch"
                  data-on={s.fontScale === 'large' ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      <div className={'grid grid-cols-1 gap-6 ' + (showSection('focus', 'focus break sound volume notification alarm chime cursor fullscreen challenge difficulty ফোকাস সাউন্ড নোটিফিকেশন অ্যালার্ম') && showSection('privacy', 'lock passcode security privacy academic level batch backup export import restore vault snapshot reset পাসকোড লক ব্যাচ ব্যাকআপ ডেটা') ? 'lg:grid-cols-2' : '')}>
        {/* Focus, Break, Sound Volume & Notifications */}
        {showSection('focus', 'focus break sound volume notification alarm chime cursor fullscreen challenge difficulty ফোকাস সাউন্ড নোটিফিকেশন অ্যালার্ম') && (
        <section className="fm-card p-6 space-y-5">
          <h2 className="font-display text-base font-extrabold flex items-center gap-2">
            <MousePointer2 className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'ফোকাস, ব্রেক, সাউন্ড ও নোটিফিকেশন' : 'Focus, Break, Sound & Notifications'}</span>
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'দৈনিক লক্ষ্য (মিনিট)' : 'Daily Target (min)'}
              </label>
              <input
                type="number"
                min={15}
                max={720}
                value={s.dailyTarget}
                onChange={(e) =>
                  onUpdateSettings({
                    dailyTarget: Math.max(15, Math.min(720, Number(e.target.value) || 120)),
                  })
                }
                className="fm-input w-full px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ডিফল্ট ফোকাস (৫–৭২০ মি.)' : 'Default Focus (5–720m)'}
              </label>
              <input
                type="number"
                min={5}
                max={720}
                value={s.defaultFocusMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultFocusMinutes: Math.max(5, Math.min(720, Number(e.target.value) || 35)),
                  })
                }
                className="fm-input w-full px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ডিফল্ট ফোকাস মোড' : 'Default Focus Mode'}
              </label>
              <select
                value={s.defaultFocusMode}
                onChange={(e) =>
                  onUpdateSettings({ defaultFocusMode: e.target.value as FocusModeType })
                }
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="pomodoro">{isBn ? 'পোমোডোরো (ব্রেকসহ)' : 'Pomodoro (With Break)'}</option>
                <option value="deep-work">{isBn ? 'ডিপ ওয়ার্ক (ব্রেক নেই)' : 'Deep Work (No Break)'}</option>
                <option value="online-class">{isBn ? 'অনলাইন ক্লাস (অ্যালার্ম ও পেনাল্টিমুক্ত)' : 'Online Class (Zero Penalties)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ব্রেক মোড' : 'Break Length Mode'}
              </label>
              <select
                value={s.breakMode}
                onChange={(e) =>
                  onUpdateSettings({ breakMode: e.target.value as 'auto' | 'custom' })
                }
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="auto">{isBn ? 'স্মার্ট অটো ব্রেক' : 'Smart Auto Break'}</option>
                <option value="custom">{isBn ? 'কাস্টম ব্রেক মিনিট' : 'Custom Break Minutes'}</option>
              </select>
            </div>

            {s.breakMode === 'custom' && (
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কাস্টম ব্রেক দৈর্ঘ্য (১–১২০ মিনিট)' : 'Custom Break Length (1–120 min)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={s.customBreakMinutes}
                  onChange={(e) =>
                    onUpdateSettings({
                      customBreakMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 10)),
                    })
                  }
                  className="fm-input w-full px-3 py-2 text-sm font-mono-num"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'চ্যালেঞ্জ বিভাগ' : 'Gate Category'}
              </label>
              <select
                value={s.challengeCategory}
                onChange={(e) =>
                  onUpdateSettings({ challengeCategory: e.target.value as ChallengeCategory })
                }
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="Random">Random (Math + English + IQ)</option>
                <option value="Mathematics">Mathematics</option>
                <option value="English">English</option>
                <option value="IQ">IQ & Logic</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কঠিনতার স্তর' : 'Difficulty'}
              </label>
              <select
                value={s.challengeDifficulty}
                onChange={(e) =>
                  onUpdateSettings({ challengeDifficulty: e.target.value as ChallengeDifficulty })
                }
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Advanced">Advanced</option>
                <option value="Very Hard">Very Hard</option>
                <option value="Expert">Expert</option>
              </select>
            </div>
          </div>

          {/* Sound Volume Slider */}
          <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'মাস্টার সাউন্ড ভলিউম' : 'Master Sound Volume'}</span>
              </span>
              <span className="font-mono-num" style={{ color: 'var(--fm-accent)' }}>
                {Math.round(s.soundVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(s.soundVolume * 100)}
              onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) / 100 })}
              className="w-full accent-[var(--fm-accent)] cursor-pointer"
            />
          </div>

          {/* Toggle switches including Notifications ON/OFF */}
          <div className="space-y-2.5">
            {[
              {
                key: 'notificationsEnabled' as const,
                label: isBn ? 'ব্রাউজার ও ডেস্কটপ নোটিফিকেশন' : 'Desktop & Browser Notifications',
                val: s.notificationsEnabled,
              },
              {
                key: 'soundEnabled' as const,
                label: isBn ? 'অ্যালার্ম ও চিইম সাউন্ড' : 'Chime & Alert Sound Effects',
                val: s.soundEnabled,
              },
              {
                key: 'customCursorEnabled' as const,
                label: isBn ? 'ফিউচারিস্টিক অ্যানিমেটেড কার্সর' : 'Futuristic Animated Custom Cursor',
                val: s.customCursorEnabled,
              },
              {
                key: 'exitChallengeEnabled' as const,
                label: isBn ? 'সময়ের আগে বের হতে চ্যালেঞ্জ গেট' : 'Answer-Based Exit Gate Lock',
                val: s.exitChallengeEnabled,
              },
              {
                key: 'fullscreenOnFocus' as const,
                label: isBn ? 'সেশন শুরুতে স্বয়ংক্রিয় ফুলস্ক্রিন' : 'Auto-Fullscreen on Focus Start',
                val: s.fullscreenOnFocus,
              },
              {
                key: 'animationsEnabled' as const,
                label: isBn ? 'লোগো ও ইন্টারফেস অ্যানিমেশন' : 'Logo & Interface Animations',
                val: s.animationsEnabled,
              },
              {
                key: 'focusStartSound' as const,
                label: isBn ? 'ফোকাস শুরুর চিইম সাউন্ড' : 'Focus Start Chime',
                val: s.focusStartSound,
              },
              {
                key: 'sessionAlarm' as const,
                label: isBn ? 'সেশন শেষ হওয়ার অ্যালার্ম' : 'Session Complete Alarm',
                val: s.sessionAlarm,
              },
            ].map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 text-xs"
                style={{ borderColor: 'color-mix(in srgb, var(--fm-line) 55%, transparent)' }}
              >
                <span className="font-semibold">{row.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.val}
                  aria-label={row.label}
                  onClick={() => {
                    if (row.key === 'notificationsEnabled' && !row.val) {
                      requestNotificationPermission();
                    }
                    onUpdateSettings({ [row.key]: !row.val });
                  }}
                  className="fm-switch"
                  data-on={row.val ? 'true' : 'false'}
                >
                  <span className="fm-switch-thumb" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] px-3 py-2 rounded-lg border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <span style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ব্রাউজার পুশ অনুমতি স্ট্যাটাস:' : 'Browser Push Permission:'}
              </span>
              <span
                className="font-bold"
                style={{
                  color:
                    notifPerm === 'granted'
                      ? 'var(--fm-green)'
                      : notifPerm === 'denied'
                        ? 'var(--fm-red)'
                        : 'var(--fm-gold)',
                }}
              >
                {notifPerm === 'granted'
                  ? isBn ? 'অনুমোদিত (Ready)' : 'Granted (Ready)'
                  : notifPerm === 'denied'
                    ? isBn ? 'ব্রাউজারে ব্লক করা' : 'Blocked in Browser'
                    : isBn ? 'অনুমতি প্রয়োজন' : 'Permission Needed'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  playChime('sessionComplete', s, true);
                  setNotifStatusMsg(isBn ? 'ফোকাস অ্যালার্ম সাউন্ড বেজেছে!' : 'Focus alarm chime played!');
                }}
                className="fm-btn-secondary py-2 text-xs font-bold cursor-pointer"
              >
                {isBn ? 'সাউন্ড টেস্ট' : 'Test Chime'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const perm = await requestNotificationPermission();
                  setNotifPerm(perm);
                  if (perm === 'granted') {
                    onUpdateSettings({ notificationsEnabled: true });
                    playChime('sessionComplete', s, true);
                    showBrowserNotification(
                      'ZIHNORA Study Alert Active',
                      isBn
                        ? 'ফোকাস টাইমার ও সালাতের সময় হলে এভাবেই অ্যালার্ট পাবেন!'
                        : 'Focus timer & Salah alarms are active and working!',
                      true
                    );
                    setNotifStatusMsg(
                      isBn ? 'টেস্ট পুশ নোটিফিকেশন ও সাউন্ড পাঠানো হয়েছে!' : 'Test Push Notification & Chime sent!'
                    );
                  } else if (perm === 'denied') {
                    setNotifStatusMsg(
                      isBn
                        ? 'ব্রাউজারের সাইট সেটিংস থেকে Notification Allow করে দিন।'
                        : 'Notifications are blocked in your browser site settings.'
                    );
                  } else {
                    setNotifStatusMsg(
                      isBn ? 'এই ব্রাউজারে পুশ নোটিফিকেশন সমর্থিত নয়।' : 'Notifications unsupported in this browser.'
                    );
                  }
                }}
                className="fm-btn-secondary py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'পুশ + অ্যালার্ম টেস্ট' : 'Test Push + Alarm'}</span>
              </button>
            </div>
            {notifStatusMsg && (
              <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                {notifStatusMsg}
              </div>
            )}
          </div>
        </section>
        )}

        {/* Security, Cross-Device Sync & Backup */}
        {showSection('privacy', 'lock passcode security privacy academic level batch backup export import restore vault snapshot reset পাসকোড লক ব্যাচ ব্যাকআপ ডেটা') && (
        <section className="fm-card p-6 space-y-5">
          <h2 className="font-display text-base font-extrabold flex items-center gap-2">
            <Lock className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
            <span>
              {isAdmin
                ? isBn ? 'পাসকোড, একাডেমিক ব্যাচ ও ডেভেলপার ডেটা ভল্ট' : 'Passcode, Batches & Developer Vault'
                : isBn ? 'পার্সোনাল লক, একাডেমিক স্তর ও ব্যাচ অ্যাক্সেস' : 'Passcode Lock, Academic Level & Batch Access'}
            </span>
          </h2>

          {/* Academic Level + Batch Access Code */}
          <div className="p-3.5 rounded-xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div>
              <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'ডিফল্ট একাডেমিক স্তর (৪টি লেভেল)' : 'Default Academic Level (4 Levels)'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'junior' as AcademicLevel, mode: 'ssc' as AcademicMode, labelBn: '৬ষ্ঠ–৮ম শ্রেণি', labelEn: 'Class 6–8' },
                    { id: 'ssc' as AcademicLevel, mode: 'ssc' as AcademicMode, labelBn: 'SSC (৯ম–১০ম)', labelEn: 'SSC (9–10)' },
                    { id: 'hsc' as AcademicLevel, mode: 'hsc' as AcademicMode, labelBn: 'HSC (১১–১২)', labelEn: 'HSC (11–12)' },
                    { id: 'admission' as AcademicLevel, mode: 'admission' as AcademicMode, labelBn: 'অ্যাডমিশন', labelEn: 'Admission' },
                  ]
                ).map((lvl) => {
                  const active = (s.academicLevel ?? 'hsc') === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onUpdateSettings({ academicLevel: lvl.id, academicMode: lvl.mode })}
                      className="px-2.5 py-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      style={{
                        background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                        borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                      }}
                    >
                      {isBn ? lvl.labelBn : lvl.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--fm-line)' }}>
              <label className="block text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'ব্যাচ অ্যাক্সেস কোড আনলক করুন (যেকোনো সাল — যেমন: HSC27, HSC28, SSC28)'
                  : 'Redeem Batch Access Code (Any year — e.g. HSC27, HSC28, SSC28)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={batchCodeInput}
                  onChange={(e) => setBatchCodeInput(e.target.value)}
                  placeholder="HSC28 / SSC27 / ZHN-..."
                  className="fm-input flex-1 px-3 py-1.5 text-xs font-mono-num uppercase"
                />
                <button
                  type="button"
                  onClick={() => {
                    const matched = matchBatchCode(batchCodeInput);
                    if (!matched) {
                      setBatchMsg(isBn ? 'ব্যাচ কোড সঠিক নয়।' : 'Invalid Batch Access code.');
                      return;
                    }
                    const current = s.unlockedBatches ?? [];
                    if (!current.includes(matched.code)) {
                      onUpdateSettings({ unlockedBatches: [...current, matched.code] });
                    }
                    setBatchCodeInput('');
                    setBatchMsg(isBn ? `${matched.titleBn} আনলক হয়েছে!` : `${matched.titleEn} unlocked!`);
                  }}
                  className="fm-btn-primary px-3 py-1.5 text-xs cursor-pointer whitespace-nowrap"
                >
                  {isBn ? 'আনলক' : 'Unlock'}
                </button>
              </div>
              {batchMsg && (
                <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-green)' }}>
                  {batchMsg}
                </div>
              )}
              {(s.unlockedBatches ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {(s.unlockedBatches ?? []).map((bid) => {
                    const meta = getAllBatches().find((b) => b.code === bid || b.tag === bid);
                    return (
                      <span
                        key={bid}
                        className="px-2 py-0.5 rounded-md border text-[10px] font-bold"
                        style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-accent)', color: 'var(--fm-cyan)' }}
                      >
                        {meta ? (isBn ? meta.titleBn : meta.titleEn) : bid}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSetPasscode} className="space-y-2.5">
            <label className="block text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'নতুন পাসকোড সেট করুন (লক স্ক্রিন)' : 'Set Workspace Lock Passcode'}
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder={isBn ? 'কমপক্ষে ৪ অক্ষর...' : 'Min 4 characters...'}
                className="fm-input flex-1 px-3 py-2 text-xs"
              />
              <button type="submit" className="fm-btn-primary px-4 py-2 text-xs cursor-pointer">
                {isBn ? 'সেট লক' : 'Enable Lock'}
              </button>
            </div>
            {s.onlyMeLockEnabled && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2.5 text-xs font-semibold">
                    <span>{isBn ? 'অ্যাপ খুললেই লক' : 'Lock on App Open'}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(s.lockOnOpen)}
                      aria-label={isBn ? 'অ্যাপ খুললেই লক' : 'Lock on App Open'}
                      onClick={() => onUpdateSettings({ lockOnOpen: !s.lockOnOpen })}
                      className="fm-switch"
                      data-on={s.lockOnOpen ? 'true' : 'false'}
                    >
                      <span className="fm-switch-thumb" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ onlyMeLockEnabled: false, passcodeHash: null });
                      setLockMsg(isBn ? 'লক বন্ধ করা হয়েছে।' : 'Only-Me lock disabled.');
                    }}
                    className="text-xs font-semibold cursor-pointer"
                    style={{ color: 'var(--fm-red)' }}
                  >
                    {isBn ? 'পাসকোড লক বন্ধ করুন' : 'Disable Passcode Lock'}
                  </button>
                </div>

                <div
                  className="p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'নিষ্ক্রিয় থাকলে অটো-লক:' : 'Auto-lock on inactivity:'}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {([0, 1, 5, 15, 30] as const).map((mins) => {
                      const active = (s.autoLockMinutes ?? 0) === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => onUpdateSettings({ autoLockMinutes: mins })}
                          className="px-2 py-1 rounded-md border text-[11px] font-mono-num font-bold cursor-pointer"
                          style={{
                            background: active ? 'var(--fm-accent)' : 'var(--fm-surface)',
                            borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                            color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                          }}
                        >
                          {mins === 0 ? (isBn ? 'বন্ধ' : 'Off') : `${mins}m`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            {lockMsg && (
              <div className="text-xs flex items-center gap-1" style={{ color: 'var(--fm-green)' }}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lockMsg}</span>
              </div>
            )}
          </form>

          {/* User Data Backup & Encrypted Vault + Admin Developer Sync/IDB Tools */}
          <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
              <Smartphone className="w-4 h-4" />
              <span>
                {isBn
                  ? 'আপনার ডেটা ব্যাকআপ ও রিস্টোর (নিরাপদ সুরক্ষা)'
                  : 'Your Study Data Backup & Restore'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="fm-btn-secondary flex-1 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" style={{ color: 'var(--fm-green)' }} />
                <span>{isBn ? 'ব্যাকআপ ডাউনলোড (.json)' : 'Save Backup (.json)'}</span>
              </button>
              <label className="fm-btn-secondary flex-1 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'ব্যাকআপ রিস্টোর' : 'Restore Backup'}</span>
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>

            <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isBn ? 'পাসওয়ার্ড-সুরক্ষিত ভল্ট ব্যাকআপ (.zihnora)' : 'Password-Locked Vault Backup (.zihnora)'}</span>
              </div>
              <input
                type="password"
                value={vaultPassword}
                onChange={(e) => setVaultPassword(e.target.value)}
                placeholder={isBn ? 'নতুন বা আগের ভল্ট পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)...' : 'Vault password (min 4 chars)...'}
                className="fm-input w-full px-3 py-1.5 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportEncryptedVault}
                  className="fm-btn-secondary flex-1 py-2 px-3 text-xs font-bold cursor-pointer"
                >
                  {isBn ? 'ভল্ট ব্যাকআপ সেভ' : 'Export .zihnora Vault'}
                </button>
                <label className="fm-btn-secondary flex-1 py-2 px-3 text-xs font-bold text-center cursor-pointer">
                  <span>{isBn ? '.zihnora রিস্টোর' : 'Load .zihnora'}</span>
                  <input type="file" accept=".zihnora,.json" onChange={handlePickEncryptedVault} className="hidden" />
                </label>
              </div>
              {pendingVaultFileText && (
                <button
                  type="button"
                  onClick={handleDecryptVault}
                  className="fm-btn-primary w-full py-2 text-xs font-bold cursor-pointer"
                >
                  {isBn ? 'পাসওয়ার্ড দিয়ে আনলক ও রিস্টোর' : 'Decrypt & Restore Vault'}
                </button>
              )}
              <div className="text-[10px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'টিপস: পুরোনো .zihnora ফাইলের পাসওয়ার্ড ভুলে গেলে AES-256 নিরাপত্তার কারণে সেটি খোলা যায় না; তবে আপনার ব্রাউজারে থাকা বর্তমান লাইভ ডেটা থেকে নতুন পাসওয়ার্ড দিয়ে এখনই ফ্রেশ ব্যাকআপ নিতে পারবেন।'
                  : 'Note: Forgotten .zihnora passwords cannot decrypt old files due to AES-256 security, but you can export a fresh vault anytime from your live data.'}
              </div>
            </div>

            {isAdmin && (
              <>
                <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'ডেভেলপার ১-ক্লিক সিঙ্ক কোড:' : 'Developer 1-Click Sync Code:'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySyncCode}
                      className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{syncCopied ? (isBn ? 'কপি হয়েছে!' : 'Copied!') : isBn ? 'সিঙ্ক কোড কপি' : 'Copy Sync Code'}</span>
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={syncInput}
                      onChange={(e) => setSyncInput(e.target.value)}
                      placeholder={isBn ? 'অন্য ডিভাইসের সিঙ্ক কোড এখানে পেস্ট করুন...' : 'Paste Sync Code from another device...'}
                      className="fm-input flex-1 px-3 py-1.5 text-xs font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={handleApplySyncCode}
                      className="fm-btn-primary px-3 py-1.5 text-xs cursor-pointer"
                    >
                      {isBn ? 'রিস্টোর' : 'Restore'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
                      <Database className="w-3.5 h-3.5" />
                      <span>{isBn ? 'IndexedDB লোকাল স্ন্যাপশট (Creator)' : 'IndexedDB Snapshot History (Creator)'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCreateSnapshot}
                      className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      {isBn ? '+ স্ন্যাপশট সেভ' : '+ Save Snapshot'}
                    </button>
                  </div>
                  {snapshots.length === 0 ? (
                    <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'কোনো লোকাল স্ন্যাপশট নেই।' : 'No saved IndexedDB snapshots yet.'}
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg border"
                          style={{ borderColor: 'var(--fm-line)' }}
                        >
                          <span className="truncate">
                            {new Date(snap.createdAt).toLocaleString()} · {snap.sizeKb}KB
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const ok = onImportBackup(JSON.stringify(snap.payload));
                                if (ok) setBackupMsg(isBn ? 'স্ন্যাপশট রিস্টোর হয়েছে!' : 'Snapshot restored!');
                              }}
                              className="font-bold cursor-pointer"
                              style={{ color: 'var(--fm-cyan)' }}
                            >
                              {isBn ? 'রিস্টোর' : 'Restore'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSnapshotFromIDB(snap.id);
                                setSnapshots(await listSnapshotsFromIDB());
                              }}
                              className="cursor-pointer"
                              style={{ color: 'var(--fm-red)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {backupMsg && (
              <div className="text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                {backupMsg}
              </div>
            )}

            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'আপডেটের পরেও আপনার পড়াশোনা, সালাত ও প্রোফাইল ডেটা ডিভাইসের LocalStorage ও IndexedDB-তে সুরক্ষিত থাকে। বাড়তি নিরাপত্তার জন্য মাঝে মাঝে ব্যাকআপ সেভ করে রাখুন।'
                : 'Your study, Salah & profile records remain intact across app updates in localStorage & IndexedDB. Save a backup periodically for extra peace of mind.'}
            </div>

            <div className="pt-2">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="fm-btn-secondary w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--fm-red)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isBn ? 'সকল লোকাল ডেটা রিসেট করুন' : 'Reset All Local Data'}</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                    }}
                    className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer"
                    style={{ background: 'var(--fm-red)', color: '#111827' }}
                  >
                    {isBn ? 'নিশ্চিত মুছুন' : 'Confirm Erase'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="fm-btn-secondary flex-1 py-2 text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
        )}
      </div>
      {aboutModalOpen && (
        <AboutZihnoraModal language={s.language} onClose={() => setAboutModalOpen(false)} />
      )}
    </div>
  );
};
