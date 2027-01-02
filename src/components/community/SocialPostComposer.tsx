import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart2,
  Flame,
  Image as ImageIcon,
  Link2,
  Music2,
  Plus,
  RotateCcw,
  Send,
  Smile,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  CommunityPostCategory,
  CommunityProfile,
  Language,
  NasheedTrack,
  SocialAudioAttachment,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPostAudience,
  SocialPostType,
} from '../../types';
import {
  COMMUNITY_CATEGORIES,
  extractHashtags,
  extractMentions,
  sanitizeHttpUrl,
  SOCIAL_FEELINGS,
  validateCommunitySubmission,
} from '../../data/communityData';
import {
  formatBytesCompact,
  isSupportedPhotoFile,
  isSupportedVideoFile,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_FIRESTORE_MB_LABEL,
  MAX_VIDEO_MB_LABEL,
  SocialMediaImage,
  SocialMediaVideo,
  UploadAbortedError,
  uploadSocialMedia,
  type ChunkedUploadCheckpoint,
  type UploadProgressDetail,
} from '../../socialMedia';
import { NasheedTrackPicker } from './NasheedTrackPicker';

interface SocialPostComposerProps {
  language: Language;
  fbUser: User | null;
  myProfile: CommunityProfile;
  todayFocusMinutes: number;
  streakDays: number;
  nasheedTracks: NasheedTrack[];
  fixedGroupId?: string;
  fixedSubject?: string;
  onRequestSignIn: () => void;
  onPublishPost: (payload: {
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
    achievementSummary?: string;
  }) => Promise<void>;
}

