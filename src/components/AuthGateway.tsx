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
  X,
} from 'lucide-react';
import type { Language, LocalAccount } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';
import {
  CREATOR_ADMIN_LOCAL_HASH_KEY,
  compressAvatarImage,
  hashPasscode,
} from '../utils/storage';
import {
  isVerifiedCreatorUser,
  signInWithGooglePopup,
} from '../firebase';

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

const AppleLogoSvg: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="shrink-0">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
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
  const [username, setUsername] = useState(accounts[0]?.username ?? '');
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

  // Social quick sign-in modal state (Apple offline fallback) — strictly standard user role
  const [socialProvider, setSocialProvider] = useState<'apple' | null>(null);
  const [socialName, setSocialName] = useState('');
  const [socialEmail, setSocialEmail] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleRealGoogleLogin = async () => {
    if (googleBusy || busy) return;
    setError(null);

    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      setError(
        isBn
          ? 'অফলাইন HTML ফাইলে Google পপআপ কাজ করে না। অনলাইন ওয়েবসাইটে খুলুন অথবা নিচ থেকে অফলাইন অ্যাকাউন্ট/গেস্ট ব্যবহার করুন।'
          : 'Google Sign-In requires an online web origin. Use local Sign In or Quick Guest Entry offline.'
      );
      return;
    }

    setGoogleBusy(true);
    try {
      const fbUser = await signInWithGooglePopup();
      const email = (fbUser.email || '').trim().toLowerCase();
      const isCreator = isVerifiedCreatorUser(fbUser);
      const derivedUsername =
        (email.split('@')[0] || 'scholar')
          .replace(/[^a-z0-9_]/gi, '')
          .slice(0, 18) || `scholar${Date.now().toString().slice(-4)}`;

      const googleAccount: LocalAccount = {
        id: fbUser.uid,
        username: isCreator ? 'creator' : derivedUsername,
        contact: email,
        email,
        fullName:
          fbUser.displayName?.trim() ||
          (isCreator ? 'EM Mansibe (Creator)' : email.split('@')[0] || 'Scholar'),
        passwordHash: '',
        createdAt: Date.now(),
        avatarDataUrl: fbUser.photoURL ?? null,
        role: isCreator ? 'admin' : 'user',
        authProvider: 'google',
      };
      onAuthenticated(googleAccount, false);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError(
          isBn
            ? 'Google লগইন পপআপটি বন্ধ করা হয়েছে।'
            : 'Google sign-in popup was closed before finishing.'
        );
      } else if (code === 'auth/popup-blocked') {
        setError(
          isBn
            ? 'ব্রাউজার পপআপ ব্লক করেছে — অনুগ্রহ করে পপআপ Allow করে আবার ক্লিক করুন।'
            : 'Popup blocked by browser. Allow popups for this site and try again.'
        );
      } else {
        setError(
          isBn
            ? 'Google লগইন সম্পন্ন করা যায়নি। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।'
            : 'Could not complete Google Sign-In. Please check your connection and try again.'
        );
      }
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

  const handleSocialConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!socialProvider) return;
    const cleanEmail = socialEmail.trim().toLowerCase();
    const cleanName = socialName.trim();
    if (!cleanName || !cleanEmail.includes('@')) {
      setError(
        isBn
          ? 'সঠিক নাম ও ইমেইল ঠিকানা লিখুন।'
          : 'Please enter your valid name and email address.'
      );
      return;
    }

    // Social quick-connect is ALWAYS restricted to standard 'user' role (never grants admin)
    const existing = accounts.find(
      (a) =>
        (a.email && a.email.toLowerCase() === cleanEmail) ||
        a.contact.toLowerCase() === cleanEmail
    );
    if (existing) {
      onAuthenticated(
        { ...existing, authProvider: socialProvider, role: 'user' },
        false
      );
      return;
    }

    const derivedUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '').slice(0, 18) || `scholar${Date.now().toString().slice(-4)}`;
    const newAccount: LocalAccount = {
      id: `usr-${socialProvider}-${Date.now()}`,
      username: derivedUsername,
      contact: cleanEmail,
      email: cleanEmail,
      fullName: cleanName,
      passwordHash: await hashPasscode(`${socialProvider}::${cleanEmail}::${Date.now()}`),
      createdAt: Date.now(),
      avatarDataUrl: null,
      role: 'user',
      authProvider: socialProvider,
    };
    setSocialProvider(null);
    onAuthenticated(newAccount, true);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col items-center justify-center gap-5 p-4 sm:p-8 fm-holo-grid">
      {/* Orbital Holographic Background Layers */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          className="w-[620px] h-[620px] rounded-full border border-dashed opacity-15"
          style={{ borderColor: 'var(--fm-accent)' }}
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
          className="absolute w-[420px] h-[420px] rounded-full border opacity-20"
          style={{ borderColor: 'var(--fm-cyan)' }}
        />
      </div>

      {/* Top right language switcher */}
      <button
        type="button"
        onClick={onToggleLanguage}
        className="fixed top-4 right-4 z-20 fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
      >
        {isBn ? 'English' : 'বাংলা'}
      </button>

      {/* Main Holographic Card */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[980px] grid grid-cols-1 lg:grid-cols-12 fm-card overflow-hidden"
      >
        {/* Left Identity Showcase */}
        <div
          className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r"
          style={{
            background: 'var(--fm-hero-bg)',
            borderColor: 'var(--fm-line)',
          }}
        >
          <div>
            <div className="flex items-center gap-3">
              <ZihnoraLogo size={46} />
              <div>
                <div className="font-display font-extrabold text-2xl tracking-tight">
                  ZIHNORA
                </div>
                <div className="text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? 'পার্সোনাল স্টাডি ও সালাত ওএস' : 'Personal Study & Salah OS'}
                </div>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-[26px] font-bold leading-snug mt-7">
              {isBn
                ? 'মনোযোগ, সালাত ও দৈনিক পড়াশোনার একক কেন্দ্র।'
                : 'Deep Focus, Salah & Academic Discipline in One Space.'}
            </h1>
            <p className="text-xs mt-3 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'সাইন ইন করে আপনার পড়াশোনার প্রগ্রেস, অনলাইন ক্লাস ও নোট নিরাপদ রাখুন।'
                : 'Sign in or create a Scholar profile to keep your study streaks, notes & Salah logs safe.'}
            </p>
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
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
          {/* Quick Google (Firebase Auth) & Apple Sign In Buttons */}
          <div className="space-y-2.5 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={googleBusy || busy}
                onClick={handleRealGoogleLogin}
                className="w-full py-2.5 px-3.5 rounded-xl border bg-white text-slate-900 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 cursor-pointer hover:bg-slate-100 transition-colors shadow-xs whitespace-nowrap disabled:opacity-60"
              >
                <GoogleLogoSvg />
                <span>
                  {googleBusy
                    ? isBn ? 'Google যাচাই হচ্ছে...' : 'Connecting Google...'
                    : isBn ? 'Google দিয়ে লগইন' : 'Login with Google'}
                </span>
              </button>

              <button
                type="button"
                disabled={googleBusy || busy}
                onClick={() => {
                  setError(null);
                  setSocialProvider('apple');
                }}
                className="w-full py-2.5 px-3.5 rounded-xl border bg-black text-white border-white/20 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 cursor-pointer hover:bg-neutral-900 transition-colors shadow-xs whitespace-nowrap disabled:opacity-60"
              >
                <AppleLogoSvg />
                <span>{isBn ? 'Apple দিয়ে লগইন' : 'Login with Apple'}</span>
              </button>
            </div>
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
                  onClick={() => {
                    setMode(tab.id);
                    setError(null);
                  }}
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

      {/* Apple Quick Profile Modal */}
      {socialProvider && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSocialProvider(null)}
        >
          <form
            onSubmit={handleSocialConfirm}
            onClick={(e) => e.stopPropagation()}
            className="fm-card w-full max-w-sm p-6 space-y-4"
            style={{ background: 'var(--fm-surface)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 font-display text-base font-extrabold">
                <AppleLogoSvg />
                <span>
                  {isBn ? 'Apple ID সংযোগ' : 'Continue with Apple'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSocialProvider(null)}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'আপনার নাম ও ইমেইল দিন — আপনার ডিভাইসে দ্রুত প্রোফাইল তৈরি ও লিঙ্ক হয়ে যাবে।'
                : 'Confirm your display name and email to bind your Scholar profile instantly.'}
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'আপনার নাম' : 'Display Name'}
              </label>
              <input
                type="text"
                value={socialName}
                onChange={(e) => setSocialName(e.target.value)}
                placeholder={isBn ? 'যেমন: মো. তানভীর' : 'e.g., Tanvir Ahmed'}
                className="fm-input w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                Apple ID Email
              </label>
              <input
                type="email"
                value={socialEmail}
                onChange={(e) => setSocialEmail(e.target.value)}
                placeholder="name@icloud.com"
                className="fm-input w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <button type="submit" className="fm-btn-primary w-full py-2.5 text-xs font-bold cursor-pointer">
              {isBn ? 'নিশ্চিত ও প্রবেশ করুন' : 'Confirm & Continue'}
            </button>
          </form>
        </div>
      )}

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
