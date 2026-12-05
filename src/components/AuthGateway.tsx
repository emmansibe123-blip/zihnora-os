import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import type { Language, LocalAccount } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';
import {
  CREATOR_ADMIN_LOCAL_HASH_KEY,
  compressAvatarImage,
  hashPasscode,
} from '../utils/storage';
import {
  getGoogleAuthErrorMessage,
  isVerifiedCreatorUser,
  signInWithGooglePopup,
} from '../firebase';
import { HeroSpatialMockup } from './landing/HeroSpatialMockup';
import { LiveFocusStudioSandbox } from './landing/LiveFocusStudioSandbox';
import { Bento2Grid } from './landing/Bento2Grid';
import { HolographicIDGenerator } from './landing/HolographicIDGenerator';

const RESERVED_CREATOR_HANDLES = new Set(['creator', 'emmansibe123@gmail.com']);

interface AuthGatewayProps {
  language: Language;
  accounts: LocalAccount[];
  onAuthenticated: (account: LocalAccount, isNewSignup: boolean) => void;
  onContinueGuest: () => void;
  onToggleLanguage: () => void;
}

const GoogleLogoSvg: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  language,
  accounts,
  onAuthenticated,
  onContinueGuest,
  onToggleLanguage,
}) => {
  const isBn = language === 'bn';
  const [mode, setMode] = useState<'login' | 'signup' | 'creator'>(
    accounts.length === 0 ? 'signup' : 'login'
  );
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState(
    accounts.length > 0 && !RESERVED_CREATOR_HANDLES.has(accounts[0]?.username?.toLowerCase() ?? '')
      ? accounts[0].username
      : ''
  );
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [creatorPasscode, setCreatorPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Explicit Developer/Creator mode unlock ONLY via URL (#creator, ?creator=1, ?dev=1) or Ctrl+Shift+Alt+D.
  // No logo multi-tap unlock exists anywhere. Creator can also sign in directly from the normal Sign In tab
  // using username "creator" or "emmansibe123@gmail.com" + the server CREATOR_ADMIN_PASSCODE.
  const [devUnlocked, setDevUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('dev') === '1' ||
      params.get('creator') === '1' ||
      window.location.hash.toLowerCase() === '#creator'
    );
  });

  useEffect(() => {
    if (devUnlocked) {
      setMode('creator');
    }
  }, [devUnlocked]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDevUnlocked(true);
        setMode('creator');
        setError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [googleBusy, setGoogleBusy] = useState(false);

  const handleSwitchMode = (nextMode: 'login' | 'signup' | 'creator') => {
    setMode(nextMode);
    setError(null);
    setPassword('');
    setCreatorPasscode('');
    if (nextMode === 'signup') {
      setFullName('');
      setUsername('');
      setContact('');
      setAvatarDataUrl(null);
    } else if (nextMode === 'login') {
      const firstRegular = accounts.find(
        (a) => !RESERVED_CREATOR_HANDLES.has(a.username.toLowerCase())
      );
      setUsername(firstRegular?.username ?? '');
    }
  };

  const handleRealGoogleLogin = async () => {
    if (googleBusy || busy) return;
    setError(null);
    setGoogleBusy(true);
    try {
      const fbUser = await signInWithGooglePopup();
      if (!fbUser) {
        // Browser is redirecting to Google Sign-In page
        return;
      }
      const email = fbUser.email || '';
      const isCreator = isVerifiedCreatorUser(fbUser);
      const googleAccount: LocalAccount = {
        id: fbUser.uid,
        username: email.split('@')[0] || 'google_user',
        contact: email,
        email,
        fullName: fbUser.displayName || (isCreator ? 'EM Mansibe (Creator)' : 'Google Scholar'),
        passwordHash: '',
        createdAt: Date.now(),
        avatarDataUrl: fbUser.photoURL || null,
        role: isCreator ? 'admin' : 'user',
        authProvider: 'google',
      };
      onAuthenticated(googleAccount, false);
    } catch (err: unknown) {
      console.error('Google login error:', err);
      setError(getGoogleAuthErrorMessage(err, isBn));
    } finally {
      setGoogleBusy(false);
    }
  };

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

  const authenticateCreatorPasscode = async (pass: string) => {
    let verified = false;
    let serverConfigured = false;
    const apiBase = import.meta.env?.VITE_API_BASE_URL || '';

    if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
      try {
        const res = await fetch(`${apiBase}/api/admin/auth`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: pass }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          serverConfigured?: boolean;
          error?: string;
        };
        serverConfigured = Boolean(data.serverConfigured);
        if (serverConfigured) {
          if (res.ok && data.ok) {
            verified = true;
          } else {
            setError(
              isBn ? 'ক্রিয়েটর পাসকোড সঠিক নয়।' : data.error || 'Invalid Creator passcode.'
            );
            return false;
          }
        }
      } catch {
        serverConfigured = false;
      }
    }

    if (!serverConfigured) {
      const isLocalOfflineFile =
        typeof window !== 'undefined' && window.location.protocol === 'file:';
      const submittedHash = await hashPasscode(`creator-admin::${pass}`);
      const storedHash = localStorage.getItem(CREATOR_ADMIN_LOCAL_HASH_KEY);

      if (isLocalOfflineFile && storedHash && storedHash === submittedHash) {
        verified = true;
      } else if (!isLocalOfflineFile) {
        setError(
          isBn
            ? 'সার্ভারে CREATOR_ADMIN_PASSCODE সেট করা নেই। হোস্টিং Environment Variables / Secrets-এ CREATOR_ADMIN_PASSCODE যোগ করুন।'
            : 'Server CREATOR_ADMIN_PASSCODE is not configured. Add CREATOR_ADMIN_PASSCODE in your Environment Variables / Secrets.'
        );
        return false;
      } else {
        setError(
          isBn
            ? 'অফলাইন ফাইলে ক্রিয়েটর মোড খুলতে আগে অনলাইন সার্ভারে অন্তত একবার ভেরিফাই করতে হবে।'
            : 'Verify once online with your server Creator passcode before unlocking offline.'
        );
        return false;
      }
    } else if (verified) {
      const verifiedHash = await hashPasscode(`creator-admin::${pass}`);
      localStorage.setItem(CREATOR_ADMIN_LOCAL_HASH_KEY, verifiedHash);
    }

    if (verified) {
      const creatorAccount: LocalAccount = {
        id: 'creator-admin',
        username: 'creator',
        contact: 'emmansibe123@gmail.com',
        email: 'emmansibe123@gmail.com',
        fullName: 'EM Mansibe (Creator)',
        passwordHash: await hashPasscode(pass),
        createdAt: Date.now(),
        avatarDataUrl: null,
        role: 'admin',
        authProvider: 'local',
      };
      onAuthenticated(creatorAccount, false);
      return true;
    }
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'creator') {
      const pass = creatorPasscode.trim();
      if (pass.length < 4) {
        setError(
          isBn
            ? 'ক্রিয়েটর পাসকোড দিন (কমপক্ষে ৪ অক্ষর)।'
            : 'Please enter the Creator passcode (min 4 characters).'
        );
        return;
      }

      setBusy(true);
      try {
        await authenticateCreatorPasscode(pass);
      } finally {
        setBusy(false);
      }
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password.trim()) {
      setError(isBn ? 'ইউজারনেম ও পাসওয়ার্ড দিন।' : 'Please enter username and password.');
      return;
    }

    setBusy(true);
    try {
      // Seamless & secure Creator login directly from the standard Sign In tab
      // when using the reserved Creator handle + server CREATOR_ADMIN_PASSCODE
      if (mode === 'login' && RESERVED_CREATOR_HANDLES.has(cleanUsername)) {
        await authenticateCreatorPasscode(password.trim());
        return;
      }

      const passwordHash = await hashPasscode(password);

      if (mode === 'signup') {
        if (RESERVED_CREATOR_HANDLES.has(cleanUsername)) {
          setError(
            isBn
              ? 'এই ইউজারনেমটি নির্মাতার জন্য সংরক্ষিত — অন্য একটি ইউজারনেম দিন।'
              : 'This username is reserved. Please choose a different username.'
          );
          return;
        }
        if (!fullName.trim()) {
          setError(isBn ? 'আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
          return;
        }
        if (password.trim().length < 4) {
          setError(isBn ? 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' : 'Password must be at least 4 characters.');
          return;
        }
        const existing = accounts.find((a) => a.username.toLowerCase() === cleanUsername);
        if (existing) {
          setError(isBn ? 'এই ইউজারনেমটি আগেই তৈরি করা হয়েছে। লগইন করুন।' : 'Username already exists. Please log in.');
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
          role: 'user',
          authProvider: 'local',
        };
        onAuthenticated(newAccount, true);
      } else {
        const matched = accounts.find((a) => a.username.toLowerCase() === cleanUsername);
        if (!matched || matched.passwordHash !== passwordHash) {
          setError(isBn ? 'ইউজারনেম বা পাসওয়ার্ড মেলেনি।' : 'Invalid username or password.');
          return;
        }
        onAuthenticated({ ...matched, role: 'user' }, false);
      }
    } finally {
      setBusy(false);
    }
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col gap-12 sm:gap-16 px-4 sm:px-8 pt-24 pb-12 fm-holo-grid">
      {/* Orbital Holographic Background Layers (desktop only to prevent mobile GPU lag) */}
      <div className="pointer-events-none fixed inset-0 hidden md:flex items-center justify-center overflow-hidden">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          className="w-[640px] h-[640px] rounded-full border border-dashed opacity-15"
          style={{ borderColor: 'var(--fm-accent)' }}
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
          className="absolute w-[440px] h-[440px] rounded-full border opacity-20"
          style={{ borderColor: 'var(--fm-cyan)' }}
        />
      </div>

      {/* Floating 2026 Liquid Glass Header Dock */}
      <header className="fixed top-3 left-0 right-0 z-30 px-4">
        <div className="max-w-[1160px] mx-auto fm-dynamic-pill rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ZihnoraLogo size={32} className="shrink-0" />
            <div className="min-w-0">
              <div className="font-display font-extrabold text-base tracking-tight leading-none">
                ZIHNORA
              </div>
              <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--fm-cyan)' }}>
                {isBn ? 'পার্সোনাল স্টাডি ও সালাত ওএস' : 'Study · Salah · Focus OS'}
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1.5 text-xs font-bold">
            {[
              { id: 'sandbox', label: isBn ? 'লাইভ স্যান্ডবক্স' : 'Live Sandbox' },
              { id: 'features', label: isBn ? 'বৈশিষ্ট্যসমূহ' : 'Features' },
              { id: 'scholar-id', label: isBn ? 'স্কলার আইডি' : 'Scholar ID' },
              { id: 'auth-card', label: isBn ? 'সাইন ইন' : 'Sign In' },
            ].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="px-3 py-1.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--fm-text)' }}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'English' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('auth-card')}
              className="hidden sm:inline-flex fm-btn-primary px-3.5 py-1.5 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'শুরু করুন' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION: Left Spatial Showcase + Right Auth Gateway Card */}
      <section className="relative z-10 w-full max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Hero Headline + Spatial 3D App Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              {isBn
                ? 'মনোযোগ, সালাত ও দৈনিক পড়াশোনার একক কেন্দ্র।'
                : 'Deep Focus, Salah & Academic Discipline in One Space.'}
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed max-w-xl" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'লগইন করার আগেই নিচে লাইভ টাইমার, অ্যাম্বিয়েন্ট সাউন্ড, বাংলা AI OCR এবং ৩ডি স্কলার আইডি সরাসরি চালিয়ে দেখো — অথবা সাইন ইন করে নিজের পড়াশোনা শুরু করো।'
                : 'Experience the live deep-focus timer, Web Audio ambient engine, Bangla AI OCR preview, and 3D Scholar ID right below—or sign in to launch your personal workspace.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('sandbox')}
                className="fm-btn-primary px-4 py-2.5 text-xs font-extrabold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{isBn ? 'লাইভ ডেমো চালিয়ে দেখো' : 'Try Interactive Sandbox'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onContinueGuest}
                className="fm-btn-secondary px-4 py-2.5 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {isBn ? 'গেস্ট হিসেবে প্রবেশ →' : 'Quick Guest Entry →'}
              </button>
            </div>
          </div>

          <HeroSpatialMockup language={language} />
        </motion.div>

        {/* Right: Liquid Glass Interactive Auth Card */}
        <motion.div
          id="auth-card"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 fm-card p-6 sm:p-8 flex flex-col justify-center"
        >
          <div className="mb-4 pb-3 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--fm-line)' }}>
            <div>
              <h2 className="font-display text-lg font-extrabold">
                {isBn ? 'তোমার ZIHNORA ওয়ার্কস্পেসে প্রবেশ করো' : 'Access Your ZIHNORA Workspace'}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'সব প্রগ্রেস, সালাত ও নোট স্বয়ংক্রিয়ভাবে সিঙ্ক থাকবে।'
                  : 'Sync study progress, live exams, notes & Salah logs securely.'}
              </p>
            </div>
          </div>

          {/* Quick Google (Firebase Auth) Sign In Button */}
          <div className="mb-4">
            <button
              type="button"
              disabled={googleBusy || busy}
              onClick={handleRealGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl border bg-white text-slate-900 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 cursor-pointer hover:bg-slate-100 transition-colors shadow-xs whitespace-nowrap disabled:opacity-60"
            >
              <GoogleLogoSvg />
              <span>
                {googleBusy
                  ? isBn ? 'Google যাচাই হচ্ছে...' : 'Connecting Google...'
                  : isBn ? 'Google দিয়ে লগইন' : 'Login with Google'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 my-2">
            <div className="h-px flex-1" style={{ background: 'var(--fm-line)' }} />
            <span className="text-[11px] font-semibold uppercase" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'অথবা অ্যাকাউন্ট দিয়ে' : 'or with account'}
            </span>
            <div className="h-px flex-1" style={{ background: 'var(--fm-line)' }} />
          </div>

          {/* Mode Tabs: Sign In | Create Account (Creator tab hidden unless developer unlocked) */}
          <div
            className={`grid p-1 rounded-xl border my-4 gap-1 ${devUnlocked ? 'grid-cols-3' : 'grid-cols-2'}`}
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
          >
            {[
              { id: 'login' as const, label: isBn ? 'সাইন ইন' : 'Sign In', icon: <Lock className="w-3.5 h-3.5" /> },
              { id: 'signup' as const, label: isBn ? 'সাইন আপ' : 'Create Account', icon: <UserPlus className="w-3.5 h-3.5" /> },
              ...(devUnlocked
                ? [{ id: 'creator' as const, label: isBn ? 'ক্রিয়েটর' : 'Creator', icon: <ShieldCheck className="w-3.5 h-3.5" /> }]
                : []),
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSwitchMode(tab.id)}
                  className="relative py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    background: active
                      ? 'linear-gradient(135deg, var(--fm-accent), var(--fm-accent-strong))'
                      : 'transparent',
                    color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                  }}
                >
                  <span className="flex items-center justify-center gap-1.5">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={mode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleSubmit}
              autoComplete="off"
              className="space-y-4"
            >
              {mode === 'creator' ? (
                <div className="space-y-3">
                  <div
                    className="p-3.5 rounded-xl border text-xs leading-relaxed"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                  >
                    <strong className="block mb-1" style={{ color: 'var(--fm-gold)' }}>
                      {isBn ? 'নির্মাতা ও ডেভেলপার মোড (Admin)' : 'Creator & Developer Studio Access'}
                    </strong>
                    {isBn
                      ? 'ক্রিয়েটর পাসকোড দিয়ে প্রবেশ করলে কনটেন্ট আপলোডার, CSV/MD রিপোর্ট, এবং ডেভেলপার টুলস চালু হবে।'
                      : 'Enter your Creator Admin passcode to unlock Content Studio, CSV/Markdown exports, and developer tools.'}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'ক্রিয়েটর পাসকোড' : 'Creator Admin Passcode'}
                    </label>
                    <div className="relative">
                      <KeyRound
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--fm-gold)' }}
                      />
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={creatorPasscode}
                        onChange={(e) => setCreatorPasscode(e.target.value)}
                        autoComplete="off"
                        placeholder="••••••"
                        className="fm-input w-full pl-9 pr-10 py-2.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                        style={{ color: 'var(--fm-muted)' }}
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {mode === 'signup' && (
                    <div className="flex items-center gap-4">
                      <label
                        className="relative w-14 h-14 rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden shrink-0 hover:opacity-90"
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
                          autoComplete="off"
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
                          name={mode === 'signup' ? 'zihnora-new-username' : 'username'}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          autoComplete={mode === 'signup' ? 'off' : 'username'}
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
                          name="zihnora-new-contact"
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          autoComplete="off"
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
                        name={mode === 'signup' ? 'zihnora-new-password' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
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
                        {isBn ? 'সংরক্ষিত প্রোফাইল:' : 'Saved profiles:'}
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
                </>
              )}

              {error && (
                <div
                  className="text-xs font-semibold px-3 py-2 rounded-lg border break-words"
                  style={{
                    background: 'rgba(255, 146, 155, 0.1)',
                    borderColor: 'var(--fm-red)',
                    color: 'var(--fm-red)',
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="fm-btn-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {busy
                    ? isBn ? 'প্রবেশ করা হচ্ছে...' : 'Authenticating...'
                    : mode === 'creator'
                      ? isBn ? 'ক্রিয়েটর হিসেবে প্রবেশ করুন' : 'Enter Creator Mode'
                      : mode === 'signup'
                        ? isBn ? 'অ্যাকাউন্ট তৈরি ও প্রবেশ করুন' : 'Create Account & Enter'
                        : isBn ? 'সাইন ইন করুন' : 'Sign In to Workspace'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          </AnimatePresence>

          <div className="mt-5 pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--fm-line)' }}>
            <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'অ্যাকাউন্ট ছাড়াই টেস্ট করতে:' : 'Explore without signing up:'}
            </span>
            <button
              type="button"
              onClick={onContinueGuest}
              className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {isBn ? 'গেস্ট / কুইক এন্ট্রি →' : 'Quick Guest Entry →'}
            </button>
          </div>
        </motion.div>
      </section>

      {/* Interactive 4-Tab Live Simulation Sandbox */}
      <div id="sandbox" className="relative z-10 scroll-mt-24">
        <LiveFocusStudioSandbox language={language} />
      </div>

      {/* Bento 2.0 Asymmetric Feature Showcase */}
      <div id="features" className="relative z-10 scroll-mt-24">
        <Bento2Grid language={language} />
      </div>

      {/* Interactive 3D Holographic Scholar ID Generator */}
      <div id="scholar-id" className="relative z-10 scroll-mt-24">
        <HolographicIDGenerator language={language} />
      </div>

      <footer
        className="relative z-10 text-center text-[11px] tracking-wide px-4 pt-4 border-t max-w-[1160px] w-full mx-auto space-y-1"
        style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
      >
        <p className="font-semibold" style={{ color: 'var(--fm-text)' }}>
          © 2026 ZIHNORA | Created by Ertisham Mottaki Mansibe (EM Mansibe)
        </p>
        <p>Main Concept Builder: Ertisham Mottaki Mansibe · AI-Assisted Development: Google AI Studio</p>
      </footer>
    </div>
  );
};
