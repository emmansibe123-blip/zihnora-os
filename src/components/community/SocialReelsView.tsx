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
  Send,
  Share2,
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
  uploadSocialMedia,
  useResolvedMediaUrl,
} from '../../socialMedia';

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

  return (
    <div className="relative w-full h-[76dvh] sm:h-[78dvh] max-h-[780px] snap-start snap-always rounded-3xl overflow-hidden bg-black border border-white/10 shadow-2xl flex items-center justify-center">
      {resolvedUrl ? (
        <video
          ref={videoRef}
          src={resolvedUrl}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onClick={() => setPausedByTap((p) => !p)}
          className="w-full h-full object-contain sm:object-cover cursor-pointer"
        />
      ) : (
        <div className="text-xs text-white/70 flex items-center gap-2">
          <Film className="w-4 h-4 animate-pulse" />
          <span>{isBn ? 'রিল লোড হচ্ছে...' : 'Loading reel...'}</span>
        </div>
      )}

      {/* Gradients */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

      {/* Pause indicator */}
      {pausedByTap && (
        <div
          onClick={() => setPausedByTap(false)}
          className="absolute inset-0 flex items-center justify-center cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-black/55 border border-white/25 flex items-center justify-center text-white">
            <Play className="w-7 h-7 fill-white ml-0.5" />
          </div>
        </div>
      )}

      {/* Top Controls */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 text-white">
        <span className="px-2.5 py-1 rounded-full bg-black/45 border border-white/15 text-[11px] font-bold tracking-wide inline-flex items-center gap-1.5">
          <Clapperboard className="w-3.5 h-3.5 text-pink-400" />
          <span>{post.postType === 'reel' ? (isBn ? 'রিল' : 'Reel') : isBn ? 'ভিডিও' : 'Video'}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 border border-white/15 flex items-center justify-center cursor-pointer"
            aria-label={muted ? 'Unmute reel' : 'Mute reel'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => void onDelete()}
              className="w-9 h-9 rounded-full bg-red-500/40 hover:bg-red-500/70 border border-white/15 flex items-center justify-center cursor-pointer"
              title={isBn ? 'রিল মুছুন' : 'Delete reel'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Right Action Rail (FB/Reels style) */}
      <div className="absolute right-3 bottom-20 sm:bottom-8 z-20 flex flex-col items-center gap-3 text-white">
        <div className="relative">
          {showPicker && (
            <div className="absolute right-12 top-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-1.5 rounded-full bg-slate-950/95 border border-white/20 shadow-2xl">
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
                  className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-lg cursor-pointer transition-transform hover:scale-125"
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
            onContextMenu={(e) => {
              e.preventDefault();
              setShowPicker((p) => !p);
            }}
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <span
              className="w-11 h-11 rounded-full flex items-center justify-center border transition-transform group-hover:scale-110"
              style={{
                background: myReaction ? 'rgba(239,68,68,0.35)' : 'rgba(0,0,0,0.52)',
                borderColor: myReaction ? 'rgba(248,113,113,0.75)' : 'rgba(255,255,255,0.2)',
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
            <span className="text-[11px] font-bold tabular-nums drop-shadow">{reactions.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPicker((p) => !p)}
            className="text-[9px] text-white/75 hover:text-white underline cursor-pointer mt-0.5 block mx-auto"
          >
            {isBn ? 'রিঅ্যাক্ট' : 'React'}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenComments}
          className="flex flex-col items-center gap-1 cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/52 border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <MessageCircle className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-bold tabular-nums drop-shadow">{commentsCount}</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="flex flex-col items-center gap-1 cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/52 border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Share2 className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-bold drop-shadow">{isBn ? 'শেয়ার' : 'Share'}</span>
        </button>
      </div>

      {/* Bottom Author & Caption */}
      <div className="absolute left-3.5 right-16 bottom-4 z-10 text-white space-y-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenAuthor}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white/50 bg-slate-800 flex items-center justify-center font-bold text-xs shrink-0">
              {post.authorAvatar ? (
                <SocialMediaImage src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" />
              ) : (
                post.authorName.charAt(0).toUpperCase()
              )}
            </div>
            <span className="text-sm font-bold drop-shadow hover:underline">{post.authorName}</span>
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
              className="px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border"
              style={{
                background: isFollowing ? 'rgba(255,255,255,0.2)' : '#3b82f6',
                borderColor: isFollowing ? 'rgba(255,255,255,0.35)' : '#60a5fa',
              }}
            >
              {isFollowing ? <UserCheck className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
              <span>{isFollowing ? (isBn ? 'ফলোয়িং' : 'Following') : isBn ? 'ফলো' : 'Follow'}</span>
            </button>
          )}
        </div>

        {(post.title || post.content) && (
          <div className="space-y-0.5 max-w-md">
            {post.title && <p className="text-sm font-bold drop-shadow line-clamp-1">{post.title}</p>}
            {post.content && <p className="text-xs text-white/90 drop-shadow line-clamp-2 leading-relaxed">{post.content}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export const SocialReelsView: React.FC<SocialReelsViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  currentUid,
  myProfile,
  posts,
  comments,
  reactions,
  followingUids,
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
  const [reelTitle, setReelTitle] = useState('');
  const [reelCaption, setReelCaption] = useState('');
  const [reelAudience, setReelAudience] = useState<SocialPostAudience>('public');
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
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
    setReelFile(file);
  };

  const handleUploadReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (!reelFile) {
      setUploadError(isBn ? 'একটি ভিডিও নির্বাচন করুন।' : 'Please select a video file.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    setUploadPct(5);
    try {
      const uploaded = await uploadSocialMedia(fbUser, reelFile, {
        preset: 'reel',
        onProgress: setUploadPct,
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
        hashtags: extractHashtags(`${reelTitle} ${reelCaption}`),
        mentions: extractMentions(`${reelTitle} ${reelCaption}`),
      });
      setReelFile(null);
      setReelTitle('');
      setReelCaption('');
      setUploadPct(0);
      setUploadOpen(false);
      onStatusToast(isBn ? 'রিল প্রকাশিত হয়েছে!' : 'Reel published!');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not publish reel.');
    } finally {
      setUploading(false);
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
    <div className="space-y-4">
      {/* Header Bar */}
      <div
        className="fm-card p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div>
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
            <Clapperboard className="w-5 h-5" style={{ color: '#ec4899' }} />
            <span>{isBn ? 'রিলস ও শর্ট ভিডিও' : 'Reels & Short Videos'}</span>
          </h2>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} (MP4, WebM, MOV) পর্যন্ত ভিডিও আপলোড করুন।`
              : `Scroll vertically · Upload short videos up to ${MAX_VIDEO_MB_LABEL} (MP4, WebM, MOV).`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center rounded-xl p-0.5 border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
            <button
              type="button"
              onClick={() => setFilterMode('all_videos')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: filterMode === 'all_videos' ? 'var(--fm-accent-soft)' : 'transparent',
                color: filterMode === 'all_videos' ? 'var(--fm-accent)' : 'var(--fm-muted)',
              }}
            >
              {isBn ? 'সব ভিডিও' : 'All Videos'}
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('reels_only')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: filterMode === 'reels_only' ? 'var(--fm-accent-soft)' : 'transparent',
                color: filterMode === 'reels_only' ? 'var(--fm-accent)' : 'var(--fm-muted)',
              }}
            >
              {isBn ? 'শুধু রিলস' : 'Reels Only'}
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
            className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'রিল আপলোড' : 'Upload Reel'}</span>
          </button>
        </div>
      </div>

      {/* Vertical Snap-Scroll Reels Stage */}
      {reels.length === 0 ? (
        <div
          className="fm-card p-10 text-center space-y-3"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
        >
          <Clapperboard className="w-10 h-10 mx-auto opacity-50" style={{ color: 'var(--fm-accent)' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'এখনও কোনো রিল বা ভিডিও নেই।' : 'No reels or videos posted yet.'}
          </p>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `প্রথম শিক্ষামূলক বা অনুপ্রেরণামূলক রিল শেয়ার করুন (সর্বোচ্চ ${MAX_VIDEO_MB_LABEL})!`
              : `Be the first to share a study tip, reminder, or reflection reel (up to ${MAX_VIDEO_MB_LABEL})!`}
          </p>
        </div>
      ) : (
        <div className="max-w-md mx-auto h-[78dvh] max-h-[800px] overflow-y-auto snap-y snap-mandatory space-y-4 pr-0.5 rounded-3xl">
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
                <div className="mt-1 text-center text-[11px] font-semibold" style={{ color: 'var(--fm-green)' }}>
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
            className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !uploading && setUploadOpen(false)}
          >
            <form
              onSubmit={handleUploadReel}
              className="fm-card w-full max-w-md p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'নতুন রিল আপলোড করুন' : 'Upload a Reel'}
                </h3>
                <button type="button" onClick={() => setUploadOpen(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label
                className="block rounded-2xl border border-dashed p-4 text-center cursor-pointer transition-colors"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                {reelPreviewUrl ? (
                  <video src={reelPreviewUrl} controls className="w-full max-h-60 rounded-xl bg-black mx-auto" />
                ) : (
                  <div className="space-y-1.5 py-6">
                    <UploadCloud className="w-8 h-8 mx-auto" style={{ color: '#ec4899' }} />
                    <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                      {isBn ? 'ভিডিও নির্বাচন করুন (MP4, WebM, MOV)' : 'Choose video (MP4, WebM, MOV)'}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? `সর্বোচ্চ সাইজ: ${MAX_VIDEO_MB_LABEL}` : `Max size: ${MAX_VIDEO_MB_LABEL}`}
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
                  className="hidden"
                  onChange={(e) => handleSelectReelFile(e.target.files?.[0] || null)}
                />
              </label>

              {reelFile && (
                <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--fm-muted)' }}>
                  <span className="truncate max-w-[70%]">{reelFile.name}</span>
                  <span className="font-semibold">{formatBytesCompact(reelFile.size)}</span>
                </div>
              )}

              <input
                type="text"
                value={reelTitle}
                onChange={(e) => setReelTitle(e.target.value)}
                maxLength={120}
                placeholder={isBn ? 'রিলের শিরোনাম...' : 'Reel title...'}
                className="fm-input w-full px-3 py-2 text-sm"
              />

              <textarea
                value={reelCaption}
                onChange={(e) => setReelCaption(e.target.value)}
                rows={2}
                maxLength={800}
                placeholder={isBn ? 'ক্যাপশন বা #hashtag লিখুন...' : 'Write a caption or #hashtags...'}
                className="fm-input w-full px-3 py-2 text-sm resize-none"
              />

              <select
                value={reelAudience}
                onChange={(e) => setReelAudience(e.target.value as SocialPostAudience)}
                className="fm-input w-full px-3 py-2 text-xs font-semibold"
              >
                <option value="public">{isBn ? 'পাবলিক' : 'Public'}</option>
                <option value="friends">{isBn ? 'শুধু বন্ধুরা' : 'Friends Only'}</option>
                <option value="followers">{isBn ? 'ফলোয়াররা' : 'Followers'}</option>
              </select>

              {uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    <span>{isBn ? 'আপলোড হচ্ছে...' : 'Uploading reel...'}</span>
                    <span>{uploadPct}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-2)' }}>
                    <div
                      className="h-full transition-all"
                      style={{ width: `${uploadPct}%`, background: '#ec4899' }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
                  {uploadError}
                </div>
              )}

              <button
                type="submit"
                disabled={uploading || !reelFile}
                className="fm-btn-primary w-full py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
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
            className="fixed inset-0 z-[220] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCommentsReel(null)}
          >
            <div
              className="fm-card w-full sm:max-w-md max-h-[75dvh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--fm-line)' }}>
                <span className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'মন্তব্যসমূহ' : 'Comments'} ({activeComments.length})
                </span>
                <button type="button" onClick={() => setCommentsReel(null)} className="cursor-pointer p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeComments.length === 0 ? (
                  <p className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'এখনও কোনো মন্তব্য নেই। প্রথম মন্তব্য করুন!' : 'No comments yet. Be the first!'}
                  </p>
                ) : (
                  activeComments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <div
                        className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold shrink-0"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                      >
                        {c.authorAvatar ? (
                          <SocialMediaImage src={c.authorAvatar} alt={c.authorName} className="w-full h-full object-cover" />
                        ) : (
                          c.authorName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0 rounded-2xl px-3 py-2" style={{ background: 'var(--fm-surface-2)' }}>
                        <div className="text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                          {c.authorName}
                        </div>
                        <p className="text-xs break-words" style={{ color: 'var(--fm-text-2)' }}>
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
                  className="fm-input flex-1 px-3 py-2 text-xs rounded-full"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="fm-btn-primary px-3.5 py-2 rounded-full cursor-pointer disabled:opacity-50"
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