export const SocialPostComposer: React.FC<SocialPostComposerProps> = ({
  language,
  fbUser,
  myProfile,
  todayFocusMinutes,
  streakDays,
  nasheedTracks,
  fixedGroupId = 'none',
  fixedSubject,
  onRequestSignIn,
  onPublishPost,
}) => {
  const isBn = language === 'bn';
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<CommunityPostCategory>('Academic Discussion');
  const [subject, setSubject] = useState(fixedSubject || 'Physics');
  const [audience, setAudience] = useState<SocialPostAudience>('public');
  const [showFeelings, setShowFeelings] = useState(false);
  const [feeling, setFeeling] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mediaItems, setMediaItems] = useState<SocialMediaAttachment[]>([]);
  const [audioTrack, setAudioTrack] = useState<SocialAudioAttachment | null>(null);
  const [showAudioPickerRow, setShowAudioPickerRow] = useState(false);
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [showPollBox, setShowPollBox] = useState(false);
  const [pollTexts, setPollTexts] = useState<string[]>(['', '']);
  const [attachAchievement, setAttachAchievement] = useState(false);
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [uploadDetail, setUploadDetail] = useState<UploadProgressDetail | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const [failedCheckpoint, setFailedCheckpoint] = useState<ChunkedUploadCheckpoint | undefined>(
    undefined
  );
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPostAt, setLastPostAt] = useState(0);

  const openMode = (mode?: 'media' | 'feeling' | 'poll' | 'link' | 'nasheed') => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setExpanded(true);
    if (mode === 'poll') setShowPollBox(true);
    if (mode === 'link') setShowLinkBox(true);
    if (mode === 'nasheed') setShowAudioPickerRow(true);
    if (mode === 'feeling') setShowFeelings((v) => !v);
  };

  const uploadSingleMediaFile = async (
    file: File,
    resumeCheckpoint?: ChunkedUploadCheckpoint
  ) => {
    if (!fbUser) return;
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    let latestCp = resumeCheckpoint;

    setUploadingFileName(file.name);
    setUploadingPct(4);
    setUploadDetail({
      pct: 4,
      loadedBytes: 0,
      totalBytes: file.size,
      transport: 'storage',
      phase: 'preparing',
    });
    setFailedFile(null);

    try {
      const uploaded = await uploadSocialMedia(fbUser, file, {
        preset: 'post',
        signal: controller.signal,
        checkpoint: resumeCheckpoint,
        onCheckpoint: (cp) => {
          latestCp = cp;
        },
        onProgress: (pct) => setUploadingPct(pct),
        onProgressDetail: (detail) => setUploadDetail(detail),
      });
      setFailedCheckpoint(undefined);
      setFailedFile(null);
      setMediaItems((prev) => [
        ...prev,
        {
          id: uploaded.id,
          kind: uploaded.kind,
          url: uploaded.url,
          thumbUrl: uploaded.thumbUrl,
          mimeType: uploaded.mimeType,
          name: uploaded.name,
        },
      ]);
    } catch (err) {
      setFailedFile(file);
      setFailedCheckpoint(latestCp);
      if (err instanceof UploadAbortedError) {
        setErrorMsg(
          isBn
            ? 'আপলোড বাতিল করা হয়েছে। চাইলে Retry চেপে বাকি অংশ থেকে আবার শুরু করতে পারেন।'
            : 'Upload cancelled. Click Retry to resume cleanly.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Media upload failed.');
      }
    } finally {
      uploadAbortRef.current = null;
      setUploadingPct(null);
      setUploadDetail(null);
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (myProfile.suspended) {
      setErrorMsg(isBn ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে সীমিত।' : 'Your account is currently suspended.');
      return;
    }
    setErrorMsg(null);
    setExpanded(true);

    const remainingSlots = Math.max(0, 6 - mediaItems.length);
    const chosen = Array.from(files).slice(0, remainingSlots);
    if (chosen.length === 0) {
      setErrorMsg(isBn ? 'একটি পোস্টে সর্বোচ্চ ৬টি মিডিয়া যুক্ত করা যায়।' : 'Maximum 6 attachments per post.');
      return;
    }

    for (const file of chosen) {
      const isPhoto = isSupportedPhotoFile(file);
      const isVideo = isSupportedVideoFile(file);
      if (!isPhoto && !isVideo) {
        setErrorMsg(
          isBn
            ? 'অনুগ্রহ করে JPG, JPEG, PNG, WEBP ছবি বা MP4/WebM/MOV ভিডিও দিন।'
            : 'Unsupported file. Allowed: JPG, JPEG, PNG, WEBP, MP4, WebM, MOV.'
        );
        continue;
      }
      if (isVideo && file.size > MAX_VIDEO_BYTES) {
        setErrorMsg(
          isBn
            ? `ভিডিও সর্বোচ্চ ${MAX_VIDEO_MB_LABEL} হতে পারবে (${formatBytesCompact(file.size)})।`
            : `Video exceeds ${MAX_VIDEO_MB_LABEL} limit (${formatBytesCompact(file.size)}).`
        );
        continue;
      }

      await uploadSingleMediaFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    if (myProfile.suspended) {
      setErrorMsg(isBn ? 'আপনার অ্যাকাউন্ট থেকে পোস্ট করা সাময়িকভাবে স্থগিত।' : 'Posting is disabled while suspended.');
      return;
    }
    setErrorMsg(null);

    const hasMedia = mediaItems.length > 0;
    const validPollOptions: SocialPollOption[] = showPollBox
      ? pollTexts
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 4)
          .map((text, idx) => ({ id: `opt_${idx + 1}`, text: text.slice(0, 100) }))
      : [];

    if (showPollBox && validPollOptions.length < 2) {
      setErrorMsg(isBn ? 'পোলের জন্য অন্তত ২টি অপশন লিখুন।' : 'Add at least 2 poll options.');
      return;
    }

    const cleanLink = showLinkBox && linkUrl.trim() ? sanitizeHttpUrl(linkUrl) : '';
    if (showLinkBox && linkUrl.trim() && !cleanLink) {
      setErrorMsg(isBn ? 'বৈধ https:// লিংক দিন।' : 'Enter a valid https:// or http:// link URL.');
      return;
    }

    const textCheck = hasMedia
      ? { ok: true }
      : validateCommunitySubmission(content || title, 4, lastPostAt, 8000, isBn);
    if (!textCheck.ok) {
      setErrorMsg(textCheck.error || 'Please write a caption or attach media.');
      return;
    }

    let postType: SocialPostType = 'text';
    if (validPollOptions.length >= 2) postType = 'poll';
    else if (cleanLink && mediaItems.length === 0) postType = 'link';
    else if (mediaItems.some((m) => m.kind === 'video')) postType = 'video';
    else if (mediaItems.length > 1) postType = 'photos';
    else if (mediaItems.length === 1) postType = 'photo';

    const hashtags = extractHashtags(`${title} ${content}`);
    const mentions = extractMentions(`${title} ${content}`);

    setSubmitting(true);
    try {
      await onPublishPost({
        category,
        subject: fixedSubject || subject,
        groupId: fixedGroupId,
        postType,
        audience,
        feeling: feeling || undefined,
        title: title.trim(),
        content: content.trim(),
        mediaItems: mediaItems.length > 0 ? mediaItems : undefined,
        audioTrack: audioTrack || undefined,
        linkUrl: cleanLink || undefined,
        linkTitle: linkTitle.trim() || undefined,
        pollOptions: validPollOptions.length >= 2 ? validPollOptions : undefined,
        hashtags,
        mentions,
        achievementSummary: attachAchievement
          ? isBn
            ? `আজ ${todayFocusMinutes} মি. ফোকাস · ${streakDays} দিনের স্ট্রিক`
            : `${todayFocusMinutes}m focused today · ${streakDays}-day streak`
          : undefined,
      });

      setLastPostAt(Date.now());
      setTitle('');
      setContent('');
      setFeeling('');
      setShowFeelings(false);
      setMediaItems([]);
      setAudioTrack(null);
      setShowAudioPickerRow(false);
      setShowLinkBox(false);
      setLinkUrl('');
      setLinkTitle('');
      setShowPollBox(false);
      setPollTexts(['', '']);
      setAttachAchievement(false);
      setExpanded(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fm-feed-card p-4 sm:p-5 space-y-3.5"
    >
      {/* Top Trigger Row */}
      <div className="flex items-center gap-3">
        <div
          className="w-11 h-11 rounded-full overflow-hidden border-2 flex items-center justify-center font-social-display font-bold shrink-0"
          style={{
            background: 'linear-gradient(135deg, var(--fm-accent-soft), rgba(125, 211, 252, 0.14))',
            borderColor: 'color-mix(in srgb, var(--fm-accent) 42%, var(--fm-line))',
            color: 'var(--fm-accent)',
          }}
        >
          {myProfile.avatarUrl ? (
            <SocialMediaImage
              src={myProfile.avatarUrl}
              alt={myProfile.username}
              className="w-full h-full object-cover"
            />
          ) : (
            myProfile.username.charAt(0).toUpperCase()
          )}
        </div>

        <button
          type="button"
          onClick={() => openMode()}
          className="flex-1 text-left px-4 py-3 rounded-full border text-sm transition-all cursor-pointer hover:border-[var(--fm-accent)] hover:bg-[var(--fm-surface-2)] min-h-[44px]"
          style={{
            background: 'var(--fm-input)',
            borderColor: 'var(--fm-line)',
            color: 'var(--fm-muted)',
          }}
        >
          {isBn
            ? `${myProfile.username.split(' ')[0]}, আজকের চিন্তা, নোট বা ছবি শেয়ার করুন...`
            : `What's on your mind, ${myProfile.username.split(' ')[0]}?`}
        </button>
      </div>

      {/* Clean Shortcut Strip */}
      <div
        className="flex items-center gap-1 overflow-x-auto pt-2.5 border-t"
        style={{ borderColor: 'var(--fm-line)' }}
      >
        <label className="font-social-display flex-1 min-w-fit py-2 px-3 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px] transition-colors" style={{ color: 'var(--fm-green)' }}>
          <ImageIcon className="w-4 h-4" />
          <span>{isBn ? 'ছবি / ভিডিও' : 'Photo / Video'}</span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
        </label>

        <button
          type="button"
          onClick={() => openMode('nasheed')}
          className="font-social-display flex-1 min-w-fit py-2 px-3 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
          style={{ color: 'var(--fm-accent)' }}
        >
          <Music2 className="w-4 h-4" />
          <span>{isBn ? 'নাশিদ' : 'Nasheed'}</span>
        </button>

        <button
          type="button"
          onClick={() => openMode('feeling')}
          className="font-social-display flex-1 min-w-fit py-2 px-3 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
          style={{ color: 'var(--fm-gold)' }}
        >
          <Smile className="w-4 h-4" />
          <span>{isBn ? 'অনুভূতি' : 'Feeling'}</span>
        </button>

        <button
          type="button"
          onClick={() => openMode('poll')}
          className="font-social-display flex-1 min-w-fit py-2 px-3 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
          style={{ color: 'var(--fm-cyan)' }}
        >
          <BarChart2 className="w-4 h-4" />
          <span>{isBn ? 'পোল' : 'Poll'}</span>
        </button>

        <button
          type="button"
          onClick={() => openMode('link')}
          className="py-2 px-3 rounded-xl hover:bg-[var(--fm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
          style={{ color: 'var(--fm-muted)' }}
          aria-label="Attach link"
        >
          <Link2 className="w-4 h-4" />
        </button>
      </div>

      {/* Expanded Rich Composer */}
      {expanded && (
        <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as SocialPostAudience)}
                className="fm-input px-2.5 py-1.5 text-xs font-medium"
                aria-label="Post audience"
              >
                <option value="public">{isBn ? 'পাবলিক' : 'Public'}</option>
                <option value="friends">{isBn ? 'বন্ধুরা' : 'Friends'}</option>
                <option value="followers">{isBn ? 'ফলোয়াররা' : 'Followers'}</option>
                <option value="only_me">{isBn ? 'শুধু আমি' : 'Only Me'}</option>
              </select>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommunityPostCategory)}
                className="fm-input px-2.5 py-1.5 text-xs font-semibold"
              >
                {COMMUNITY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.labelBn : c.labelEn}
                  </option>
                ))}
              </select>

              {!fixedSubject && (
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={40}
                  placeholder={isBn ? 'বিষয় (যেমন: Physics)' : 'Topic / Subject'}
                  className="fm-input px-2.5 py-1.5 text-xs w-32"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Collapse composer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder={isBn ? 'ঐচ্ছিক শিরোনাম...' : 'Optional headline...'}
            className="fm-input w-full px-3 py-2 text-sm font-semibold"
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            maxLength={4800}
            placeholder={
              isBn
                ? 'ক্যাপশন লিখুন... #physics @username ট্যাগ ব্যবহার করতে পারেন'
                : 'Write a caption... Use #hashtags and @mentions'
            }
            className="fm-input w-full px-3 py-2 text-sm resize-y"
          />

          {/* Feeling selector (collapsed until user taps Feeling) */}
          {(showFeelings || feeling) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {SOCIAL_FEELINGS.map((f) => {
                const val = `${f.emoji} ${isBn ? f.labelBn : f.labelEn}`;
                const active = feeling === val;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFeeling(active ? '' : val)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                      color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                    }}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          )}

          {/* Drag-and-drop Media Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className="rounded-xl border border-dashed p-3 text-center transition-colors"
            style={{
              background: dragActive ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
              borderColor: dragActive ? 'var(--fm-accent)' : 'var(--fm-line)',
            }}
          >
            <label className="cursor-pointer inline-flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--fm-text)' }}>
              <UploadCloud className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
              <span>
                {isBn
                  ? `ছবি (JPG/PNG/WEBP) বা ভিডিও (MP4/WebM/MOV · ${MAX_VIDEO_FIRESTORE_MB_LABEL} বিল্ট-ইন / ${MAX_VIDEO_MB_LABEL} Storage) ড্র্যাগ করুন`
                  : `Drag & drop Photos or Video (MP4/WebM/MOV · ${MAX_VIDEO_FIRESTORE_MB_LABEL} built-in / ${MAX_VIDEO_MB_LABEL} Storage)`}
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
            </label>

            {uploadingPct !== null && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1.5 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="truncate max-w-[60%]" style={{ color: 'var(--fm-cyan)' }}>
                    {uploadDetail?.phase === 'thumbnail'
                      ? isBn
                        ? `থাম্বনেইল তৈরি হচ্ছে (${uploadingFileName})...`
                        : `Generating thumbnail (${uploadingFileName})...`
                      : isBn
                        ? `আপলোড হচ্ছে (${uploadDetail?.transport === 'storage' ? 'Storage' : 'Cloud Chunks'}): ${uploadingFileName}`
                        : `Uploading (${uploadDetail?.transport === 'storage' ? 'Storage' : 'Cloud Chunks'}): ${uploadingFileName}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num" style={{ color: 'var(--fm-text)' }}>
                      {uploadDetail
                        ? `${formatBytesCompact(uploadDetail.loadedBytes)} / ${formatBytesCompact(uploadDetail.totalBytes)} · `
                        : ''}
                      {uploadingPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => uploadAbortRef.current?.abort()}
                      className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden bg-black/30">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${Math.max(4, uploadingPct)}%`, background: 'var(--fm-cyan)' }}
                  />
                </div>
              </div>
            )}

            {mediaItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 text-left">
                {mediaItems.map((m) => (
                  <div
                    key={m.id}
                    className="relative rounded-xl overflow-hidden border bg-black/30"
                    style={{ borderColor: 'var(--fm-line)' }}
                  >
                    <div className={m.kind === 'video' ? 'h-40' : 'h-32'}>
                      {m.kind === 'image' ? (
                        <SocialMediaImage src={m.url} alt={m.name || 'Upload'} className="w-full h-full object-cover" />
                      ) : (
                        <SocialMediaVideo
                          src={m.url}
                          thumbSrc={m.thumbUrl}
                          controls
                          className="w-full h-full object-contain bg-black"
                        />
                      )}
                    </div>
                    <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] bg-black/45">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {m.thumbUrl && m.kind === 'video' && (
                          <SocialMediaImage
                            src={m.thumbUrl}
                            alt="Thumb"
                            className="w-7 h-5 rounded object-cover shrink-0 border border-white/20"
                          />
                        )}
                        <span className="truncate font-medium text-white/85">{m.name || m.kind}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMediaItems((prev) => prev.filter((item) => item.id !== m.id))}
                        className="p-1 rounded-full bg-white/10 hover:bg-rose-500/50 text-white cursor-pointer shrink-0"
                        aria-label="Remove attachment"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Optional Nasheed audio attachment for video or photo posts */}
          {(showAudioPickerRow || audioTrack || mediaItems.some((m) => m.kind === 'video')) && (
            <NasheedTrackPicker
              language={language}
              tracks={nasheedTracks}
              value={audioTrack}
              onChange={setAudioTrack}
              hasVideo={mediaItems.some((m) => m.kind === 'video')}
              compact
            />
          )}

          {/* Optional Link Sharing Box */}
          {showLinkBox && (
            <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                <span>{isBn ? 'লিংক শেয়ার করুন' : 'Attach Web Link'}</span>
                <button type="button" onClick={() => setShowLinkBox(false)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="fm-input w-full px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                maxLength={140}
                placeholder={isBn ? 'লিংকের শিরোনাম (ঐচ্ছিক)' : 'Link label / headline (optional)'}
                className="fm-input w-full px-3 py-1.5 text-xs"
              />
            </div>
          )}

          {/* Optional Poll Builder */}
          {showPollBox && (
            <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                <span>{isBn ? 'পোল তৈরি করুন (সর্বোচ্চ ৪টি অপশন)' : 'Create Poll (up to 4 options)'}</span>
                <button type="button" onClick={() => setShowPollBox(false)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {pollTexts.map((txt, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={txt}
                    maxLength={100}
                    onChange={(e) =>
                      setPollTexts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`${isBn ? 'অপশন' : 'Option'} ${idx + 1}`}
                    className="fm-input flex-1 px-3 py-1.5 text-xs"
                  />
                  {pollTexts.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPollTexts((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--fm-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {pollTexts.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollTexts((prev) => [...prev, ''])}
                  className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--fm-accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isBn ? 'আরও অপশন যোগ করুন' : 'Add option'}
                </button>
              )}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--fm-muted)' }}>
              <input
                type="checkbox"
                checked={attachAchievement}
                onChange={(e) => setAttachAchievement(e.target.checked)}
              />
              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
              <span>
                {isBn
                  ? `ফোকাস ব্যাজ (${todayFocusMinutes}মি · ${streakDays}দিন)`
                  : `Attach Focus Badge (${todayFocusMinutes}m · ${streakDays}d)`}
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || uploadingPct !== null}
              className="fm-btn-primary px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting ? (isBn ? 'প্রকাশ হচ্ছে...' : 'Publishing...') : isBn ? 'পোস্ট করুন' : 'Post'}
              </span>
            </button>
          </div>

          {errorMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
              <span className="flex-1">{errorMsg}</span>
              {failedFile && uploadingPct === null && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    void uploadSingleMediaFile(failedFile, failedCheckpoint);
                  }}
                  className="px-3 py-1 rounded-lg bg-cyan-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isBn ? 'পুনরায় চেষ্টা করুন' : 'Retry Upload'}</span>
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
};
