import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import type { Language } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';

interface LockScreenProps {
  ownerName: string;
  language: Language;
  onVerify: (passcode: string) => Promise<boolean>;
}

export const LockScreen: React.FC<LockScreenProps> = ({ ownerName, language, onVerify }) => {
  const [passcode, setPasscode] = useState('');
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
    <div className="fm-overlay fixed inset-0 z-90 flex items-center justify-center p-5">
      <div className="fm-card w-full max-w-md p-7 text-center">
        <div className="flex justify-center mb-3">
          <ZihnoraLogo size={54} animated showHalo />
        </div>
        <div
          className={`text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 ${isBn ? 'tracking-normal' : 'tracking-[0.16em]'}`}
          style={{ color: 'var(--fm-muted)' }}
        >
          <Lock className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
          <span>{isBn ? 'ব্যক্তিগত লক সক্রিয়' : 'PERSONAL LOCK ACTIVE'}</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold mt-2 tracking-tight">
          {ownerName || 'ZIHNORA'}
        </h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
          {isBn
            ? 'আপনার ZIHNORA স্টাডি স্পেস আনলক করতে ব্যক্তিগত পাসকোড লিখুন।'
            : 'Enter your personal passcode to unlock your ZIHNORA study space.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3 text-left">
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={isBn ? 'পাসকোড লিখুন...' : 'Enter passcode...'}
            className="fm-input w-full px-4 py-3 text-sm"
            autoFocus
          />
          {error && (
            <div className="text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="fm-btn-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busy ? (isBn ? 'যাচাই হচ্ছে...' : 'Verifying...') : isBn ? 'আনলক করুন' : 'Unlock Space'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
