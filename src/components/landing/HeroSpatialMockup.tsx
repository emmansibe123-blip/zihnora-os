import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Clock, Flame, MoonStar, ShieldCheck, Trophy } from 'lucide-react';
import type { Language } from '../../types';

interface HeroSpatialMockupProps {
  language: Language;
}

export const HeroSpatialMockup: React.FC<HeroSpatialMockupProps> = ({ language }) => {
  const isBn = language === 'bn';
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      const clamped = Math.min(1, Math.max(0, y / 280));
      setScrollProgress(clamped);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const rotateX = 8 * (1 - scrollProgress);
  const rotateY = -7 * (1 - scrollProgress);
  const scale = 0.96 + 0.04 * scrollProgress;

  return (
    <div className="relative w-full space-y-4 fm-perspective">
      {/* Live Dynamic Island Pill */}
      <div className="flex justify-center">
        <motion.button
          type="button"
          layout
          onClick={() => setIslandExpanded((v) => !v)}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="fm-dynamic-pill px-4 py-2 rounded-full flex items-center gap-3 text-xs cursor-pointer"
        >
          <span className="flex items-center gap-1.5 font-mono-num font-bold" style={{ color: 'var(--fm-gold)' }}>
            <Flame className="w-3.5 h-3.5" />
            <span>5d</span>
          </span>
          <span className="h-3 w-px bg-white/15" />
          <span className="flex items-center gap-1.5 font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
            <Clock className="w-3.5 h-3.5" />
            <span>17.1h</span>
          </span>
          <span className="h-3 w-px bg-white/15" />
          <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap" style={{ color: 'var(--fm-green)' }}>
            <MoonStar className="w-3.5 h-3.5" />
            <span>{isBn ? 'আসর · ৪:১৫ PM' : 'Asr · 04:15 PM'}</span>
          </span>
        </motion.button>
      </div>

      {islandExpanded && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="fm-liquid-glass px-4 py-2.5 text-[11px] flex flex-wrap items-center justify-center gap-3 text-center"
          style={{ color: 'var(--fm-muted)' }}
        >
          <span>{isBn ? 'সালাত অটো-পজ সক্রিয়' : 'Salah Auto-Pause Active'}</span>
          <span>·</span>
          <span style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'আজকের ফোকাস লক্ষ্য ৪ ঘণ্টার মধ্যে ৩.৫ ঘণ্টা সম্পন্ন' : '3.5h / 4h daily focus completed'}
          </span>
        </motion.div>
      )}

      {/* 3D Spatial Cockpit Preview */}
      <div
        className="fm-card p-5 sm:p-6 transition-transform duration-300 ease-out"
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="flex items-center justify-between gap-2 pb-4 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <div>
            <div className="font-display font-extrabold text-sm sm:text-base" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'ZIHNORA কমান্ড সেন্টার' : 'ZIHNORA Command Center'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'পড়াশোনা · সালাত · লাইভ এক্সাম · লাইব্রেরি' : 'Study · Salah · Live Exams · Library'}
            </div>
          </div>
          <span
            className="text-[11px] font-mono-num font-bold px-2.5 py-1 rounded-lg border"
            style={{
              background: 'var(--fm-accent-soft)',
              borderColor: 'var(--fm-line)',
              color: 'var(--fm-accent)',
            }}
          >
            {isBn ? 'স্মার্ট স্কোর ৯৪' : 'Smart Score 94'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-4 items-center">
          {/* Circular Focus Ring Preview */}
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-2xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div
              className="w-24 h-24 rounded-full p-1.5 flex items-center justify-center fm-focus-ring"
              style={{ ['--pct' as string]: '86%' }}
            >
              <div className="w-full h-full rounded-full fm-focus-inner flex flex-col items-center justify-center">
                <span className="font-mono-num text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  86%
                </span>
                <span className="text-[10px]" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? 'দৈনিক লক্ষ্য' : 'Daily Goal'}
                </span>
              </div>
            </div>
            <div className="text-[11px] font-mono-num mt-2" style={{ color: 'var(--fm-muted)' }}>
              3h 28m / 4h 00m
            </div>
          </div>

          {/* Mini Cards Grid */}
          <div className="sm:col-span-7 grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--fm-green)' }}>
                <MoonStar className="w-3.5 h-3.5" />
                <span>{isBn ? 'সালাত ট্র্যাকার' : 'Salah Log'}</span>
              </div>
              <div className="font-mono-num text-base font-extrabold">5 / 5</div>
              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সব ওয়াক্ত সম্পন্ন' : 'All prayers logged'}
              </div>
            </div>

            <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                <Trophy className="w-3.5 h-3.5" />
                <span>{isBn ? 'লাইভ এক্সাম' : 'Live Exams'}</span>
              </div>
              <div className="font-mono-num text-base font-extrabold">#3 Rank</div>
              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'OMR + CQ মূল্যায়ন' : 'OMR + CQ Grading'}
              </div>
            </div>

            <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--fm-cyan)' }}>
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isBn ? 'লাইব্রেরি' : 'Library'}</span>
              </div>
              <div className="font-mono-num text-base font-extrabold">Class 6–12</div>
              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'পাঠ্যবই ও গাইড' : '3D Bookshelf'}
              </div>
            </div>

            <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--fm-accent)' }}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isBn ? 'ক্লাউড সিঙ্ক' : 'Cloud Sync'}</span>
              </div>
              <div className="font-mono-num text-base font-extrabold">100%</div>
              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'স্বয়ংক্রিয় ব্যাকআপ' : 'Auto Protected'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
