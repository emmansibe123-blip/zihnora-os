import React, { useEffect, useRef } from 'react';
import { MotionConfig, motion } from 'motion/react';
import type { Language } from '../types';
import { ZihnoraLogo } from './ZihnoraLogo';

interface EntryTransitionProps {
  ownerName: string;
  language: Language;
  reducedMotion?: boolean;
  onComplete: () => void;
}

export const EntryTransition: React.FC<EntryTransitionProps> = ({
  ownerName,
  language,
  reducedMotion = false,
  onComplete,
}) => {
  const isBn = language === 'bn';
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const duration = reducedMotion ? 450 : 1750;
    const id = window.setTimeout(() => {
      onCompleteRef.current();
    }, duration);
    return () => window.clearTimeout(id);
  }, [reducedMotion]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: reducedMotion ? 1 : 1.03 }}
        transition={{ duration: reducedMotion ? 0.2 : 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-0 z-[260] flex items-center justify-center p-6 select-none overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, var(--fm-accent-soft) 0%, var(--fm-bg) 68%)',
          backdropFilter: 'blur(26px)',
        }}
        role="status"
        aria-live="polite"
      >
        {/* Orbital Rings matching LockScreen aesthetic */}
        {!reducedMotion && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.28, rotate: 360 }}
              transition={{
                scale: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                opacity: { duration: 0.5 },
                rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
              }}
              className="w-[460px] h-[460px] rounded-full border border-dashed"
              style={{ borderColor: 'var(--fm-accent)' }}
            />
            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.3, rotate: -360 }}
              transition={{
                scale: { duration: 0.75, ease: [0.16, 1, 0.3, 1] },
                opacity: { duration: 0.5 },
                rotate: { duration: 18, repeat: Infinity, ease: 'linear' },
              }}
              className="absolute w-[310px] h-[310px] rounded-full border"
              style={{ borderColor: 'var(--fm-cyan)' }}
            />
          </div>
        )}

        {/* Center Liquid Glass Portal Card */}
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0.2 : 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 fm-card w-full max-w-md px-7 py-9 text-center space-y-5"
        >
          <div className="flex justify-center">
            <ZihnoraLogo size={78} animated={!reducedMotion} showHalo={!reducedMotion} />
          </div>

          <div className="space-y-2">
            <div
              className="text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{ color: 'var(--fm-cyan)' }}
            >
              ZIHNORA
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              {isBn
                ? `স্বাগতম, ${ownerName || 'স্কলার'}`
                : `Welcome, ${ownerName || 'Scholar'}`}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'আপনার ফোকাস, সালাত ও একাডেমিক ওয়ার্কস্পেস প্রস্তুত হচ্ছে...'
                : 'Preparing your focus, Salah & academic command space...'}
            </p>
          </div>

          {/* Automatic Progress Bar */}
          <div className="space-y-2 pt-1">
            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ background: 'var(--fm-input)' }}
            >
              <motion.div
                initial={{ width: '8%' }}
                animate={{ width: '100%' }}
                transition={{ duration: reducedMotion ? 0.35 : 1.55, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full"
                style={{
                  background: 'linear-gradient(90deg, var(--fm-accent), var(--fm-cyan))',
                }}
              />
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'ওয়ার্কস্পেস লোড হচ্ছে — স্বয়ংক্রিয়ভাবে প্রবেশ করবে...'
                : 'Loading workspace — entering automatically...'}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
};
