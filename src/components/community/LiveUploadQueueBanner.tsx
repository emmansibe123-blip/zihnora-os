import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CloudUpload, Download, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import type { CommunityProfile, Language } from '../../types';
import {
  formatBytesCompact,
  uploadSocialMedia,
  type UploadProgressDetail,
} from '../../socialMedia';
import {
  attachMediaToCommunityPost,
  createCommunityPost,
  updateSocialLiveRecording,
} from '../../communityFirebase';
import {
  buildRetrySuccessContent,
  computeNextRetryDelayMs,
  downloadPendingLiveUpload,
  getPendingLiveUploadItem,
  listPendingLiveUploads,
  removePendingLiveUpload,
  sanitizeMediaAttachmentForPost,
  subscribeLiveUploadQueueChanges,
  updatePendingLiveUploadState,
  type PendingLiveUploadMeta,
} from '../../utils/liveUploadQueue';

interface LiveUploadQueueBannerProps {
  language: Language;
  fbUser: User | null;
  myProfile: CommunityProfile;
  onStatusToast: (msg: string) => void;
  onOpenFeedTab: () => void;
}

function formatRetryEta(nextRetryAt: number, nowMs: number, isBn: boolean): string {
  const diffSec = Math.max(0, Math.round((nextRetryAt - nowMs) / 1000));
  if (diffSec <= 5) return isBn ? 'শীঘ্রই চেষ্টা হবে' : 'Retrying soon';
  if (diffSec < 60) return isBn ? `${diffSec} সে. পরে অটো চেষ্টা` : `Auto retry in ${diffSec}s`;
  const mins = Math.ceil(diffSec / 60);
  return isBn ? `${mins} মি. পরে অটো চেষ্টা` : `Auto retry in ${mins}m`;
}

