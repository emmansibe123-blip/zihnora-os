import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookA,
  BookOpen,
  Calculator,
  ChartLine,
  ClipboardCheck,
  Clock,
  Cpu,
  Database,
  Gamepad2,
  HeartPulse,
  House,
  Layers,
  ListTodo,
  Lock,
  LogOut,
  Moon,
  MoonStar,
  Palette,
  PanelLeftClose,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language, NavSection, ThemeId } from '../types';
import { formatFocusDuration } from '../utils/storage';
import { ZihnoraLogo } from './ZihnoraLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  appName?: string;
  ownerName: string;
  avatarDataUrl: string | null;
  streak: number;
  todayMinutes: number;
  onlyMeEnabled: boolean;
  soundEnabled: boolean;
  isAdmin: boolean;
  language: Language;
  onToggleLanguage: () => void;
  onToggleSound: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
  onOpenCreatorStudio: () => void;
  onOpenCommandPalette: () => void;
  onOpenThemeSettings: () => void;
  currentTheme?: ThemeId;
  doodlePattern?: boolean;
  onSelectTheme?: (theme: ThemeId) => void;
  onToggleDoodlePattern?: () => void;
  onExportAppBackup: () => void;
  onOpenCalculator: () => void;
  onOpenScholarCard: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopOpen?: boolean;
  onCloseDesktop?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  appName,
  ownerName,
  avatarDataUrl,
  streak,
  todayMinutes,
  onlyMeEnabled,
  soundEnabled,
  isAdmin,
  language,
  onToggleLanguage,
  onToggleSound,
  onLockNow,
  onSignOut,
  onOpenCreatorStudio,
  onOpenThemeSettings,
  currentTheme,
  doodlePattern = true,
  onSelectTheme,
  onToggleDoodlePattern,
  onExportAppBackup,
  onOpenCalculator,
  onOpenScholarCard,
  mobileOpen,
  onCloseMobile,
  desktopOpen = true,
  onCloseDesktop,
}) => {
  const isBn = language === 'bn';
  const strictlyCreator = isAdmin;
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const themePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!themePopoverOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themePopoverRef.current && !themePopoverRef.current.contains(e.target as Node)) {
        setThemePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [themePopoverOpen]);

  const brandTitle = appName?.trim() || 'ZIHNORA';
  const sidebarOwnerLabel =
    !ownerName || ownerName === 'Student Scholar' || ownerName === 'My ZIHNORA Space'
      ? isBn
        ? 'নবাগত অভিযাত্রী'
        : 'Rising Explorer'
      : ownerName;

  const workspaceNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: isBn ? 'ড্যাশবোর্ড' : 'Overview', icon: <House className="w-4 h-4" /> },
    { id: 'focus', label: isBn ? 'ফোকাস ও ক্লাস' : 'Focus & Class', icon: <Clock className="w-4 h-4" /> },
    { id: 'salah', label: isBn ? 'সালাত ও কুরআন' : 'Salah & Quran', icon: <MoonStar className="w-4 h-4" /> },
    { id: 'planner', label: isBn ? 'স্টাডি ও একাডেমিক' : 'Study & Academic', icon: <ListTodo className="w-4 h-4" /> },
    { id: 'exam', label: isBn ? 'লাইভ এক্সাম হল' : 'Live Exam Hall', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'library', label: isBn ? 'বুক লাইব্রেরি (৬–১২)' : 'Library (6–12)', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'vocabulary', label: isBn ? 'ভোকাবুলারি মাস্টার' : 'Vocabulary Master', icon: <BookA className="w-4 h-4" /> },
    { id: 'ai', label: isBn ? 'এআই স্টাডি টিউটর' : 'AI Study Tutor', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'community', label: isBn ? 'জিহনোরা সোশ্যাল' : 'ZIHNORA Social', icon: <Users className="w-4 h-4" /> },
    { id: 'insights', label: isBn ? 'ইনসাইটস ও রিপোর্ট' : 'Insights', icon: <ChartLine className="w-4 h-4" /> },
  ];

  const growthNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'challenges', label: isBn ? 'প্র্যাকটিস অ্যারেনা' : 'Practice Arena', icon: <Award className="w-4 h-4" /> },
    { id: 'life', label: isBn ? 'জীবন ও অভ্যাস' : 'Life & Habits', icon: <HeartPulse className="w-4 h-4" /> },
    { id: 'entertain', label: isBn ? 'ব্রেইন রিচার্জ' : 'Mind Recharge', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'profile', label: isBn ? 'স্টুডেন্ট প্রোফাইল' : 'Student Profile', icon: <User className="w-4 h-4" /> },
    ...(strictlyCreator
      ? [{ id: 'engine' as NavSection, label: isBn ? 'ইঞ্জিন ও রোডম্যাপ' : 'Engine & Roadmap', icon: <Cpu className="w-4 h-4" /> }]
      : []),
    { id: 'settings', label: isBn ? 'সেটিংস' : 'Preferences', icon: <SettingsIcon className="w-4 h-4" /> },
  ];

  const handleSelect = (id: NavSection) => {
    onSelectNav(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={
          'no-print fixed md:relative top-0 left-0 z-[60] md:z-40 h-[100dvh] md:h-dvh shrink-0 flex-col border-r w-[268px] p-4 overscroll-contain ' +
          (mobileOpen
            ? 'flex overflow-y-auto '
            : 'max-md:hidden ') +
          (desktopOpen
            ? 'md:flex md:w-[268px] md:p-4 md:overflow-hidden '
            : 'md:hidden ')
        }
        style={{
          background: mobileOpen ? 'var(--fm-surface)' : 'var(--fm-sidebar)',
          borderColor: 'var(--fm-line)',
        }}
      >
        <div
          className="flex items-center justify-between gap-2 px-1 pb-3.5 border-b min-w-[230px]"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ZihnoraLogo size={32} animated showHalo className="shrink-0" />
            <div className="min-w-0">
              <div className="font-display font-bold text-[16px] tracking-tight truncate">
                {brandTitle}
              </div>
              <div
                className={
                  'text-[10px] font-semibold uppercase ' +
                  (isBn ? 'tracking-normal' : 'tracking-[0.15em]')
                }
                style={{ color: 'var(--fm-cyan)' }}
              >
                {isBn ? 'মেধা ও শৃঙ্খলার আলো' : 'YOUR SPACE · YOUR PACE'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCloseDesktop || onCloseMobile}
              className="hidden md:flex items-center justify-center p-1.5 rounded-lg border hover:opacity-85 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--fm-line)',
                background: 'var(--fm-surface-2)',
                color: 'var(--fm-muted)',
              }}
              title={isBn ? 'সাইডবার বন্ধ করুন (Ctrl+B)' : 'Close sidebar (Ctrl+B)'}
              aria-label="Close sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="mt-3.5 p-3 rounded-xl border flex items-center gap-2.5 shrink-0 transition-colors"
          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
        >
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="w-9 h-9 rounded-full overflow-hidden shrink-0 border flex items-center justify-center font-display font-bold text-xs cursor-pointer transition-transform hover:scale-105"
            style={{
              background: 'var(--fm-accent-soft)',
              borderColor: 'var(--fm-accent)',
              color: 'var(--fm-accent)',
            }}
            title={isBn ? 'স্টুডেন্ট প্রোফাইল দেখুন' : 'Open Student Profile'}
          >
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt={sidebarOwnerLabel} className="w-full h-full object-cover" />
            ) : (
              sidebarOwnerLabel.charAt(0).toUpperCase()
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-semibold truncate" style={{ color: 'var(--fm-text)' }}>{sidebarOwnerLabel}</span>
              <button
                type="button"
                onClick={onToggleLanguage}
                className="px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:opacity-90"
                style={{
                  background: 'var(--fm-surface-2)',
                  borderColor: 'var(--fm-line)',
                  color: 'var(--fm-accent)',
                }}
                title="Switch language (English / বাংলা)"
              >
                {isBn ? 'EN' : 'বাংলা'}
              </button>
            </div>
            <div className="mt-0.5 text-[11px] font-mono-num tabular-nums" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'আজ ' + formatFocusDuration(todayMinutes, true) + ' · ' + streak + ' দিন'
                : formatFocusDuration(todayMinutes, false) + ' today · ' + streak + 'd streak'}
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-5 pr-0.5">
          <div>
            <div
              className={
                'px-2.5 mb-2 text-[10px] font-bold uppercase ' +
                (isBn ? 'tracking-normal' : 'tracking-[0.14em]')
              }
              style={{ color: 'var(--fm-muted)' }}
            >
              {isBn ? 'ওয়ার্কস্পেস' : 'WORKSPACE'}
            </div>
            <div className="space-y-0.5">
              {workspaceNav.map((item) => {
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-all text-left cursor-pointer whitespace-nowrap hover:bg-[var(--fm-surface-2)]"
                    style={{
                      background: active
                        ? 'linear-gradient(90deg, var(--fm-accent-soft) 0%, transparent 100%)'
                        : undefined,
                      color: active ? 'var(--fm-accent)' : 'var(--fm-text)',
                      fontWeight: active ? 700 : 500,
                      border: active
                        ? '1px solid color-mix(in srgb, var(--fm-accent) 26%, transparent)'
                        : '1px solid transparent',
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'transparent',
                        color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                      }}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate flex-1">{item.label}</span>
                    {active && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: 'var(--fm-accent)' }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div
              className={
                'px-2.5 mb-2 text-[10px] font-bold uppercase ' +
                (isBn ? 'tracking-normal' : 'tracking-[0.14em]')
              }
              style={{ color: 'var(--fm-muted)' }}
            >
              {isBn ? 'দক্ষতা ও প্রোফাইল' : 'GROWTH & PROFILE'}
            </div>
            <div className="space-y-0.5">
              {growthNav.map((item) => {
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-all text-left cursor-pointer whitespace-nowrap hover:bg-[var(--fm-surface-2)]"
                    style={{
                      background: active
                        ? 'linear-gradient(90deg, var(--fm-accent-soft) 0%, transparent 100%)'
                        : undefined,
                      color: active ? 'var(--fm-accent)' : 'var(--fm-text)',
                      fontWeight: active ? 700 : 500,
                      border: active
                        ? '1px solid color-mix(in srgb, var(--fm-accent) 26%, transparent)'
                        : '1px solid transparent',
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'transparent',
                        color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                      }}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate flex-1">{item.label}</span>
                    {active && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: 'var(--fm-accent)' }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom quick actions */}
        <div className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onOpenCalculator}
              className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2 py-2 text-xs cursor-pointer whitespace-nowrap hover:border-cyan-400"
              style={{ color: 'var(--fm-cyan)' }}
              title={isBn ? 'বৈজ্ঞানিক ক্যালকুলেটর খুলুন' : 'Open Scientific Calculator'}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{isBn ? 'ক্যালকুলেটর' : 'Calculator'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenScholarCard}
              className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2 py-2 text-xs cursor-pointer whitespace-nowrap hover:border-amber-400"
              style={{ color: 'var(--fm-gold)' }}
              title={isBn ? 'ডিজিটাল স্কলার আইডি কার্ড দেখুন' : 'View Scholar ID Card'}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isBn ? 'আইডি কার্ড' : 'Scholar ID'}</span>
            </button>
          </div>

          <PWAInstallButton language={language} />

          {strictlyCreator && (
            <button
              type="button"
              onClick={() => {
                onOpenCreatorStudio();
                onCloseMobile();
              }}
              className="fm-btn-secondary w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--fm-gold)', borderColor: 'rgba(232, 201, 138, 0.35)' }}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isBn ? 'ক্রিয়েটর কনটেন্ট স্টুডিও' : 'Creator Studio (Admin)'}</span>
            </button>
          )}

          <div className="relative grid grid-cols-2 gap-1.5" ref={themePopoverRef}>
            {themePopoverOpen && (
              <div
                className="absolute bottom-full right-0 mb-2 w-60 p-3 rounded-2xl border shadow-2xl space-y-2 z-50"
                style={{
                  background: 'var(--fm-surface)',
                  borderColor: 'var(--fm-line)',
                  boxShadow: '0 20px 44px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: 'var(--fm-line)' }}>
                  <span className="text-[11px] font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'কুইক থিম ও ডুডল' : 'Quick Theme & Doodle'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setThemePopoverOpen(false)}
                    className="p-0.5 rounded cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--fm-muted)' }}
                    aria-label="Close theme switcher"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {onSelectTheme && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTheme('midnight-blue');
                        setThemePopoverOpen(false);
                      }}
                      className="px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={{
                        background: currentTheme === 'midnight-blue' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: currentTheme === 'midnight-blue' ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: currentTheme === 'midnight-blue' ? 'var(--fm-accent)' : 'var(--fm-text)',
                      }}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>{isBn ? 'মিডনাইট' : 'Midnight'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTheme('aurora-dreams');
                        setThemePopoverOpen(false);
                      }}
                      className="px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={{
                        background: currentTheme === 'aurora-dreams' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: currentTheme === 'aurora-dreams' ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: currentTheme === 'aurora-dreams' ? 'var(--fm-accent)' : 'var(--fm-text)',
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isBn ? 'অরোরা' : 'Aurora'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTheme('doodle-cream');
                        setThemePopoverOpen(false);
                      }}
                      className="px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={{
                        background: currentTheme === 'doodle-cream' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: currentTheme === 'doodle-cream' ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: currentTheme === 'doodle-cream' ? 'var(--fm-accent)' : 'var(--fm-text)',
                      }}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>{isBn ? 'ক্রিম লাইট' : 'Cream'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTheme('doodle-charcoal');
                        setThemePopoverOpen(false);
                      }}
                      className="px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={{
                        background: currentTheme === 'doodle-charcoal' ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                        borderColor: currentTheme === 'doodle-charcoal' ? 'var(--fm-accent)' : 'var(--fm-line)',
                        color: currentTheme === 'doodle-charcoal' ? 'var(--fm-accent)' : 'var(--fm-text)',
                      }}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>{isBn ? 'চারকোল' : 'Charcoal'}</span>
                    </button>
                  </div>
                )}

                {onToggleDoodlePattern && (
                  <button
                    type="button"
                    onClick={onToggleDoodlePattern}
                    className="w-full px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer"
                    style={{
                      background: doodlePattern ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                      borderColor: doodlePattern ? 'var(--fm-accent)' : 'var(--fm-line)',
                      color: doodlePattern ? 'var(--fm-accent)' : 'var(--fm-text)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isBn ? 'স্টাডি ডুডল প্যাটার্ন' : 'Study Doodle BG'}</span>
                    </span>
                    <span>{doodlePattern ? 'ON' : 'OFF'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setThemePopoverOpen(false);
                    onOpenThemeSettings();
                    onCloseMobile();
                  }}
                  className="fm-btn-secondary w-full py-1.5 px-2.5 text-[11px] font-bold cursor-pointer"
                >
                  {isBn ? 'সব ১৬টি থিম স্টুডিও →' : 'All 16 Themes Studio →'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? (isBn ? 'সাউন্ড' : 'Sound') : isBn ? 'মিউট' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => setThemePopoverOpen((v) => !v)}
              className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs cursor-pointer whitespace-nowrap"
              style={{
                borderColor: themePopoverOpen ? 'var(--fm-accent)' : undefined,
                color: themePopoverOpen ? 'var(--fm-accent)' : undefined,
              }}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>{isBn ? 'থিম' : 'Themes'}</span>
            </button>
          </div>

          <div className={'grid gap-1.5 ' + (strictlyCreator ? 'grid-cols-2' : 'grid-cols-1')}>
            {strictlyCreator && (
              <button
                type="button"
                onClick={onExportAppBackup}
                className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2 py-2 text-xs cursor-pointer whitespace-nowrap"
                title={isBn ? 'ডেভেলপার JSON ডেটা ব্যাকআপ' : 'Developer JSON Data Export'}
              >
                <Database className="w-3.5 h-3.5" style={{ color: 'var(--fm-green)' }} />
                <span>{isBn ? 'ডেটা ব্যাকআপ' : 'Data JSON'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLockNow}
              className="fm-btn-secondary flex items-center justify-center gap-1.5 px-2 py-2 text-xs cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--fm-gold)' }}
              title={
                onlyMeEnabled
                  ? isBn
                    ? 'এখনই স্ক্রিন লক করুন'
                    : 'Lock workspace now'
                  : isBn
                    ? 'পাসকোড লক সেট ও চালু করুন'
                    : 'Set passcode & lock workspace'
              }
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isBn ? 'স্ক্রিন লক' : 'Screen Lock'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="fm-btn-secondary w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--fm-red)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isBn ? 'সাইন আউট / লগআউট' : 'Sign Out / Log Out'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
