import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import {
  auth,
  type CreatorContentAlert,
  subscribeContentAlert,
  subscribeCreatorPacks,
} from '../firebase';

interface CreatorContentPopupProps {
  language: Language;
  isAdmin?: boolean;
  authReady?: boolean;
  onOpenPack: (packId: string) => void;
  onContentAlert?: (alert: CreatorContentAlert, isFromCreatorSelf?: boolean) => void;
}

const SEEN_PACKS_KEY = 'zihnora_seen_creator_packs';
// 2-second tolerance avoids blocking immediate re-publishes & edits
const CLOCK_SKEW_TOLERANCE_MS = 2_000;

function readSeenMap(): Record<string, number> | null {
  try {
    const raw = localStorage.getItem(SEEN_PACKS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function markCreatorPackSeen(packId: string, stamp = Date.now()) {
  if (!packId) return;
  const safeStamp = Math.max(stamp, Date.now());
  try {
    const cur = readSeenMap() ?? {};
    cur[packId] = Math.max(cur[packId] || 0, safeStamp);
    localStorage.setItem(SEEN_PACKS_KEY, JSON.stringify(cur));
    localStorage.setItem(`zihnora_dismissed_alert_${packId}`, String(safeStamp));
  } catch {
    // ignore storage quota errors
  }
}

function isPackAlreadySeen(packId: string, stamp: number): boolean {
  if (!packId || stamp <= 0) return true;
  const seenMap = readSeenMap();
  const seenTs = seenMap?.[packId] || 0;
  let dismissedTs = 0;
  try {
    dismissedTs = Number(localStorage.getItem(`zihnora_dismissed_alert_${packId}`) || '0') || 0;
  } catch {
    dismissedTs = 0;
  }
  const watermark = Math.max(seenTs, dismissedTs);
  if (watermark <= 0) return false;
  return stamp <= watermark + CLOCK_SKEW_TOLERANCE_MS;
}

export const CreatorContentPopup: React.FC<CreatorContentPopupProps> = ({
  language,
  isAdmin = false,
  authReady = true,
  onOpenPack,
  onContentAlert,
}) => {
  const isBn = language === 'bn';
  const [activeAlert, setActiveAlert] = useState<CreatorContentAlert | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!authReady) {
      setActiveAlert(null);
      return;
    }

    const unsubAlert = subscribeContentAlert((alert) => {
      if (!alert?.packId) return;
      if (isAdmin) {
        if (!isPackAlreadySeen(alert.packId, alert.timestamp)) {
          onContentAlert?.(alert, true);
        }
        return;
      }
      if (isPackAlreadySeen(alert.packId, alert.timestamp)) {
        return;
      }
      setActiveAlert(alert);
      setDismissed(false);
      onContentAlert?.(alert, false);
    });

    const unsubPacks = subscribeCreatorPacks(
      auth.currentUser,
      (packs) => {
        if (isAdmin) return;
        const published = packs
          .filter((p) => p.status !== 'draft' && p.items.length > 0)
          .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
        if (published.length === 0) return;

        const existingMap = readSeenMap();
        let userJoinedAt = 0;
        try {
          userJoinedAt = Number(localStorage.getItem('zihnora_user_joined_at') || '0') || 0;
          if (!userJoinedAt) {
            userJoinedAt = Date.now();
            localStorage.setItem('zihnora_user_joined_at', String(userJoinedAt));
          }
        } catch {
          userJoinedAt = Date.now();
        }

        if (existingMap === null) {
          // First visit on this browser: mark all packs created before user joined as seen
          const initialMap: Record<string, number> = {};
          const now = Date.now();
          published.forEach((p) => {
            const stamp = p.updatedAt || p.createdAt || 0;
            if (stamp <= userJoinedAt) {
              initialMap[p.id] = Math.max(stamp, now);
            }
          });
          try {
            localStorage.setItem(SEEN_PACKS_KEY, JSON.stringify(initialMap));
          } catch {}
        }

        const unseen = published.find((p) => {
          const stamp = p.updatedAt || p.createdAt || 0;
          if (stamp > 0 && stamp < userJoinedAt - 5000) return false;
          return stamp > 0 && !isPackAlreadySeen(p.id, stamp);
        });

        if (unseen) {
          const stamp = unseen.updatedAt || unseen.createdAt || 0;
          const nextAlert: CreatorContentAlert = {
            packId: unseen.id,
            title: unseen.title,
            subject: unseen.subject,
            batchTag: unseen.batchTag,
            contentType: unseen.contentType,
            itemCount: unseen.items.length,
            timestamp: stamp,
          };
          setActiveAlert(nextAlert);
          setDismissed(false);
          onContentAlert?.(nextAlert, false);
        }
      },
      () => {}
    );

    return () => {
      unsubAlert();
      unsubPacks();
    };
  }, [authReady, isAdmin, onContentAlert]);

  if (!authReady || isAdmin || !activeAlert || dismissed) return null;

  const markAlertSeen = () => {
    if (activeAlert?.packId) {
      markCreatorPackSeen(activeAlert.packId, activeAlert.timestamp);
    }
  };

  const handleDismiss = () => {
    markAlertSeen();
    setDismissed(true);
  };

  const handlePracticeNow = () => {
    markAlertSeen();
    if (activeAlert?.packId) {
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
