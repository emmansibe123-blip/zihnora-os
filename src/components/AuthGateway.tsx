import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Lock,
  User,
  UserPlus,
} from 'lucide-react';
import type { Language, LocalAccount } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';
import { compressAvatarImage, hashPasscode } from '../utils/storage';

interface AuthGatewayProps {
  language: Language;
  accounts: LocalAccount[];
  onAuthenticated: (account: LocalAccount, isNewSignup: boolean) => void;
  onContinueGuest: () => void;
  onToggleLanguage: () => void;
}

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  language,
  accounts,
  onAuthenticated,
  onContinueGuest,
  onToggleLanguage,
}) => {
  const isBn = language === 'bn';
  const [mode, setMode] = useState<'login' | 'signup'>(accounts.length === 0 ? 'signup' : 'login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState(accounts[0]?.username ?? '');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarDataUrl(compressed);
    } catch {
      setError(isBn ? 'ছবিটি প্রসেস করা যায়নি।' : 'Could not process selected image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password.trim()) {
      setError(isBn ? 'ইউজারনেম ও পাসওয়ার্ড দিন।' : 'Please enter username and password.');
      return;
    }

    setBusy(true);
    try {
      const passwordHash = await hashPasscode(password);

      if (mode === 'signup') {
        if (!fullName.trim()) {
          setError(isBn ? 'আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
          setBusy(false);
          return;
        }
        if (password.trim().length < 4) {
          setError(isBn ? 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' : 'Password must be at least 4 characters.');
          setBusy(false);
          return;
        }
        const existing = accounts.find((a) => a.username.toLowerCase() === cleanUsername);
        if (existing) {
          setError(isBn ? 'এই ইউজারনেমটি আগেই তৈরি করা হয়েছে। লগইন করুন।' : 'Username already exists. Please log in.');
          setBusy(false);
          return;
        }
        const newAccount: LocalAccount = {
          id: `usr-${Date.now()}`,
          username: cleanUsername,
          contact: contact.trim(),
          fullName: fullName.trim(),
          passwordHash,
          createdAt: Date.now(),
          avatarDataUrl,
        };
        onAuthenticated(newAccount, true);
      } else {
        const matched = accounts.find((a) => a.username.toLowerCase() === cleanUsername);
        if (!matched || matched.passwordHash !== passwordHash) {
          setError(isBn ? 'ইউজারনেম বা পাসওয়ার্ড মেলেনি।' : 'Invalid username or password.');
          setBusy(false);
          return;
        }
        onAuthenticated(matched, false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col items-center justify-center gap-5 p-4 sm:p-8 fm-holo-grid">
      {/* Orbital Holographic Background Layers */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          className="w-[640px] h-[640px] rounded-full border border-dashed opacity-20"
          style={{ borderColor: 'var(--fm-accent)' }}
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
          className="absolute w-[440px] h-[440px] rounded-full border opacity-25"
          style={{ borderColor: 'var(--fm-cyan)' }}
        />
        <motion.div
          animate={{ scale: [1, 1.12, 1], opacity: [0.22, 0.36, 0.22] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute w-[340px] h-[340px] rounded-full blur-3xl"
          style={{ background: 'var(--fm-accent-soft)' }}
        />
      </div>

      {/* Top right language switcher */}
      <button
        type="button"
        onClick={onToggleLanguage}
        className="fixed top-5 right-5 z-20 fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
      >
        {isBn ? 'English' : 'বাংলা'}
      </button>

      {/* Main Holographic Card */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-12 fm-card overflow-hidden"
      >
        {/* Left Futuristic Identity Showcase */}
        <div
          className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r"
          style={{
            background: 'var(--fm-hero-bg)',
            borderColor: 'var(--fm-line)',
          }}
        >
          {/* Animated kinetic scanline */}
          <motion.div
            animate={{ y: ['-100%', '220%'] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-x-0 h-20 opacity-20"
            style={{
              background:
                'linear-gradient(180deg, transparent, var(--fm-cyan), transparent)',
            }}
          />

          <div>
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 }}
              className="flex items-center gap-3"
            >
              <ZihnoraLogo size={46} />
              <div>
                <div className="font-display font-extrabold text-2xl tracking-tight">
                  ZIHNORA
                </div>
                <div className="text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? 'পার্সোনাল স্টাডি ও সালাত ওএস' : 'Personal Study & Salah OS'}
                </div>
              </div>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="font-display text-2xl sm:text-[26px] font-extrabold leading-tight mt-7"
            >
              {isBn
                ? 'মনোযোগ, সালাত ও দৈনিক পড়াশোনার একক কেন্দ্র।'
                : 'Deep Focus, Salah & Academic Discipline in One Space.'}
            </motion.h1>
          </div>

          <div className="mt-8 space-y-1.5 text-[11px]" style={{ color: 'var(--fm-muted)' }}>
            <p className="font-semibold" style={{ color: 'var(--fm-text)' }}>
              Created &amp; Conceptualized by EM Mansibe
            </p>
            <p>AI-Assisted Development: Google AI Studio</p>
            <p className="italic">Designed with purpose. Built for focus, Salah and learning.</p>
          </div>
        </div>

        {/* Right Interactive Auth Form */}
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
          {/* Animated Mode Tabs */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl border mb-6"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="relative py-2.5 text-xs sm:text-sm font-bold rounded-lg cursor-pointer transition-colors"
              style={{
                color: mode === 'login' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              {mode === 'login' && (
                <motion.span
                  layoutId="authTabIndicator"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-lg"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--fm-accent), var(--fm-accent-strong))',
                  }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2">
                <Lock className="w-3.5 h-3.5" />
                <span>{isBn ? 'লগইন (Log In)' : 'Log In'}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className="relative py-2.5 text-xs sm:text-sm font-bold rounded-lg cursor-pointer transition-colors"
              style={{
                color: mode === 'signup' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              {mode === 'signup' && (
                <motion.span
                  layoutId="authTabIndicator"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-lg"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--fm-accent), var(--fm-accent-strong))',
                  }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2">
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isBn ? 'সাইন আপ (Sign Up)' : 'Sign Up'}</span>
              </span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={mode}
              initial={{ opacity: 0, x: mode === 'signup' ? 18 : -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: mode === 'signup' ? -18 : 18 }}
              transition={{ duration: 0.25 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {mode === 'signup' && (
                <div className="flex items-center gap-4">
                  <label className="relative w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden shrink-0 hover:opacity-90 transition-opacity"
                    style={{ borderColor: 'var(--fm-accent)', background: 'var(--fm-input)' }}
                  >
                    {avatarDataUrl ? (
                      <img src={avatarDataUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                  <div className="flex-1">
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'পূর্ণ নাম (Student Name)' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isBn ? 'যেমন: মো. তানভীর আহমেদ' : 'e.g., Tanvir Ahmed'}
                      className="fm-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className={mode === 'login' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'ইউজারনেম' : 'Username'}
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--fm-muted)' }}
                    />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={isBn ? 'যেমন: tanvir07' : 'e.g., scholar01'}
                      className="fm-input w-full pl-9 pr-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'ইমেইল বা মোবাইল (ঐচ্ছিক)' : 'Email / Phone (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="name@example.com"
                      className="fm-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পাসওয়ার্ড / পিন' : 'Password / Passcode'}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--fm-muted)' }}
                  />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="fm-input w-full pl-9 pr-10 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--fm-muted)' }}
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {accounts.length > 0 && mode === 'login' && (
                <div>
                  <div className="text-[11px] font-semibold mb-1.5" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'সংরক্ষিত লোকাল প্রোফাইল:' : 'Saved local profiles:'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {accounts.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setUsername(acc.username)}
                        className="fm-btn-secondary px-2.5 py-1.5 text-xs flex items-center gap-2 cursor-pointer"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold overflow-hidden"
                          style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                        >
                          {acc.avatarDataUrl ? (
                            <img src={acc.avatarDataUrl} alt={acc.fullName} className="w-full h-full object-cover" />
                          ) : (
                            acc.fullName.charAt(0).toUpperCase()
                          )}
                        </span>
                        <span>@{acc.username}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <div
                  className="text-xs font-semibold px-3 py-2 rounded-lg border"
                  style={{
                    background: 'rgba(255, 146, 155, 0.1)',
                    borderColor: 'var(--fm-red)',
                    color: 'var(--fm-red)',
                  }}
                >
                  {error}
                </div>
              )}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                type="submit"
                disabled={busy}
                className="fm-btn-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {busy
                    ? isBn
                      ? 'প্রবেশ করা হচ্ছে...'
                      : 'Authenticating...'
                    : mode === 'signup'
                      ? isBn
                        ? 'ZIHNORA অ্যাকাউন্ট তৈরি ও প্রবেশ করুন'
                        : 'Create ZIHNORA Account & Enter'
                      : isBn
                        ? 'ওয়ার্কস্পেসে প্রবেশ করুন'
                        : 'Unlock ZIHNORA Workspace'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </motion.form>
          </AnimatePresence>

          <div className="mt-5 pt-4 border-t flex justify-end" style={{ borderColor: 'var(--fm-line)' }}>
            <button
              type="button"
              onClick={onContinueGuest}
              className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
            >
              {isBn ? 'গেস্ট / কুইক এন্ট্রি →' : 'Quick Guest Entry →'}
            </button>
          </div>
        </div>
      </motion.div>

      <footer
        className="relative z-10 text-center text-[11px] tracking-wide px-4 space-y-1"
        style={{ color: 'var(--fm-muted)' }}
      >
        <p className="font-semibold" style={{ color: 'var(--fm-text)' }}>
          © 2026 ZIHNORA | Created by Ertisham Mottaki Mansibe (EM Mansibe)
        </p>
        <p>Main Concept Builder: Ertisham Mottaki Mansibe · AI-Assisted Development: Google AI Studio</p>
      </footer>
    </div>
  );
};
