import React, { useMemo } from 'react';
import { Award, CheckCircle2, ShieldCheck, Trophy } from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  ScholarLeaderboardEntry,
} from '../../types';
import { COMMUNITY_BADGES } from '../../data/communityData';

interface CommunityLeaderboardViewProps {
  language: Language;
  currentUid: string | null;
  myProfile: CommunityProfile;
  publicProfiles: CommunityProfile[];
  scholarRows: ScholarLeaderboardEntry[];
  onOpenUserProfile: (profile: CommunityProfile) => void;
}

export const CommunityLeaderboardView: React.FC<CommunityLeaderboardViewProps> = ({
  language,
  currentUid,
  myProfile,
  publicProfiles,
  scholarRows,
  onOpenUserProfile,
}) => {
  const isBn = language === 'bn';

  const rankedScholars = useMemo(() => {
    const byUid = new Map<string, CommunityProfile>();
    publicProfiles.forEach((p) => byUid.set(p.uid, p));
    if (myProfile.showProfilePublicly || currentUid === myProfile.uid) {
      byUid.set(myProfile.uid, myProfile);
    }
    const studyMap = new Map<string, ScholarLeaderboardEntry>();
    scholarRows.forEach((s) => studyMap.set(s.uid, s));

    return Array.from(byUid.values())
      .map((p) => ({
        profile: p,
        focusMins: studyMap.get(p.uid)?.weeklyFocusMinutes || 0,
        studyXp: studyMap.get(p.uid)?.xp || 0,
      }))
      .sort((a, b) => {
        if (b.profile.contributionScore !== a.profile.contributionScore) {
          return b.profile.contributionScore - a.profile.contributionScore;
        }
        return b.profile.helpfulCount - a.profile.helpfulCount;
      });
  }, [publicProfiles, myProfile, currentUid, scholarRows]);

  return (
    <div className="space-y-6">
      {/* Scoring Integrity Banner */}
      <div className="fm-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
            <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'অবদানভিত্তিক লিডারবোর্ড ও ব্যাজ' : 'Contribution Leaderboard & Achievements'}
            </h2>
          </div>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'সহায়ক উত্তর (১৫ পয়েন্ট), চ্যালেঞ্জ সম্পন্ন (২৫ পয়েন্ট), উত্তর প্রদান (৮ পয়েন্ট) এবং অর্থবহ পোস্টের (৩ পয়েন্ট) ওপর ভিত্তি করে র‍্যাঙ্ক নির্ধারিত হয়—কোনো স্প্যাম পয়েন্ট নেই।'
              : 'Rankings reward meaningful help: Helpful Marks (+15), Completed Challenges (+25), Academic Answers (+8), and Curated Posts (+3). Spamming gives zero boost.'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0" style={{ color: 'var(--fm-cyan)' }}>
          <ShieldCheck className="w-4 h-4" />
          <span>{isBn ? 'অ্যান্টি-স্প্যাম ভেরিফায়েড' : 'Anti-Farming Scoring'}</span>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <section className="fm-card p-5 space-y-4">
        <div>
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'কমিউনিটি অ্যাচিভমেন্ট ব্যাজ' : 'Community Achievement Badges'} ({myProfile.earnedBadges.length}/5)
          </h3>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'ধারাবাহিকতা ও সহপাঠীদের সহায়তার মাধ্যমে ব্যাজ আনলক করুন।' : 'Earn verified badges through helpfulness and disciplined study streaks.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {COMMUNITY_BADGES.map((badge) => {
            const unlocked = myProfile.earnedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className="p-3.5 rounded-xl border flex flex-col justify-between gap-2.5"
                style={{
                  background: unlocked ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: unlocked ? 'var(--fm-gold)' : 'var(--fm-line)',
                  opacity: unlocked ? 1 : 0.78,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <Award
                    className="w-5 h-5"
                    style={{ color: unlocked ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                  />
                  {unlocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: 'var(--fm-green)' }}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isBn ? 'অর্জিত' : 'Earned'}
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? badge.titleBn : badge.titleEn}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? badge.descriptionBn : badge.descriptionEn}
                  </p>
                </div>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? badge.criteriaBn : badge.criteriaEn}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contribution Leaderboard Table */}
      <section className="fm-card overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--fm-line)' }}>
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'শীর্ষ অবদানকারী শিক্ষার্থী' : 'Community Standings'}
          </h3>
          <span className="text-xs tabular-nums" style={{ color: 'var(--fm-muted)' }}>
            {rankedScholars.length} {isBn ? 'জন শিক্ষার্থী' : 'scholars'}
          </span>
        </div>

        {rankedScholars.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'প্রথম অবদান রেখে লিডারবোর্ড শুরু করুন।' : 'Be the first scholar to contribute an answer or complete a challenge.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b text-[11px] font-semibold" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  <th className="py-3 px-4">{isBn ? 'ক্রম' : 'Rank'}</th>
                  <th className="py-3 px-4">{isBn ? 'শিক্ষার্থী' : 'Scholar'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'সহায়ক মার্ক' : 'Helpful'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'উত্তর' : 'Answers'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'চ্যালেঞ্জ' : 'Challenges'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'ব্যাজ' : 'Badges'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'মোট স্কোর' : 'Score'}</th>
                </tr>
              </thead>
              <tbody className="divide-y text-xs" style={{ borderColor: 'var(--fm-line)' }}>
                {rankedScholars.map(({ profile }, idx) => {
                  const isMe = currentUid === profile.uid;
                  return (
                    <tr
                      key={profile.uid}
                      onClick={() => onOpenUserProfile(profile)}
                      className="cursor-pointer transition-colors hover:opacity-90"
                      style={{ background: isMe ? 'var(--fm-accent-soft)' : 'transparent' }}
                    >
                      <td className="py-3 px-4 font-bold tabular-nums" style={{ color: idx < 3 ? 'var(--fm-gold)' : 'var(--fm-muted)' }}>
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold" style={{ color: 'var(--fm-text)' }}>
                          {profile.username} {isMe ? (isBn ? '(আপনি)' : '(You)') : ''}
                        </div>
                        {profile.showAcademicLevel && (
                          <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                            {profile.academicLevel.toUpperCase()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold" style={{ color: 'var(--fm-green)' }}>
                        {profile.helpfulCount}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums" style={{ color: 'var(--fm-text)' }}>
                        {profile.answersCount}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums" style={{ color: 'var(--fm-text)' }}>
                        {profile.completedChallengesCount}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums" style={{ color: 'var(--fm-cyan)' }}>
                        {profile.earnedBadges.length}/5
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                        {profile.contributionScore}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
