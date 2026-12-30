import React from 'react';
import {
  Award,
  Bell,
  BellOff,
  CheckCheck,
  HelpCircle,
  MessageSquare,
  SlidersHorizontal,
  Target,
  Users,
} from 'lucide-react';
import type {
  CommunityNotification,
  CommunityNotificationPrefs,
  CommunitySectionTab,
  Language,
} from '../../types';

interface CommunityNotificationsViewProps {
  language: Language;
  isSignedIn: boolean;
  focusSessionBlockingActive: boolean;
  notifications: CommunityNotification[];
  prefs: CommunityNotificationPrefs;
  onUpdatePrefs: (next: CommunityNotificationPrefs) => Promise<void>;
  onMarkRead: (notifId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onNavigateTarget: (section: CommunitySectionTab) => void;
}

export const CommunityNotificationsView: React.FC<CommunityNotificationsViewProps> = ({
  language,
  isSignedIn,
  focusSessionBlockingActive,
  notifications,
  prefs,
  onUpdatePrefs,
  onMarkRead,
  onMarkAllRead,
  onNavigateTarget,
}) => {
  const isBn = language === 'bn';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const prefItems: { key: keyof CommunityNotificationPrefs; labelEn: string; labelBn: string }[] = [
    { key: 'comments', labelEn: 'New comments on your posts', labelBn: 'আপনার পোস্টে নতুন মন্তব্য' },
    { key: 'replies', labelEn: 'Replies to your comments & answers', labelBn: 'আপনার মন্তব্য বা উত্তরে রিপ্লাই' },
    { key: 'helpfulAnswers', labelEn: 'Helpful answer recognitions', labelBn: 'উত্তর "সহায়ক" হিসেবে চিহ্নিত হলে' },
    { key: 'groupActivities', labelEn: 'Study group activities', labelBn: 'স্টাডি গ্রুপের নতুন কার্যক্রম' },
    { key: 'challengeUpdates', labelEn: 'Challenge milestones & check-ins', labelBn: 'চ্যালেঞ্জ অগ্রগতি ও আপডেট' },
    { key: 'achievements', labelEn: 'Community achievement badge unlocks', labelBn: 'নতুন অ্যাচিভমেন্ট ব্যাজ আনলক' },
  ];

  const iconForKind = (kind: CommunityNotification['kind']) => {
    if (kind === 'helpful') return <HelpCircle className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />;
    if (kind === 'group') return <Users className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />;
    if (kind === 'challenge') return <Target className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />;
    if (kind === 'achievement') return <Award className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />;
    return <MessageSquare className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left 2 cols: Notification Stream */}
      <div className="lg:col-span-2 fm-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center gap-2">
            {prefs.quietMode || focusSessionBlockingActive ? (
              <BellOff className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
            ) : (
              <Bell className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
            )}
            <h2 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'কমিউনিটি নোটিফিকেশন' : 'Community Notifications'}
            </h2>
            <span className="text-xs tabular-nums" style={{ color: 'var(--fm-muted)' }}>
              · {unreadCount} {isBn ? 'অপঠিত' : 'unread'}
            </span>
          </div>

          {unreadCount > 0 && isSignedIn && (
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{isBn ? 'সব পড়া হয়েছে' : 'Mark All Read'}</span>
            </button>
          )}
        </div>

        {(prefs.quietMode || focusSessionBlockingActive) && (
          <div
            className="p-3 rounded-xl border text-xs flex items-center gap-2"
            style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
          >
            <BellOff className="w-4 h-4 shrink-0" />
            <span>
              {focusSessionBlockingActive
                ? isBn
                  ? 'সক্রিয় ফোকাস সেশন চলছে — পড়ার সময় পপআপ নোটিফিকেশন ব্লক রাখা হয়েছে।'
                  : 'Active Study Session Blocking is on — distracting alerts are suppressed while you focus.'
                : isBn
                  ? 'কোয়ায়েট মোড চালু আছে — সব কমিউনিটি অ্যালার্ট নীরব রাখা হয়েছে।'
                  : 'Quiet Mode is enabled — non-urgent community alerts are muted.'}
            </span>
          </div>
        )}

        {notifications.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Bell className="w-6 h-6 mx-auto" style={{ color: 'var(--fm-muted)' }} />
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'এখনো কোনো কমিউনিটি নোটিফিকেশন আসেনি।'
                : 'No community notifications yet. Answers, replies, and badge unlocks appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-xl border flex items-start justify-between gap-3 transition-colors"
                style={{
                  background: n.read ? 'var(--fm-surface-2)' : 'var(--fm-accent-soft)',
                  borderColor: n.read ? 'var(--fm-line)' : 'var(--fm-accent)',
                }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 shrink-0">{iconForKind(n.kind)}</div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                      {n.title}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>{n.body}</p>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                      {n.actorName} · {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.read) void onMarkRead(n.id);
                      onNavigateTarget(n.targetSection);
                    }}
                    className="fm-btn-secondary px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {isBn ? 'দেখুন' : 'Open'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right col: Notification Controls & Quiet Mode */}
      <div className="fm-card p-5 space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'নোটিফিকেশন ও ফোকাস নিয়ন্ত্রণ' : 'Notification Controls'}
          </h3>
        </div>

        <div className="space-y-2.5 pb-3 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span className="font-semibold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'কোয়ায়েট মোড (নীরব পরিবেশ)' : 'Quiet Mode (Minimal Distraction)'}
            </span>
            <input
              type="checkbox"
              checked={prefs.quietMode}
              onChange={(e) => void onUpdatePrefs({ ...prefs, quietMode: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span className="font-semibold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'ফোকাস সেশন চলাকালে অ্যালার্ট ব্লক' : 'Block Alerts During Study Session'}
            </span>
            <input
              type="checkbox"
              checked={prefs.blockDuringFocus}
              onChange={(e) => void onUpdatePrefs({ ...prefs, blockDuringFocus: e.target.checked })}
            />
          </label>
        </div>

        <div className="space-y-2.5">
          {prefItems.map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--fm-muted)' }}>{isBn ? item.labelBn : item.labelEn}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key])}
                onChange={(e) => void onUpdatePrefs({ ...prefs, [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
