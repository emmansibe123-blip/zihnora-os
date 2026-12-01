import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import { type CreatorContentAlert, subscribeContentAlert } from '../firebase';

interface CreatorContentPopupProps {
  language: Language;
  onOpenPack: (packId: string) => void;
}

export const CreatorContentPopup: React.FC<CreatorContentPopupProps> = ({
  language,
  onOpenPack,
}) => {
  const isBn = language === 'bn';
  const [activeAlert, setActiveAlert] = useState<CreatorContentAlert | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const unsub = subscribeContentAlert((alert) => {
      if (!alert?.packId) return;
      const dismissedKey = `zihnora_dismissed_alert_${alert.packId}`;
      if (localStorage.getItem(dismissedKey) === String(alert.timestamp)) {
        return;
      }
      setActiveAlert(alert);
      setDismissed(false);
    });

    return () => unsub();
  }, []);

  if (!activeAlert || dismissed) return null;

  const handleDismiss = () => {
    if (activeAlert?.packId) {
      localStorage.setItem(`zihnora_dismissed_alert_${activeAlert.packId}`, String(activeAlert.timestamp));
    }
    setDismissed(true);
  };

  const handlePracticeNow = () => {
    if (activeAlert?.packId) {
      localStorage.setItem(`zihnora_dismissed_alert_${activeAlert.packId}`, String(activeAlert.timestamp));
      onOpenPack(activeAlert.packId);
    }
    setDismissed(true);
  };

  return (
    <div
      className="no-print fixed top-16 right-4 sm:right-6 z-[180] w-[calc(100vw-2rem)] max-w-sm fm-card p-4 border shadow-2xl space-y-3 animate-in fade-in slide-in-from-top-4 duration-300"
      style={{
        background: 'var(--fm-surface)',
        borderColor: 'var(--fm-gold)',
        boxShadow: '0 20px 45px rgba(0, 0, 0, 0.65)',
      }}
      role="dialog"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-gold)' }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-gold)' }}>
              <span>{isBn ? 'নতুন কনটেন্ট আপডেট এসেছে!' : 'New Study Content Published!'}</span>
            </div>
            <div className="text-sm font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
              {activeAlert.title}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 rounded-lg cursor-pointer hover:opacity-80 shrink-0"
          style={{ color: 'var(--fm-muted)' }}
          aria-label="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
        <span className="px-2 py-0.5 rounded-md border" style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-input)', color: 'var(--fm-cyan)' }}>
          {activeAlert.subject}
        </span>
        <span className="px-2 py-0.5 rounded-md border uppercase" style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-input)', color: 'var(--fm-green)' }}>
          {activeAlert.contentType} ({activeAlert.itemCount} {isBn ? 'আইটেম' : 'items'})
        </span>
        {activeAlert.batchTag && (
          <span className="px-2 py-0.5 rounded-md border" style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-input)', color: 'var(--fm-muted)' }}>
            {activeAlert.batchTag}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
        {isBn
          ? 'ক্রিয়েটর স্টুডিও থেকে নতুন প্র্যাকটিস সেট পাবলিশ করা হয়েছে। এখনই প্রস্তুতি যাচাই করুন।'
          : 'A new practice set was just published by the creator. Jump in and test your mastery!'}
      </p>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handlePracticeNow}
          className="fm-btn-primary flex-1 py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer font-bold whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{isBn ? 'এখনই প্র্যাকটিস করুন' : 'Practice Now'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="fm-btn-secondary py-2 px-3 text-xs cursor-pointer whitespace-nowrap"
        >
          {isBn ? 'পরে' : 'Later'}
        </button>
      </div>
    </div>
  );
};
