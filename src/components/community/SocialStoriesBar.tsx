import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Eye,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  Plus,
  Send,
  Trash2,
  Type,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  SocialReactionKind,
  SocialStory,
  SocialStoryView,
} from '../../types';
import { SOCIAL_REACTIONS, SOCIAL_STORY_GRADIENTS } from '../../data/communityData';
import {
  ACCEPTED_PHOTO_MIMES,
  ACCEPTED_VIDEO_MIMES,
  SocialMediaImage,
  SocialMediaVideo,
  uploadSocialMedia,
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
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

export const SocialStoriesBar: React.FC<SocialStoriesBarProps> = ({
  language,
  fbUser,
  isAdmin,
  myProfile,
  stories,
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
  const [previewObjectUrl, setPreviewObjectUrl] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Viewer modal state
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [storyViews, setStoryViews] = useState<SocialStoryView[]>([]);
  const [replyText, setReplyText] = useState('');
  const [showViewersList, setShowViewersList] = useState(false);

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
    const mime = (file.type || '').toLowerCase();
    if (ACCEPTED_PHOTO_MIMES.has(mime) || mime === 'image/jpg') {
      setStoryKind('image');
      setMediaFile(file);
    } else if (ACCEPTED_VIDEO_MIMES.has(mime)) {
      setStoryKind('video');
      setMediaFile(file);
    } else {
      setErrorMsg(
        isBn
          ? 'শুধুমাত্র JPG, PNG, WEBP ছবি অথবা MP4, WebM ভিডিও আপলোড করুন।'
          : 'Please choose a JPG/PNG/WEBP image or MP4/WebM video.'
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
        caption: caption.trim(),
        bgGradient: gradientCss,
        audience,
      });

      setCaption('');
      setMediaFile(null);
      setUploadPct(0);
      setCreateOpen(false);
      onStatusToast(isBn ? '২৪ ঘণ্টার স্টোরি প্রকাশিত হয়েছে!' : 'Story published (expires in 24h).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStoryReaction = async (kind: SocialReactionKind) => {
    if (!fbUser || !viewingStory) {
      onRequestSignIn();
      return;
    }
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
  };

  const handleStoryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser || !viewingStory) {
      onRequestSignIn();
      return;
    }
    const clean = replyText.trim();
    if (!clean) return;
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
  };

  const handleDeleteCurrentStory = async () => {
    if (!viewingStory) return;
    await deleteSocialStory(viewingStory.id);
    setActiveStoryIndex(null);
    onStatusToast(isBn ? 'স্টোরি মুছে ফেলা হয়েছে।' : 'Story deleted.');
  };

  const formatExpiresIn = (expiresAt: number) => {
    const hours = Math.max(1, Math.round((expiresAt - Date.now()) / 3_600_000));
    return isBn ? `${hours} ঘণ্টা বাকি` : `${hours}h left`;
  };

  return (
    <>
      <div
        className="fm-card p-3 sm:p-4"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-center justify-between mb-2.5">
          <div className="text-xs font-bold tracking-wide uppercase" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? '২৪ ঘণ্টার স্টোরি' : 'Stories · 24h Highlights'}
          </div>
          <span className="text-[11px]" style={{ color: 'var(--fm-text-3)' }}>
            {activeStories.length} {isBn ? 'টি সক্রিয়' : 'active'}
          </span>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
          {/* Create Story Card */}
          <button
            type="button"
            onClick={() => {
              if (!fbUser) {
                onRequestSignIn();
                return;
              }
              setCreateOpen(true);
            }}
            className="w-28 sm:w-32 h-44 rounded-2xl border overflow-hidden shrink-0 flex flex-col justify-between text-left cursor-pointer transition-transform hover:scale-[1.02]"
            style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
          >
            <div className="h-28 w-full relative overflow-hidden flex items-center justify-center">
              {myProfile.avatarUrl ? (
                <SocialMediaImage
                  src={myProfile.avatarUrl}
                  alt={myProfile.username}
                  className="w-full h-full object-cover opacity-85"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center font-display text-2xl font-extrabold"
                  style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                >
                  {myProfile.username.charAt(0).toUpperCase()}
                </div>
              )}
              <div
                className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full border-2 flex items-center justify-center shadow-md"
                style={{
                  background: 'var(--fm-accent)',
                  borderColor: 'var(--fm-surface-2)',
                  color: '#fff',
                }}
              >
                <Plus className="w-4 h-4" />
              </div>
            </div>
            <div className="px-2 pb-2.5 pt-3 text-center">
              <div className="text-[11px] font-bold leading-tight" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'স্টোরি তৈরি করুন' : 'Create Story'}
              </div>
            </div>
          </button>

          {/* Active Stories Strip */}
          {activeStories.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setShowViewersList(false);
                setActiveStoryIndex(idx);
              }}
              className="w-28 sm:w-32 h-44 rounded-2xl border overflow-hidden shrink-0 relative text-left cursor-pointer group transition-transform hover:scale-[1.02]"
              style={{ borderColor: 'var(--fm-accent)' }}
            >
              {st.mediaKind === 'image' && st.mediaUrl ? (
                <SocialMediaImage
                  src={st.mediaUrl}
                  alt={st.authorName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center p-2.5 text-center text-white text-[11px] font-semibold leading-snug"
                  style={{ background: st.bgGradient || SOCIAL_STORY_GRADIENTS[0].css }}
                >
                  {st.mediaKind === 'video' ? (
                    <div className="flex flex-col items-center gap-1">
                      <Film className="w-6 h-6" />
                      <span className="line-clamp-2">{st.caption || (isBn ? 'ভিডিও স্টোরি' : 'Video Story')}</span>
                    </div>
                  ) : (
                    <span className="line-clamp-5">{st.caption}</span>
                  )}
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/75 pointer-events-none" />

              <div
                className="absolute top-2 left-2 w-8 h-8 rounded-full border-2 overflow-hidden flex items-center justify-center text-xs font-bold text-white"
                style={{ borderColor: 'var(--fm-accent)', background: 'rgba(15,23,42,0.75)' }}
              >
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

              <div className="absolute bottom-2 left-2 right-2">
                <div className="text-[11px] font-bold text-white truncate drop-shadow">
                  {st.authorName}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Create Story Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submitting && setCreateOpen(false)}
        >
          <form
            onSubmit={handlePublishStory}
            className="fm-card w-full max-w-md p-5 space-y-4 max-h-[90vh] overflow-y-auto"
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
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {/* Live Story Preview */}
            <div
              className="h-56 rounded-2xl overflow-hidden flex items-center justify-center relative p-4 text-center"
              style={{ background: gradientCss }}
            >
              {previewObjectUrl && storyKind === 'image' ? (
                <img src={previewObjectUrl} alt="Story preview" className="w-full h-full object-contain" />
              ) : previewObjectUrl && storyKind === 'video' ? (
                <video src={previewObjectUrl} controls className="w-full h-full object-contain" />
              ) : (
                <p className="text-white font-display text-lg font-bold leading-snug break-words max-w-full">
                  {caption.trim() || (isBn ? 'এখানে আপনার স্টোরির লেখা দেখা যাবে...' : 'Your story text appears here...')}
                </p>
              )}
              {previewObjectUrl && caption.trim() && (
                <div className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded-xl bg-black/65 text-white text-xs font-medium">
                  {caption}
                </div>
              )}
            </div>

            {storyKind === 'text' && (
              <div className="flex items-center gap-2">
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

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder={
                isBn ? 'স্টোরি ক্যাপশন বা অনুপ্রেরণামূলক বার্তা লিখুন...' : 'Add a caption or study update...'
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
                ? isBn ? 'প্রকাশ হচ্ছে...' : 'Publishing...'
                : isBn ? 'স্টোরি শেয়ার করুন' : 'Share to Story'}
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen Story Viewer Modal */}
      {viewingStory && activeStoryIndex !== null && (
        <div
          className="fixed inset-0 z-[130] bg-black/92 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveStoryIndex(null)}
        >
          <div
            className="relative w-full max-w-md h-[84vh] max-h-[720px] rounded-3xl overflow-hidden border border-white/15 flex flex-col justify-between shadow-2xl"
            style={{ background: viewingStory.bgGradient || SOCIAL_STORY_GRADIENTS[0].css }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative z-20 p-4 bg-gradient-to-b from-black/70 to-transparent space-y-2.5">
              <div className="flex gap-1">
                {activeStories.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveStoryIndex(idx)}
                    className="h-1 flex-1 rounded-full cursor-pointer transition-all"
                    style={{
                      background:
                        idx === activeStoryIndex
                          ? '#ffffff'
                          : idx < activeStoryIndex
                            ? 'rgba(255,255,255,0.6)'
                            : 'rgba(255,255,255,0.25)',
                    }}
                    aria-label={`Story ${idx + 1}`}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-white/40 flex items-center justify-center bg-black/40 font-bold text-xs shrink-0">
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
                    <div className="text-xs font-bold truncate">{viewingStory.authorName}</div>
                    <div className="text-[10px] text-white/75 flex items-center gap-1.5">
                      <span>{formatExpiresIn(viewingStory.expiresAt)}</span>
                      <span>·</span>
                      {viewingStory.audience === 'public' ? (
                        <Globe className="w-3 h-3" />
                      ) : viewingStory.audience === 'friends' ? (
                        <Users className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {(fbUser?.uid === viewingStory.authorUid || isAdmin) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowViewersList((v) => !v)}
                        className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{storyViews.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteCurrentStory}
                        className="p-1.5 rounded-lg bg-red-500/30 hover:bg-red-500/50 cursor-pointer"
                        title="Delete story"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveStoryIndex(null)}
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Center Story Content */}
            <div className="absolute inset-0 flex items-center justify-center">
              {viewingStory.mediaKind === 'image' && viewingStory.mediaUrl ? (
                <SocialMediaImage
                  src={viewingStory.mediaUrl}
                  alt={viewingStory.authorName}
                  className="w-full h-full object-contain bg-black"
                />
              ) : viewingStory.mediaKind === 'video' && viewingStory.mediaUrl ? (
                <SocialMediaVideo
                  src={viewingStory.mediaUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="px-6 text-center text-white font-display text-xl font-extrabold leading-relaxed">
                  {viewingStory.caption}
                </div>
              )}
            </div>

            {/* Tap navigation */}
            {viewingStory.mediaKind !== 'video' && activeStories.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveStoryIndex(
                      (activeStoryIndex - 1 + activeStories.length) % activeStories.length
                    )
                  }
                  className="absolute left-0 top-16 bottom-28 w-16 z-10 cursor-pointer"
                  aria-label="Previous story"
                />
                <button
                  type="button"
                  onClick={() =>
                    setActiveStoryIndex((activeStoryIndex + 1) % activeStories.length)
                  }
                  className="absolute right-0 top-16 bottom-28 w-16 z-10 cursor-pointer"
                  aria-label="Next story"
                />
              </>
            )}

            {/* Viewer List Drawer (Author/Admin) */}
            {showViewersList && (
              <div className="relative z-30 mx-3 mb-2 p-3 rounded-2xl bg-black/85 border border-white/15 text-white max-h-52 overflow-y-auto space-y-2">
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>{isBn ? 'স্টোরি ভিউয়ার' : 'Story Viewers'} ({storyViews.length})</span>
                  <button type="button" onClick={() => setShowViewersList(false)} className="text-white/60 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {storyViews.length === 0 ? (
                  <p className="text-[11px] text-white/60">{isBn ? 'এখনও কেউ দেখেনি।' : 'No viewers yet.'}</p>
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
                        <span>
                          {SOCIAL_REACTIONS.find((r) => r.id === v.reaction)?.emoji || '👍'}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Footer: Caption + Reactions + Reply */}
            <div className="relative z-20 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-2.5">
              {viewingStory.caption && viewingStory.mediaKind !== 'text' && (
                <p className="text-xs text-white/95 text-center leading-relaxed">
                  {viewingStory.caption}
                </p>
              )}

              <div className="flex items-center justify-center gap-2">
                {SOCIAL_REACTIONS.slice(0, 5).map((rx) => (
                  <button
                    key={rx.id}
                    type="button"
                    onClick={() => handleStoryReaction(rx.id)}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center text-base cursor-pointer transition-transform hover:scale-110"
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
                  maxLength={350}
                  placeholder={isBn ? 'স্টোরিতে রিপ্লাই দিন...' : 'Reply to this story...'}
                  className="flex-1 px-3 py-2 rounded-full bg-white/15 border border-white/25 text-white placeholder-white/60 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-full bg-blue-500 hover:bg-blue-600 text-white cursor-pointer"
                  aria-label="Send story reply"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
