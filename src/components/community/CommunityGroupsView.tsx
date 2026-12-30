import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  MessageSquare,
  Send,
  Target,
  Users,
} from 'lucide-react';
import type {
  CommunityPost,
  CommunityPostCategory,
  CommunityProfile,
  CommunityQuestion,
  CommunitySubjectGroupId,
  Language,
} from '../../types';
import {
  COMMUNITY_STUDY_GROUPS,
  validateCommunitySubmission,
} from '../../data/communityData';

interface CommunityGroupsViewProps {
  language: Language;
  isSignedIn: boolean;
  myProfile: CommunityProfile;
  publicProfiles: CommunityProfile[];
  posts: CommunityPost[];
  questions: CommunityQuestion[];
  onToggleJoinGroup: (groupId: CommunitySubjectGroupId) => Promise<void>;
  onCreateGroupPost: (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: CommunitySubjectGroupId;
    title: string;
    content: string;
  }) => Promise<void>;
  onCreateGroupQuestion: (payload: {
    subject: CommunitySubjectGroupId;
    title: string;
    body: string;
  }) => Promise<void>;
  onNavigateToQA: () => void;
}

export const CommunityGroupsView: React.FC<CommunityGroupsViewProps> = ({
  language,
  isSignedIn,
  myProfile,
  publicProfiles,
  posts,
  questions,
  onToggleJoinGroup,
  onCreateGroupPost,
  onCreateGroupQuestion,
  onNavigateToQA,
}) => {
  const isBn = language === 'bn';
  const [activeGroupId, setActiveGroupId] = useState<CommunitySubjectGroupId | null>(null);
  const [composerMode, setComposerMode] = useState<'discussion' | 'question'>('discussion');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitAt, setLastSubmitAt] = useState(0);
  const [challengeCompletedGroups, setChallengeCompletedGroups] = useState<Record<string, boolean>>({});

  const groupStats = useMemo(() => {
    const map: Record<string, { members: number; discussions: number; questions: number }> = {};
    COMMUNITY_STUDY_GROUPS.forEach((g) => {
      const membersSet = new Set<string>();
      publicProfiles.forEach((p) => {
        if (p.joinedGroups.includes(g.id)) membersSet.add(p.uid);
      });
      if (myProfile.joinedGroups.includes(g.id)) membersSet.add(myProfile.uid);
      map[g.id] = {
        members: membersSet.size,
        discussions: posts.filter((p) => p.groupId === g.id).length,
        questions: questions.filter((q) => q.subject === g.id).length,
      };
    });
    return map;
  }, [publicProfiles, myProfile, posts, questions]);

  const activeGroup = COMMUNITY_STUDY_GROUPS.find((g) => g.id === activeGroupId) || null;

  const handleGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    setErrorMsg(null);
    if (!isSignedIn) {
      setErrorMsg(isBn ? 'অংশ নিতে Google দিয়ে সাইন-ইন করুন।' : 'Please sign in with Google to participate in groups.');
      return;
    }
    const titleCheck = validateCommunitySubmission(title, 4, lastSubmitAt, 6000, isBn);
    if (!titleCheck.ok) {
      setErrorMsg(titleCheck.error || null);
      return;
    }
    const bodyCheck = validateCommunitySubmission(body, 8, lastSubmitAt, 6000, isBn);
    if (!bodyCheck.ok) {
      setErrorMsg(bodyCheck.error || null);
      return;
    }
    setSubmitting(true);
    try {
      if (composerMode === 'discussion') {
        await onCreateGroupPost({
          category: 'Academic Discussion',
          subject: activeGroup.nameEn,
          groupId: activeGroup.id,
          title: title.trim(),
          content: body.trim(),
        });
      } else {
        await onCreateGroupQuestion({
          subject: activeGroup.id,
          title: title.trim(),
          body: body.trim(),
        });
      }
      setLastSubmitAt(Date.now());
      setTitle('');
      setBody('');
    } finally {
      setSubmitting(false);
    }
  };

  if (activeGroup) {
    const isJoined = myProfile.joinedGroups.includes(activeGroup.id);
    const stats = groupStats[activeGroup.id];
    const groupPosts = posts.filter((p) => p.groupId === activeGroup.id);
    const groupQuestions = questions.filter((q) => q.subject === activeGroup.id);

    return (
      <div className="space-y-5">
        <div className="fm-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveGroupId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline w-fit"
              style={{ color: 'var(--fm-muted)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? 'সকল স্টাডি গ্রুপে ফিরুন' : 'Back to All Study Groups'}</span>
            </button>

            <button
              type="button"
              onClick={() => void onToggleJoinGroup(activeGroup.id)}
              disabled={!isSignedIn}
              className={(isJoined ? 'fm-btn-secondary' : 'fm-btn-primary') + ' px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50'}
            >
              {isJoined
                ? isBn ? 'গ্রুপ ত্যাগ করুন' : 'Leave Group'
                : isBn ? 'গ্রুপে যোগ দিন' : 'Join Group'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: activeGroup.accentVar }}>
              {activeGroup.code} · {stats.members} {isBn ? 'সদস্য' : 'members'} · {stats.discussions} {isBn ? 'আলোচনা' : 'discussions'} · {stats.questions} Q&A
            </div>
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? activeGroup.nameBn : activeGroup.nameEn}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? activeGroup.descriptionBn : activeGroup.descriptionEn}
            </p>
          </div>

          {/* Group-specific challenge box */}
          <div
            className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                <Target className="w-3.5 h-3.5" />
                <span>{isBn ? activeGroup.challengeTitleBn : activeGroup.challengeTitleEn}</span>
              </div>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? activeGroup.challengeGoalBn : activeGroup.challengeGoalEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setChallengeCompletedGroups((prev) => ({
                  ...prev,
                  [activeGroup.id]: !prev[activeGroup.id],
                }))
              }
              className="fm-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{
                color: challengeCompletedGroups[activeGroup.id] ? 'var(--fm-green)' : undefined,
                borderColor: challengeCompletedGroups[activeGroup.id] ? 'var(--fm-green)' : undefined,
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {challengeCompletedGroups[activeGroup.id]
                  ? isBn ? 'আজ সম্পন্ন হয়েছে' : 'Completed Today'
                  : isBn ? 'চ্যালেঞ্জ সম্পন্ন মার্ক' : 'Mark Completed'}
              </span>
            </button>
          </div>
        </div>

        {/* Group Composer */}
        <form onSubmit={handleGroupSubmit} className="fm-card p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setComposerMode('discussion')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: composerMode === 'discussion' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  color: composerMode === 'discussion' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? 'গ্রুপ আলোচনা' : 'Group Discussion'}
              </button>
              <button
                type="button"
                onClick={() => setComposerMode('question')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: composerMode === 'question' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  color: composerMode === 'question' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? 'একাডেমিক প্রশ্ন' : 'Share Academic Question'}
              </button>
            </div>
          </div>

          {errorMsg && <div className="text-xs font-semibold" style={{ color: 'var(--fm-red)' }}>{errorMsg}</div>}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            required
            placeholder={
              composerMode === 'discussion'
                ? isBn ? 'আলোচনার বিষয় লিখুন...' : 'Discussion topic title...'
                : isBn ? 'প্রশ্নের শিরোনাম লিখুন...' : 'Question headline...'
            }
            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={4000}
            required
            placeholder={isBn ? 'বিস্তারিত লিখুন...' : 'Write your explanation, notes, or question details...'}
            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !isSignedIn}
              className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? (isBn ? 'পাঠানো হচ্ছে...' : 'Posting...') : isBn ? 'গ্রুপে শেয়ার করুন' : 'Share to Group'}</span>
            </button>
          </div>
        </form>

        {/* Discussions & Group Questions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="fm-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'গ্রুপ আলোচনাসমূহ' : 'Group Discussions'} ({groupPosts.length})
              </h3>
            </div>
            {groupPosts.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো কোনো গ্রুপ আলোচনা নেই।' : 'No discussions in this group yet.'}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                {groupPosts.map((p) => (
                  <div key={p.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {p.authorName} · {new Date(p.createdAt).toLocaleDateString()}
                    </div>
                    <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>{p.title}</div>
                    <p className="text-xs whitespace-pre-wrap" style={{ color: 'var(--fm-muted)' }}>{p.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fm-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'বিষয়ভিত্তিক প্রশ্নোত্তর' : 'Subject Q&A Threads'} ({groupQuestions.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={onNavigateToQA}
                className="text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--fm-accent)' }}
              >
                {isBn ? 'Ask & Learn-এ খুলুন' : 'Open in Ask & Learn'}
              </button>
            </div>
            {groupQuestions.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো এই বিষয়ে কোনো প্রশ্ন নেই।' : 'No questions in this subject group yet.'}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                {groupQuestions.map((q) => (
                  <div key={q.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {q.authorName} · {q.solved ? (isBn ? 'সমাধান হয়েছে' : 'Solved') : (isBn ? 'উত্তর প্রয়োজন' : 'Open')}
                    </div>
                    <button
                      type="button"
                      onClick={onNavigateToQA}
                      className="text-xs font-bold text-left hover:underline cursor-pointer"
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {q.title}
                    </button>
                    <p className="text-xs line-clamp-2" style={{ color: 'var(--fm-muted)' }}>{q.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="fm-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'বিষয়ভিত্তিক স্টাডি গ্রুপ' : 'Subject Study Groups'}
          </h2>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'আপনার বিষয়ের গ্রুপে যুক্ত হয়ে যৌথভাবে সমস্যা সমাধান ও দৈনিক চ্যালেঞ্জ অনুশীলন করুন।'
              : 'Join focused subject circles to collaborate on concepts, share doubts, and practice daily drills.'}
          </p>
        </div>
        <div className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--fm-cyan)' }}>
          {myProfile.joinedGroups.length}/8 {isBn ? 'গ্রুপে যুক্ত' : 'Groups Joined'}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {COMMUNITY_STUDY_GROUPS.map((group) => {
          const isJoined = myProfile.joinedGroups.includes(group.id);
          const stats = groupStats[group.id];
          return (
            <div key={group.id} className="fm-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold" style={{ color: group.accentVar }}>
                    {group.code}
                  </span>
                  <span className="tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                    {stats.members} {isBn ? 'সদস্য' : 'members'} · {stats.discussions + stats.questions} {isBn ? 'থ্রেড' : 'threads'}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? group.nameBn : group.nameEn}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? group.descriptionBn : group.descriptionEn}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                <button
                  type="button"
                  onClick={() => setActiveGroupId(group.id)}
                  className="fm-btn-secondary px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isBn ? 'গ্রুপ খুলুন' : 'Open Group'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleJoinGroup(group.id)}
                  disabled={!isSignedIn}
                  className={(isJoined ? 'fm-btn-secondary' : 'fm-btn-primary') + ' px-3.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50'}
                >
                  {isJoined ? (isBn ? 'যুক্ত আছেন' : 'Joined') : isBn ? 'যোগ দিন' : 'Join'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
