import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Bookmark,
  Check,
  Copy,
  CornerDownRight,
  Edit3,
  ExternalLink,
  Flag,
  Flame,
  Globe,
  Hash,
  Heart,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Pin,
  Play,
  Radio,
  Search,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  CommunityProfile,
  CommunityReaction,
  Language,
  NasheedTrack,
  SocialAudioAttachment,
  SocialGroup,
  SocialLiveSession,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPollVote,
  SocialPostAudience,
  SocialPostType,
  SocialReactionKind,
  SocialStory,
} from '../../types';
import {
  COMMUNITY_CATEGORIES,
  extractHashtags,
  extractMentions,
  sanitizeHttpUrl,
  SOCIAL_REACTIONS,
  validateCommunitySubmission,
} from '../../data/communityData';
import { endSocialLive, isLiveSessionActive } from '../../communityFirebase';
import { SocialMediaImage, SocialMediaVideo, useResolvedMediaUrl } from '../../socialMedia';
import { useSyncedAudioTrack } from '../../hooks/useSyncedAudioTrack';
import { AudioTrackBadge } from './AudioTrackBadge';
import { MediaViewerModal } from './MediaViewerModal';
import { SocialStoriesBar } from './SocialStoriesBar';
import { SocialPostComposer } from './SocialPostComposer';

interface CommunityFeedViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid: string | null;
  myProfile: CommunityProfile;
  todayFocusMinutes: number;
  streakDays: number;
  posts: CommunityPost[];
  allPostsForShareLookup?: CommunityPost[];
  comments: CommunityComment[];
  reactions: CommunityReaction[];
  pollVotes: SocialPollVote[];
  stories: SocialStory[];
  groups: SocialGroup[];
  friendUids: string[];
  followingUids: string[];
  bookmarkedPostIds: string[];
  blockedUserIds: string[];
  mutedUserIds: string[];
  publicProfiles: CommunityProfile[];
  nasheedTracks?: NasheedTrack[];
  lives?: SocialLiveSession[];
  initialHashtagFilter?: string;
  hideStories?: boolean;
  fixedGroupId?: string;
  fixedSubject?: string;
  onOpenLiveRoom?: (liveId: string) => void;
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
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
    audioTrack?: SocialAudioAttachment | null;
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
  onOpenAuthorProfile: (uid: string, fallbackName: string) => void;
  onToggleFollow?: (targetUid: string, currentlyFollowing: boolean) => Promise<void>;
}

function formatRelativeTime(ts: number, isBn: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return isBn ? 'এইমাত্র' : 'Just now';
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return isBn ? `${m} মি.` : `${m}m`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return isBn ? `${h} ঘ.` : `${h}h`;
  }
  const d = Math.floor(diffSec / 86400);
  if (d <= 7) return isBn ? `${d} দিন` : `${d}d`;
  return new Date(ts).toLocaleDateString();
}

