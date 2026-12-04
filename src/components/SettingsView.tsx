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
  MousePointer2,
  Palette,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AcademicLevel,
  AcademicMode,
  ChallengeCategory,
  ChallengeDifficulty,
  FocusModeType,
  FocusmateState,
  Settings,
  SkyPhase,
  ThemeId,
} from '../types';
import { THEMES, resolveSalahSkyPhase } from '../data/themes';
import { BATCH_CATALOG, getAllBatches, hashPasscode, matchBatchCode, setActiveAuthUserId } from '../utils/storage';
import { ZIHNORA_VERSION } from '../data/version';
import { playChime, requestNotificationPermission, showBrowserNotification } from '../utils/audio';
import { AboutZihnoraModal } from './AboutZihnoraModal';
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

  const activeSky = resolveSalahSkyPhase(new Date(), state.salahSettings, s.skyPhaseOverride ?? 'auto');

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
      <section className="fm-hero p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
            <SettingsIcon className="w-6 h-6" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? 'ZIHNORA সেটিংস' : 'Preferences & Account'}</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `থিম, সাউন্ড, একাডেমিক স্তর, পাসকোড ও ব্যাচ অ্যাক্সেস · v${ZIHNORA_VERSION}`
              : `Themes, audio, academic level, passcode & batch access · v${ZIHNORA_VERSION}`}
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

      {/* About & Project Creator Credits */}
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

      {/* Theme Gallery */}
      <section className="fm-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
            <span>{isBn ? `${THEMES.length}টি প্রিমিয়াম থিম` : `${THEMES.length} Curated Visual Themes`}</span>
          </h2>
          <button
            type="button"
            onClick={() => onUpdateSettings({ language: isBn ? 'en' : 'bn' })}
            className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            {isBn ? 'Switch to English' : 'বাংলা ভাষা চালু করুন'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THEMES.map((theme) => {
            const active = s.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: theme.id as ThemeId })}
                className="p-4 rounded-xl border text-left cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold">
                    {isBn ? theme.nameBn : theme.name}
                  </span>
                  {active && <Check className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />}
                </div>
                <div className="flex items-center gap-1.5 mt-2.5">
                  {theme.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-5 h-5 rounded-md border"
                      style={{ background: hex, borderColor: 'var(--fm-line)' }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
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
              onClick={() => onUpdateSettings({ autoSalahSky: !s.autoSalahSky })}
              className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer shrink-0"
              style={{
                background: s.autoSalahSky ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                borderColor: s.autoSalahSky ? 'var(--fm-accent)' : 'var(--fm-line)',
                color: s.autoSalahSky ? 'var(--fm-green)' : 'var(--fm-muted)',
              }}
            >
              {s.autoSalahSky ? (isBn ? 'চালু (ON)' : 'ON') : (isBn ? 'বন্ধ (OFF)' : 'OFF')}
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

        {/* Custom Branding, Accent Color & Accessibility */}
        <div className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-4" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="space-y-2.5">
            <label className="block text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'কাস্টম ওয়ার্কস্পেস নাম (App Title)' : 'Custom Workspace Brand Name'}
            </label>
            <input
              type="text"
              maxLength={28}
              value={s.customAppName ?? 'ZIHNORA'}
              onChange={(e) => onUpdateSettings({ customAppName: e.target.value })}
              placeholder="ZIHNORA"
              className="fm-input w-full px-3.5 py-2 text-xs font-bold"
            />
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

          <div className="space-y-2">
            <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
              <Eye className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? 'অ্যাক্সেসিবিলিটি ও লাইট পারফরম্যান্স' : 'Accessibility & Lite Mode'}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ reducedMotion: !s.reducedMotion })}
                className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                style={{
                  background: s.reducedMotion ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: s.reducedMotion ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                {isBn ? 'রিডিউসড মোশন:' : 'Reduced Motion:'} {s.reducedMotion ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ highContrast: !s.highContrast })}
                className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                style={{
                  background: s.highContrast ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: s.highContrast ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                {isBn ? 'হাই কনট্রাস্ট:' : 'High Contrast:'} {s.highContrast ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ fontScale: s.fontScale === 'large' ? 'normal' : 'large' })
                }
                className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
                style={{
                  background: s.fontScale === 'large' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                  borderColor: s.fontScale === 'large' ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                {isBn ? 'ফন্ট সাইজ:' : 'Text Size:'} {s.fontScale === 'large' ? 'Large' : 'Normal'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Focus, Break, Sound Volume & Notifications */}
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
            ].map((row) => (
              <div key={row.key} className="flex items-center justify-between text-xs">
                <span className="font-semibold">{row.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (row.key === 'notificationsEnabled' && !row.val) {
                      requestNotificationPermission();
                    }
                    onUpdateSettings({ [row.key]: !row.val });
                  }}
                  className="px-3 py-1 rounded-lg border font-bold cursor-pointer"
                  style={{
                    background: row.val ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                    borderColor: 'var(--fm-line)',
                    color: row.val ? 'var(--fm-green)' : 'var(--fm-muted)',
                  }}
                >
                  {row.val ? 'ON' : 'OFF'}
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

        {/* Security, Cross-Device Sync & Backup */}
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
                {isBn ? 'ব্যাচ অ্যাক্সেস কোড আনলক করুন (যেমন: ZIHNORA-HSC26)' : 'Redeem Batch Access Code (e.g. ZIHNORA-HSC26)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={batchCodeInput}
                  onChange={(e) => setBatchCodeInput(e.target.value)}
                  placeholder="ZIHNORA-..."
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
      </div>
      {aboutModalOpen && (
        <AboutZihnoraModal language={s.language} onClose={() => setAboutModalOpen(false)} />
      )}
    </div>
  );
};
