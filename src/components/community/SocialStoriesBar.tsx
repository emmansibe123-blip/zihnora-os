import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Type,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  NasheedTrack,
  SocialAudioAttachment,
  SocialReactionKind,
  SocialStory,
  SocialStoryView,
} from '../../types';
import { SOCIAL_REACTIONS, SOCIAL_STORY_GRADIENTS } from '../../data/communityData';
import { useSyncedAudioTrack } from '../../hooks/useSyncedAudioTrack';
import { AudioTrackBadge } from './AudioTrackBadge';
import { NasheedTrackPicker } from './NasheedTrackPicker';
import {
  formatBytesCompact,
  isSupportedPhotoFile,
  isSupportedVideoFile,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_MB_LABEL,
  SocialMediaImage,
  SocialMediaVideo,
  uploadSocialMedia,
  useResolvedMediaUrl,
} from '../../socialMedia';
import {
  createSocialStory,
  deleteSocialStory,
  recordStoryView,
  sendCommunityNotification,
  subscribeStoryViews,
} from '../../communityFirebase';

interface SocialStoriesBarProps {
  language: Language;
  fbUser: User | null;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  stories: SocialStory[];
  nasheedTracks: NasheedTrack[];
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

const IMAGE_STORY_DURATION_MS = 6500;

const StoryCardMediaPreview: React.FC<{ story: SocialStory; isBn: boolean }> = ({ story, isBn }) => {
  const resolvedVideoUrl = useResolvedMediaUrl(story.mediaKind === 'video' ? story.mediaUrl : undefined);
  if (story.mediaKind === 'image' && story.mediaUrl) {
    return (
      <SocialMediaImage
        src={story.mediaUrl}
        alt={story.authorName}
        className="w-full h-full object-cover"
      />
    );
  }
  if (story.mediaKind === 'video' && resolvedVideoUrl) {
    return (
      <div className="relative w-full h-full bg-black">
        <video
          src={resolvedVideoUrl}
          muted
          playsInline
          preload="metadata"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center">
          <Film className="w-3.5 h-3.5" />
        </div>
      </div>
    );
  }
  return (
    <div
      className="w-full h-full flex items-center justify-center p-2.5 text-center text-white text-[11px] font-semibold leading-snug"
      style={{ background: story.bgGradient || SOCIAL_STORY_GRADIENTS[0].css }}
    >
      {story.mediaKind === 'video' ? (
        <div className="flex flex-col items-center gap-1">
          <Film className="w-6 h-6" />
          <span className="line-clamp-2">{story.caption || (isBn ? 'ভিডিও স্টোরি' : 'Video Story')}</span>
        </div>
      ) : (
        <span className="line-clamp-5">{story.caption}</span>
      )}
    </div>
  );
};

interface FullscreenStoryViewerProps {
  isBn: boolean;
  fbUser: User | null;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  activeStories: SocialStory[];
  activeStoryIndex: number;
  storyViews: SocialStoryView[];
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
  onDeleteStory: (story: SocialStory) => Promise<void>;
}

const FullscreenStoryViewer: React.FC<FullscreenStoryViewerProps> = ({
  isBn,
  fbUser,
  isAdmin,
  myProfile,
  activeStories,
  activeStoryIndex,
  storyViews,
  onClose,
  onChangeIndex,
  onRequestSignIn,
  onStatusToast,
  onDeleteStory,
}) => {
  const viewingStory = activeStories[activeStoryIndex];
  const resolvedMediaUrl = useResolvedMediaUrl(viewingStory?.mediaUrl);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fillMode, setFillMode] = useState<'contain' | 'cover'>('contain');
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showViewersList, setShowViewersList] = useState(false);
  const [rxFlash, setRxFlash] = useState<string | null>(null);

  const isVideo = viewingStory?.mediaKind === 'video' && Boolean(viewingStory?.mediaUrl);
  const hasAudioTrack = Boolean(viewingStory?.audioTrack?.audioUrl);

  useSyncedAudioTrack({
    audioTrack: viewingStory?.audioTrack,
    videoRef: isVideo ? videoRef : undefined,
    isActive: Boolean(viewingStory),
    isPaused: paused || showViewersList,
    isMuted: muted,
  });

  const goPrev = () => {
    setProgress(0);
    setPaused(false);
    setShowViewersList(false);
    onChangeIndex((activeStoryIndex - 1 + activeStories.length) % activeStories.length);
  };

  const goNext = () => {
    setProgress(0);
    setPaused(false);
    setShowViewersList(false);
    if (activeStoryIndex + 1 >= activeStories.length) {
      onClose();
    } else {
      onChangeIndex(activeStoryIndex + 1);
    }
  };

  useEffect(() => {
    setProgress(0);
    setPaused(false);
    setShowViewersList(false);
  }, [viewingStory?.id]);

  // Body scroll lock while fullscreen viewer is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') (target as HTMLInputElement).blur();
        return;
      }
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && activeStories.length > 0) goNext();
      if (e.key === 'ArrowLeft' && activeStories.length > 1) goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Sync play/pause on video element
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (paused || showViewersList) {
      vid.pause();
    } else {
      vid.play().catch(() => {});
    }
  }, [paused, showViewersList, resolvedMediaUrl]);

  // Auto-advance timer for image & text stories
  useEffect(() => {
    if (!viewingStory || isVideo || paused || showViewersList) return;
    const tickMs = 80;
    const step = (tickMs / IMAGE_STORY_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          window.clearInterval(timer);
          if (activeStoryIndex + 1 >= activeStories.length) {
            onClose();
          } else {
            onChangeIndex(activeStoryIndex + 1);
          }
          return 100;
        }
        return prev + step;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [viewingStory?.id, isVideo, paused, showViewersList, activeStoryIndex, activeStories.length]);

  if (!viewingStory) return null;

  const formatExpiresIn = (expiresAt: number) => {
    const hours = Math.max(1, Math.round((expiresAt - Date.now()) / 3_600_000));
    return isBn ? `${hours} ঘণ্টা বাকি` : `${hours}h left`;
  };

  const handleStoryReaction = async (kind: SocialReactionKind, emoji: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setRxFlash(emoji);
    window.setTimeout(() => setRxFlash(null), 700);
    try {
      await recordStoryView(fbUser, myProfile, viewingStory, { reaction: kind });
      if (viewingStory.authorUid !== fbUser.uid) {
        void sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: viewingStory.authorUid,
          kind: 'reaction',
          title: `${myProfile.username} reacted to your story`,
          body: viewingStory.caption.slice(0, 100) || 'Story reaction',
          targetSection: 'feed',
          targetId: viewingStory.id,
        });
      }
      onStatusToast(isBn ? 'রিঅ্যাকশন পাঠানো হয়েছে।' : 'Reaction sent to story.');
    } catch {
      onStatusToast(isBn ? 'রিঅ্যাকশন পাঠানো যায়নি।' : 'Could not send story reaction.');
    }
  };

  const handleStoryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const clean = replyText.trim();
    if (!clean || sendingReply) return;
    setSendingReply(true);
    try {
      await recordStoryView(fbUser, myProfile, viewingStory, { replyText: clean });
      if (viewingStory.authorUid !== fbUser.uid) {
        void sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: viewingStory.authorUid,
          kind: 'reply',
          title: `${myProfile.username} replied to your story`,
          body: clean.slice(0, 140),
          targetSection: 'feed',
          targetId: viewingStory.id,
        });
      }
      setReplyText('');
      onStatusToast(isBn ? 'স্টোরি রিপ্লাই পাঠানো হয়েছে।' : 'Reply sent to story author.');
    } catch {
      onStatusToast(isBn ? 'রিপ্লাই পাঠানো যায়নি।' : 'Could not send story reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const content = (
    <div
      className="fixed inset-0 w-screen h-[100dvh] z-[220] bg-black overflow-hidden flex flex-col justify-between select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen story viewer"
    >
      {/* Full-viewport ambient backdrop */}
      {viewingStory.mediaKind === 'image' && resolvedMediaUrl ? (
        <img
          src={resolvedMediaUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-3xl scale-110 opacity-45 pointer-events-none"
        />
      ) : viewingStory.mediaKind === 'video' ? (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(30,41,59,0.75) 0%, rgba(2,6,23,0.98) 78%)',
          }}
        />
      ) : (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: viewingStory.bgGradient || SOCIAL_STORY_GRADIENTS[0].css }}
        />
      )}

      {/* Main full-viewport story stage */}
      <div
        className="absolute inset-0 flex items-center justify-center z-[2]"
        onClick={() => setPaused((p) => !p)}
      >
        {viewingStory.mediaKind === 'image' && viewingStory.mediaUrl ? (
          resolvedMediaUrl ? (
            <img
              src={resolvedMediaUrl}
              alt={viewingStory.authorName}
              className={`w-full h-full transition-all duration-200 ${
                fillMode === 'cover' ? 'object-cover' : 'object-contain'
              }`}
            />
          ) : (
            <div className="text-sm text-white/75">{isBn ? 'স্টোরি লোড হচ্ছে...' : 'Loading story...'}</div>
          )
        ) : viewingStory.mediaKind === 'video' && viewingStory.mediaUrl ? (
          resolvedMediaUrl ? (
            <video
              ref={videoRef}
              src={resolvedMediaUrl}
              autoPlay
              playsInline
              muted={muted || (hasAudioTrack && (viewingStory.audioTrack?.videoVolume ?? 0.25) <= 0.01)}
              className={`w-full h-full ${fillMode === 'cover' ? 'object-cover' : 'object-contain'}`}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
              }}
              onEnded={goNext}
            />
          ) : (
            <div className="text-sm text-white/75">{isBn ? 'ভিডিও লোড হচ্ছে...' : 'Loading video...'}</div>
          )
        ) : (
          <div className="w-full max-w-3xl px-8 text-center text-white font-display text-2xl sm:text-4xl font-extrabold leading-relaxed drop-shadow-lg">
            {viewingStory.caption}
          </div>
        )}

        {rxFlash && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-bounce">
            <span className="text-7xl drop-shadow-2xl">{rxFlash}</span>
          </div>
        )}

        {paused && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-black/55 border border-white/25 flex items-center justify-center text-white">
              <Play className="w-7 h-7 fill-white ml-0.5" />
            </div>
          </div>
        )}
      </div>

      {/* Left / Right Side Navigation Buttons */}
      {activeStories.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="fixed left-2 sm:left-5 top-1/2 -translate-y-1/2 z-[230] w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Previous story"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="fixed right-2 sm:right-5 top-1/2 -translate-y-1/2 z-[230] w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Next story"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      {/* Top Full-Width Header & Progress Bars */}
      <div
        className="relative z-[225] w-full px-3 sm:px-6 pt-3 sm:pt-4 pb-8 bg-gradient-to-b from-black/80 via-black/40 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex gap-1.5">
            {activeStories.map((s, idx) => {
              const barPct =
                idx < activeStoryIndex ? 100 : idx === activeStoryIndex ? Math.min(100, progress) : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setProgress(0);
                    onChangeIndex(idx);
                  }}
                  className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                  aria-label={`Story ${idx + 1}`}
                >
                  <div
                    className="h-full bg-white rounded-full transition-all duration-75"
                    style={{ width: `${barPct}%` }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/50 flex items-center justify-center bg-black/50 font-bold text-sm shrink-0">
                {viewingStory.authorAvatar ? (
                  <SocialMediaImage
                    src={viewingStory.authorAvatar}
                    alt={viewingStory.authorName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  viewingStory.authorName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate drop-shadow">{viewingStory.authorName}</div>
                <div className="text-[11px] text-white/80 flex items-center gap-1.5">
                  <span>{formatExpiresIn(viewingStory.expiresAt)}</span>
                  <span>·</span>
                  {viewingStory.audience === 'public' ? (
                    <Globe className="w-3 h-3" />
                  ) : viewingStory.audience === 'friends' ? (
                    <Users className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                  <span className="hidden sm:inline">
                    {activeStoryIndex + 1}/{activeStories.length}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                title={paused ? 'Play' : 'Pause'}
                aria-label={paused ? 'Play story' : 'Pause story'}
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>

              {(isVideo || hasAudioTrack) && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={muted ? 'Unmute' : 'Mute'}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}

              {(viewingStory.mediaKind === 'image' || isVideo) && (
                <button
                  type="button"
                  onClick={() => setFillMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                  className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer hidden sm:flex"
                  title={fillMode === 'contain' ? 'Fill screen' : 'Fit media'}
                  aria-label="Toggle fit mode"
                >
                  {fillMode === 'contain' ? (
                    <Maximize2 className="w-4 h-4" />
                  ) : (
                    <Minimize2 className="w-4 h-4" />
                  )}
                </button>
              )}

              {(fbUser?.uid === viewingStory.authorUid || isAdmin) && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowViewersList((v) => !v)}
                    className="px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{storyViews.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteStory(viewingStory)}
                    className="p-2 rounded-full bg-red-500/40 hover:bg-red-500/65 cursor-pointer"
                    title="Delete story"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/20 hover:bg-white/35 cursor-pointer"
                aria-label="Close fullscreen story"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer + Caption + Viewers + Reactions + Reply */}
      <div
        className="relative z-[225] w-full px-3 sm:px-6 pb-4 sm:pb-6 pt-10 bg-gradient-to-t from-black/88 via-black/45 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-2xl mx-auto space-y-2.5">
          {showViewersList && (
            <div className="p-3.5 rounded-2xl bg-slate-950/92 border border-white/15 text-white max-h-56 overflow-y-auto space-y-2">
              <div className="text-xs font-bold flex items-center justify-between">
                <span>
                  {isBn ? 'স্টোরি ভিউয়ার' : 'Story Viewers'} ({storyViews.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowViewersList(false)}
                  className="text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {storyViews.length === 0 ? (
                <p className="text-xs text-white/60">{isBn ? 'এখনও কেউ দেখেনি।' : 'No viewers yet.'}</p>
              ) : (
                storyViews.map((v) => (
                  <div key={v.uid} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{v.viewerName}</div>
                      {v.replyText && (
                        <div className="text-[11px] text-cyan-300 truncate">“{v.replyText}”</div>
                      )}
                    </div>
                    {v.reaction && (
                      <span>{SOCIAL_REACTIONS.find((r) => r.id === v.reaction)?.emoji || '👍'}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {viewingStory.audioTrack?.audioUrl && (
            <div className="flex justify-center">
              <AudioTrackBadge
                track={viewingStory.audioTrack}
                playing={!paused && !showViewersList}
                muted={muted}
                variant="overlay"
                onToggleMute={() => setMuted((m) => !m)}
                className="max-w-[280px]"
              />
            </div>
          )}

          {viewingStory.caption && viewingStory.mediaKind !== 'text' && (
            <p className="text-xs sm:text-sm text-white/95 text-center leading-relaxed drop-shadow">
              {viewingStory.caption}
            </p>
          )}

          <div className="flex items-center justify-center gap-2">
            {SOCIAL_REACTIONS.slice(0, 6).map((rx) => (
              <button
                key={rx.id}
                type="button"
                onClick={() => void handleStoryReaction(rx.id, rx.emoji)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center text-lg cursor-pointer transition-transform hover:scale-115"
                title={isBn ? rx.labelBn : rx.labelEn}
              >
                {rx.emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleStoryReply} className="flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onFocus={() => setPaused(true)}
              maxLength={350}
              placeholder={isBn ? 'স্টোরিতে রিপ্লাই দিন...' : 'Reply to this story...'}
              className="flex-1 px-4 py-2.5 rounded-full bg-white/15 border border-white/25 text-white placeholder-white/65 text-xs sm:text-sm outline-none focus:border-white/60"
            />
            <button
              type="submit"
              disabled={sendingReply || !replyText.trim()}
              className="px-4 py-2.5 rounded-full bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white cursor-pointer"
              aria-label="Send story reply"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};

export const SocialStoriesBar: React.FC<SocialStoriesBarProps> = ({
  language,
  fbUser,
  isAdmin,
  myProfile,
  stories,
  nasheedTracks,
  onRequestSignIn,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [createOpen, setCreateOpen] = useState(false);
  const [storyKind, setStoryKind] = useState<'image' | 'video' | 'text'>('text');
  const [caption, setCaption] = useState('');
  const [gradientCss, setGradientCss] = useState(SOCIAL_STORY_GRADIENTS[0].css);
  const [audience, setAudience] = useState<'public' | 'friends' | 'only_me'>('public');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [audioTrack, setAudioTrack] = useState<SocialAudioAttachment | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [storyViews, setStoryViews] = useState<SocialStoryView[]>([]);

  const activeStories = useMemo(() => {
    const now = Date.now();
    return stories.filter((s) => s.moderationStatus === 'active' && s.expiresAt > now);
  }, [stories]);

  const viewingStory = activeStoryIndex !== null ? activeStories[activeStoryIndex] || null : null;

  useEffect(() => {
    if (!mediaFile) {
      setPreviewObjectUrl('');
      return;
    }
    const obj = URL.createObjectURL(mediaFile);
    setPreviewObjectUrl(obj);
    return () => URL.revokeObjectURL(obj);
  }, [mediaFile]);

  // Lock body scroll when Create Story modal is open
  useEffect(() => {
    if (!createOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [createOpen]);

  // Record view & subscribe to viewers list when viewing a story
  useEffect(() => {
    if (!viewingStory || !fbUser) {
      setStoryViews([]);
      return;
    }
    void recordStoryView(fbUser, myProfile, viewingStory);
    if (viewingStory.authorUid === fbUser.uid || isAdmin) {
      return subscribeStoryViews(viewingStory.id, setStoryViews);
    }
    setStoryViews([]);
    return undefined;
  }, [viewingStory?.id, fbUser?.uid, isAdmin]);

  const handleSelectFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setMediaFile(null);
      return;
    }
    if (isSupportedPhotoFile(file)) {
      setStoryKind('image');
      setMediaFile(file);
    } else if (isSupportedVideoFile(file)) {
      if (file.size > MAX_VIDEO_BYTES) {
        setErrorMsg(
          isBn
            ? `ভিডিও সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} হতে পারবে (আপনার ফাইল ${formatBytesCompact(file.size)})।`
            : `Video exceeds ${MAX_VIDEO_MB_LABEL} limit (selected ${formatBytesCompact(file.size)}).`
        );
        return;
      }
      setStoryKind('video');
      setMediaFile(file);
    } else {
      setErrorMsg(
        isBn
          ? 'শুধুমাত্র JPG, PNG, WEBP ছবি অথবা MP4, WebM, MOV ভিডিও আপলোড করুন।'
          : 'Please choose a JPG/PNG/WEBP image or MP4/WebM/MOV video.'
      );
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (myProfile.suspended) {
      setErrorMsg(isBn ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে সীমিত।' : 'Your account is currently suspended.');
      return;
    }
    if (storyKind === 'text' && caption.trim().length < 2) {
      setErrorMsg(isBn ? 'স্টোরির জন্য কিছু টেক্সট লিখুন।' : 'Please enter text for your story.');
      return;
    }
    if ((storyKind === 'image' || storyKind === 'video') && !mediaFile) {
      setErrorMsg(isBn ? 'একটি ছবি বা ভিডিও নির্বাচন করুন।' : 'Please select a photo or video.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setUploadPct(0);
    try {
      let mediaUrl = '';
      if (mediaFile) {
        const uploaded = await uploadSocialMedia(fbUser, mediaFile, {
          preset: 'story',
          onProgress: setUploadPct,
        });
        mediaUrl = uploaded.url;
      }

      await createSocialStory(fbUser, myProfile, {
        mediaKind: storyKind,
        mediaUrl,
        audioTrack,
        caption: caption.trim(),
        bgGradient: gradientCss,
        audience,
      });

      setCaption('');
      setMediaFile(null);
      setAudioTrack(null);
      setUploadPct(0);
      setCreateOpen(false);
      onStatusToast(isBn ? '২৪ ঘণ্টার স্টোরি প্রকাশিত হয়েছে!' : 'Story published (expires in 24h).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStory = async (target: SocialStory) => {
    try {
      await deleteSocialStory(target.id);
      setActiveStoryIndex(null);
      onStatusToast(isBn ? 'স্টোরি মুছে ফেলা হয়েছে।' : 'Story deleted.');
    } catch {
      onStatusToast(isBn ? 'স্টোরি মুছা যায়নি।' : 'Could not delete story.');
    }
  };

  const createModal =
    createOpen &&
    (typeof document !== 'undefined' ? (
      createPortal(
        <div
          className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submitting && setCreateOpen(false)}
        >
          <form
            onSubmit={handlePublishStory}
            className="fm-card w-full max-w-md p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'নতুন স্টোরি শেয়ার করুন' : 'Create a 24h Story'}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setStoryKind('text');
                  setMediaFile(null);
                }}
                className="py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: storyKind === 'text' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: storyKind === 'text' ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: storyKind === 'text' ? 'var(--fm-accent)' : 'var(--fm-text)',
                }}
              >
                <Type className="w-3.5 h-3.5" />
                {isBn ? 'টেক্সট' : 'Text'}
              </button>

              <label
                className="py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: storyKind === 'image' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: storyKind === 'image' ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: storyKind === 'image' ? 'var(--fm-accent)' : 'var(--fm-text)',
                }}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {isBn ? 'ছবি' : 'Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
                />
              </label>

              <label
                className="py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: storyKind === 'video' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: storyKind === 'video' ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: storyKind === 'video' ? 'var(--fm-accent)' : 'var(--fm-text)',
                }}
              >
                <Film className="w-3.5 h-3.5" />
                {isBn ? 'ভিডিও' : 'Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="text-[11px] text-center" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? `ভিডিও সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} (MP4, WebM, MOV)`
                : `Video up to ${MAX_VIDEO_MB_LABEL} (MP4, WebM, MOV)`}
              {mediaFile ? ` · ${formatBytesCompact(mediaFile.size)}` : ''}
            </div>

            <div
              className="h-60 rounded-2xl overflow-hidden flex items-center justify-center relative p-4 text-center"
              style={{ background: gradientCss }}
            >
              {previewObjectUrl && storyKind === 'image' ? (
                <img src={previewObjectUrl} alt="Story preview" className="w-full h-full object-contain" />
              ) : previewObjectUrl && storyKind === 'video' ? (
                <video src={previewObjectUrl} controls className="w-full h-full object-contain" />
              ) : (
                <p className="text-white font-display text-lg font-bold leading-snug break-words max-w-full">
                  {caption.trim() ||
                    (isBn ? 'এখানে আপনার স্টোরির লেখা দেখা যাবে...' : 'Your story text appears here...')}
                </p>
              )}
              {previewObjectUrl && caption.trim() && (
                <div className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded-xl bg-black/65 text-white text-xs font-medium">
                  {caption}
                </div>
              )}
            </div>

            {storyKind === 'text' && (
              <div className="flex items-center gap-2 flex-wrap">
                {SOCIAL_STORY_GRADIENTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGradientCss(g.css)}
                    className="w-8 h-8 rounded-full border-2 cursor-pointer"
                    style={{
                      background: g.css,
                      borderColor: gradientCss === g.css ? '#fff' : 'transparent',
                    }}
                    title={g.label}
                  />
                ))}
              </div>
            )}

            <NasheedTrackPicker
              language={language}
              tracks={nasheedTracks}
              value={audioTrack}
              onChange={setAudioTrack}
              hasVideo={storyKind === 'video'}
              compact
            />

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder={
                isBn ? 'স্টোরি ক্যাপশন লিখুন...' : 'Add a caption...'
              }
              className="fm-input w-full px-3 py-2 text-sm resize-none"
            />

            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কারা দেখতে পারবে:' : 'Audience:'}
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as 'public' | 'friends' | 'only_me')}
                className="fm-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="public">{isBn ? 'পাবলিক' : 'Public'}</option>
                <option value="friends">{isBn ? 'শুধু বন্ধুরা' : 'Friends Only'}</option>
                <option value="only_me">{isBn ? 'শুধু আমি' : 'Only Me'}</option>
              </select>
            </div>

            {submitting && uploadPct > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                  <span>{isBn ? 'আপলোড হচ্ছে...' : 'Uploading media...'}</span>
                  <span>{uploadPct}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--fm-surface-2)' }}>
                  <div
                    className="h-full transition-all"
                    style={{ width: `${uploadPct}%`, background: 'var(--fm-accent)' }}
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="fm-btn-primary w-full py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? isBn
                  ? 'প্রকাশ হচ্ছে...'
                  : 'Publishing...'
                : isBn
                  ? 'স্টোরি শেয়ার করুন'
                  : 'Share to Story'}
            </button>
          </form>
        </div>,
        document.body
      )
    ) : null);

  return (
    <>
      <div
        className="fm-card p-3.5 sm:p-4"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-center justify-between mb-3 px-0.5">
          <div className="font-social-display text-sm font-bold tracking-tight" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'স্টোরিজ' : 'Stories'}
          </div>
          {activeStories.length > 0 && (
            <span className="text-[11px] font-mono-num tabular-nums" style={{ color: 'var(--fm-muted)' }}>
              {activeStories.length} {isBn ? 'টি সক্রিয়' : 'active'}
            </span>
          )}
        </div>

        <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5">
          <button
            type="button"
            onClick={() => {
              if (!fbUser) {
                onRequestSignIn();
                return;
              }
              setCreateOpen(true);
            }}
            className="group w-28 sm:w-32 h-44 rounded-2xl border overflow-hidden shrink-0 flex flex-col justify-between text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--fm-accent)]"
            style={{
              background: 'linear-gradient(165deg, var(--fm-surface-2) 0%, var(--fm-input) 100%)',
              borderColor: 'var(--fm-line)',
            }}
          >
            <div className="h-28 w-full relative overflow-hidden flex items-center justify-center">
              {myProfile.avatarUrl ? (
                <SocialMediaImage
                  src={myProfile.avatarUrl}
                  alt={myProfile.username}
                  className="w-full h-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center font-social-display text-2xl font-extrabold"
                  style={{
                    background: 'linear-gradient(135deg, var(--fm-accent-soft), rgba(125, 211, 252, 0.14))',
                    color: 'var(--fm-accent)',
                  }}
                >
                  {myProfile.username.charAt(0).toUpperCase()}
                </div>
              )}
              <div
                className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full border-2 flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110"
                style={{
                  background: 'linear-gradient(135deg, var(--fm-accent), var(--fm-cyan))',
                  borderColor: 'var(--fm-surface-2)',
                  color: 'var(--fm-accent-text)',
                }}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </div>
            </div>
            <div className="px-2 pb-2.5 pt-4 text-center">
              <div className="text-[11px] font-bold leading-tight" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'স্টোরি তৈরি করুন' : 'Add Story'}
              </div>
            </div>
          </button>

          {activeStories.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStoryIndex(idx)}
              className="group w-28 sm:w-32 h-44 rounded-2xl overflow-hidden shrink-0 relative text-left cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 p-[2px]"
              style={{
                background: 'linear-gradient(160deg, var(--fm-accent), var(--fm-cyan), var(--fm-violet, #a78bfa))',
              }}
            >
              <div className="w-full h-full rounded-[14px] overflow-hidden relative bg-black">
                <StoryCardMediaPreview story={st} isBn={isBn} />
                <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80 pointer-events-none" />

                <div
                  className="absolute top-2 left-2 w-8 h-8 rounded-full p-[2px] flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, var(--fm-accent), var(--fm-cyan))',
                  }}
                >
                  <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center text-xs font-bold text-white bg-slate-950">
                    {st.authorAvatar ? (
                      <SocialMediaImage
                        src={st.authorAvatar}
                        alt={st.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      st.authorName.charAt(0).toUpperCase()
                    )}
                  </div>
                </div>

                <div className="absolute bottom-2 left-2 right-2">
                  <div className="text-[11px] font-bold text-white truncate drop-shadow">
                    {st.authorName}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {createModal}

      {viewingStory && activeStoryIndex !== null && (
        <FullscreenStoryViewer
          isBn={isBn}
          fbUser={fbUser}
          isAdmin={isAdmin}
          myProfile={myProfile}
          activeStories={activeStories}
          activeStoryIndex={activeStoryIndex}
          storyViews={storyViews}
          onClose={() => setActiveStoryIndex(null)}
          onChangeIndex={(next) => setActiveStoryIndex(next)}
          onRequestSignIn={onRequestSignIn}
          onStatusToast={onStatusToast}
          onDeleteStory={handleDeleteStory}
        />
      )}
    </>
  );
};
