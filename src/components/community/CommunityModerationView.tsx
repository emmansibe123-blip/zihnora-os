import React, { useEffect, useState } from 'react';
import {
  Ban,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  CommunityModerationStatus,
  CommunityPost,
  CommunityProfile,
  CommunityReport,
  Language,
  SocialGroup,
  SocialStory,
} from '../../types';
import { saveSocialGuidelines, type SocialGuidelinesDoc } from '../../communityFirebase';

interface CommunityModerationViewProps {
  language: Language;
  reports: CommunityReport[];
  profiles: CommunityProfile[];
  posts: CommunityPost[];
  stories: SocialStory[];
  groups: SocialGroup[];
  guidelines: SocialGuidelinesDoc;
  onModerateTarget: (
    targetType: CommunityReport['targetType'],
    targetId: string,
    status: CommunityModerationStatus,
    reportId: string
  ) => Promise<void>;
  onDismissReport: (reportId: string) => Promise<void>;
  onSetUserSuspended: (uid: string, suspended: boolean) => Promise<void>;
  onModerateGroupDirect: (groupId: string, status: CommunityModerationStatus) => Promise<void>;
  onStatusToast: (msg: string) => void;
}

export const CommunityModerationView: React.FC<CommunityModerationViewProps> = ({
  language,
  reports,
  profiles,
  posts,
  stories,
  groups,
  guidelines,
  onModerateTarget,
  onDismissReport,
  onSetUserSuspended,
  onModerateGroupDirect,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [adminTab, setAdminTab] = useState<'overview' | 'reports' | 'users' | 'groups' | 'guidelines'>('reports');
  const [userSearch, setUserSearch] = useState('');
  const [enLines, setEnLines] = useState(guidelines.en.join('\n'));
  const [bnLines, setBnLines] = useState(guidelines.bn.join('\n'));
  const [savingRules, setSavingRules] = useState(false);

  useEffect(() => {
    setEnLines(guidelines.en.join('\n'));
    setBnLines(guidelines.bn.join('\n'));
  }, [guidelines.updatedAt]);

  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const activePostsCount = posts.filter((p) => p.moderationStatus === 'active').length;
  const activeStoriesCount = stories.filter((s) => s.moderationStatus === 'active').length;
  const suspendedCount = profiles.filter((p) => p.suspended).length;

  const filteredUsers = profiles.filter((p) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.username.toLowerCase().includes(q) ||
      (p.handle || '').toLowerCase().includes(q) ||
      p.uid.toLowerCase().includes(q)
    );
  });

  const handleSaveGuidelines = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      const nextEn = enLines
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const nextBn = bnLines
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      await saveSocialGuidelines(nextEn, nextBn);
      onStatusToast(isBn ? 'কমিউনিটি নীতিমালা আপডেট হয়েছে।' : 'Community Guidelines updated.');
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Stats */}
      <div className="fm-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
            <div>
              <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'অ্যাডমিন সোশ্যাল কন্ট্রোল ও মডারেশন' : 'Admin Moderation & Platform Control'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'রিপোর্ট, ব্যবহারকারী, গ্রুপ এবং কমিউনিটি নীতিমালা পরিচালনা করুন।'
                  : 'Review flagged content, manage user accounts & groups, and update community guidelines.'}
              </p>
            </div>
          </div>
          <div className="text-xs font-bold tabular-nums shrink-0" style={{ color: pendingCount > 0 ? 'var(--fm-red)' : 'var(--fm-green)' }}>
            {pendingCount} {isBn ? 'টি পেন্ডিং রিপোর্ট' : 'Pending Reports'}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: isBn ? 'সদস্য' : 'Users', val: profiles.length, color: 'var(--fm-accent)' },
            { label: isBn ? 'সক্রিয় পোস্ট' : 'Active Posts', val: activePostsCount, color: 'var(--fm-cyan)' },
            { label: isBn ? 'স্টোরি' : 'Stories', val: activeStoriesCount, color: 'var(--fm-green)' },
            { label: isBn ? 'গ্রুপ' : 'Groups', val: groups.length, color: 'var(--fm-gold)' },
            { label: isBn ? 'স্থগিত অ্যাকাউন্ট' : 'Suspended', val: suspendedCount, color: 'var(--fm-red)' },
          ].map((stat) => (
            <div key={stat.label} className="p-3 rounded-xl border text-center" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{stat.label}</div>
              <div className="text-lg font-extrabold tabular-nums" style={{ color: stat.color }}>{stat.val}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          {(
            [
              { id: 'reports', en: `Reports (${pendingCount})`, bn: `রিপোর্ট (${pendingCount})` },
              { id: 'users', en: `Users (${profiles.length})`, bn: `ব্যবহারকারী (${profiles.length})` },
              { id: 'groups', en: `Groups (${groups.length})`, bn: `গ্রুপ (${groups.length})` },
              { id: 'guidelines', en: 'Guidelines', bn: 'নীতিমালা' },
            ] as const
          ).map((t) => {
            const active = adminTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setAdminTab(t.id)}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? t.bn : t.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reports Queue */}
      {adminTab === 'reports' && (
        reports.length === 0 ? (
          <div className="fm-card p-10 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'কোনো মডারেশন রিপোর্ট জমা হয়নি।' : 'No moderation reports in the queue.'}
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <div key={rep.id} className="fm-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold uppercase" style={{ color: 'var(--fm-cyan)' }}>
                      {rep.targetType}
                    </span>
                    <span style={{ color: 'var(--fm-muted)' }}>·</span>
                    <span style={{ color: 'var(--fm-text)' }}>
                      {isBn ? 'রিপোর্টকারী:' : 'Reported by'} {rep.reporterName}
                    </span>
                    <span style={{ color: 'var(--fm-muted)' }}>·</span>
                    <span className="tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                      {new Date(rep.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className="font-bold uppercase text-[11px]"
                    style={{
                      color:
                        rep.status === 'pending'
                          ? 'var(--fm-red)'
                          : rep.status === 'resolved'
                            ? 'var(--fm-green)'
                            : 'var(--fm-muted)',
                    }}
                  >
                    {rep.status}
                  </span>
                </div>

                <div className="p-3 rounded-xl border text-xs space-y-1" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
                  <div className="font-semibold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'কারণ:' : 'Reason:'} {rep.reason}
                  </div>
                  <p style={{ color: 'var(--fm-muted)' }}>"{rep.targetExcerpt}"</p>
                </div>

                {rep.status === 'pending' && (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void onDismissReport(rep.id)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isBn ? 'রিপোর্ট বাতিল' : 'Dismiss'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onModerateTarget(rep.targetType, rep.targetId, 'hidden', rep.id)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ color: 'var(--fm-gold)' }}
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>{isBn ? 'লুকান (Hide)' : 'Hide Content'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onModerateTarget(rep.targetType, rep.targetId, 'removed', rep.id)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ color: 'var(--fm-red)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isBn ? 'অপসারণ করুন' : 'Remove Content'}</span>
                    </button>
                    {rep.targetAuthorUid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onSetUserSuspended(rep.targetAuthorUid, true);
                          await onDismissReport(rep.id);
                        }}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{isBn ? 'অ্যাকাউন্ট স্থগিত' : 'Suspend Author'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* Users Management */}
      {adminTab === 'users' && (
        <div className="fm-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
              <Users className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'সদস্যদের অ্যাকাউন্ট পরিচালনা' : 'Manage Social Accounts'}</span>
            </h3>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={isBn ? 'নাম বা @হ্যান্ডেল খুঁজুন...' : 'Search name or @handle...'}
              className="fm-input px-3 py-1.5 text-xs sm:w-64"
            />
          </div>

          <div className="space-y-2">
            {filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                <div>
                  <div className="font-bold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
                    <span>{u.username}</span>
                    <span className="text-[11px] font-normal" style={{ color: 'var(--fm-muted)' }}>
                      @{u.handle || u.uid.slice(0, 8)}
                    </span>
                    {u.suspended && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400">
                        SUSPENDED
                      </span>
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {u.academicLevel.toUpperCase()} · {u.postsCount} posts · {u.contributionScore} pts
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onSetUserSuspended(u.uid, !u.suspended)}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ color: u.suspended ? 'var(--fm-green)' : 'var(--fm-red)' }}
                >
                  {u.suspended ? <ShieldCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                  <span>{u.suspended ? (isBn ? 'পুনরায় সক্রিয় করুন' : 'Unsuspend') : isBn ? 'স্থগিত করুন' : 'Suspend User'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Groups Management */}
      {adminTab === 'groups' && (
        <div className="fm-card p-5 space-y-3">
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'সকল সোশ্যাল গ্রুপ পরিচালনা' : 'Manage Social Groups'} ({groups.length})
          </h3>
          {groups.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>No custom social groups created yet.</p>
          ) : (
            <div className="space-y-2">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <div>
                    <div className="font-bold" style={{ color: 'var(--fm-text)' }}>
                      {g.name}{' '}
                      <span className="text-[11px] font-normal uppercase" style={{ color: 'var(--fm-cyan)' }}>
                        ({g.privacy} · {g.moderationStatus})
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{g.description}</div>
                  </div>
                  <div className="flex gap-2">
                    {g.moderationStatus !== 'active' ? (
                      <button
                        type="button"
                        onClick={() => void onModerateGroupDirect(g.id, 'active')}
                        className="fm-btn-secondary px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--fm-green)' }}
                      >
                        <Eye className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onModerateGroupDirect(g.id, 'hidden')}
                        className="fm-btn-secondary px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide Group
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Editable Community Guidelines */}
      {adminTab === 'guidelines' && (
        <form onSubmit={handleSaveGuidelines} className="fm-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
            <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'কমিউনিটি নীতিমালা সম্পাদনা করুন' : 'Edit Community Guidelines'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
                English Guidelines (1 rule per line)
              </label>
              <textarea
                value={enLines}
                onChange={(e) => setEnLines(e.target.value)}
                rows={7}
                className="fm-input w-full p-3 text-xs leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold" style={{ color: 'var(--fm-muted)' }}>
                বাংলা নীতিমালা (প্রতি লাইনে একটি নিয়ম)
              </label>
              <textarea
                value={bnLines}
                onChange={(e) => setBnLines(e.target.value)}
                rows={7}
                className="fm-input w-full p-3 text-xs leading-relaxed"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingRules}
              className="fm-btn-primary px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingRules ? 'Saving...' : isBn ? 'নীতিমালা সংরক্ষণ করুন' : 'Save Guidelines'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
