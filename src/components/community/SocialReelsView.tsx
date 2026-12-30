import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Check,
  Clapperboard,
  Film,
  Heart,
  MessageCircle,
  Play,
  Plus,
  RotateCcw,
  Send,
  Share2,
  SmilePlus,
  Trash2,
  UploadCloud,
  UserCheck,
  UserPlus,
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
  SocialMediaAttachment,
  SocialPostAudience,
  SocialPostType,
  SocialReactionKind,
} from '../../types';
import { extractHashtags, extractMentions, SOCIAL_REACTIONS } from '../../data/communityData';
import {
  formatBytesCompact,
  isSupportedVideoFile,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_MB_LABEL,
  SocialMediaImage,
  UploadAbortedError,
  uploadSocialMedia,
  useResolvedMediaUrl,
  type ChunkedUploadCheckpoint,
  type UploadProgressDetail,
} from '../../socialMedia';
import { useSyncedAudioTrack } from '../../hooks/useSyncedAudioTrack';
import { AudioTrackBadge } from './AudioTrackBadge';
import { NasheedTrackPicker } from './NasheedTrackPicker';

interface SocialReelsViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid: string | null;
  myProfile: CommunityProfile;
  posts: CommunityPost[];
  comments: CommunityComment[];
  reactions: CommunityReaction[];
  followingUids: string[];
  nasheedTracks: NasheedTrack[];
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
  onCreatePost: (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: string;
    postType: SocialPostType;
    audience: SocialPostAudience;
    title: string;
    content: string;
    mediaItems?: SocialMediaAttachment[];
    audioTrack?: SocialAudioAttachment | null;
    hashtags?: string[];
    mentions?: string[];
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSetReaction: (
    targetType: 'post' | 'comment' | 'answer' | 'story',
    targetId: string,
    targetAuthorUid: string,
    nextReaction: SocialReactionKind | null,
    excerpt: string
  ) => Promise<void>;
  onCreateComment: (post: CommunityPost, parentCommentId: string, body: string) => Promise<void>;
  onToggleFollow: (targetUid: string, currentlyFollowing: boolean) => Promise<void>;
  onOpenAuthorProfile: (uid: string, fallbackName: string) => void;
}

interface ReelCardProps {
  post: CommunityPost;
  isBn: boolean;
  isActive: boolean;
  muted: boolean;
  onToggleMute: () => void;
  isAdmin: boolean;
  currentUid: string | null;
  isSignedIn: boolean;
  isFollowing: boolean;
  reactions: CommunityReaction[];
  commentsCount: number;
  onRequestSignIn: () => void;
  onReact: (kind: SocialReactionKind | null) => Promise<void>;
  onOpenComments: () => void;
  onShare: () => void;
  onFollow: () => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenAuthor: () => void;
}