const SyncedFeedVideo: React.FC<{
  media: SocialMediaAttachment;
  audioTrack: SocialAudioAttachment;
}> = ({ media, audioTrack }) => {
  const resolvedUrl = useResolvedMediaUrl(media.url);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  const { isAudioPlaying, isAudioBlocked, unmuteAndPlay } = useSyncedAudioTrack({
    audioTrack,
    videoRef,
    isActive: Boolean(resolvedUrl),
    isPaused: !playing,
    isMuted: muted,
  });

  const handleToggleMute = () => {
    if (muted) {
      setMuted(false);
      void unmuteAndPlay();
    } else {
      setMuted(true);
    }
  };

  return (
    <div className="relative bg-black group/syncvid">
      {resolvedUrl ? (
        <video
          ref={videoRef}
          src={resolvedUrl}
          controls
          playsInline
          preload="metadata"
          muted={muted || audioTrack.videoVolume <= 0.01}
          onPlay={() => {
            setPlaying(true);
            if (!muted && isAudioBlocked) {
              void unmuteAndPlay();
            }
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          className="w-full max-h-[440px] object-contain"
        />
      ) : (
        <div className="h-56 flex items-center justify-center text-xs text-white/60">
          Loading video...
        </div>
      )}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex justify-start pointer-events-auto">
        <AudioTrackBadge
          track={audioTrack}
          playing={playing && isAudioPlaying}
          muted={muted}
          variant="overlay"
          onToggleMute={handleToggleMute}
          className="max-w-[260px]"
        />
      </div>
      {playing && isAudioBlocked && !muted && (
        <button
          type="button"
          onClick={() => void unmuteAndPlay()}
          className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-600/95 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg backdrop-blur cursor-pointer animate-pulse transition-all"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>নাশিদ চালু করতে ট্যাপ করুন (Tap for Nasheed)</span>
        </button>
      )}
    </div>
  );
};

const StandalonePostAudio: React.FC<{ track: SocialAudioAttachment }> = ({ track }) => {
  const [playing, setPlaying] = useState(false);

  useSyncedAudioTrack({
    audioTrack: track,
    isActive: true,
    isPaused: !playing,
    isMuted: false,
  });

  return (
    <div
      className="flex items-center gap-2.5 rounded-xl px-3 py-2"
      style={{ background: 'var(--fm-surface-2)' }}
    >
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
        style={{ background: 'var(--fm-accent)', color: '#fff' }}
        aria-label={playing ? 'Pause nasheed' : 'Play nasheed'}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5 fill-white" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold truncate" style={{ color: 'var(--fm-text)' }}>
          {track.title}
        </div>
        <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
          {track.artist}
        </div>
      </div>
    </div>
  );
};

export const CommunityFeedView: React.FC<CommunityFeedViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  currentUid,
  myProfile,
  todayFocusMinutes,
  streakDays,
  posts,
  allPostsForShareLookup,
  comments,
  reactions,
  pollVotes,
  stories,
  groups,
  friendUids,
  followingUids,
  bookmarkedPostIds,
  blockedUserIds,
  mutedUserIds,
  publicProfiles,
  nasheedTracks = [],
  lives = [],
  initialHashtagFilter = '',
  hideStories = false,
  fixedGroupId = 'none',
  fixedSubject,
  onOpenLiveRoom,
  onRequestSignIn,
  onStatusToast,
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
  onOpenAuthorProfile,
  onToggleFollow,
}) => {
  const isBn = language === 'bn';
  const [followPendingUid, setFollowPendingUid] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState<'All' | 'Connections' | 'Bookmarked' | CommunityPostCategory>('All');
  const [hashtagFilter, setHashtagFilter] = useState(initialHashtagFilter.toLowerCase());
  const [searchQuery, setSearchQuery] = useState('');

  // Menu, edit, share, media viewer, reaction picker, comments & report states
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editAudience, setEditAudience] = useState<SocialPostAudience>('public');

  const [reactionPickerPostId, setReactionPickerPostId] = useState<string | null>(null);
  const longPressTimerRef = React.useRef<number | null>(null);
  const longPressTriggeredRef = React.useRef(false);
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<{ postId: string; commentId: string; authorName: string } | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');
  const [lastCommentAt, setLastCommentAt] = useState(0);

  const [viewerState, setViewerState] = useState<{
    items: SocialMediaAttachment[];
    index: number;
    title: string;
  } | null>(null);

  const [sharingPost, setSharingPost] = useState<CommunityPost | null>(null);
  const [shareCaption, setShareCaption] = useState('');
  const [shareGroupId, setShareGroupId] = useState('none');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [reportingTarget, setReportingTarget] = useState<{
    type: 'post' | 'comment';
    id: string;
    authorUid: string;
    excerpt: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [submittingCommentPostId, setSubmittingCommentPostId] = useState<string | null>(null);
  const [submittingShare, setSubmittingShare] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  const lookupSource = allPostsForShareLookup || posts;
  const postsById = useMemo(() => {
    const m = new Map<string, CommunityPost>();
    lookupSource.forEach((p) => m.set(p.id, p));
    return m;
  }, [lookupSource]);

  const connectionsSet = useMemo(
    () => new Set([...friendUids, ...followingUids, ...(currentUid ? [currentUid] : [])]),
    [friendUids, followingUids, currentUid]
  );

  const visiblePosts = useMemo(() => {
    const blockedSet = new Set([...blockedUserIds, ...mutedUserIds]);
    const q = searchQuery.trim().toLowerCase();

    return posts.filter((p) => {
      if (fixedGroupId !== 'none') {
        if (p.groupId !== fixedGroupId) return false;
      } else if (p.groupId !== 'none' && feedFilter === 'Connections') {
        // Allow connected posts in feed
      } else if (
        p.groupId !== 'none' &&
        p.postType !== 'shared' &&
        groups.length > 0 &&
        !groups.some((g) => g.id === p.groupId)
      ) {
        // Subject group posts stay inside Study Groups unless user explicitly searches/views group
        return false;
      }

      if (blockedSet.has(p.authorUid)) return false;
      if (feedFilter === 'Bookmarked' && !bookmarkedPostIds.includes(p.id)) return false;
      if (feedFilter === 'Connections' && !connectionsSet.has(p.authorUid)) return false;
      if (
        feedFilter !== 'All' &&
        feedFilter !== 'Connections' &&
        feedFilter !== 'Bookmarked' &&
        p.category !== feedFilter
      ) {
        return false;
      }
      if (hashtagFilter) {
        const tags = (p.hashtags || []).map((t) => t.toLowerCase());
        if (!tags.includes(hashtagFilter) && !p.content.toLowerCase().includes(`#${hashtagFilter}`)) {
          return false;
        }
      }
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.subject.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          (p.hashtags || []).some((h) => h.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [
    posts,
    fixedGroupId,
    blockedUserIds,
    mutedUserIds,
    feedFilter,
    bookmarkedPostIds,
    connectionsSet,
    hashtagFilter,
    searchQuery,
    groups,
  ]);

  const reactionsByTarget = useMemo(() => {
    const m = new Map<string, CommunityReaction[]>();
    reactions.forEach((r) => {
      const k = `${r.targetType}:${r.targetId}`;
      const list = m.get(k) || [];
      list.push(r);
      m.set(k, list);
    });
    return m;
  }, [reactions]);

  const shareCountMap = useMemo(() => {
    const m = new Map<string, number>();
    lookupSource.forEach((p) => {
      if (p.sharedPostId) {
        m.set(p.sharedPostId, (m.get(p.sharedPostId) || 0) + 1);
      }
    });
    return m;
  }, [lookupSource]);

  const pollVotesByPost = useMemo(() => {
    const m = new Map<string, SocialPollVote[]>();
    pollVotes.forEach((v) => {
      const arr = m.get(v.postId) || [];
      arr.push(v);
      m.set(v.postId, arr);
    });
    return m;
  }, [pollVotes]);

  const commentsByPost = useMemo(() => {
    const m = new Map<string, CommunityComment[]>();
    comments.forEach((c) => {
      if (c.targetType !== 'post') return;
      const arr = m.get(c.targetId) || [];
      arr.push(c);
      m.set(c.targetId, arr);
    });
    return m;
  }, [comments]);

  const handleSavePostEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || savingEdit) return;
    setSavingEdit(true);
    try {
      await onUpdatePost(editingPost.id, {
        title: editTitle,
        content: editContent,
        audience: editAudience,
        feeling: editingPost.feeling,
        hashtags: extractHashtags(`${editTitle} ${editContent}`),
        mentions: extractMentions(`${editTitle} ${editContent}`),
      });
      setEditingPost(null);
      onStatusToast(isBn ? 'পোস্ট আপডেট হয়েছে।' : 'Post updated.');
    } catch (err) {
      onStatusToast(
        err instanceof Error ? err.message : isBn ? 'পোস্ট আপডেট করা যায়নি।' : 'Could not update post.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSubmitComment = async (post: CommunityPost) => {
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    if (submittingCommentPostId === post.id) return;
    const draft = (commentDrafts[post.id] || '').trim();
    const check = validateCommunitySubmission(draft, 2, lastCommentAt, 4000, isBn);
    if (!check.ok) {
      onStatusToast(check.error || 'Invalid comment.');
      return;
    }
    const parentId =
      replyingTo && replyingTo.postId === post.id ? replyingTo.commentId : '';
    setSubmittingCommentPostId(post.id);
    try {
      await onCreateComment(post, parentId, draft);
      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
      setReplyingTo(null);
      setLastCommentAt(Date.now());
    } catch (err) {
      onStatusToast(
        err instanceof Error ? err.message : isBn ? 'কমেন্ট পাঠানো যায়নি।' : 'Could not post comment.'
      );
    } finally {
      setSubmittingCommentPostId(null);
    }
  };

  const handleShareToTimelineOrGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sharingPost || submittingShare) return;
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    const targetGroup = groups.find((g) => g.id === shareGroupId);
    setSubmittingShare(true);
    try {
      await onCreatePost({
        category: sharingPost.category,
        subject: sharingPost.subject || 'General',
        groupId: shareGroupId,
        postType: 'shared',
        audience: 'public',
        title: '',
        content:
          shareCaption.trim() ||
          (targetGroup
            ? `Shared to ${targetGroup.name}`
            : isBn
              ? 'এই পোস্টটি শেয়ার করেছেন'
              : 'Shared a post'),
        sharedPostId: sharingPost.sharedPostId || sharingPost.id,
        hashtags: extractHashtags(shareCaption),
        mentions: extractMentions(shareCaption),
      });
      setSharingPost(null);
      setShareCaption('');
      setShareGroupId('none');
      onStatusToast(isBn ? 'পোস্ট শেয়ার করা হয়েছে!' : 'Post shared!');
    } catch (err) {
      onStatusToast(
        err instanceof Error ? err.message : isBn ? 'শেয়ার করা যায়নি।' : 'Could not share post.'
      );
    } finally {
      setSubmittingShare(false);
    }
  };

  const handleCopyPostLink = async (post: CommunityPost) => {
    const url = `${window.location.origin}${window.location.pathname}#social-post-${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(post.id);
      window.setTimeout(() => setCopiedId(null), 2000);
      onStatusToast(isBn ? 'পোস্ট লিংক কপি হয়েছে!' : 'Post link copied to clipboard.');
    } catch {
      onStatusToast(url);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingTarget || reportReason.trim().length < 3 || submittingReport) return;
    setSubmittingReport(true);
    try {
      await onReportItem(
        reportingTarget.type,
        reportingTarget.id,
        reportingTarget.authorUid,
        reportingTarget.excerpt,
        reportReason.trim()
      );
      setReportingTarget(null);
      setReportReason('');
    } catch (err) {
      onStatusToast(
        err instanceof Error ? err.message : isBn ? 'রিপোর্ট জমা দেওয়া যায়নি।' : 'Could not submit report.'
      );
    } finally {
      setSubmittingReport(false);
    }
  };

  const renderAudienceIcon = (aud?: SocialPostAudience) => {
    if (aud === 'friends') return <span title="Friends only" className="inline-flex"><Users className="w-3 h-3" /></span>;
    if (aud === 'followers') return <span title="Followers" className="inline-flex"><UserCheck className="w-3 h-3" /></span>;
    if (aud === 'only_me') return <span title="Only me" className="inline-flex"><Lock className="w-3 h-3" /></span>;
    return <span title="Public" className="inline-flex"><Globe className="w-3 h-3" /></span>;
  };

  const renderFormattedContent = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_\u0980-\u09FF]{2,36}|@[a-zA-Z0-9_]{2,36})/g);
    return parts.map((part, i) => {
      if (part.startsWith('#') && part.length > 2) {
        const tag = part.slice(1).toLowerCase();
        return (
          <button
            key={i}
            type="button"
            onClick={() => setHashtagFilter(tag)}
            className="font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--fm-cyan)' }}
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('@') && part.length > 2) {
        return (
          <span key={i} className="font-semibold" style={{ color: 'var(--fm-accent)' }}>
            {part}
          </span>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  const renderMediaGrid = (post: CommunityPost) => {
    const items = post.mediaItems || [];
    if (items.length === 0) return null;

    const videos = items.filter((m) => m.kind === 'video');
    const photos = items.filter((m) => m.kind === 'image');

    return (
      <div className="space-y-2.5">
        {videos.map((v, idx) => (
          <div
            key={v.id || idx}
            className="rounded-2xl overflow-hidden bg-black"
          >
            {idx === 0 && post.audioTrack?.audioUrl ? (
              <SyncedFeedVideo media={v} audioTrack={post.audioTrack} />
            ) : (
              <SocialMediaVideo
                src={v.url}
                thumbSrc={v.thumbUrl}
                controls
                className="w-full max-h-[440px] object-contain"
              />
            )}
          </div>
        ))}

        {videos.length === 0 && post.audioTrack?.audioUrl && (
          <StandalonePostAudio track={post.audioTrack} />
        )}

        {photos.length === 1 && (
          <button
            type="button"
            onClick={() =>
              setViewerState({ items: photos, index: 0, title: post.title || post.authorName })
            }
            className="w-full rounded-xl overflow-hidden border cursor-pointer block bg-black/10"
            style={{ borderColor: 'var(--fm-line)' }}
          >
            <SocialMediaImage
              src={photos[0].url}
              alt={photos[0].name || 'Post photo'}
              className="w-full max-h-[460px] object-cover hover:opacity-95 transition-opacity"
            />
          </button>
        )}

        {photos.length > 1 && (
          <div className="grid grid-cols-2 gap-1.5">
            {photos.slice(0, 4).map((photo, idx) => {
              const remaining = photos.length - 4;
              const isLastOverflow = idx === 3 && remaining > 0;
              return (
                <button
                  key={photo.id || idx}
                  type="button"
                  onClick={() =>
                    setViewerState({ items: photos, index: idx, title: post.title || post.authorName })
                  }
                  className={`relative rounded-xl overflow-hidden border cursor-pointer ${
                    photos.length === 3 && idx === 0 ? 'col-span-2 h-60' : 'h-48'
                  }`}
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <SocialMediaImage
                    src={photo.url}
                    alt={photo.name || `Photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {isLastOverflow && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white font-display text-xl font-extrabold">
                      +{remaining + 1}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const liveNowSessions = useMemo(
    () => lives.filter((l) => isLiveSessionActive(l)),
    [lives]
  );

  return (
    <div className="space-y-4">
      {/* Compact Community Pulse Strip (replaces duplicate logo masthead) */}
      {fixedGroupId === 'none' && (
        <section
          className="fm-feed-card fm-hero-atmosphere px-4 py-4 sm:px-5"
          style={{
            background: 'var(--fm-hero-bg)',
          }}
        >
          <div className="flex flex-col gap-2">
            <div className="min-w-0 space-y-0.5">
              <h2
                className="font-social-display text-sm sm:text-base font-extrabold tracking-tight leading-snug break-words"
                style={{ color: 'var(--fm-text)' }}
              >
                {isBn
                  ? `আসসালামু আলাইকুম, ${myProfile.username.split(' ')[0]}`
                  : `Welcome back, ${myProfile.username.split(' ')[0]}`}
              </h2>
              <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'আজকের ফোকাস, নোটস ও সহপাঠীদের আপডেট এক জায়গায়'
                  : 'Your focus, study notes & scholar updates in one clean stream'}
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs tabular-nums shrink-0"
              style={{ color: 'var(--fm-muted)' }}
            >
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--fm-gold)' }}>
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <strong className="font-bold">{streakDays}d</strong>
                <span style={{ color: 'var(--fm-muted)' }}>{isBn ? 'স্ট্রিক' : 'streak'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {todayFocusMinutes}m
                </strong>{' '}
                {isBn ? 'ফোকাস' : 'today'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold" style={{ color: 'var(--fm-text)' }}>
                  {posts.length}
                </strong>{' '}
                {isBn ? 'পোস্ট' : 'posts'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold" style={{ color: 'var(--fm-text)' }}>
                  {publicProfiles.length}
                </strong>{' '}
                {isBn ? 'শিক্ষার্থী' : 'scholars'}
              </span>
              {liveNowSessions.length > 0 && onOpenLiveRoom && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenLiveRoom(liveNowSessions[0].id)}
                    className="font-social-display font-bold text-red-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {liveNowSessions.length} {isBn ? 'টি লাইভ' : 'live'}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Live Now Strip visible right on Feed */}
      {liveNowSessions.length > 0 && onOpenLiveRoom && fixedGroupId === 'none' && (
        <section
          className="fm-feed-card p-3.5 sm:p-4 space-y-2.5"
          style={{
            background:
              'linear-gradient(120deg, rgba(220,38,38,0.10), color-mix(in srgb, var(--fm-surface) 92%, transparent))',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-social-display text-xs font-extrabold tracking-wide inline-flex items-center gap-1.5 text-red-400">
              <Radio className="w-3.5 h-3.5" />
              <span>{isBn ? 'এখন লাইভ চলছে' : 'Live Now'} · {liveNowSessions.length}</span>
            </span>
            <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'ট্যাপ করে যোগ দিন' : 'Tap to join'}
            </span>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-0.5">
            {liveNowSessions.map((live) => {
              const canEndLive = isAdmin || Boolean(currentUid && live.hostUid === currentUid);
              return (
                <div
                  key={live.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenLiveRoom(live.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenLiveRoom(live.id);
                    }
                  }}
                  className="min-w-[235px] max-w-[285px] shrink-0 p-3 rounded-xl text-left space-y-2 cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
                  style={{ background: 'rgba(10, 12, 22, 0.55)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-red-500/70 bg-slate-800 flex items-center justify-center text-xs font-bold shrink-0 text-white">
                      {live.hostAvatar ? (
                        <SocialMediaImage src={live.hostAvatar} alt={live.hostName} className="w-full h-full object-cover" />
                      ) : (
                        live.hostName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-social-display text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                        {live.title}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                        {live.hostName} · {live.topic}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="font-social-display font-extrabold text-red-400">LIVE</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {canEndLive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void endSocialLive(live.id)
                              .then(() => onStatusToast(isBn ? 'লাইভ সেশন শেষ করা হয়েছে।' : 'Live session ended.'))
                              .catch(() => onStatusToast(isBn ? 'লাইভ শেষ করা যায়নি।' : 'Could not end live session.'));
                          }}
                          className="px-2 py-0.5 rounded-md bg-red-500/15 hover:bg-red-500/30 text-red-300 text-[10px] font-bold cursor-pointer transition-colors"
                          title={isBn ? 'লাইভ শেষ করুন' : 'End live session'}
                        >
                          {isBn ? 'শেষ করুন' : 'End'}
                        </button>
                      )}
                      <span className="whitespace-nowrap" style={{ color: 'var(--fm-text)' }}>
                        {isBn ? 'যোগ দিন →' : 'Join →'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 24h Stories Row */}
      {!hideStories && (
        <SocialStoriesBar
          language={language}
          fbUser={fbUser}
          isAdmin={isAdmin}
          myProfile={myProfile}
          stories={stories}
          nasheedTracks={nasheedTracks}
          onRequestSignIn={onRequestSignIn}
          onStatusToast={onStatusToast}
        />
      )}

      {/* Facebook-style Post Composer */}
      <SocialPostComposer
        language={language}
        fbUser={fbUser}
        myProfile={myProfile}
        todayFocusMinutes={todayFocusMinutes}
        streakDays={streakDays}
        nasheedTracks={nasheedTracks}
        fixedGroupId={fixedGroupId}
        fixedSubject={fixedSubject}
        onRequestSignIn={onRequestSignIn}
        onPublishPost={onCreatePost}
      />

      {/* Clean Search & Segmented Filter Toolbar */}
      <div className="fm-feed-card p-2.5 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--fm-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBn ? 'পোস্ট বা মানুষ খুঁজুন...' : 'Search posts or people...'
              }
              className="fm-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl h-10"
            />
          </div>

          <div
            className="flex items-center gap-0.5 p-1 rounded-xl shrink-0 overflow-x-auto h-10"
            style={{ background: 'var(--fm-surface-2)' }}
          >
            {(
              [
                { id: 'All', en: 'All', bn: 'সব' },
                { id: 'Connections', en: 'Following', bn: 'বন্ধু' },
                { id: 'Bookmarked', en: 'Saved', bn: 'সেভড' },
              ] as const
            ).map((tab) => {
              const active = feedFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedFilter(tab.id)}
                  className="font-social-display px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    background: active ? 'var(--fm-accent)' : 'transparent',
                    color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                  }}
                >
                  {isBn ? tab.bn : tab.en}
                </button>
              );
            })}

            <span className="h-4 w-px mx-1 shrink-0" style={{ background: 'var(--fm-line)' }} aria-hidden="true" />

            <select
              value={
                feedFilter !== 'All' && feedFilter !== 'Connections' && feedFilter !== 'Bookmarked'
                  ? feedFilter
                  : ''
              }
              onChange={(e) =>
                setFeedFilter((e.target.value as CommunityPostCategory) || 'All')
              }
              className="bg-transparent px-2 h-8 text-xs font-medium outline-none cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Filter by category"
            >
              <option value="">{isBn ? 'টপিক' : 'Topic'}</option>
              {COMMUNITY_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {isBn ? c.labelBn : c.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hashtagFilter && (
          <div className="flex items-center gap-2 text-xs px-1">
            <span style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'হ্যাশট্যাগ:' : 'Tag:'}
            </span>
            <button
              type="button"
              onClick={() => setHashtagFilter('')}
              className="px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer"
              style={{
                background: 'var(--fm-accent-soft)',
                color: 'var(--fm-accent)',
              }}
            >
              <Hash className="w-3 h-3" />
              {hashtagFilter}
              <X className="w-3 h-3 ml-0.5" />
            </button>
          </div>
        )}
      </div>

      {/* Feed Cards */}
      {visiblePosts.length === 0 ? (
        <div
          className="fm-feed-card px-6 py-10 text-center space-y-2.5"
          style={{ background: 'var(--fm-surface)' }}
        >
          <div
            className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center"
            style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="font-social-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'এখনও কোনো পোস্ট দেখাচ্ছে না' : 'No posts match this view yet'}
          </p>
          <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'উপরে প্রথম ছবি, ভিডিও, পোল বা স্টাডি আপডেট শেয়ার করুন—সহপাঠীদের সাথে জ্ঞান ভাগাভাগি শুরু হোক!'
              : 'Be the first to share a photo, video, poll, or study reflection above and start the conversation.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const postReacts = reactionsByTarget.get(`post:${post.id}`) || [];
            const myReactionDoc = currentUid
              ? postReacts.find((r) => r.uid === currentUid)
              : undefined;
            const myReactionKind = myReactionDoc?.reactionType || null;
            const myReactionMeta = myReactionKind
              ? SOCIAL_REACTIONS.find((rx) => rx.id === myReactionKind)
              : null;

            // Top reaction emojis present on post
            const reactCounts = new Map<SocialReactionKind, number>();
            postReacts.forEach((r) => {
              const rk = r.reactionType || 'like';
              reactCounts.set(rk, (reactCounts.get(rk) || 0) + 1);
            });
            const topReactionEmojis = Array.from(reactCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 3)
              .map(([rk]) => SOCIAL_REACTIONS.find((x) => x.id === rk)?.emoji || '👍');

            const postComments = commentsByPost.get(post.id) || [];
            const topComments = postComments.filter((c) => !c.parentCommentId);
            const repliesMap = new Map<string, CommunityComment[]>();
            postComments
              .filter((c) => Boolean(c.parentCommentId))
              .forEach((c) => {
                const arr = repliesMap.get(c.parentCommentId) || [];
                arr.push(c);
                repliesMap.set(c.parentCommentId, arr);
              });

            const votes = pollVotesByPost.get(post.id) || [];
            const myVote = currentUid ? votes.find((v) => v.uid === currentUid) : undefined;
            const sharedOriginal = post.sharedPostId ? postsById.get(post.sharedPostId) : undefined;
            const postGroup =
              post.groupId && post.groupId !== 'none'
                ? groups.find((g) => g.id === post.groupId)
                : undefined;

            const isOwn = currentUid === post.authorUid;
            const isBookmarked = bookmarkedPostIds.includes(post.id);
            const sharesTotal = shareCountMap.get(post.id) || 0;
            const isCommentsOpen = expandedCommentsPostId === post.id;
            const safeExternalUrl = post.linkUrl ? sanitizeHttpUrl(post.linkUrl) : '';

            return (
              <article
                key={post.id}
                id={`social-post-${post.id}`}
                className="fm-feed-card p-5 sm:p-6 space-y-3.5"
                style={{
                  borderColor: post.pinned ? 'var(--fm-gold)' : 'var(--fm-line)',
                }}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenAuthorProfile(post.authorUid, post.authorName)}
                      className="w-11 h-11 rounded-full overflow-hidden border-2 flex items-center justify-center font-social-display font-bold shrink-0 cursor-pointer transition-transform hover:scale-105"
                      style={{
                        background: 'linear-gradient(135deg, var(--fm-accent-soft), rgba(125, 211, 252, 0.14))',
                        borderColor: 'color-mix(in srgb, var(--fm-accent) 38%, var(--fm-line))',
                        color: 'var(--fm-accent)',
                      }}
                    >
                      {post.authorAvatar ? (
                        <SocialMediaImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        post.authorName.charAt(0).toUpperCase()
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm">
                        <button
                          type="button"
                          onClick={() => onOpenAuthorProfile(post.authorUid, post.authorName)}
                          className="font-social-display font-bold hover:underline cursor-pointer truncate"
                          style={{ color: 'var(--fm-text)' }}
                        >
                          {post.authorName}
                        </button>
                        {!isOwn && onToggleFollow && (() => {
                          const isFollowingAuthor = followingUids.includes(post.authorUid);
                          const isBusy = followPendingUid === post.authorUid;
                          return (
                            <>
                              <span style={{ color: 'var(--fm-muted)' }}>·</span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isSignedIn) {
                                    onRequestSignIn();
                                    return;
                                  }
                                  setFollowPendingUid(post.authorUid);
                                  void onToggleFollow(post.authorUid, isFollowingAuthor)
                                    .catch(() => {})
                                    .finally(() =>
                                      setFollowPendingUid((prev) =>
                                        prev === post.authorUid ? null : prev
                                      )
                                    );
                                }}
                                className="text-xs font-bold hover:underline cursor-pointer transition-opacity disabled:opacity-50"
                                style={{
                                  color: isFollowingAuthor ? 'var(--fm-muted)' : 'var(--fm-accent)',
                                }}
                              >
                                {isFollowingAuthor
                                  ? isBn
                                    ? 'ফলোয়িং'
                                    : 'Following'
                                  : isBn
                                    ? 'ফলো'
                                    : 'Follow'}
                              </button>
                            </>
                          );
                        })()}
                        {post.feeling && (
                          <span className="text-xs font-medium" style={{ color: 'var(--fm-muted)' }}>
                            · {post.feeling}
                          </span>
                        )}
                        {postGroup && (
                          <span className="text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                            ▸ {postGroup.name}
                          </span>
                        )}
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-1.5 text-[11px]"
                        style={{ color: 'var(--fm-muted)' }}
                      >
                        {post.authorHandle && <span>@{post.authorHandle}</span>}
                        <span>·</span>
                        <span>{formatRelativeTime(post.createdAt, isBn)}</span>
                        <span>·</span>
                        {renderAudienceIcon(post.audience)}
                        {post.subject && (
                          <>
                            <span>·</span>
                            <span style={{ color: 'var(--fm-cyan)' }}>{post.subject}</span>
                          </>
                        )}
                        {post.pinned && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 font-bold" style={{ color: 'var(--fm-gold)' }}>
                              <Pin className="w-3 h-3" /> {isBn ? 'পিনড' : 'Pinned'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Three-dot Menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuPostId((prev) => (prev === post.id ? null : post.id))
                      }
                      className="p-1.5 rounded-lg hover:bg-[var(--fm-surface-2)] cursor-pointer"
                      style={{ color: 'var(--fm-muted)' }}
                      aria-label="Post options"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openMenuPostId === post.id && (
                      <div
                        className="absolute right-0 mt-1 w-48 rounded-xl border shadow-xl z-30 py-1 text-xs"
                        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuPostId(null);
                            void onToggleBookmark(post.id);
                          }}
                          className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                          style={{ color: isBookmarked ? 'var(--fm-gold)' : 'var(--fm-text)' }}
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>
                            {isBookmarked
                              ? isBn ? 'সেভ সরান' : 'Remove bookmark'
                              : isBn ? 'পোস্ট সেভ করুন' : 'Save post'}
                          </span>
                        </button>

                        {isOwn && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              setEditingPost(post);
                              setEditTitle(post.title);
                              setEditContent(post.content);
                              setEditAudience(post.audience || 'public');
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                            style={{ color: 'var(--fm-text)' }}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'পোস্ট এডিট করুন' : 'Edit post'}</span>
                          </button>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              void onTogglePinPost(post.id, !post.pinned);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                            style={{ color: 'var(--fm-gold)' }}
                          >
                            <Pin className="w-3.5 h-3.5" />
                            <span>{post.pinned ? 'Unpin post' : 'Pin post'}</span>
                          </button>
                        )}

                        {(isOwn || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              void onDeletePost(post.id);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                            style={{ color: 'var(--fm-red)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'পোস্ট মুছুন' : 'Delete post'}</span>
                          </button>
                        )}

                        {!isOwn && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                void onMuteUser(post.authorUid);
                              }}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                              style={{ color: 'var(--fm-muted)' }}
                            >
                              <VolumeX className="w-3.5 h-3.5" />
                              <span>{isBn ? 'মিউট করুন' : 'Mute user'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                void onBlockUser(post.authorUid);
                              }}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                              style={{ color: 'var(--fm-muted)' }}
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>{isBn ? 'ব্লক করুন' : 'Block user'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                setReportingTarget({
                                  type: 'post',
                                  id: post.id,
                                  authorUid: post.authorUid,
                                  excerpt: (post.title || post.content).slice(0, 200),
                                });
                              }}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--fm-surface-2)] cursor-pointer"
                              style={{ color: 'var(--fm-red)' }}
                            >
                              <Flag className="w-3.5 h-3.5" />
                              <span>{isBn ? 'রিপোর্ট করুন' : 'Report post'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Title & Body */}
                <div className="space-y-2.5">
                  {post.title && (
                    <h3
                      className="font-social-display text-[17px] sm:text-lg font-bold leading-snug text-balance"
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {post.title}
                    </h3>
                  )}

                  {post.content && (() => {
                    const isLiveReplayCard =
                      post.title.includes('লাইভ রিপ্লে') ||
                      post.title.toLowerCase().includes('live replay') ||
                      post.content.includes('লাইভ রিপ্লে:') ||
                      post.content.toLowerCase().includes('live replay:');
                    const normalizedContent = isLiveReplayCard
                      ? post.content.replace(/\b(\d{2,4})m\s+(\d{1,2})s\b/g, (_m, rawMin, rawSec) => {
                          const totalM = Number(rawMin);
                          if (!Number.isFinite(totalM) || totalM < 60) return `${rawMin}m ${rawSec}s`;
                          const h = Math.floor(totalM / 60);
                          const m = totalM % 60;
                          return isBn
                            ? `${h} ঘণ্টা${m > 0 ? ` ${m} মি.` : ''}`
                            : `${h}h${m > 0 ? ` ${m}m` : ''}`;
                        })
                      : post.content;
                    const isQuoteFeature =
                      !isLiveReplayCard &&
                      (!post.mediaItems || post.mediaItems.length === 0) &&
                      !safeExternalUrl &&
                      (!post.pollOptions || post.pollOptions.length < 2) &&
                      !post.sharedPostId &&
                      normalizedContent.length <= 220;
                    if (isLiveReplayCard) {
                      return (
                        <div
                          className="p-3.5 sm:p-4 rounded-2xl border space-y-1.5"
                          style={{
                            background:
                              'linear-gradient(135deg, rgba(244, 63, 94, 0.1), var(--fm-surface-2))',
                            borderColor: 'rgba(244, 63, 94, 0.28)',
                          }}
                        >
                          <p
                            className="text-[13.5px] sm:text-sm font-medium leading-[1.7] whitespace-pre-wrap break-words"
                            style={{ color: 'var(--fm-text)' }}
                          >
                            {renderFormattedContent(normalizedContent)}
                          </p>
                        </div>
                      );
                    }
                    return isQuoteFeature ? (
                      <div
                        className="p-4 sm:p-5 rounded-2xl border"
                        style={{
                          background:
                            'linear-gradient(145deg, color-mix(in srgb, var(--fm-accent) 9%, var(--fm-surface-2)), var(--fm-surface-2))',
                          borderColor: 'var(--fm-line)',
                        }}
                      >
                        <p
                          className="text-[15px] sm:text-base font-medium leading-[1.75] whitespace-pre-wrap break-words"
                          style={{ color: 'var(--fm-text)' }}
                        >
                          {renderFormattedContent(normalizedContent)}
                        </p>
                      </div>
                    ) : (
                      <p
                        className="text-[14.5px] leading-[1.7] whitespace-pre-wrap break-words"
                        style={{ color: 'var(--fm-text)' }}
                      >
                        {renderFormattedContent(normalizedContent)}
                      </p>
                    );
                  })()}

                  {post.achievementSummary && (
                    <div
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-xl border text-xs font-semibold"
                      style={{
                        background: 'var(--fm-surface-2)',
                        borderColor: 'var(--fm-green)',
                        color: 'var(--fm-green)',
                      }}
                    >
                      <span>✓ {post.achievementSummary}</span>
                    </div>
                  )}

                  {/* Attached Link Preview */}
                  {safeExternalUrl && (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block p-3.5 rounded-2xl border transition-all hover:border-[var(--fm-accent)]/60"
                      style={{
                        background:
                          'linear-gradient(125deg, color-mix(in srgb, var(--fm-cyan) 7%, var(--fm-surface-2)), var(--fm-surface-2))',
                        borderColor: 'var(--fm-line)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                            style={{
                              background: 'var(--fm-accent-soft)',
                              borderColor: 'color-mix(in srgb, var(--fm-accent) 28%, transparent)',
                              color: 'var(--fm-cyan)',
                            }}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className="text-xs font-bold truncate group-hover:underline"
                              style={{ color: 'var(--fm-text)' }}
                            >
                              {post.linkTitle || safeExternalUrl}
                            </div>
                            <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                              {safeExternalUrl}
                            </div>
                          </div>
                        </div>
                      </div>
                    </a>
                  )}

                  {/* Interactive Poll */}
                  {post.pollOptions && post.pollOptions.length >= 2 && (
                    <div
                      className="p-3.5 rounded-2xl border space-y-2.5"
                      style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                    >
                      {post.pollOptions.map((opt) => {
                        const optVotes = votes.filter((v) => v.optionId === opt.id).length;
                        const pct = votes.length > 0 ? Math.round((optVotes / votes.length) * 100) : 0;
                        const picked = myVote?.optionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (!isSignedIn) {
                                onRequestSignIn();
                                return;
                              }
                              void onVotePoll(post.id, opt.id);
                            }}
                            className="w-full relative rounded-xl border overflow-hidden text-left px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition-all hover:border-[var(--fm-accent)]/60 active:scale-[0.995]"
                            style={{
                              borderColor: picked ? 'var(--fm-accent)' : 'var(--fm-line)',
                              color: 'var(--fm-text)',
                              background: 'var(--fm-surface)',
                            }}
                          >
                            <div
                              className="absolute inset-y-0 left-0 transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                background: picked
                                  ? 'linear-gradient(90deg, color-mix(in srgb, var(--fm-accent) 34%, transparent), color-mix(in srgb, var(--fm-cyan) 22%, transparent))'
                                  : 'color-mix(in srgb, var(--fm-cyan) 14%, transparent)',
                              }}
                            />
                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5">
                                {picked && (
                                  <span style={{ color: 'var(--fm-accent)' }}>✓</span>
                                )}
                                <span>{opt.text}</span>
                              </span>
                              <span
                                className="tabular-nums text-[11px] font-bold shrink-0"
                                style={{ color: picked ? 'var(--fm-accent)' : 'var(--fm-muted)' }}
                              >
                                {pct}% · {optVotes}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                      <div className="text-[11px] font-medium px-0.5 tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                        {votes.length} {isBn ? 'টি ভোট সংগৃহীত' : votes.length === 1 ? 'vote recorded' : 'votes recorded'}
                      </div>
                    </div>
                  )}

                  {/* Shared Post Embedded Quote */}
                  {post.sharedPostId && (
                    <div
                      className="p-3 rounded-xl border space-y-2"
                      style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                    >
                      {sharedOriginal ? (
                        <>
                          <div className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenAuthorProfile(sharedOriginal.authorUid, sharedOriginal.authorName)
                              }
                              className="font-bold hover:underline cursor-pointer"
                              style={{ color: 'var(--fm-text)' }}
                            >
                              {sharedOriginal.authorName}
                            </button>
                            <span style={{ color: 'var(--fm-muted)' }}>
                              · {formatRelativeTime(sharedOriginal.createdAt, isBn)}
                            </span>
                          </div>
                          {sharedOriginal.title && (
                            <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                              {sharedOriginal.title}
                            </div>
                          )}
                          {sharedOriginal.content && (
                            <p className="text-xs line-clamp-4" style={{ color: 'var(--fm-muted)' }}>
                              {sharedOriginal.content}
                            </p>
                          )}
                          {renderMediaGrid(sharedOriginal)}
                        </>
                      ) : (
                        <div className="text-xs italic" style={{ color: 'var(--fm-muted)' }}>
                          {isBn ? 'মূল পোস্টটি পাওয়া যায়নি।' : 'Original shared post unavailable.'}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Attached Photos / Videos */}
                  {renderMediaGrid(post)}
                </div>

                {/* Reaction / Comment / Share Counts Row */}
                {(postReacts.length > 0 || postComments.length > 0 || sharesTotal > 0) && (
                  <div
                    className="flex items-center justify-between text-xs pt-1"
                    style={{ color: 'var(--fm-muted)' }}
                  >
                    <div className="flex items-center gap-1.5">
                      {topReactionEmojis.length > 0 && (
                        <span className="inline-flex items-center -space-x-1">
                          {topReactionEmojis.map((em, i) => (
                            <span key={i}>{em}</span>
                          ))}
                        </span>
                      )}
                      {postReacts.length > 0 && <span className="tabular-nums">{postReacts.length}</span>}
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      {postComments.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCommentsPostId((p) => (p === post.id ? null : post.id))
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {postComments.length} {isBn ? 'টি মন্তব্য' : 'comments'}
                        </button>
                      )}
                      {sharesTotal > 0 && (
                        <span>
                          {sharesTotal} {isBn ? 'শেয়ার' : 'shares'}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Bar: 7 Reactions, Comment, Share */}
                <div
                  className="grid grid-cols-3 gap-1.5 pt-2 border-t relative"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  {/* Reaction Trigger + Picker Popover */}
                  <div
                    className="relative"
                    onMouseEnter={() => setReactionPickerPostId(post.id)}
                    onMouseLeave={() =>
                      setReactionPickerPostId((prev) => (prev === post.id ? null : prev))
                    }
                  >
                    <button
                      type="button"
                      onTouchStart={() => {
                        longPressTriggeredRef.current = false;
                        if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = window.setTimeout(() => {
                          longPressTriggeredRef.current = true;
                          setReactionPickerPostId(post.id);
                        }, 350);
                      }}
                      onTouchEnd={() => {
                        if (longPressTimerRef.current) {
                          window.clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = null;
                        }
                      }}
                      onTouchCancel={() => {
                        if (longPressTimerRef.current) {
                          window.clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = null;
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (longPressTriggeredRef.current) {
                          longPressTriggeredRef.current = false;
                          return;
                        }
                        setReactionPickerPostId(null);
                        if (!isSignedIn) {
                          onRequestSignIn();
                          return;
                        }
                        const nextKind = myReactionKind ? null : 'like';
                        void onSetReaction(
                          'post',
                          post.id,
                          post.authorUid,
                          nextKind,
                          (post.title || post.content).slice(0, 120)
                        );
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setReactionPickerPostId((p) => (p === post.id ? null : post.id));
                      }}
                      className="w-full py-2.5 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                      style={{
                        color: myReactionMeta ? myReactionMeta.color : 'var(--fm-muted)',
                        background: myReactionMeta
                          ? 'color-mix(in srgb, var(--fm-accent) 9%, transparent)'
                          : undefined,
                      }}
                    >
                      {myReactionMeta ? (
                        <span className="text-sm">{myReactionMeta.emoji}</span>
                      ) : (
                        <ThumbsUp className="w-4 h-4" />
                      )}
                      <span>
                        {myReactionMeta
                          ? isBn
                            ? myReactionMeta.labelBn
                            : myReactionMeta.labelEn
                          : isBn
                            ? 'লাইক'
                            : 'Like'}
                      </span>
                    </button>

                    {reactionPickerPostId === post.id && (
                      <div className="absolute bottom-full left-0 pb-2 z-30">
                        <div
                          className="px-2 py-1.5 rounded-full border shadow-xl flex items-center gap-1"
                          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                        >
                          {SOCIAL_REACTIONS.map((rx) => (
                            <button
                              key={rx.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setReactionPickerPostId(null);
                                if (!isSignedIn) {
                                  onRequestSignIn();
                                  return;
                                }
                                void onSetReaction(
                                  'post',
                                  post.id,
                                  post.authorUid,
                                  myReactionKind === rx.id ? null : rx.id,
                                  (post.title || post.content).slice(0, 120)
                                );
                              }}
                              className="w-8 h-8 rounded-full hover:scale-125 transition-transform flex items-center justify-center text-base cursor-pointer"
                              title={isBn ? rx.labelBn : rx.labelEn}
                            >
                              {rx.emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCommentsPostId((p) => (p === post.id ? null : post.id))
                    }
                    className="py-2.5 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                    style={{
                      color: isCommentsOpen ? 'var(--fm-accent)' : 'var(--fm-muted)',
                      background: isCommentsOpen ? 'var(--fm-accent-soft)' : undefined,
                    }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{isBn ? 'মন্তব্য' : 'Comment'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSharingPost(post)}
                    className="py-2.5 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                    style={{ color: 'var(--fm-muted)' }}
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{isBn ? 'শেয়ার' : 'Share'}</span>
                  </button>
                </div>

                {/* Quick Reaction Selector Bar for Touch Mobile Devices */}
                <div className="flex sm:hidden items-center gap-1.5 overflow-x-auto pt-1">
                  {SOCIAL_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      onClick={() => {
                        if (!isSignedIn) {
                          onRequestSignIn();
                          return;
                        }
                        void onSetReaction(
                          'post',
                          post.id,
                          post.authorUid,
                          myReactionKind === rx.id ? null : rx.id,
                          (post.title || post.content).slice(0, 120)
                        );
                      }}
                      className="px-2 py-1 rounded-full border text-xs cursor-pointer shrink-0"
                      style={{
                        background:
                          myReactionKind === rx.id ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                        borderColor:
                          myReactionKind === rx.id ? 'var(--fm-accent)' : 'var(--fm-line)',
                      }}
                    >
                      {rx.emoji}
                    </button>
                  ))}
                </div>

                {/* Comments & Nested Replies */}
                {isCommentsOpen && (
                  <div
                    className="pt-3 border-t space-y-3"
                    style={{ borderColor: 'var(--fm-line)' }}
                  >
                    {topComments.map((cmt) => {
                      const replies = repliesMap.get(cmt.id) || [];
                      const cmtReacts = reactionsByTarget.get(`comment:${cmt.id}`) || [];
                      const cmtLikedByMe = Boolean(
                        currentUid && cmtReacts.some((r) => r.uid === currentUid)
                      );
                      const isCmtOwner = currentUid === cmt.authorUid;

                      return (
                        <div key={cmt.id} className="space-y-2">
                          <div
                            className="p-3 rounded-xl border space-y-1.5"
                            style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => onOpenAuthorProfile(cmt.authorUid, cmt.authorName)}
                                className="font-bold hover:underline cursor-pointer"
                                style={{ color: 'var(--fm-text)' }}
                              >
                                {cmt.authorName}
                                {cmt.edited && (
                                  <span className="ml-1.5 text-[10px] font-normal" style={{ color: 'var(--fm-muted)' }}>
                                    ({isBn ? 'এডিটেড' : 'edited'})
                                  </span>
                                )}
                              </button>
                              <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                                <span>{formatRelativeTime(cmt.createdAt, isBn)}</span>
                                {isCmtOwner && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCommentId(cmt.id);
                                        setEditingCommentBody(cmt.body);
                                      }}
                                      className="hover:underline cursor-pointer"
                                    >
                                      {isBn ? 'এডিট' : 'Edit'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void onDeleteComment(cmt.id)}
                                      className="hover:underline cursor-pointer"
                                      style={{ color: 'var(--fm-red)' }}
                                    >
                                      {isBn ? 'মুছুন' : 'Delete'}
                                    </button>
                                  </>
                                )}
                                {!isCmtOwner && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportingTarget({
                                        type: 'comment',
                                        id: cmt.id,
                                        authorUid: cmt.authorUid,
                                        excerpt: cmt.body.slice(0, 180),
                                      })
                                    }
                                    className="hover:underline cursor-pointer"
                                  >
                                    {isBn ? 'রিপোর্ট' : 'Report'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {editingCommentId === cmt.id ? (
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={editingCommentBody}
                                  onChange={(e) => setEditingCommentBody(e.target.value)}
                                  className="fm-input flex-1 px-2.5 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!editingCommentBody.trim()) return;
                                    await onEditComment(cmt.id, editingCommentBody.trim());
                                    setEditingCommentId(null);
                                  }}
                                  className="fm-btn-primary px-2.5 py-1 text-xs cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCommentId(null)}
                                  className="text-xs px-2 cursor-pointer"
                                  style={{ color: 'var(--fm-muted)' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                                {renderFormattedContent(cmt.body)}
                              </p>
                            )}

                            <div className="flex items-center gap-3 pt-0.5 text-[11px] font-semibold">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isSignedIn) {
                                    onRequestSignIn();
                                    return;
                                  }
                                  void onSetReaction(
                                    'comment',
                                    cmt.id,
                                    cmt.authorUid,
                                    cmtLikedByMe ? null : 'like',
                                    cmt.body.slice(0, 100)
                                  );
                                }}
                                className="inline-flex items-center gap-1 cursor-pointer"
                                style={{ color: cmtLikedByMe ? 'var(--fm-red)' : 'var(--fm-muted)' }}
                              >
                                <Heart className="w-3 h-3" />
                                <span>{cmtReacts.length > 0 ? cmtReacts.length : isBn ? 'লাইক' : 'Like'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyingTo({
                                    postId: post.id,
                                    commentId: cmt.id,
                                    authorName: cmt.authorName,
                                  })
                                }
                                className="inline-flex items-center gap-1 cursor-pointer"
                                style={{ color: 'var(--fm-accent)' }}
                              >
                                <CornerDownRight className="w-3 h-3" />
                                <span>{isBn ? 'রিপ্লাই' : 'Reply'}</span>
                              </button>
                            </div>
                          </div>

                          {replies.map((rep) => (
                            <div
                              key={rep.id}
                              className="ml-6 p-2.5 rounded-xl border space-y-1"
                              style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold" style={{ color: 'var(--fm-text)' }}>
                                  {rep.authorName}
                                </span>
                                <span style={{ color: 'var(--fm-muted)' }}>
                                  {formatRelativeTime(rep.createdAt, isBn)}
                                </span>
                              </div>
                              <p className="text-xs" style={{ color: 'var(--fm-text)' }}>
                                {renderFormattedContent(rep.body)}
                              </p>
                            </div>
                          ))}
                        </div>
                      );
                    })}

                    {replyingTo?.postId === post.id && (
                      <div
                        className="flex items-center justify-between px-3 py-1 rounded-lg text-xs"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                      >
                        <span>
                          {isBn ? 'রিপ্লাই করছেন:' : 'Replying to'} <strong>{replyingTo.authorName}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="cursor-pointer font-bold"
                        >
                          ×
                        </button>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        maxLength={1400}
                        placeholder={
                          isSignedIn
                            ? isBn
                              ? 'একটি মন্তব্য লিখুন (@মেনশন ব্যবহার করতে পারেন)...'
                              : 'Write a comment (you can @mention someone)...'
                            : isBn
                              ? 'মন্তব্য করতে সাইন-ইন করুন'
                              : 'Sign in to comment'
                        }
                        className="fm-input flex-1 px-3 py-2 text-xs"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleSubmitComment(post);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => void handleSubmitComment(post)}
                        className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Media Viewer */}
      {viewerState && (
        <MediaViewerModal
          items={viewerState.items}
          initialIndex={viewerState.index}
          title={viewerState.title}
          onClose={() => setViewerState(null)}
        />
      )}

      {/* Edit Post Modal */}
      {editingPost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !savingEdit && setEditingPost(null)}
          >
            <form
              onSubmit={handleSavePostEdit}
              className="fm-card w-full max-w-md p-5 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'পোস্ট এডিট করুন' : 'Edit Post'}
                </h3>
                <button type="button" onClick={() => setEditingPost(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <select
                value={editAudience}
                onChange={(e) => setEditAudience(e.target.value as SocialPostAudience)}
                className="fm-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="public">{isBn ? 'পাবলিক' : 'Public'}</option>
                <option value="friends">{isBn ? 'বন্ধুরা' : 'Friends'}</option>
                <option value="followers">{isBn ? 'ফলোয়াররা' : 'Followers'}</option>
                <option value="only_me">{isBn ? 'শুধু আমি' : 'Only Me'}</option>
              </select>

              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={160}
                placeholder={isBn ? 'শিরোনাম' : 'Headline'}
                className="fm-input w-full px-3 py-2 text-sm"
              />
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={4}
                maxLength={4800}
                className="fm-input w-full px-3 py-2 text-sm resize-y"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingPost(null)} className="fm-btn-secondary px-4 py-2 text-xs cursor-pointer">
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" disabled={savingEdit} className="fm-btn-primary px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50">
                  {savingEdit ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Share Modal */}
      {sharingPost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !submittingShare && setSharingPost(null)}
          >
            <form
              onSubmit={handleShareToTimelineOrGroup}
              className="fm-card w-full max-w-md p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'পোস্ট শেয়ার করুন' : 'Share Post'}
                </h3>
                <button type="button" onClick={() => setSharingPost(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <textarea
                value={shareCaption}
                onChange={(e) => setShareCaption(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder={isBn ? 'আপনার কিছু কথা লিখুন (ঐচ্ছিক)...' : 'Say something about this post (optional)...'}
                className="fm-input w-full px-3 py-2 text-sm resize-none"
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কোথায় শেয়ার করবেন:' : 'Share destination:'}
                </label>
                <select
                  value={shareGroupId}
                  onChange={(e) => setShareGroupId(e.target.value)}
                  className="fm-input w-full px-3 py-2 text-xs font-semibold"
                >
                  <option value="none">{isBn ? 'আমার টাইমলাইনে শেয়ার করুন' : 'Share to my timeline'}</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {isBn ? `গ্রুপ: ${g.name}` : `Share to group: ${g.name}`}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={submittingShare}
                className="fm-btn-primary w-full py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{submittingShare ? (isBn ? 'শেয়ার হচ্ছে...' : 'Sharing...') : isBn ? 'এখনই শেয়ার করুন' : 'Share Now'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                <button
                  type="button"
                  onClick={() => void handleCopyPostLink(sharingPost)}
                  className="fm-btn-secondary py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedId === sharingPost.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === sharingPost.id ? (isBn ? 'কপি হয়েছে' : 'Copied!') : (isBn ? 'লিংক কপি' : 'Copy Link')}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const shareUrl = `${window.location.origin}${window.location.pathname}#social-post-${sharingPost.id}`;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: sharingPost.title || `${sharingPost.authorName} on ZIHNORA Social`,
                          text: sharingPost.content.slice(0, 140),
                          url: shareUrl,
                        });
                      } catch {
                        // user dismissed share sheet
                      }
                    } else {
                      void handleCopyPostLink(sharingPost);
                    }
                  }}
                  className="fm-btn-secondary py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isBn ? 'এক্সটার্নাল শেয়ার' : 'External Share'}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Report Modal */}
      {reportingTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !submittingReport && setReportingTarget(null)}
          >
            <form
              onSubmit={handleSubmitReport}
              className="fm-card w-full max-w-md p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" style={{ color: 'var(--fm-red)' }} />
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'কনটেন্ট রিপোর্ট করুন' : 'Report Content'}
                </h3>
              </div>
              <p className="text-xs italic line-clamp-2" style={{ color: 'var(--fm-muted)' }}>
                “{reportingTarget.excerpt}”
              </p>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={3}
                required
                minLength={3}
                maxLength={350}
                placeholder={
                  isBn ? 'রিপোর্ট করার কারণ উল্লেখ করুন...' : 'Explain why this should be reviewed...'
                }
                className="fm-input w-full px-3 py-2 text-sm resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportingTarget(null)}
                  className="fm-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="fm-btn-primary px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingReport ? (isBn ? 'জমা হচ্ছে...' : 'Submitting...') : isBn ? 'জমা দিন' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
