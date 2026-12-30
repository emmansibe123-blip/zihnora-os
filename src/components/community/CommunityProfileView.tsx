import React, { useState } from 'react';
import { Award, Check, Lock, Save, User, Users } from 'lucide-react';
import type {
  AcademicLevel,
  CommunityProfile,
  Language,
} from '../../types';
import {
  COMMUNITY_BADGES,
  COMMUNITY_STUDY_GROUPS,
} from '../../data/communityData';

interface CommunityProfileViewProps {
  language: Language;
  isSignedIn: boolean;
  myProfile: CommunityProfile;
  blockedUserIds: string[];
  onSaveProfile: (next: CommunityProfile) => Promise<void>;
  onUnblockUser: (uid: string) => Promise<void>;
}

export const CommunityProfileView: React.FC<CommunityProfileViewProps> = ({
  language,
  isSignedIn,
  myProfile,
  blockedUserIds,
  onSaveProfile,
  onUnblockUser,
}) => {
  const isBn = language === 'bn';
  const [username, setUsername] = useState(myProfile.username);
  const [bio, setBio] = useState(myProfile.bio);
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(myProfile.academicLevel);
  const [favSubjectsInput, setFavSubjectsInput] = useState(myProfile.favouriteSubjects.join(', '));
  const [showProfilePublicly, setShowProfilePublicly] = useState(myProfile.showProfilePublicly);
  const [showAcademicLevel, setShowAcademicLevel] = useState(myProfile.showAcademicLevel);
  const [showJoinedGroups, setShowJoinedGroups] = useState(myProfile.showJoinedGroups);
  const [showStudyStats, setShowStudyStats] = useState(myProfile.showStudyStats);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      const parsedSubjects = favSubjectsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);
      await onSaveProfile({
        ...myProfile,
        username: username.trim() || myProfile.username,
        bio: bio.trim(),
        academicLevel,
        favouriteSubjects: parsedSubjects,
        showProfilePublicly,
        showAcademicLevel,
        showJoinedGroups,
        showStudyStats,
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Identity & Badges Snapshot */}
      <div className="space-y-5">
        <div className="fm-card p-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-full overflow-hidden border flex items-center justify-center font-display text-lg font-extrabold shrink-0"
              style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-accent)', color: 'var(--fm-accent)' }}
            >
              {myProfile.avatarUrl ? (
                <img src={myProfile.avatarUrl} alt={myProfile.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                myProfile.username.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                {myProfile.username}
              </h2>
              <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {myProfile.academicLevel.toUpperCase()} · {myProfile.contributionScore} pts
              </div>
            </div>
          </div>

          {myProfile.bio && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {myProfile.bio}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'পোস্ট' : 'Posts'}</div>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--fm-text)' }}>{myProfile.postsCount}</div>
            </div>
            <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'উত্তর' : 'Answers'}</div>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--fm-text)' }}>{myProfile.answersCount}</div>
            </div>
            <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'সহায়ক' : 'Helpful'}</div>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--fm-green)' }}>{myProfile.helpfulCount}</div>
            </div>
            <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'চ্যালেঞ্জ' : 'Challenges'}</div>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--fm-gold)' }}>{myProfile.completedChallengesCount}</div>
            </div>
          </div>
        </div>

        {/* Earned Badges & Joined Groups */}
        <div className="fm-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
            <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'অর্জিত ব্যাজ' : 'Earned Badges'}
            </h3>
          </div>
          {myProfile.earnedBadges.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'প্রথম পোস্ট বা উত্তর দিয়ে ব্যাজ অর্জন শুরু করুন।' : 'Post an insight or answer a question to unlock your first badge.'}
            </p>
          ) : (
            <div className="space-y-1.5">
              {myProfile.earnedBadges.map((bId) => {
                const meta = COMMUNITY_BADGES.find((b) => b.id === bId);
                return (
                  <div key={bId} className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--fm-gold)' }}>
                    <Check className="w-3.5 h-3.5" />
                    <span>{isBn ? meta?.titleBn || bId : meta?.titleEn || bId}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
              <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'যুক্ত স্টাডি গ্রুপ' : 'Joined Study Groups'}
              </h3>
            </div>
            <div className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {myProfile.joinedGroups.length === 0
                ? (isBn ? 'কোনো গ্রুপে যুক্ত নেই' : 'No groups joined yet')
                : myProfile.joinedGroups
                    .map((gid) => {
                      const g = COMMUNITY_STUDY_GROUPS.find((item) => item.id === gid);
                      return isBn ? g?.nameBn || gid : g?.nameEn || gid;
                    })
                    .join(' · ')}
            </div>
          </div>
        </div>
      </div>

      {/* Right 2 Columns: Edit Profile + Privacy Settings + Blocked Users */}
      <div className="lg:col-span-2 space-y-5">
        <form onSubmit={handleSave} className="fm-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center gap-2">
              <User className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'কমিউনিটি প্রোফাইল ও প্রাইভেসি' : 'Edit Community Profile & Privacy'}
              </h3>
            </div>
            {savedBanner && (
              <span className="text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
                {isBn ? 'সংরক্ষিত হয়েছে' : 'Saved'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ইউজারনেম' : 'Username'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={80}
                required
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'একাডেমিক স্তর' : 'Academic Level'}
              </label>
              <select
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
              >
                <option value="junior">Junior (6–8)</option>
                <option value="ssc">SSC</option>
                <option value="hsc">HSC</option>
                <option value="admission">Admission</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'পছন্দের বিষয়সমূহ (কমা দিয়ে লিখুন)' : 'Favourite Subjects (comma separated)'}
            </label>
            <input
              type="text"
              value={favSubjectsInput}
              onChange={(e) => setFavSubjectsInput(e.target.value)}
              placeholder="Physics, Higher Mathematics, English"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'বায়োগ্রাফি / লক্ষ্য' : 'Biography & Study Goal'}
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={400}
              placeholder={isBn ? 'আপনার পড়াশোনার লক্ষ্য ও আগ্রহের বিষয় লিখুন...' : 'Share your study focus, goals, and academic interests...'}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
          </div>

          {/* Privacy Controls */}
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
              <Lock className="w-3.5 h-3.5" />
              <span>{isBn ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings'}</span>
            </div>
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--fm-text)' }}>{isBn ? 'কমিউনিটি ডিরেক্টরি ও লিডারবোর্ডে প্রোফাইল দেখান' : 'Show my profile in Community directory & leaderboard'}</span>
              <input type="checkbox" checked={showProfilePublicly} onChange={(e) => setShowProfilePublicly(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--fm-text)' }}>{isBn ? 'একাডেমিক স্তর প্রদর্শন করুন' : 'Display academic level'}</span>
              <input type="checkbox" checked={showAcademicLevel} onChange={(e) => setShowAcademicLevel(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--fm-text)' }}>{isBn ? 'যুক্ত স্টাডি গ্রুপগুলো দেখান' : 'Show joined study groups'}</span>
              <input type="checkbox" checked={showJoinedGroups} onChange={(e) => setShowJoinedGroups(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--fm-text)' }}>{isBn ? 'স্টাডি ও অবদানের পরিসংখ্যান দেখান' : 'Show study achievements & contribution stats'}</span>
              <input type="checkbox" checked={showStudyStats} onChange={(e) => setShowStudyStats(e.target.checked)} />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || !isSignedIn}
              className="fm-btn-primary px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'প্রোফাইল সংরক্ষণ করুন' : 'Save Profile'}</span>
            </button>
          </div>
        </form>

        {blockedUserIds.length > 0 && (
          <div className="fm-card p-5 space-y-3">
            <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'ব্লক করা ব্যবহারকারী' : 'Blocked Users'} ({blockedUserIds.length})
            </h3>
            <div className="space-y-2">
              {blockedUserIds.map((uid) => (
                <div
                  key={uid}
                  className="p-2.5 rounded-xl border flex items-center justify-between text-xs"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <span className="font-mono" style={{ color: 'var(--fm-muted)' }}>{uid.slice(0, 14)}…</span>
                  <button
                    type="button"
                    onClick={() => void onUnblockUser(uid)}
                    className="fm-btn-secondary px-3 py-1 text-xs font-semibold cursor-pointer"
                  >
                    {isBn ? 'আনব্লক করুন' : 'Unblock'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