const ReelCard: React.FC<ReelCardProps> = ({
  post,
  isBn,
  isActive,
  muted,
  onToggleMute,
  isAdmin,
  currentUid,
  isSignedIn,
  isFollowing,
  reactions,
  commentsCount,
  onRequestSignIn,
  onReact,
  onOpenComments,
  onShare,
  onFollow,
  onDelete,
  onOpenAuthor,
}) => {
  const videoItem = post.mediaItems?.find((m) => m.kind === 'video') || post.mediaItems?.[0];
  const resolvedUrl = useResolvedMediaUrl(videoItem?.url);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [pausedByTap, setPausedByTap] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  const myReaction = useMemo(
    () => (currentUid ? reactions.find((r) => r.uid === currentUid) || null : null),
    [reactions, currentUid]
  );

  // Sync optional attached Nasheed track with video playback
  useSyncedAudioTrack({
    audioTrack: post.audioTrack,
    videoRef,
    isActive: isActive && Boolean(resolvedUrl),
    isPaused: pausedByTap,
    isMuted: muted,
  });

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isActive && !pausedByTap) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isActive, pausedByTap, resolvedUrl]);

  const canDelete = isAdmin || (currentUid && post.authorUid === currentUid);
  const isOwn = Boolean(currentUid && post.authorUid === currentUid);
  const hasAudioTrack = Boolean(post.audioTrack?.audioUrl);
  const videoMuted = muted || (hasAudioTrack && (post.audioTrack?.videoVolume ?? 0.25) <= 0.01);

  return (
    <div className="relative w-full h-[78dvh] max-h-[780px] snap-start snap-always rounded-3xl overflow-hidden bg-black shadow-2xl flex items-center justify-center">
      {resolvedUrl ? (
        <video
          ref={videoRef}
          src={resolvedUrl}
          muted={videoMuted}
          loop
          playsInline
          preload="metadata"
          onClick={() => setPausedByTap((p) => !p)}
          className="w-full h-full object-cover cursor-pointer"
        />
      ) : (
        <div className="text-xs text-white/60 flex items-center gap-2">
          <Film className="w-4 h-4 animate-pulse" />
          <span>{isBn ? 'রিল লোড হচ্ছে...' : 'Loading reel...'}</span>
        </div>
      )}

      {/* Subtle cinema scrims for WCAG AA legibility */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

      {/* Tap pause indicator */}
      {pausedByTap && (
        <div
          onClick={() => setPausedByTap(false)}
          className="absolute inset-0 flex items-center justify-center cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white">
            <Play className="w-7 h-7 fill-white ml-0.5" />
          </div>
        </div>
      )}

      {/* Minimal Top Bar */}
      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-10 text-white">
        <span className="text-[11px] font-medium text-white/85 drop-shadow">
          {post.postType === 'reel' ? (isBn ? 'রিল' : 'Reel') : isBn ? 'ভিডিও' : 'Video'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
            aria-label={muted ? 'Unmute reel' : 'Mute reel'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => void onDelete()}
              className="w-10 h-10 rounded-full bg-black/45 hover:bg-red-500/75 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
              title={isBn ? 'রিল মুছুন' : 'Delete reel'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Right Action Rail */}
      <div className="absolute right-3 bottom-6 z-20 flex flex-col items-center gap-3.5 text-white">
        <div className="relative flex flex-col items-center">
          {showPicker && (
            <div className="absolute right-14 top-1 flex items-center gap-0.5 px-2 py-1.5 rounded-full bg-slate-950/90 backdrop-blur-md shadow-2xl">
              {SOCIAL_REACTIONS.slice(0, 6).map((rx) => (
                <button
                  key={rx.id}
                  type="button"
                  onClick={() => {
                    setShowPicker(false);
                    if (!isSignedIn) {
                      onRequestSignIn();
                      return;
                    }
                    void onReact(myReaction?.reactionType === rx.id ? null : rx.id);
                  }}
                  className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-lg cursor-pointer transition-transform hover:scale-120"
                  title={isBn ? rx.labelBn : rx.labelEn}
                >
                  {rx.emoji}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (!isSignedIn) {
                onRequestSignIn();
                return;
              }
              void onReact(myReaction ? null : 'like');
            }}
            className="flex flex-col items-center gap-1 cursor-pointer group"
            aria-label="Like reel"
          >
            <span
              className="w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition-transform group-hover:scale-105"
              style={{
                background: myReaction ? 'rgba(239,68,68,0.85)' : 'rgba(0,0,0,0.42)',
              }}
            >
              {myReaction ? (
                <span className="text-lg">
                  {SOCIAL_REACTIONS.find((r) => r.id === myReaction.reactionType)?.emoji || '❤️'}
                </span>
              ) : (
                <Heart className="w-5 h-5" />
              )}
            </span>
            <span className="text-[11px] font-semibold tabular-nums drop-shadow">{reactions.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPicker((p) => !p)}
            className="mt-1 w-7 h-7 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-md flex items-center justify-center text-white/80 cursor-pointer"
            title={isBn ? 'আরও রিঅ্যাকশন' : 'More reactions'}
            aria-label="More reactions"
          >
            <SmilePlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenComments}
          className="flex flex-col items-center gap-1 cursor-pointer group"
          aria-label="Comments"
        >
          <span className="w-11 h-11 rounded-full bg-black/42 backdrop-blur-md flex items-center justify-center group-hover:scale-105 transition-transform">
            <MessageCircle className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-semibold tabular-nums drop-shadow">{commentsCount}</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="flex flex-col items-center gap-1 cursor-pointer group"
          aria-label="Share reel"
        >
          <span className="w-11 h-11 rounded-full bg-black/42 backdrop-blur-md flex items-center justify-center group-hover:scale-105 transition-transform">
            <Share2 className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-medium drop-shadow">{isBn ? 'শেয়ার' : 'Share'}</span>
        </button>
      </div>

      {/* Bottom Author, Caption & Clean Audio Track Badge */}
      <div className="absolute left-4 right-18 bottom-5 z-10 text-white space-y-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAuthor}
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden bg-white/15 flex items-center justify-center font-semibold text-xs shrink-0 ring-1 ring-white/40">
              {post.authorAvatar ? (
                <SocialMediaImage src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" />
              ) : (
                post.authorName.charAt(0).toUpperCase()
              )}
            </div>
            <span className="text-sm font-semibold drop-shadow truncate hover:underline">
              {post.authorName}
            </span>
          </button>

          {!isOwn && (
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequestSignIn();
                  return;
                }
                void onFollow();
              }}
              className="px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              style={{
                background: isFollowing ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.92)',
                color: isFollowing ? '#fff' : '#0b1220',
              }}
            >
              {isFollowing ? <UserCheck className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
              <span>{isFollowing ? (isBn ? 'ফলোয়িং' : 'Following') : isBn ? 'ফলো' : 'Follow'}</span>
            </button>
          )}
        </div>

        {(post.title || post.content) && (
          <div className="space-y-0.5 max-w-sm">
            {post.title && <p className="text-[13px] font-semibold drop-shadow line-clamp-1">{post.title}</p>}
            {post.content && (
              <p className="text-xs text-white/85 drop-shadow line-clamp-2 leading-relaxed">{post.content}</p>
            )}
          </div>
        )}

        {post.audioTrack?.audioUrl && (
          <div className="pt-0.5">
            <AudioTrackBadge
              track={post.audioTrack}
              playing={isActive && !pausedByTap}
              muted={muted}
              variant="overlay"
              onToggleMute={onToggleMute}
              className="max-w-[260px]"
            />
          </div>
        )}
      </div>
    </div>
  );
};

