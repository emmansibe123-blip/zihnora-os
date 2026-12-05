import React, { useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import type { Language } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';

interface LockScreenProps {
  ownerName: string;
  language: Language;
  reducedMotion?: boolean;
  onVerify: (passcode: string) => Promise<boolean>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  ownerName,
  language,
  reducedMotion = false,
  onVerify,
}) => {
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isBn = language === 'bn';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError(isBn ? 'অনুগ্রহ করে পাসকোড দিন।' : 'Enter your personal passcode.');
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await onVerify(passcode);
    setBusy(false);
    if (!ok) {
      setError(isBn ? 'ভুল পাসকোড। আবার চেষ্টা করুন।' : 'Incorrect passcode. Please try again.');
    }
  };

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
      className="fm-overlay fixed inset-0 z-90 flex items-center justify-center p-5 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, var(--fm-accent-soft) 0%, var(--fm-bg) 72%)',
        backdropFilter: 'blur(26px)',
      }}
    >
      {/* Orbital Holographic Rings matching EntryTransition */}
      {!reducedMotion && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            className="w-[480px] h-[480px] rounded-full border border-dashed opacity-20"
            style={{ borderColor: 'var(--fm-accent)' }}
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            className="absolute w-[320px] h-[320px] rounded-full border opacity-25"
            style={{ borderColor: 'var(--fm-cyan)' }}
          />
        </div>
      )}

      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 fm-card w-full max-w-md p-7 sm:p-8 text-center"
      >
        <div className="flex justify-center mb-4">
          <ZihnoraLogo size={72} animated={!reducedMotion} showHalo={!reducedMotion} />
        </div>
        <div
          className={`text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 ${isBn ? 'tracking-normal' : 'tracking-[0.16em]'}`}
          style={{ color: 'var(--fm-gold)' }}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>{isBn ? 'ব্যক্তিগত লক সক্রিয়' : 'PERSONAL LOCK ACTIVE'}</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold mt-2 tracking-tight">
          {ownerName || 'ZIHNORA'}
        </h1>
        <p className="text-xs sm:text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
          {isBn
            ? 'আপনার ZIHNORA ওয়ার্কস্পেস আনলক করতে ব্যক্তিগত পাসকোড লিখুন।'
            : 'Enter your personal passcode to unlock your ZIHNORA study space.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5 text-left">
          <div className="relative">
            <Lock
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--fm-muted)' }}
            />
            <input
              type={showPass ? 'text' : 'password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={isBn ? 'পাসকোড লিখুন...' : 'Enter passcode...'}
              className="fm-input w-full pl-10 pr-10 py-3 text-sm"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Toggle passcode visibility"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {error && (
            <div className="text-xs font-semibold" style={{ color: 'var(--fm-red)' }}>
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="fm-btn-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {busy
                ? isBn ? 'যাচাই হচ্ছে...' : 'Verifying...'
                : isBn ? 'আনলক করুন' : 'Unlock Space'}
            </span>
          </button>
        </form>
      </motion.div>
      </motion.div>
    </MotionConfig>
  );
};
