import React, { useMemo } from 'react';
import { Award, CheckCircle2, Flame, Target, Users } from 'lucide-react';
import type {
  CommunityChallengeId,
  CommunityProfile,
  Language,
} from '../../types';
import {
  COMMUNITY_BADGES,
  COMMUNITY_CHALLENGES,
} from '../../data/communityData';

interface CommunityChallengesViewProps {
  language: Language;
  isSignedIn: boolean;
  todayDateKey: string;
  todayFocusMinutes: number;
  myProfile: CommunityProfile;
  publicProfiles: CommunityProfile[];
  onJoinOrLeaveChallenge: (challengeId: CommunityChallengeId, join: boolean) => Promise<void>;
  onCheckInChallenge: (challengeId: CommunityChallengeId) => Promise<void>;
}

export const CommunityChallengesView: React.FC<CommunityChallengesViewProps> = ({
  language,
  isSignedIn,
  todayDateKey,
  todayFocusMinutes,
  myProfile,
  publicProfiles,
  onJoinOrLeaveChallenge,
  onCheckInChallenge,
}) => {
  const isBn = language === 'bn';

  const participantStats = useMemo(() => {
    const map: Record<string, { joined: number; completed: number }> = {};
    COMMUNITY_CHALLENGES.forEach((ch) => {
      const seen = new Set<string>();
      let completed = 0;
      const all = [myProfile, ...publicProfiles];
      all.forEach((p) => {
        if (seen.has(p.uid)) return;
        const prog = p.challengeProgress?.[ch.id];
        if (prog?.joined) {
          seen.add(p.uid);
          if (prog.completed) completed += 1;
        }
      });
      map[ch.id] = { joined: seen.size, completed };
    });
    return map;
  }, [myProfile, publicProfiles]);

  return (
    <div className="space-y-5">
      <div className="fm-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'কমিউনিটি স্টাডি চ্যালেঞ্জ' : 'Community Discipline Challenges'}
          </h2>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'নিয়মিত ফোকাস সেশনের সাথে মিলিয়ে চ্যালেঞ্জ গ্রহণ করুন, দৈনিক চেক-ইন করুন এবং ব্যাজ অর্জন করুন।'
              : 'Join structured study challenges synced with your daily discipline and earn verified achievement badges.'}
          </p>
        </div>
        <div className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--fm-cyan)' }}>
          {isBn ? `আজকের ফোকাস: ${todayFocusMinutes} মি.` : `Today Focus: ${todayFocusMinutes}m`}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {COMMUNITY_CHALLENGES.map((ch) => {
          const prog = myProfile.challengeProgress?.[ch.id];
          const joined = Boolean(prog?.joined);
          const completed = Boolean(prog?.completed);
          const daysCompleted = prog?.daysCompleted || 0;
          const pct = joined ? Math.min(100, Math.round((daysCompleted / ch.targetDays) * 100)) : 0;
          const checkedToday = prog?.lastCheckInDate === todayDateKey;
          const stats = participantStats[ch.id] || { joined: 0, completed: 0 };
          const badge = COMMUNITY_BADGES.find((b) => b.id === ch.badgeReward);

          return (
            <div key={ch.id} className="fm-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold" style={{ color: completed ? 'var(--fm-green)' : 'var(--fm-cyan)' }}>
                    {isBn ? ch.cadenceLabelBn : ch.cadenceLabelEn}
                    {' · '}
                    {completed
                      ? isBn ? 'সম্পন্ন' : 'Completed'
                      : joined
                        ? isBn ? 'চলমান' : 'In Progress'
                        : isBn ? 'অংশগ্রহণযোগ্য' : 'Open'}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                    <Users className="w-3.5 h-3.5" />
                    {stats.joined} {isBn ? 'অংশগ্রহণকারী' : 'joined'}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? ch.titleBn : ch.titleEn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? ch.subtitleBn : ch.subtitleEn}
                  </p>
                </div>

                <div
                  className="p-3 rounded-xl border text-xs space-y-1"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--fm-text)' }}>
                    <Target className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
                    <span>{isBn ? 'দৈনিক নিয়ম' : 'Daily Requirement'}</span>
                  </div>
                  <p style={{ color: 'var(--fm-muted)' }}>{isBn ? ch.dailyRuleBn : ch.dailyRuleEn}</p>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'অগ্রগতি' : 'Progress'}: {daysCompleted}/{ch.targetDays} {isBn ? 'দিন' : 'days'}
                    </span>
                    <span className="font-bold" style={{ color: completed ? 'var(--fm-green)' : 'var(--fm-text)' }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--fm-line)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        background: completed ? 'var(--fm-green)' : 'var(--fm-accent)',
                      }}
                    />
                  </div>
                </div>

                {badge && (
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--fm-gold)' }}>
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isBn ? 'ব্যাজ পুরস্কার:' : 'Badge Reward:'} {isBn ? badge.titleBn : badge.titleEn}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--fm-line)' }}>
                {joined ? (
                  <>
                    <button
                      type="button"
                      disabled={!isSignedIn || completed || checkedToday}
                      onClick={() => void onCheckInChallenge(ch.id)}
                      className="fm-btn-primary flex-1 py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
                    >
                      {completed ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBn ? 'চ্যালেঞ্জ সম্পন্ন!' : 'Challenge Completed'}</span>
                        </>
                      ) : checkedToday ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBn ? 'আজ চেক-ইন সম্পন্ন' : 'Checked In Today'}</span>
                        </>
                      ) : (
                        <>
                          <Flame className="w-3.5 h-3.5" />
                          <span>{isBn ? 'আজকের চেক-ইন দিন' : 'Daily Check-In'}</span>
                        </>
                      )}
                    </button>
                    {!completed && (
                      <button
                        type="button"
                        disabled={!isSignedIn}
                        onClick={() => void onJoinOrLeaveChallenge(ch.id, false)}
                        className="fm-btn-secondary py-2 px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {isBn ? 'ত্যাগ করুন' : 'Leave'}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={!isSignedIn}
                    onClick={() => void onJoinOrLeaveChallenge(ch.id, true)}
                    className="fm-btn-primary w-full py-2 px-4 text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isBn ? 'চ্যালেঞ্জে অংশ নিন' : 'Join Challenge'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
