import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Camera,
  Check,
  Globe,
  HelpCircle,
  Lock,
  Plus,
  Send,
  Shield,
  Target,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  CommunityProfile,
  CommunityQuestion,
  CommunityReaction,
  CommunitySubjectGroupId,
  Language,
  SocialGroup,
  SocialGroupMember,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPollVote,
  SocialPostAudience,
  SocialPostType,
  SocialReactionKind,
} from '../../types';
import {
  COMMUNITY_STUDY_GROUPS,
  validateCommunitySubmission,
} from '../../data/communityData';
import {
  createSocialGroup,
  joinOrRequestSocialGroup,
  leaveSocialGroup,
  subscribeGroupMembers,
  updateGroupMemberStatusOrRole,
} from '../../communityFirebase';
import { SocialMediaImage, uploadSocialMedia } from '../../socialMedia';
import { CommunityFeedView } from './CommunityFeedView';

interface CommunityGroupsViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid: string | null;
  myProfile: CommunityProfile;
  todayFocusMinutes: number;
  streakDays: number;
  publicProfiles: CommunityProfile[];
  socialGroups: SocialGroup[];
  posts: CommunityPost[];
  comments: CommunityComment[];
  reactions: CommunityReaction[];
  pollVotes: SocialPollVote[];
  questions: CommunityQuestion[];
  bookmarkedPostIds: string[];
  blockedUserIds: string[];
  mutedUserIds: string[];
  friendUids: string[];
  followingUids: string[];
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
  onToggleJoinSubjectGroup: (groupId: CommunitySubjectGroupId) => Promise<void>;
  onCreatePost: (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: string;
    postType: SocialPostType;
    audience: SocialPostAudience;
    feeling?: string;
    title: string;
    content: string;
    mediaItems?: SocialMediaAttachment[];
    linkUrl?: string;
    linkTitle?: string;
    pollOptions?: SocialPollOption[];
    hashtags?: string[];
    mentions?: string[];
    sharedPostId?: string;
    achievementSummary?: string;
  }) => Promise<void>;
  onUpdatePost: (
    postId: string,
    payload: {
      title: string;
      content: string;
      audience: SocialPostAudience;
      feeling?: string;
      hashtags?: string[];
      mentions?: string[];
    }
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSetReaction: (
    targetType: 'post' | 'comment' | 'answer' | 'story',
    targetId: string,
    targetAuthorUid: string,
    nextReaction: SocialReactionKind | null,
    excerpt: string
  ) => Promise<void>;
  onVotePoll: (postId: string, optionId: string) => Promise<void>;
  onToggleBookmark: (postId: string) => Promise<void>;
  onCreateComment: (post: CommunityPost, parentCommentId: string, body: string) => Promise<void>;
  onEditComment: (commentId: string, body: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onReportItem: (
    targetType: 'post' | 'comment',
    targetId: string,
    targetAuthorUid: string,
    excerpt: string,
    reason: string
  ) => Promise<void>;
  onBlockUser: (targetUid: string) => Promise<void>;
  onMuteUser: (targetUid: string) => Promise<void>;
  onTogglePinPost: (postId: string, nextPinned: boolean) => Promise<void>;
  onCreateGroupQuestion: (payload: {
    subject: CommunitySubjectGroupId;
    title: string;
    body: string;
  }) => Promise<void>;
  onNavigateToQA: () => void;
  onOpenAuthorProfile: (uid: string, fallbackName: string) => void;
  onToggleFollow?: (targetUid: string, currentlyFollowing: boolean) => Promise<void>;
}

export const CommunityGroupsView: React.FC<CommunityGroupsViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  currentUid,
  myProfile,
  todayFocusMinutes,
  streakDays,
  publicProfiles,
  socialGroups,
  posts,
  comments,
  reactions,
  pollVotes,
  questions,
  bookmarkedPostIds,
  blockedUserIds,
  mutedUserIds,
  friendUids,
  followingUids,
  onRequestSignIn,
  onStatusToast,
  onToggleJoinSubjectGroup,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onSetReaction,
  onVotePoll,
  onToggleBookmark,
  onCreateComment,
  onEditComment,
  onDeleteComment,
  onReportItem,
  onBlockUser,
  onMuteUser,
  onTogglePinPost,
  onCreateGroupQuestion,
  onNavigateToQA,
  onOpenAuthorProfile,
}) => {
  const isBn = language === 'bn';
  const [viewMode, setViewMode] = useState<'all' | 'social' | 'subjects'>('all');
  const [activeSocialGroupId, setActiveSocialGroupId] = useState<string | null>(null);
  const [activeSubjectGroupId, setActiveSubjectGroupId] = useState<CommunitySubjectGroupId | null>(null);
  const [socialGroupTab, setSocialGroupTab] = useState<'feed' | 'members'>('feed');
  const [groupMembers, setGroupMembers] = useState<SocialGroupMember[]>([]);

  // Create Social Group Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTag, setNewTag] = useState('Study Circle');
  const [newPrivacy, setNewPrivacy] = useState<'public' | 'private'>('public');
  const [newCoverUrl, setNewCoverUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Subject group Q&A form
  const [qTitle, setQTitle] = useState('');
  const [qBody, setQBody] = useState('');
  const [qErr, setQErr] = useState<string | null>(null);
  const [challengeCompletedGroups, setChallengeCompletedGroups] = useState<Record<string, boolean>>({});

  const activeSocialGroup = socialGroups.find((g) => g.id === activeSocialGroupId) || null;
  const activeSubjectGroup =
    COMMUNITY_STUDY_GROUPS.find((g) => g.id === activeSubjectGroupId) || null;

  useEffect(() => {
    if (!activeSocialGroupId) {
      setGroupMembers([]);
      return;
    }
    return subscribeGroupMembers(activeSocialGroupId, setGroupMembers);
  }, [activeSocialGroupId]);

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

  const handleUploadGroupCover = async (file: File | null) => {
    if (!file || !fbUser) return;
    setUploadingCover(true);
    try {
      const res = await uploadSocialMedia(fbUser, file, { preset: 'cover' });
      setNewCoverUrl(res.url);
    } catch (err) {
      onStatusToast(err instanceof Error ? err.message : 'Cover upload failed.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleCreateSocialGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (newName.trim().length < 2) return;
    setCreating(true);
    try {
      const gid = await createSocialGroup(fbUser, myProfile, {
        name: newName.trim(),
        description: newDesc.trim(),
        coverUrl: newCoverUrl,
        subjectTag: newTag.trim() || 'General',
        privacy: newPrivacy,
      });
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setNewCoverUrl('');
      setActiveSocialGroupId(gid);
      onStatusToast(isBn ? 'নতুন গ্রুপ তৈরি হয়েছে!' : 'Group created!');
    } finally {
      setCreating(false);
    }
  };

  // Active User-Created Social Group Detail
  if (activeSocialGroup) {
    const myMemberRec = currentUid
      ? groupMembers.find((m) => m.uid === currentUid)
      : undefined;
    const isMemberActive = myMemberRec?.status === 'active';
    const isPending = myMemberRec?.status === 'pending';
    const isGroupAdmin =
      isAdmin ||
      activeSocialGroup.creatorUid === currentUid ||
      myMemberRec?.role === 'admin';
    const activeMembers = groupMembers.filter((m) => m.status === 'active');
    const pendingMembers = groupMembers.filter((m) => m.status === 'pending');

    return (
      <div className="space-y-5">
        <div className="fm-card overflow-hidden">
          <div
            className="h-40 sm:h-48 w-full relative overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(16,185,129,0.32), rgba(59,130,246,0.32))',
            }}
          >
            {activeSocialGroup.coverUrl && (
              <SocialMediaImage
                src={activeSocialGroup.coverUrl}
                alt={activeSocialGroup.name}
                className="w-full h-full object-cover"
              />
            )}
            <button
              type="button"
              onClick={() => setActiveSocialGroupId(null)}
              className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-black/65 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? 'সব গ্রুপ' : 'All Groups'}</span>
            </button>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--fm-cyan)' }}>
                  {activeSocialGroup.privacy === 'private' ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span className="uppercase font-bold">{activeSocialGroup.privacy} Group</span>
                  <span>·</span>
                  <span>{activeSocialGroup.subjectTag}</span>
                  <span>·</span>
                  <span>{Math.max(activeSocialGroup.memberCount, activeMembers.length)} members</span>
                </div>
                <h2 className="font-display text-xl font-extrabold mt-0.5" style={{ color: 'var(--fm-text)' }}>
                  {activeSocialGroup.name}
                </h2>
              </div>

              <div>
                {isMemberActive ? (
                  activeSocialGroup.creatorUid !== currentUid && (
                    <button
                      type="button"
                      onClick={() =>
                        fbUser && void leaveSocialGroup(activeSocialGroup.id, fbUser.uid)
                      }
                      className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      {isBn ? 'গ্রুপ ত্যাগ করুন' : 'Leave Group'}
                    </button>
                  )
                ) : isPending ? (
                  <button
                    type="button"
                    onClick={() =>
                      fbUser && void leaveSocialGroup(activeSocialGroup.id, fbUser.uid)
                    }
                    className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'অনুরোধ বাতিল করুন' : 'Pending Approval'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!fbUser) {
                        onRequestSignIn();
                        return;
                      }
                      void joinOrRequestSocialGroup(fbUser, myProfile, activeSocialGroup);
                    }}
                    className="fm-btn-primary px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {activeSocialGroup.privacy === 'private'
                      ? isBn ? 'যোগদানের অনুরোধ পাঠান' : 'Request to Join'
                      : isBn ? 'গ্রুপে যোগ দিন' : 'Join Group'}
                  </button>
                )}
              </div>
            </div>

            {activeSocialGroup.description && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {activeSocialGroup.description}
              </p>
            )}

            <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
              <button
                type="button"
                onClick={() => setSocialGroupTab('feed')}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
                style={{
                  background: socialGroupTab === 'feed' ? 'var(--fm-accent-soft)' : 'transparent',
                  borderColor: socialGroupTab === 'feed' ? 'var(--fm-accent)' : 'transparent',
                  color: socialGroupTab === 'feed' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? 'গ্রুপ ফিড' : 'Group Feed'}
              </button>
              <button
                type="button"
                onClick={() => setSocialGroupTab('members')}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
                style={{
                  background: socialGroupTab === 'members' ? 'var(--fm-accent-soft)' : 'transparent',
                  borderColor: socialGroupTab === 'members' ? 'var(--fm-accent)' : 'transparent',
                  color: socialGroupTab === 'members' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? 'সদস্য ও ভূমিকা' : 'Members'} ({activeMembers.length})
                {isGroupAdmin && pendingMembers.length > 0 && ` · +${pendingMembers.length} pending`}
              </button>
            </div>
          </div>
        </div>

        {socialGroupTab === 'feed' ? (
          activeSocialGroup.privacy === 'private' && !isMemberActive && !isGroupAdmin ? (
            <div className="fm-card p-8 text-center space-y-2">
              <Lock className="w-7 h-7 mx-auto" style={{ color: 'var(--fm-muted)' }} />
              <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'এটি একটি প্রাইভেট গ্রুপ' : 'This group is private'}
              </div>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'পোস্ট দেখতে গ্রুপে যোগ দিন।' : 'Join and wait for approval to view group posts.'}
              </p>
            </div>
          ) : (
            <CommunityFeedView
              language={language}
              fbUser={fbUser}
              isSignedIn={isSignedIn}
              isAdmin={isAdmin}
              currentUid={currentUid}
              myProfile={myProfile}
              todayFocusMinutes={todayFocusMinutes}
              streakDays={streakDays}
              posts={posts}
              comments={comments}
              reactions={reactions}
              pollVotes={pollVotes}
              stories={[]}
              groups={socialGroups}
              friendUids={friendUids}
              followingUids={followingUids}
              bookmarkedPostIds={bookmarkedPostIds}
              blockedUserIds={blockedUserIds}
              mutedUserIds={mutedUserIds}
              publicProfiles={publicProfiles}
              hideStories
              fixedGroupId={activeSocialGroup.id}
              fixedSubject={activeSocialGroup.subjectTag}
              onRequestSignIn={onRequestSignIn}
              onStatusToast={onStatusToast}
              onCreatePost={onCreatePost}
              onUpdatePost={onUpdatePost}
              onDeletePost={onDeletePost}
              onSetReaction={onSetReaction}
              onVotePoll={onVotePoll}
              onToggleBookmark={onToggleBookmark}
              onCreateComment={onCreateComment}
              onEditComment={onEditComment}
              onDeleteComment={onDeleteComment}
              onReportItem={onReportItem}
              onBlockUser={onBlockUser}
              onMuteUser={onMuteUser}
              onTogglePinPost={onTogglePinPost}
              onOpenAuthorProfile={onOpenAuthorProfile}
            />
          )
        ) : (
          <div className="space-y-4">
            {isGroupAdmin && pendingMembers.length > 0 && (
              <div className="fm-card p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fm-gold)' }}>
                  {isBn ? 'অপেক্ষমান অনুরোধ' : 'Pending Join Requests'} ({pendingMembers.length})
                </h3>
                {pendingMembers.map((pm) => (
                  <div key={pm.uid} className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl border" style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface-2)' }}>
                    <span className="font-bold" style={{ color: 'var(--fm-text)' }}>{pm.displayName}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void updateGroupMemberStatusOrRole(activeSocialGroup.id, pm.uid, {
                            status: 'active',
                          })
                        }
                        className="fm-btn-primary px-3 py-1 text-xs cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void leaveSocialGroup(activeSocialGroup.id, pm.uid)}
                        className="fm-btn-secondary px-3 py-1 text-xs cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="fm-card p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'সক্রিয় সদস্যরা' : 'Active Members'} ({activeMembers.length})
              </h3>
              {activeMembers.map((m) => (
                <div
                  key={m.uid}
                  className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenAuthorProfile(m.uid, m.displayName)}
                    className="font-bold hover:underline cursor-pointer flex items-center gap-2"
                    style={{ color: 'var(--fm-text)' }}
                  >
                    <span>{m.displayName}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] uppercase" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
                      {m.role}
                    </span>
                  </button>

                  {isGroupAdmin && m.uid !== activeSocialGroup.creatorUid && (
                    <div className="flex items-center gap-2">
                      <select
                        value={m.role}
                        onChange={(e) =>
                          void updateGroupMemberStatusOrRole(activeSocialGroup.id, m.uid, {
                            role: e.target.value as 'admin' | 'moderator' | 'member',
                          })
                        }
                        className="fm-input px-2 py-1 text-[11px]"
                      >
                        <option value="member">Member</option>
                        <option value="moderator">Moderator</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void leaveSocialGroup(activeSocialGroup.id, m.uid)}
                        className="text-[11px] font-semibold cursor-pointer"
                        style={{ color: 'var(--fm-red)' }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Subject Study Group Detail
  if (activeSubjectGroup) {
    const isJoined = myProfile.joinedGroups.includes(activeSubjectGroup.id);
    const stats = groupStats[activeSubjectGroup.id];
    const groupQuestions = questions.filter((q) => q.subject === activeSubjectGroup.id);

    return (
      <div className="space-y-5">
        <div className="fm-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveSubjectGroupId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline w-fit"
              style={{ color: 'var(--fm-muted)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? 'সকল গ্রুপে ফিরুন' : 'Back to All Groups'}</span>
            </button>

            <button
              type="button"
              onClick={() => void onToggleJoinSubjectGroup(activeSubjectGroup.id)}
              disabled={!isSignedIn}
              className={
                (isJoined ? 'fm-btn-secondary' : 'fm-btn-primary') +
                ' px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50'
              }
            >
              {isJoined
                ? isBn ? 'গ্রুপ ত্যাগ করুন' : 'Leave Group'
                : isBn ? 'গ্রুপে যোগ দিন' : 'Join Group'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: activeSubjectGroup.accentVar }}>
              {activeSubjectGroup.code} · {stats.members} {isBn ? 'সদস্য' : 'members'} · {stats.discussions}{' '}
              {isBn ? 'পোস্ট' : 'posts'} · {stats.questions} Q&A
            </div>
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? activeSubjectGroup.nameBn : activeSubjectGroup.nameEn}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? activeSubjectGroup.descriptionBn : activeSubjectGroup.descriptionEn}
            </p>
          </div>

          <div
            className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                <Target className="w-3.5 h-3.5" />
                <span>{isBn ? activeSubjectGroup.challengeTitleBn : activeSubjectGroup.challengeTitleEn}</span>
              </div>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? activeSubjectGroup.challengeGoalBn : activeSubjectGroup.challengeGoalEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setChallengeCompletedGroups((prev) => ({
                  ...prev,
                  [activeSubjectGroup.id]: !prev[activeSubjectGroup.id],
                }))
              }
              className="fm-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{
                color: challengeCompletedGroups[activeSubjectGroup.id] ? 'var(--fm-green)' : undefined,
                borderColor: challengeCompletedGroups[activeSubjectGroup.id] ? 'var(--fm-green)' : undefined,
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {challengeCompletedGroups[activeSubjectGroup.id]
                  ? isBn ? 'আজ সম্পন্ন হয়েছে' : 'Completed Today'
                  : isBn ? 'চ্যালেঞ্জ সম্পন্ন মার্ক' : 'Mark Completed'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8">
            <CommunityFeedView
              language={language}
              fbUser={fbUser}
              isSignedIn={isSignedIn}
              isAdmin={isAdmin}
              currentUid={currentUid}
              myProfile={myProfile}
              todayFocusMinutes={todayFocusMinutes}
              streakDays={streakDays}
              posts={posts}
              comments={comments}
              reactions={reactions}
              pollVotes={pollVotes}
              stories={[]}
              groups={socialGroups}
              friendUids={friendUids}
              followingUids={followingUids}
              bookmarkedPostIds={bookmarkedPostIds}
              blockedUserIds={blockedUserIds}
              mutedUserIds={mutedUserIds}
              publicProfiles={publicProfiles}
              hideStories
              fixedGroupId={activeSubjectGroup.id}
              fixedSubject={activeSubjectGroup.nameEn}
              onRequestSignIn={onRequestSignIn}
              onStatusToast={onStatusToast}
              onCreatePost={onCreatePost}
              onUpdatePost={onUpdatePost}
              onDeletePost={onDeletePost}
              onSetReaction={onSetReaction}
              onVotePoll={onVotePoll}
              onToggleBookmark={onToggleBookmark}
              onCreateComment={onCreateComment}
              onEditComment={onEditComment}
              onDeleteComment={onDeleteComment}
              onReportItem={onReportItem}
              onBlockUser={onBlockUser}
              onMuteUser={onMuteUser}
              onTogglePinPost={onTogglePinPost}
              onOpenAuthorProfile={onOpenAuthorProfile}
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setQErr(null);
                if (!isSignedIn) {
                  onRequestSignIn();
                  return;
                }
                const c1 = validateCommunitySubmission(qTitle, 4, 0, 0, isBn);
                const c2 = validateCommunitySubmission(qBody, 8, 0, 0, isBn);
                if (!c1.ok || !c2.ok) {
                  setQErr(c1.error || c2.error || 'Please add clear question details.');
                  return;
                }
                await onCreateGroupQuestion({
                  subject: activeSubjectGroup.id,
                  title: qTitle.trim(),
                  body: qBody.trim(),
                });
                setQTitle('');
                setQBody('');
              }}
              className="fm-card p-4 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
                <HelpCircle className="w-4 h-4" />
                <span>{isBn ? 'দ্রুত একাডেমিক প্রশ্ন করুন' : 'Ask Subject Question'}</span>
              </div>
              <input
                type="text"
                value={qTitle}
                onChange={(e) => setQTitle(e.target.value)}
                placeholder={isBn ? 'প্রশ্নের শিরোনাম...' : 'Question headline...'}
                className="fm-input w-full px-3 py-2 text-xs"
              />
              <textarea
                value={qBody}
                onChange={(e) => setQBody(e.target.value)}
                rows={3}
                placeholder={isBn ? 'বিস্তারিত...' : 'Question details...'}
                className="fm-input w-full px-3 py-2 text-xs"
              />
              {qErr && <div className="text-[11px]" style={{ color: 'var(--fm-red)' }}>{qErr}</div>}
              <button type="submit" className="fm-btn-primary w-full py-2 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                <span>{isBn ? 'প্রশ্ন পোস্ট করুন' : 'Post Question'}</span>
              </button>
            </form>

            <div className="fm-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: 'var(--fm-text)' }}>Q&A ({groupQuestions.length})</span>
                <button type="button" onClick={onNavigateToQA} className="hover:underline cursor-pointer" style={{ color: 'var(--fm-accent)' }}>
                  Ask & Learn →
                </button>
              </div>
              {groupQuestions.slice(0, 6).map((q) => (
                <div key={q.id} className="pt-2 border-t text-xs space-y-1" style={{ borderColor: 'var(--fm-line)' }}>
                  <div className="font-bold" style={{ color: 'var(--fm-text)' }}>{q.title}</div>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {q.authorName} · {q.solved ? 'Solved' : 'Open'}
                  </div>
                </div>
              ))}
            </div>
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
            {isBn ? 'গ্রুপ ও স্টাডি সার্কেল' : 'Social & Study Groups'}
          </h2>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'নিজের পাবলিক/প্রাইভেট গ্রুপ তৈরি করুন অথবা বিষয়ভিত্তিক স্টাডি গ্রুপে যুক্ত হন।'
              : 'Create public or private social groups, or join focused academic study circles.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!fbUser) {
                onRequestSignIn();
                return;
              }
              setCreateOpen(true);
            }}
            className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? 'নতুন গ্রুপ তৈরি' : 'Create Group'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'all', en: 'All Groups', bn: 'সব গ্রুপ' },
            { id: 'social', en: `Member Groups (${socialGroups.length})`, bn: `কমিউনিটি গ্রুপ (${socialGroups.length})` },
            { id: 'subjects', en: 'Academic Circles (8)', bn: 'বিষয়ভিত্তিক গ্রুপ (৮)' },
          ] as const
        ).map((tab) => {
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
              }}
            >
              {isBn ? tab.bn : tab.en}
            </button>
          );
        })}
      </div>

      {/* Community-Created Social Groups */}
      {(viewMode === 'all' || viewMode === 'social') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'সদস্যদের তৈরি গ্রুপ' : 'Community-Created Groups'} ({socialGroups.length})
            </h3>
          </div>

          {socialGroups.length === 0 ? (
            <div className="fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'এখনও কোনো কাস্টম গ্রুপ তৈরি হয়নি। প্রথম পাবলিক বা প্রাইভেট গ্রুপটি তৈরি করুন!'
                : 'No custom groups created yet. Click "Create Group" above to start one!'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {socialGroups.map((g) => (
                <div key={g.id} className="fm-card overflow-hidden flex flex-col justify-between">
                  <div
                    className="h-28 w-full relative overflow-hidden"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(99,102,241,0.28), rgba(6,182,212,0.28))',
                    }}
                  >
                    {g.coverUrl && (
                      <SocialMediaImage src={g.coverUrl} alt={g.name} className="w-full h-full object-cover" />
                    )}
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold inline-flex items-center gap-1">
                      {g.privacy === 'private' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                      <span className="uppercase">{g.privacy}</span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                        {g.subjectTag}
                      </div>
                      <h4 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                        {g.name}
                      </h4>
                      {g.description && (
                        <p className="text-xs line-clamp-2 mt-1" style={{ color: 'var(--fm-muted)' }}>
                          {g.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSocialGroupId(g.id)}
                      className="fm-btn-secondary w-full py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>{isBn ? 'গ্রুপ খুলুন' : 'Open Group'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 8 Subject Study Groups */}
      {(viewMode === 'all' || viewMode === 'subjects') && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'বিষয়ভিত্তিক একাডেমিক স্টাডি গ্রুপ' : 'Academic Subject Circles'}
          </h3>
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
                        {stats.members} {isBn ? 'সদস্য' : 'members'} · {stats.discussions + stats.questions}{' '}
                        {isBn ? 'থ্রেড' : 'threads'}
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
                      onClick={() => setActiveSubjectGroupId(group.id)}
                      className="fm-btn-secondary px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>{isBn ? 'গ্রুপ খুলুন' : 'Open Group'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleJoinSubjectGroup(group.id)}
                      disabled={!isSignedIn}
                      className={
                        (isJoined ? 'fm-btn-secondary' : 'fm-btn-primary') +
                        ' px-3.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50'
                      }
                    >
                      {isJoined ? (isBn ? 'যুক্ত আছেন' : 'Joined') : isBn ? 'যোগ দিন' : 'Join'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateSocialGroup}
            className="fm-card w-full max-w-md p-5 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'নতুন কমিউনিটি গ্রুপ তৈরি করুন' : 'Create a New Group'}
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="h-28 rounded-xl border overflow-hidden relative flex items-center justify-center" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              {newCoverUrl ? (
                <SocialMediaImage src={newCoverUrl} alt="Group cover" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'গ্রুপ কভার ছবি (ঐচ্ছিক)' : 'Group cover image (optional)'}
                </span>
              )}
              <label className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>{uploadingCover ? 'Uploading...' : 'Cover'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadGroupCover(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={90}
              required
              placeholder={isBn ? 'গ্রুপের নাম' : 'Group name'}
              className="fm-input w-full px-3 py-2 text-xs"
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder={isBn ? 'গ্রুপ সম্পর্কে লিখুন...' : 'What is this group about?'}
              className="fm-input w-full px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                maxLength={50}
                placeholder="Topic / Tag"
                className="fm-input px-3 py-2 text-xs"
              />
              <select
                value={newPrivacy}
                onChange={(e) => setNewPrivacy(e.target.value as 'public' | 'private')}
                className="fm-input px-3 py-2 text-xs font-semibold"
              >
                <option value="public">{isBn ? 'পাবলিক গ্রুপ' : 'Public Group'}</option>
                <option value="private">{isBn ? 'প্রাইভেট গ্রুপ' : 'Private Group'}</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creating || uploadingCover}
              className="fm-btn-primary w-full py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Creating...' : isBn ? 'গ্রুপ তৈরি করুন' : 'Create Group'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
