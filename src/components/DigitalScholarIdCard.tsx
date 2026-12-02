import React, { useRef } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  QrCode,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { FocusmateState, Language } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';

interface DigitalScholarIdCardProps {
  state: FocusmateState;
  language: Language;
  isOpen: boolean;
  onClose: () => void;
}

export const DigitalScholarIdCard: React.FC<DigitalScholarIdCardProps> = ({
  state,
  language,
  isOpen,
  onClose,
}) => {
  const isBn = language === 'bn';
  const cardRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const profile = state.studentProfile;
  const ownerName = profile.fullName?.trim() || state.settings.ownerName || 'Student Scholar';

  // Compute scholar rank
  const xp = state.xp || 0;
  const rank =
    xp >= 2000
      ? isBn ? 'মাস্টার স্কলার 🦅' : 'Master Scholar 🦅'
      : xp >= 800
        ? isBn ? 'অধ্যবসায়ী সাধক 🕊️' : 'Diligent Devotee 🕊️'
        : xp >= 250
          ? isBn ? 'জ্ঞান অন্বেষী 🐦' : 'Knowledge Seeker 🐦'
          : isBn ? 'নবাগত অভিযাত্রী 🐣' : 'Rising Explorer 🐣';

  // Compute total lifetime focus hours
  const totalFocusMinutes = Object.values(state.days).reduce(
    (acc, day) => acc + (day.focusMinutes || 0),
    0
  );
  const totalFocusHours = (totalFocusMinutes / 60).toFixed(1);

  // Student UID
  const studentUid = `ZN-${profile.joinedAt ? profile.joinedAt.replace(/-/g, '') : '2026'}-${(
    ownerName.length * 137 + 101
  ).toString().slice(0, 4)}`;

  const handlePrintCard = () => {
    window.print();
  };

  return (
    <div className="no-print fixed inset-0 z-[190] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.93, y: 18 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[460px] flex flex-col items-center space-y-4"
      >
        {/* Holographic ID Badge */}
        <div
          ref={cardRef}
          className="w-full rounded-3xl p-6 sm:p-7 relative overflow-hidden border shadow-2xl select-none"
          style={{
            background: 'linear-gradient(145deg, #0e172a, #070d1a 75%, #131c31)',
            borderColor: 'rgba(232, 201, 138, 0.45)',
            boxShadow:
              '0 25px 60px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.1), 0 0 35px rgba(232, 201, 138, 0.15)',
          }}
        >
          {/* Subtle Cyber Watermark & Holographic Sheen */}
          <div
            className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full blur-3xl opacity-20"
            style={{ background: 'var(--fm-gold)' }}
          />
          <div
            className="pointer-events-none absolute -left-16 -bottom-16 w-56 h-56 rounded-full blur-3xl opacity-20"
            style={{ background: 'var(--fm-cyan)' }}
          />

          {/* Top Card Bar */}
          <div className="flex items-center justify-between pb-4 border-b border-white/10 relative z-10">
            <div className="flex items-center gap-2.5">
              <ZihnoraLogo size={36} />
              <div>
                <div className="font-display text-base font-black tracking-wider text-white">
                  ZIHNORA
                </div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  SCHOLAR IDENTITY CARD
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-[10px] font-extrabold text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>VERIFIED</span>
            </div>
          </div>

          {/* Photo & Main Details */}
          <div className="flex items-center gap-4 py-5 relative z-10">
            <div className="relative shrink-0">
              <div
                className="w-20 h-20 rounded-2xl overflow-hidden border-2 flex items-center justify-center font-display font-black text-2xl shadow-lg"
                style={{
                  background: 'linear-gradient(135deg, var(--fm-surface-2), var(--fm-input))',
                  borderColor: 'var(--fm-gold)',
                  color: 'var(--fm-gold)',
                  boxShadow: '0 0 16px rgba(232, 201, 138, 0.3)',
                }}
              >
                {profile.avatarDataUrl ? (
                  <img
                    src={profile.avatarDataUrl}
                    alt={ownerName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  ownerName.charAt(0).toUpperCase()
                )}
              </div>
              <div
                className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[10px] border border-black shadow"
                style={{ background: 'var(--fm-gold)', color: '#111' }}
                title="Scholar Badge"
              >
                <Sparkles className="w-3 h-3" />
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="font-display text-lg font-black text-white truncate leading-tight">
                {ownerName}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/10 text-cyan-300 border border-cyan-500/20">
                  {rank}
                </span>
                <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/25 uppercase">
                  {state.settings.academicLevel || 'HSC'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                {profile.targetExam || 'Academic & Admission Scholar'}
              </p>
              {state.settings.unlockedBatches?.length > 0 && (
                <p className="text-[10px] text-emerald-300 truncate font-mono-num">
                  Batches: {state.settings.unlockedBatches.join(' · ')}
                </p>
              )}
              <p className="font-mono text-[10px] text-slate-500">
                ID: {studentUid}
              </p>
            </div>
          </div>

          {/* Metrics Pill Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-3 border-y border-white/10 text-center relative z-10">
            <div className="p-2 rounded-xl bg-white/5 border border-white/5">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-cyan-400" />
                <span>{isBn ? 'মোট ফোকাস' : 'Total Focus'}</span>
              </div>
              <div className="font-mono-num font-extrabold text-sm text-cyan-300 mt-0.5">
                {totalFocusHours}h
              </div>
            </div>

            <div className="p-2 rounded-xl bg-white/5 border border-white/5">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" />
                <span>{isBn ? 'স্টাডি স্ট্রিক' : 'Streak'}</span>
              </div>
              <div className="font-mono-num font-extrabold text-sm text-amber-300 mt-0.5">
                {state.longestStreakEver || 1}d
              </div>
            </div>

            <div className="p-2 rounded-xl bg-white/5 border border-white/5">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Award className="w-3 h-3 text-emerald-400" />
                <span>{isBn ? 'স্কলার XP' : 'Total XP'}</span>
              </div>
              <div className="font-mono-num font-extrabold text-sm text-emerald-300 mt-0.5">
                {xp} XP
              </div>
            </div>
          </div>

          {/* Bottom Card Footer */}
          <div className="flex items-center justify-between pt-4 relative z-10 text-[10px] text-slate-400">
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-300">
                {profile.hscCollege || profile.sscSchool || 'ZIHNORA Academic Space'}
              </p>
              <p className="italic">Discipline today shapes tomorrow.</p>
            </div>
            <div className="flex items-center gap-1.5 opacity-80">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <QrCode className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 w-full">
          <button
            type="button"
            onClick={handlePrintCard}
            className="fm-btn-primary flex-1 py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <Download className="w-4 h-4" />
            <span>{isBn ? 'আইডি কার্ড প্রিন্ট / সেভ করুন' : 'Print / Save ID Card'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="fm-btn-secondary py-2.5 px-4 text-xs font-bold cursor-pointer"
          >
            {isBn ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