interface ReelPreviewVideoProps {
  previewUrl: string;
  audioTrack: SocialAudioAttachment | null;
}

const ReelPreviewVideo: React.FC<ReelPreviewVideoProps> = ({ previewUrl, audioTrack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useSyncedAudioTrack({
    audioTrack,
    videoRef,
    isActive: Boolean(previewUrl),
    isPaused: !playing,
    isMuted: false,
  });

  return (
    <div className="relative rounded-2xl overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={previewUrl}
        controls
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className="w-full max-h-60 object-contain mx-auto"
      />
      {audioTrack && (
        <div className="absolute top-2.5 left-2.5 right-2.5 pointer-events-none flex justify-start">
          <AudioTrackBadge track={audioTrack} playing={playing} variant="overlay" />
        </div>
      )}
    </div>
  );
};

export const SocialReelsView: React.FC<SocialReelsViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  currentUid,
  posts,
  comments,
  reactions,
  followingUids,
  nasheedTracks,
  onRequestSignIn,
  onStatusToast,
  onCreatePost,
  onDeletePost,
  onSetReaction,
  onCreateComment,
  onToggleFollow,
  onOpenAuthorProfile,
}) => {
  const isBn = language === 'bn';
  const [filterMode, setFilterMode] = useState<'all_videos' | 'reels_only'>('all_videos');
  const [muted, setMuted] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [commentsReel, setCommentsReel] = useState<CommunityPost | null>(null);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Upload Reel Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reelFile, setReelFile] = useState<File | null>(null);
  const [reelPreviewUrl, setReelPreviewUrl] = useState('');
  const [reelAudioTrack, setReelAudioTrack] = useState<SocialAudioAttachment | null>(null);
  const [reelTitle, setReelTitle] = useState('');
  const [reelCaption, setReelCaption] = useState('');
  const [reelAudience, setReelAudience] = useState<SocialPostAudience>('public');
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadDetail, setUploadDetail] = useState<UploadProgressDetail | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadCheckpoint, setUploadCheckpoint] = useState<ChunkedUploadCheckpoint | undefined>(
    undefined
  );
  const reelAbortRef = useRef<AbortController | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const reels = useMemo(() => {
    return posts.filter((p) => {
      if (p.moderationStatus !== 'active') return false;
      const hasVideo = Boolean(p.mediaItems?.some((m) => m.kind === 'video'));
      if (!hasVideo) return false;
      if (filterMode === 'reels_only') return p.postType === 'reel';
      return true;
    });
  }, [posts, filterMode]);

  useEffect(() => {
    if (!activeReelId && reels.length > 0) {
      setActiveReelId(reels[0].id);
    }
  }, [reels, activeReelId]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const id = entry.target.getAttribute('data-reel-id');
            if (id) setActiveReelId(id);
          }
        });
      },
      { threshold: [0.55, 0.75] }
    );
    cardRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    if (!reelFile) {
      setReelPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(reelFile);
    setReelPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [reelFile]);

  const reactionsByPost = useMemo(() => {
    const m = new Map<string, CommunityReaction[]>();
    reactions.forEach((r) => {
      if (r.targetType !== 'post') return;
      const list = m.get(r.targetId) || [];
      list.push(r);
      m.set(r.targetId, list);
    });
    return m;
  }, [reactions]);

  const commentsByPost = useMemo(() => {
    const m = new Map<string, CommunityComment[]>();
    comments.forEach((c) => {
      if (c.targetType !== 'post') return;
      const list = m.get(c.targetId) || [];
      list.push(c);
      m.set(c.targetId, list);
    });
    return m;
  }, [comments]);

  const handleSelectReelFile = (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setReelFile(null);
      return;
    }
    if (!isSupportedVideoFile(file)) {
      setUploadError(
        isBn ? 'শুধুমাত্র MP4, WebM বা MOV ভিডিও সাপোর্ট করে।' : 'Only MP4, WebM, or MOV video files are supported.'
      );
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setUploadError(
        isBn
          ? `ভিডিও সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} হতে পারবে (${formatBytesCompact(file.size)})।`
          : `Video exceeds ${MAX_VIDEO_MB_LABEL} limit (${formatBytesCompact(file.size)}).`
      );
      return;
    }
    setUploadCheckpoint(undefined);
    setReelFile(file);
  };

  const handleUploadReel = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (!reelFile) {
      setUploadError(isBn ? 'একটি ভিডিও নির্বাচন করুন।' : 'Please select a video file.');
      return;
    }
    const controller = new AbortController();
    reelAbortRef.current = controller;
    let latestCp = uploadCheckpoint;

    setUploading(true);
    setUploadError(null);
    setUploadPct(5);
    setUploadDetail({
      pct: 5,
      loadedBytes: 0,
      totalBytes: reelFile.size,
      transport: 'storage',
      phase: 'preparing',
    });

    try {
      const uploaded = await uploadSocialMedia(fbUser, reelFile, {
        preset: 'reel',
        signal: controller.signal,
        checkpoint: uploadCheckpoint,
        onCheckpoint: (cp) => {
          latestCp = cp;
        },
        onProgress: setUploadPct,
        onProgressDetail: setUploadDetail,
      });
      await onCreatePost({
        category: 'Study Motivation',
        subject: 'Reels',
        groupId: 'none',
        postType: 'reel',
        audience: reelAudience,
        title: reelTitle.trim(),
        content: reelCaption.trim() || reelTitle.trim() || 'Shared a new Reel',
        mediaItems: [
          {
            id: uploaded.id,
            kind: 'video',
            url: uploaded.url,
            thumbUrl: uploaded.thumbUrl,
            mimeType: uploaded.mimeType,
            name: uploaded.name,
          },
        ],
        audioTrack: reelAudioTrack,
        hashtags: extractHashtags(`${reelTitle} ${reelCaption}`),
        mentions: extractMentions(`${reelTitle} ${reelCaption}`),
      });
      setUploadCheckpoint(undefined);
      setReelFile(null);
      setReelAudioTrack(null);
      setReelTitle('');
      setReelCaption('');
      setUploadPct(0);
      setUploadOpen(false);
      onStatusToast(isBn ? 'রিল প্রকাশিত হয়েছে!' : 'Reel published!');
    } catch (err) {
      setUploadCheckpoint(latestCp);
      if (err instanceof UploadAbortedError) {
        setUploadError(isBn ? 'রিল আপলোড বাতিল হয়েছে।' : 'Reel upload cancelled.');
      } else {
        setUploadError(err instanceof Error ? err.message : 'Could not publish reel.');
      }
    } finally {
      reelAbortRef.current = null;
      setUploading(false);
      setUploadDetail(null);
    }
  };

  const handleSendReelComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsReel) return;
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    const clean = commentText.trim();
    if (clean.length < 2 || postingComment) return;
    setPostingComment(true);
    try {
      await onCreateComment(commentsReel, '', clean);
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  const handleShareReel = async (post: CommunityPost) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#social-post-${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: post.title || `${post.authorName} · ZIHNORA Reel`,
          text: post.content.slice(0, 120),
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedId(post.id);
        window.setTimeout(() => setCopiedId(null), 1800);
        onStatusToast(isBn ? 'রিল লিংক কপি হয়েছে!' : 'Reel link copied!');
      }
    } catch {
      onStatusToast(shareUrl);
    }
  };

  const activeComments = commentsReel ? commentsByPost.get(commentsReel.id) || [] : [];

  return (
    <div className="space-y-5">
      {/* Clean Minimal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'রিলস' : 'Reels'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} · ভিডিওতে নাশিদ যুক্ত করুন`
              : `Short videos up to ${MAX_VIDEO_MB_LABEL} · Attach Nasheed audio`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center gap-0.5 p-1 rounded-xl"
            style={{ background: 'var(--fm-surface)' }}
          >
            <button
              type="button"
              onClick={() => setFilterMode('all_videos')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              style={{
                background: filterMode === 'all_videos' ? 'var(--fm-surface-2)' : 'transparent',
                color: filterMode === 'all_videos' ? 'var(--fm-text)' : 'var(--fm-muted)',
              }}
            >
              {isBn ? 'সব' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('reels_only')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              style={{
                background: filterMode === 'reels_only' ? 'var(--fm-surface-2)' : 'transparent',
                color: filterMode === 'reels_only' ? 'var(--fm-text)' : 'var(--fm-muted)',
              }}
            >
              {isBn ? 'রিলস' : 'Reels'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!fbUser) {
                onRequestSignIn();
                return;
              }
              setUploadOpen(true);
            }}
            className="fm-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন রিল' : 'Create'}</span>
          </button>
        </div>
      </div>

      {/* Vertical Snap-Scroll Reels Stage */}
      {reels.length === 0 ? (
        <div
          className="fm-card py-14 px-6 text-center space-y-3"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
        >
          <Clapperboard className="w-9 h-9 mx-auto opacity-45" style={{ color: 'var(--fm-muted)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'এখনও কোনো রিল নেই' : 'No reels yet'}
          </p>
          <p className="text-xs max-w-xs mx-auto" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'ভিডিও আপলোড করে পছন্দের নাশিদ যুক্ত করে প্রথম রিল শেয়ার করুন।'
              : 'Upload a short video, attach a Nasheed, and share your first reel.'}
          </p>
        </div>
      ) : (
        <div className="max-w-[420px] mx-auto h-[80dvh] max-h-[800px] overflow-y-auto snap-y snap-mandatory space-y-5 rounded-3xl">
          {reels.map((post) => (
            <div
              key={post.id}
              data-reel-id={post.id}
              ref={(el) => {
                if (el) cardRefs.current.set(post.id, el);
                else cardRefs.current.delete(post.id);
              }}
            >
              <ReelCard
                post={post}
                isBn={isBn}
                isActive={activeReelId === post.id}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                isAdmin={isAdmin}
                currentUid={currentUid}
                isSignedIn={isSignedIn}
                isFollowing={followingUids.includes(post.authorUid)}
                reactions={reactionsByPost.get(post.id) || []}
                commentsCount={(commentsByPost.get(post.id) || []).length}
                onRequestSignIn={onRequestSignIn}
                onReact={(rx) =>
                  onSetReaction(
                    'post',
                    post.id,
                    post.authorUid,
                    rx,
                    post.title || post.content.slice(0, 80) || 'Reel'
                  )
                }
                onOpenComments={() => setCommentsReel(post)}
                onShare={() => void handleShareReel(post)}
                onFollow={() =>
                  onToggleFollow(post.authorUid, followingUids.includes(post.authorUid))
                }
                onDelete={async () => {
                  await onDeletePost(post.id);
                  onStatusToast(isBn ? 'রিল মুছে ফেলা হয়েছে।' : 'Reel deleted.');
                }}
                onOpenAuthor={() => onOpenAuthorProfile(post.authorUid, post.authorName)}
              />
              {copiedId === post.id && (
                <div className="mt-1.5 text-center text-[11px] font-medium" style={{ color: 'var(--fm-green)' }}>
                  <Check className="w-3 h-3 inline mr-1" />
                  {isBn ? 'লিংক কপি হয়েছে' : 'Link copied'}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload Reel Modal (Portaled) */}
      {uploadOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !uploading && setUploadOpen(false)}
          >
            <form
              onSubmit={handleUploadReel}
              className="fm-card w-full max-w-md p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'নতুন রিল তৈরি করুন' : 'Create Reel'}
                </h3>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--fm-muted)', background: 'var(--fm-surface-2)' }}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {reelPreviewUrl ? (
                <div className="space-y-2">
                  <ReelPreviewVideo previewUrl={reelPreviewUrl} audioTrack={reelAudioTrack} />
                  <div className="flex items-center justify-between text-[11px] px-1" style={{ color: 'var(--fm-muted)' }}>
                    <span className="truncate max-w-[65%]">{reelFile?.name}</span>
                    <button
                      type="button"
                      onClick={() => setReelFile(null)}
                      className="font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--fm-accent)' }}
                    >
                      {isBn ? 'পরিবর্তন' : 'Change'} · {reelFile ? formatBytesCompact(reelFile.size) : ''}
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  className="block rounded-2xl border border-dashed py-10 px-4 text-center cursor-pointer transition-colors hover:border-[var(--fm-accent)]"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                >
                  <UploadCloud className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--fm-accent)' }} />
                  <div className="text-sm font-semibold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'ভিডিও নির্বাচন করুন' : 'Select a video'}
                  </div>
                  <div className="text-[11px] mt-1" style={{ color: 'var(--fm-muted)' }}>
                    MP4, WebM or MOV · {isBn ? `সর্বোচ্চ ${MAX_VIDEO_MB_LABEL}` : `Up to ${MAX_VIDEO_MB_LABEL}`}
                  </div>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
                    className="hidden"
                    onChange={(e) => handleSelectReelFile(e.target.files?.[0] || null)}
                  />
                </label>
              )}

              {/* Nasheed Background Audio Picker */}
              <NasheedTrackPicker
                language={language}
                tracks={nasheedTracks}
                value={reelAudioTrack}
                onChange={setReelAudioTrack}
                hasVideo={true}
              />

              <input
                type="text"
                value={reelTitle}
                onChange={(e) => setReelTitle(e.target.value)}
                maxLength={120}
                placeholder={isBn ? 'শিরোনাম (ঐচ্ছিক)' : 'Title (optional)'}
                className="fm-input w-full px-3.5 py-2.5 text-sm"
              />

              <textarea
                value={reelCaption}
                onChange={(e) => setReelCaption(e.target.value)}
                rows={2}
                maxLength={800}
                placeholder={isBn ? 'ক্যাপশন লিখুন...' : 'Write a caption...'}
                className="fm-input w-full px-3.5 py-2.5 text-sm resize-none"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কারা দেখতে পারবে' : 'Audience'}
                </span>
                <select
                  value={reelAudience}
                  onChange={(e) => setReelAudience(e.target.value as SocialPostAudience)}
                  className="fm-input px-3 py-1.5 text-xs font-medium"
                >
                  <option value="public">{isBn ? 'পাবলিক' : 'Public'}</option>
                  <option value="friends">{isBn ? 'বন্ধুরা' : 'Friends'}</option>
                  <option value="followers">{isBn ? 'ফলোয়াররা' : 'Followers'}</option>
                </select>
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                    <span>
                      {isBn ? 'আপলোড হচ্ছে...' : 'Uploading...'}
                      {uploadDetail
                        ? ` (${formatBytesCompact(uploadDetail.loadedBytes)} / ${formatBytesCompact(uploadDetail.totalBytes)})`
                        : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-cyan-300">{uploadPct}%</span>
                      <button
                        type="button"
                        onClick={() => reelAbortRef.current?.abort()}
                        className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
                      >
                        {isBn ? 'বাতিল' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-2)' }}>
                    <div
                      className="h-full transition-all"
                      style={{ width: `${Math.max(4, uploadPct)}%`, background: 'var(--fm-accent)' }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
                  <span className="flex-1">{uploadError}</span>
                  {!uploading && reelFile && (
                    <button
                      type="button"
                      onClick={() => void handleUploadReel()}
                      className="px-3 py-1 rounded-lg bg-cyan-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isBn ? 'পুনরায় চেষ্টা' : 'Retry'}</span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={uploading || !reelFile}
                className="fm-btn-primary w-full py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {uploading ? (isBn ? 'প্রকাশ হচ্ছে...' : 'Publishing...') : isBn ? 'রিল প্রকাশ করুন' : 'Publish Reel'}
              </button>
            </form>
          </div>,
          document.body
        )}

      {/* Slide-Up Reel Comments Drawer (Portaled) */}
      {commentsReel &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCommentsReel(null)}
          >
            <div
              className="fm-card w-full sm:max-w-md max-h-[75dvh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />
              <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--fm-line)' }}>
                <span className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'মন্তব্য' : 'Comments'} · {activeComments.length}
                </span>
                <button
                  type="button"
                  onClick={() => setCommentsReel(null)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--fm-muted)', background: 'var(--fm-surface-2)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeComments.length === 0 ? (
                  <p className="text-xs text-center py-8" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'এখনও কোনো মন্তব্য নেই।' : 'No comments yet.'}
                  </p>
                ) : (
                  activeComments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <div
                        className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-xs font-semibold shrink-0"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                      >
                        {c.authorAvatar ? (
                          <SocialMediaImage src={c.authorAvatar} alt={c.authorName} className="w-full h-full object-cover" />
                        ) : (
                          c.authorName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0 rounded-2xl px-3.5 py-2" style={{ background: 'var(--fm-surface-2)' }}>
                        <div className="text-xs font-semibold" style={{ color: 'var(--fm-text)' }}>
                          {c.authorName}
                        </div>
                        <p className="text-xs break-words mt-0.5 leading-relaxed" style={{ color: 'var(--fm-text-2)' }}>
                          {c.body}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendReelComment} className="p-3 border-t flex gap-2" style={{ borderColor: 'var(--fm-line)' }}>
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  maxLength={800}
                  placeholder={isBn ? 'মন্তব্য লিখুন...' : 'Write a comment...'}
                  className="fm-input flex-1 px-4 py-2 text-xs rounded-full"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="fm-btn-primary w-10 h-10 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
                  aria-label="Send comment"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
