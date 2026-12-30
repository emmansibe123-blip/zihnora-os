import React from 'react';
import {
  ArrowRight,
  Award,
  BellOff,
  BookOpen,
  Flame,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import type {
  CommunityPost,
  CommunityProfile,
  CommunityQuestion,
  CommunitySectionTab,
  Language,
} from '../../types';
import {
  COMMUNITY_CHALLENGES,
  COMMUNITY_GUIDELINES,
  COMMUNITY_STUDY_GROUPS,
} from '../../data/communityData';

interface CommunityHomeViewProps {
  language: Language;
  isSignedIn: boolean;
  quietMode: boolean;
  focusSessionBlockingActive: boolean;
  todayFocusMinutes: number;
  streakDays: number;
  myProfile: CommunityProfile;
  posts: CommunityPost[];
  questions: CommunityQuestion[];
  publicProfiles: CommunityProfile[];
  onNavigateSection: (tab: CommunitySectionTab) => void;
  onToggleQuietMode: () => void;
  onOpenUserProfile: (profile: CommunityProfile) => void;
}

export const CommunityHomeView: React.FC<CommunityHomeViewProps> = ({
  language,
  isSignedIn,
  quietMode,
  focusSessionBlockingActive,
  todayFocusMinutes,
  streakDays,
  myProfile,
  posts,
  questions,
  publicProfiles,
  onNavigateSection,
  onToggleQuietMode,
  onOpenUserProfile,
}) => {
  const isBn = language === 'bn';
  const unansweredCount = questions.filter((q) => !q.solved).length;
  const joinedChallengesCount = Object.values(myProfile.challengeProgress || {}).filter(
    (c) => c.joined && !c.completed
  ).length;
  const topHelpers = [...publicProfiles]
    .sort((a, b) => b.contributionScore - a.contributionScore)
    .slice(0, 4);
  const recentQuestions = questions.slice(0, 3);
  const recentPosts = posts.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Minimalist Apple-inspired Editorial Hero */}
      <section
        className="fm-card p-6 sm:p-8"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div
              className="text-xs font-semibold tracking-wide"
              style={{ color: 'var(--fm-cyan)' }}
            >
              {isBn
                ? 'ZIHNORA COMMUNITY · কম স্ক্রলিং, বেশি শেখা'
                : 'ZIHNORA COMMUNITY · Less scrolling. More learning.'}
            </div>
            <h2
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight"
              style={{ color: 'var(--fm-text)', textWrap: 'balance' }}
            >
              {isBn
                ? 'আপনার ফোকাস। আপনার কমিউনিটি। আপনার অগ্রগতি।'
                : 'Your Focus. Your Community. Your Growth.'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'মনোযোগ নষ্ট না করে সহপাঠীদের সাথে একাডেমিক সমস্যার সমাধান করুন, বিষয়ভিত্তিক স্টাডি গ্রুপে যুক্ত হন এবং ধারাবাহিক চ্যালেঞ্জে নিজেকে গড়ে তুলুন।'
                : 'Connect with disciplined students to solve academic problems, join subject study groups, and build consistent study habits—with zero social media noise.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigateSection('qa')}
                className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{isBn ? 'প্রশ্ন করুন / উত্তর দিন' : 'Ask & Learn'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('feed')}
                className="fm-btn-secondary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{isBn ? 'কমিউনিটি ফিড দেখুন' : 'Open Feed'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleQuietMode}
                className="fm-btn-secondary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: quietMode || focusSessionBlockingActive ? 'var(--fm-cyan)' : undefined,
                  color: quietMode || focusSessionBlockingActive ? 'var(--fm-cyan)' : undefined,
                }}
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>
                  {quietMode
                    ? isBn ? 'কোয়ায়েট মোড চালু' : 'Quiet Mode On'
                    : isBn ? 'কোয়ায়েট মোড চালু করুন' : 'Enable Quiet Mode'}
                </span>
              </button>
            </div>
          </div>

          {/* 4-metric discipline summary strip */}
          <div
            className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-80"
          >
            <div
              className="p-3.5 rounded-xl border"
              style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
            >
              <div className="text-[11px] font-medium" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'আজকের ফোকাস' : 'Today Focus'}
              </div>
              <div className="mt-1 text-xl font-display font-extrabold tabular-nums" style={{ color: 'var(--fm-text)' }}>
                {todayFocusMinutes}m
              </div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--fm-cyan)' }}>
                {streakDays}d {isBn ? 'স্ট্রিক' : 'streak'}
              </div>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
            >
              <div className="text-[11px] font-medium" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'অবদান স্কোর' : 'Contribution'}
              </div>
              <div className="mt-1 text-xl font-display font-extrabold tabular-nums" style={{ color: 'var(--fm-gold)' }}>
                {myProfile.contributionScore}
              </div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                {myProfile.earnedBadges.length}/5 {isBn ? 'ব্যাজ' : 'badges'}
              </div>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
            >
              <div className="text-[11px] font-medium" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'অমীমাংসিত প্রশ্ন' : 'Open Q&A'}
              </div>
              <div className="mt-1 text-xl font-display font-extrabold tabular-nums" style={{ color: 'var(--fm-text)' }}>
                {unansweredCount}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'উত্তর প্রয়োজন' : 'Need answers'}
              </div>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
            >
              <div className="text-[11px] font-medium" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সক্রিয় চ্যালেঞ্জ' : 'Active Challenges'}
              </div>
              <div className="mt-1 text-xl font-display font-extrabold tabular-nums" style={{ color: 'var(--fm-green)' }}>
                {joinedChallengesCount}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                {myProfile.joinedGroups.length} {isBn ? 'গ্রুপে যুক্ত' : 'groups joined'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isSignedIn && (
        <div
          className="p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
          style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-gold)', color: 'var(--fm-text)' }}
        >
          <span>
            {isBn
              ? 'রিয়েল-টাইমে পোস্ট, মন্তব্য, গ্রুপ আলোচনা ও লিডারবোর্ডে অংশ নিতে আপনার Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
              : 'Sign in with Google in ZIHNORA to post, answer questions, join study groups, and sync across all students in real time.'}
          </span>
        </div>
      )}

      {/* Two-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Unanswered Q&A + Recent Academic Feed */}
        <div className="lg:col-span-2 space-y-6">
          <div className="fm-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'সাম্প্রতিক প্রশ্ন ও সমাধান (Ask & Learn)' : 'Recent Questions in Ask & Learn'}
                </h3>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'সহপাঠীদের প্রশ্নে সঠিক ও ব্যাখ্যামূলক উত্তর দিয়ে সহায়তা করুন' : 'Help fellow students with clear, step-by-step explanations'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('qa')}
                className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--fm-accent)' }}
              >
                <span>{isBn ? 'সব প্রশ্ন' : 'View All'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentQuestions.length === 0 ? (
              <div
                className="p-6 rounded-xl border text-center space-y-2"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                <BookOpen className="w-6 h-6 mx-auto" style={{ color: 'var(--fm-muted)' }} />
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'এখনো কোনো প্রশ্ন করা হয়নি। প্রথম একাডেমিক প্রশ্নটি করুন!' : 'No questions yet. Ask the first academic question!'}
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                {recentQuestions.map((q) => {
                  const group = COMMUNITY_STUDY_GROUPS.find((g) => g.id === q.subject);
                  return (
                    <div key={q.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--fm-muted)' }}>
                          <span style={{ color: 'var(--fm-cyan)', fontWeight: 600 }}>
                            {isBn ? group?.nameBn || q.subject : group?.nameEn || q.subject}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{q.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{q.solved ? (isBn ? 'সমাধান হয়েছে' : 'Solved') : (isBn ? 'উত্তর প্রয়োজন' : 'Open')}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateSection('qa')}
                          className="text-sm font-semibold text-left hover:underline cursor-pointer block truncate max-w-full"
                          style={{ color: 'var(--fm-text)' }}
                        >
                          {q.title}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateSection('qa')}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isBn ? 'উত্তর দিন' : 'Answer'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="fm-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'সাম্প্রতিক আলোচনা' : 'Recent Community Highlights'}
                </h3>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'পড়াশোনার অভিজ্ঞতা, রিসোর্স ও অর্জনসমূহ' : 'Study achievements, curated notes & discipline reflections'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('feed')}
                className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--fm-accent)' }}
              >
                <span>{isBn ? 'ফিড খুলুন' : 'View Feed'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentPosts.length === 0 ? (
              <div
                className="p-6 rounded-xl border text-center space-y-2"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'এখনো কোনো পোস্ট নেই। আপনার প্রথম স্টাডি আপডেট শেয়ার করুন!' : 'No feed posts yet. Share your first study insight or achievement!'}
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                {recentPosts.map((p) => (
                  <div key={p.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--fm-muted)' }}>
                      <span style={{ color: 'var(--fm-accent)', fontWeight: 600 }}>{p.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{p.authorName}</span>
                      {p.subject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{p.subject}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('feed')}
                      className="text-sm font-semibold text-left hover:underline cursor-pointer block"
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {p.title}
                    </button>
                    <p className="text-xs line-clamp-2" style={{ color: 'var(--fm-muted)' }}>
                      {p.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Top Contributors + Challenges + Guidelines */}
        <div className="space-y-6">
          <div className="fm-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
                <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'শীর্ষ সহায়ক শিক্ষার্থী' : 'Top Contributors'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('leaderboard')}
                className="text-xs font-semibold cursor-pointer hover:underline whitespace-nowrap"
                style={{ color: 'var(--fm-accent)' }}
              >
                {isBn ? 'লিডারবোর্ড' : 'Leaderboard'}
              </button>
            </div>
            {topHelpers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সক্রিয় অংশগ্রহণের মাধ্যমে তালিকা তৈরি হচ্ছে।' : 'Contributors will appear here as scholars answer and share.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {topHelpers.map((scholar, idx) => (
                  <button
                    key={scholar.uid}
                    type="button"
                    onClick={() => onOpenUserProfile(scholar)}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left cursor-pointer transition-colors hover:opacity-90"
                    style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shrink-0"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                          {scholar.username}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                          {scholar.helpfulCount} {isBn ? 'সহায়ক' : 'helpful'} · {scholar.answersCount} {isBn ? 'উত্তর' : 'answers'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--fm-gold)' }}>
                      {scholar.contributionScore} pts
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="fm-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
                <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'ডিসিপ্লিন চ্যালেঞ্জ' : 'Discipline Challenges'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('challenges')}
                className="text-xs font-semibold cursor-pointer hover:underline whitespace-nowrap"
                style={{ color: 'var(--fm-accent)' }}
              >
                {isBn ? 'সব দেখুন' : 'Explore'}
              </button>
            </div>
            <div className="space-y-2">
              {COMMUNITY_CHALLENGES.slice(0, 3).map((ch) => {
                const prog = myProfile.challengeProgress?.[ch.id];
                const pct = prog?.joined
                  ? Math.min(100, Math.round((prog.daysCompleted / ch.targetDays) * 100))
                  : 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onNavigateSection('challenges')}
                    className="w-full p-3 rounded-xl border text-left space-y-1.5 cursor-pointer hover:opacity-90"
                    style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                        {isBn ? ch.titleBn : ch.titleEn}
                      </span>
                      <span className="text-[11px] tabular-nums shrink-0" style={{ color: prog?.completed ? 'var(--fm-green)' : 'var(--fm-cyan)' }}>
                        {prog?.completed
                          ? isBn ? 'সম্পন্ন' : 'Completed'
                          : prog?.joined
                            ? `${pct}%`
                            : isBn ? 'যুক্ত হন' : 'Join'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-line)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: prog?.completed ? 'var(--fm-green)' : 'var(--fm-accent)',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="fm-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
              <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'কমিউনিটি নীতিমালা' : 'Community Guidelines'}
              </h3>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {(isBn ? COMMUNITY_GUIDELINES.bn : COMMUNITY_GUIDELINES.en).map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="tabular-nums font-bold shrink-0" style={{ color: 'var(--fm-accent)' }}>
                    {idx + 1}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex items-center justify-between text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {COMMUNITY_STUDY_GROUPS.length} {isBn ? 'টি বিষয়ভিত্তিক গ্রুপ' : 'Subject Groups'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                {isBn ? 'শূন্য-বিভ্রান্তি নীতি' : 'Zero-Distraction Charter'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
