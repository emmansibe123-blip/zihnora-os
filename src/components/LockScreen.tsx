import React, { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { Eye, EyeOff, Lock, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import type { Language } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';

type LockThemeId = 'aurora' | 'gold' | 'emerald';

interface LockThemeConfig {
  id: LockThemeId;
  labelBn: string;
  labelEn: string;
  dot: string;
  backdrop: string;
  ringPrimary: string;
  ringSecondary: string;
  cardBorder: string;
  badgeColor: string;
  buttonBg: string;
  buttonShadow: string;
}

const LOCK_THEMES: Record<LockThemeId, LockThemeConfig> = {
  aurora: {
    id: 'aurora',
    labelBn: 'অরোরা',
    labelEn: 'Aurora',
    dot: '#65D6C4',
    backdrop:
      'radial-gradient(circle at 50% 34%, rgba(101, 214, 196, 0.14) 0%, rgba(142, 169, 255, 0.08) 34%, var(--fm-bg) 74%)',
    ringPrimary: 'rgba(142, 169, 255, 0.35)',
    ringSecondary: 'rgba(101, 214, 196, 0.42)',
    cardBorder: 'rgba(101, 214, 196, 0.28)',
    badgeColor: '#65D6C4',
    buttonBg: 'linear-gradient(135deg, #65D6C4 0%, #3EB8A5 100%)',
    buttonShadow: '0 10px 24px -8px rgba(62, 184, 165, 0.55)',
  },
  gold: {
    id: 'gold',
    labelBn: 'রয়্যাল গোল্ড',
    labelEn: 'Royal Gold',
    dot: '#e8c98a',
    backdrop:
      'radial-gradient(circle at 50% 34%, rgba(232, 201, 138, 0.2) 0%, rgba(180, 128, 56, 0.1) 34%, var(--fm-bg) 74%)',
    ringPrimary: 'rgba(232, 201, 138, 0.5)',
    ringSecondary: 'rgba(255, 225, 168, 0.42)',
    cardBorder: 'rgba(232, 201, 138, 0.34)',
    badgeColor: '#e8c98a',
    buttonBg: 'linear-gradient(135deg, #e8c98a 0%, #c89643 100%)',
    buttonShadow: '0 12px 28px -10px rgba(232, 201, 138, 0.58)',
  },
  emerald: {
    id: 'emerald',
    labelBn: 'এমেরাল্ড',
    labelEn: 'Emerald',
    dot: '#7edbb0',
    backdrop:
      'radial-gradient(circle at 50% 34%, rgba(126, 219, 176, 0.18) 0%, rgba(20, 120, 92, 0.12) 34%, var(--fm-bg) 74%)',
    ringPrimary: 'rgba(126, 219, 176, 0.45)',
    ringSecondary: 'rgba(130, 228, 237, 0.4)',
    cardBorder: 'rgba(126, 219, 176, 0.3)',
    badgeColor: '#7edbb0',
    buttonBg: 'linear-gradient(135deg, #4cc790 0%, #249b8c 100%)',
    buttonShadow: '0 12px 28px -10px rgba(76, 199, 144, 0.58)',
  },
};

const LOCK_THEME_STORAGE_KEY = 'zihnora_lock_theme';

interface LockScreenProps {
  ownerName: string;
  language: Language;
  reducedMotion?: boolean;
  animationsEnabled?: boolean;
  avatarDataUrl?: string | null;
  onVerify: (passcode: string) => Promise<boolean>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  ownerName,
  language,
  reducedMotion = false,
  animationsEnabled = true,
  avatarDataUrl,
  onVerify,
}) => {
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [lockTheme, setLockTheme] = useState<LockThemeId>(() => {
    try {
      const saved = localStorage.getItem(LOCK_THEME_STORAGE_KEY);
      if (saved === 'aurora' || saved === 'gold' || saved === 'emerald') return saved;
    } catch {
      // ignore storage errors
    }
    return 'aurora';
  });

  const isBn = language === 'bn';
  const theme = LOCK_THEMES[lockTheme];

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSelectTheme = (id: LockThemeId) => {
    setLockTheme(id);
    try {
      localStorage.setItem(LOCK_THEME_STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError(isBn ? 'আপনার ব্যক্তিগত পাসকোড দিন।' : 'Enter your personal passcode.');
      setShakeCount((c) => c + 1);
      return;
    }
    setBusy(true);
    setError('');
    const ok = await onVerify(passcode);
    setBusy(false);
    if (!ok) {
      setError(isBn ? 'ভুল পাসকোড। আবার চেষ্টা করুন।' : 'Incorrect passcode. Please try again.');
      setShakeCount((c) => c + 1);
    }
  };

  const timeFormatted = new Intl.DateTimeFormat(isBn ? 'bn-BD' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const dateFormatted = new Intl.DateTimeFormat(isBn ? 'bn-BD' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
        className="fm-overlay fixed inset-0 z-90 flex items-start sm:items-center justify-center py-4 px-3 sm:p-6 overflow-y-auto fm-holo-grid"
        style={{
          background: theme.backdrop,
          backdropFilter: 'blur(10px)',
        }}
      >
        {/* Atmospheric Celestial Orbital Rings */}
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
          <div
            className={`w-[540px] h-[540px] rounded-full border border-dashed opacity-30 ${animationsEnabled ? 'fm-logo-orbit' : ''}`}
            style={{
              borderColor: theme.ringPrimary,
              animationDuration: '30s',
            }}
          />
          <div
            className={`absolute w-[370px] h-[370px] rounded-full border opacity-35 ${animationsEnabled ? 'fm-logo-orbit-reverse' : ''}`}
            style={{
              borderColor: theme.ringSecondary,
              animationDuration: '20s',
            }}
          />
        </div>

        <motion.div
          key={shakeCount}
          initial={
            shakeCount > 0 && !reducedMotion
              ? { x: -10 }
              : reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 18, scale: 0.95 }
          }
          animate={
            shakeCount > 0 && !reducedMotion
              ? { x: [0, -8, 8, -5, 5, 0] }
              : { opacity: 1, y: 0, scale: 1, x: 0 }
          }
          transition={
            shakeCount > 0
              ? { duration: 0.35 }
              : { duration: reducedMotion ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }
          }
          className="relative z-10 my-auto fm-card w-full max-w-md p-4 sm:p-8 text-center overflow-hidden"
          style={{
            borderColor: theme.cardBorder,
            boxShadow:
              'inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 28px 64px rgba(0, 0, 0, 0.55)',
          }}
        >
          {/* Subtle top specular aura inside card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-36 rounded-full blur-2xl opacity-45"
            style={{ background: theme.ringSecondary }}
          />

          {/* Live Clock & Sanctuary Status Strip */}
          <div
            className="relative flex items-center justify-between gap-2 pb-3 mb-3.5 sm:pb-4 sm:mb-5 border-b text-xs"
            style={{ borderColor: 'var(--fm-line)' }}
          >
            <div className="flex items-center gap-2 font-mono-num font-bold tabular-nums" style={{ color: 'var(--fm-text)' }}>
              <span>{timeFormatted}</span>
              <span aria-hidden="true" style={{ color: 'var(--fm-muted)' }}>·</span>
              <span className="font-sans font-medium text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {dateFormatted}
              </span>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase ${isBn ? 'tracking-normal' : 'tracking-[0.14em]'}`}
              style={{ color: theme.badgeColor }}
            >
              <Lock className="w-3 h-3" />
              <span>{isBn ? 'প্রাইভেট লক' : 'LOCKED'}</span>
            </div>
          </div>

          {/* Animated Emblem with Always-On Halo Frame */}
          <div className="relative flex justify-center mb-2 sm:mb-3">
            <div className="sm:hidden">
              <ZihnoraLogo size={56} animated={animationsEnabled} showHalo />
            </div>
            <div className="hidden sm:block">
              <ZihnoraLogo size={76} animated={animationsEnabled} showHalo />
            </div>
          </div>

          {/* Owner Identity */}
          <div className="relative flex items-center justify-center gap-2 mt-1.5 sm:mt-2">
            {avatarDataUrl && (
              <img
                src={avatarDataUrl}
                alt={ownerName || 'Owner'}
                className="w-6 h-6 rounded-full object-cover border shrink-0"
                style={{ borderColor: theme.cardBorder }}
              />
            )}
            <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight truncate">
              {ownerName || 'ZIHNORA'}
            </h1>
          </div>

          <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'আপনার ZIHNORA ওয়ার্কস্পেস আনলক করতে ব্যক্তিগত পাসকোড লিখুন।'
              : 'Enter your personal passcode to unlock your ZIHNORA study vault.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-4 sm:mt-5 space-y-3 text-left">
            <div className="relative">
              <Lock
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: theme.badgeColor }}
              />
              <input
                type={showPass ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (error) setError('');
                }}
                placeholder={isBn ? 'পাসকোড লিখুন...' : 'Enter personal passcode...'}
                className="fm-input w-full pl-10 pr-11 py-3 text-sm rounded-2xl"
                style={{
                  borderColor: error ? 'var(--fm-red)' : theme.cardBorder,
                }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                style={{ color: 'var(--fm-muted)' }}
                aria-label="Toggle passcode visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="text-xs font-semibold text-center" style={{ color: 'var(--fm-red)' }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.985]"
              style={{
                background: theme.buttonBg,
                color: '#07101e',
                boxShadow: theme.buttonShadow,
              }}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {busy
                  ? isBn ? 'যাচাই হচ্ছে...' : 'Verifying...'
                  : isBn ? 'ওয়ার্কস্পেস আনলক করুন' : 'Unlock Workspace'}
              </span>
            </button>
          </form>

          {/* Lock Screen Atmosphere Customizer */}
          <div
            className="mt-6 pt-4 border-t flex items-center justify-between gap-2 flex-wrap"
            style={{ borderColor: 'var(--fm-line)' }}
          >
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--fm-muted)' }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: theme.badgeColor }} />
              <span>{isBn ? 'লক থিম:' : 'Lock Theme:'}</span>
            </span>

            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl border"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              {(Object.keys(LOCK_THEMES) as LockThemeId[]).map((id) => {
                const item = LOCK_THEMES[id];
                const active = lockTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectTheme(id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                    style={{
                      background: active ? 'var(--fm-surface-2)' : 'transparent',
                      color: active ? 'var(--fm-text)' : 'var(--fm-muted)',
                      border: active ? `1px solid ${item.cardBorder}` : '1px solid transparent',
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: item.dot }}
                    />
                    <span>{isBn ? item.labelBn : item.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-medium"
            style={{ color: 'var(--fm-muted)' }}
          >
            <Sparkles className="w-3 h-3" style={{ color: theme.badgeColor }} />
            <span>{isBn ? 'ZIHNORA সুরক্ষিত ব্যক্তিগত ভল্ট' : 'ZIHNORA Protected Sanctuary'}</span>
          </div>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
};