export const LiveUploadQueueBanner: React.FC<LiveUploadQueueBannerProps> = ({
  language,
  fbUser,
  myProfile,
  onStatusToast,
  onOpenFeedTab,
}) => {
  const isBn = language === 'bn';
  const [items, setItems] = useState<PendingLiveUploadMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgressDetail | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const processingRef = useRef(false);
  const profileRef = useRef(myProfile);
  profileRef.current = myProfile;

  const refreshList = useCallback(async () => {
    if (!fbUser) {
      setItems([]);
      return;
    }
    const list = await listPendingLiveUploads(fbUser.uid);
    setItems(list);
  }, [fbUser]);

  const processItem = useCallback(
    async (id: string, isManual: boolean): Promise<boolean> => {
      if (!fbUser || processingRef.current) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false && !isManual) {
        return false;
      }
      const item = await getPendingLiveUploadItem(id);
      if (!item || item.ownerUid !== fbUser.uid) return false;

      processingRef.current = true;
      setActiveId(id);
      setProgress(null);
      await updatePendingLiveUploadState(id, { status: 'uploading' });

      try {
        const file = new File([item.blob], item.fileName || `zihnora-live-${item.liveId}.webm`, {
          type: item.mimeType || 'video/webm',
        });
        const uploaded = await uploadSocialMedia(fbUser, file, {
          preset: 'post',
          onProgressDetail: (d) => setProgress(d),
        });
        const cleanMedia = sanitizeMediaAttachmentForPost(uploaded);
        const cleanContent = buildRetrySuccessContent(item.baseContent);

        let finalPostId = item.existingPostId;
        if (finalPostId) {
          try {
            await attachMediaToCommunityPost(finalPostId, cleanMedia, cleanContent);
          } catch {
            // If the old recap post was removed or cannot be updated, publish a fresh video replay post
            finalPostId = await createCommunityPost(fbUser, profileRef.current, {
              category: 'Academic Discussion',
              subject: item.subject || 'General',
              groupId: 'none',
              postType: 'video',
              audience: 'public',
              feeling: item.feeling || (isBn ? 'লাইভ সেশন সম্পন্ন' : 'Finished Live Stream'),
              title: item.title,
              content: cleanContent,
              mediaItems: [cleanMedia],
              hashtags: ['zihnoralive', 'livereplay'],
            });
          }
        } else {
          finalPostId = await createCommunityPost(fbUser, profileRef.current, {
            category: 'Academic Discussion',
            subject: item.subject || 'General',
            groupId: 'none',
            postType: 'video',
            audience: 'public',
            feeling: item.feeling || (isBn ? 'লাইভ সেশন সম্পন্ন' : 'Finished Live Stream'),
            title: item.title,
            content: cleanContent,
            mediaItems: [cleanMedia],
            hashtags: ['zihnoralive', 'livereplay'],
          });
        }

        try {
          await updateSocialLiveRecording(item.liveId, {
            recordingUrl: cleanMedia.url,
            ...(cleanMedia.thumbUrl ? { recordingThumbUrl: cleanMedia.thumbUrl } : {}),
            ...(finalPostId ? { endedPostId: finalPostId } : {}),
          });
        } catch {
          // non-fatal metadata update
        }

        await removePendingLiveUpload(id);
        onStatusToast(
          isBn
            ? 'বকেয়া লাইভ ভিডিও সফলভাবে কমিউনিটি ফিডে আপলোড হয়েছে!'
            : 'Queued live video uploaded to Community Feed!'
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        const nextAttempts = item.attempts + 1;
        const delayMs = computeNextRetryDelayMs(nextAttempts, msg);
        await updatePendingLiveUploadState(id, {
          status: 'failed',
          attempts: nextAttempts,
          lastError: msg.slice(0, 320),
          nextRetryAt: Date.now() + delayMs,
        });
        if (isManual) {
          onStatusToast(
            isBn
              ? `এখনও আপলোড করা যায়নি (কোটা বা নেটওয়ার্ক সমস্যা): ${msg}`
              : `Retry failed (quota/network): ${msg}`
          );
        }
        return false;
      } finally {
        processingRef.current = false;
        setActiveId(null);
        setProgress(null);
        await refreshList();
      }
    },
    [fbUser, isBn, onStatusToast, refreshList]
  );

  const checkDueItems = useCallback(async () => {
    if (!fbUser || processingRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const list = await listPendingLiveUploads(fbUser.uid);
    setItems(list);
    const now = Date.now();
    const due = list.find((it) => it.status !== 'uploading' && it.nextRetryAt <= now);
    if (due) {
      await processItem(due.id, false);
    }
  }, [fbUser, processItem]);

  useEffect(() => {
    void refreshList();
    const unsub = subscribeLiveUploadQueueChanges(() => {
      void refreshList();
    });
    const onOnline = () => {
      void checkDueItems();
    };
    window.addEventListener('online', onOnline);
    // Lightweight local-only clock check every 60s — makes ZERO network calls unless nextRetryAt passed
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
      void checkDueItems();
    }, 60_000);
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.clearInterval(timer);
    };
  }, [checkDueItems, refreshList]);

  if (!fbUser || items.length === 0) return null;

  return (
    <div
      className="mb-4 rounded-2xl border p-3.5 space-y-2.5"
      style={{
        background: 'var(--fm-surface)',
        borderColor: 'rgba(245, 158, 11, 0.45)',
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
          <CloudUpload className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {isBn
              ? `অটো রি-আপলোড কিউতে ${items.length}টি লাইভ ভিডিও অপেক্ষমাণ`
              : `${items.length} live video${items.length > 1 ? 's' : ''} queued for auto re-upload`}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenFeedTab}
          className="text-[11px] font-bold hover:underline cursor-pointer"
          style={{ color: 'var(--fm-accent)' }}
        >
          {isBn ? 'ফিড দেখুন →' : 'View Feed →'}
        </button>
      </div>

      <div className="space-y-2">
        {items.map((item) => {
          const isUploading = activeId === item.id;
          return (
            <div
              key={item.id}
              className="rounded-xl border p-2.5 space-y-2"
              style={{
                background: 'var(--fm-surface-2)',
                borderColor: 'var(--fm-line)',
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                    {item.title}
                  </div>
                  <div className="text-[11px] flex items-center gap-2 flex-wrap" style={{ color: 'var(--fm-text-3)' }}>
                    <span>{formatBytesCompact(item.byteSize)}</span>
                    <span>•</span>
                    <span>
                      {isUploading
                        ? isBn
                          ? 'আপলোড হচ্ছে...'
                          : 'Uploading...'
                        : formatRetryEta(item.nextRetryAt, nowTick, isBn)}
                    </span>
                    {item.attempts > 1 && (
                      <>
                        <span>•</span>
                        <span>
                          {isBn ? `${item.attempts} বার চেষ্টা` : `${item.attempts} attempts`}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(activeId)}
                    onClick={() => void processItem(item.id, true)}
                    className="fm-btn-primary px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {isUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{isBn ? 'এখনই আপলোড' : 'Retry Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await downloadPendingLiveUpload(item.id);
                      if (ok) {
                        onStatusToast(
                          isBn ? 'ভিডিও আপনার ডিভাইসে ডাউনলোড হচ্ছে।' : 'Downloading queued video...'
                        );
                      }
                    }}
                    className="fm-btn-secondary p-1.5 cursor-pointer"
                    title={isBn ? 'ডিভাইসে ডাউনলোড করুন' : 'Download locally'}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={async () => {
                      await removePendingLiveUpload(item.id);
                      onStatusToast(isBn ? 'কিউ থেকে সরানো হয়েছে।' : 'Removed from queue.');
                    }}
                    className="fm-btn-secondary p-1.5 cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--fm-red)' }}
                    title={isBn ? 'কিউ থেকে মুছুন' : 'Remove from queue'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {isUploading && progress && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: 'var(--fm-text-2)' }}>
                    <span>
                      {formatBytesCompact(progress.loadedBytes)} / {formatBytesCompact(progress.totalBytes)}
                    </span>
                    <span className="tabular-nums">{progress.pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden bg-black/20">
                    <div
                      className="h-full bg-amber-400 transition-all duration-200"
                      style={{ width: `${Math.min(100, Math.max(4, progress.pct))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
