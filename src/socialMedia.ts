import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { auth, db } from './firebase';

export const ACCEPTED_PHOTO_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
export const ACCEPTED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);
export const ACCEPTED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
]);

export const MAX_VIDEO_BYTES = 30 * 1024 * 1024; // 30 MB via Firebase Storage
export const MAX_VIDEO_MB_LABEL = '30 MB';
export const MAX_AUDIO_BYTES = 30 * 1024 * 1024; // 30 MB via Firebase Storage
const MAX_FIRESTORE_FALLBACK_BYTES = 4_200_000; // <= 12 Firestore chunks (~4.2MB raw -> ~5.6MB base64)
const MAX_CHUNK_BASE64_LEN = 520_000; // Well under Firestore 1 MiB doc cap & 750k rule cap

const resolvedUrlCache = new Map<string, string>();
const inFlightResolutions = new Map<string, Promise<string>>();

export function normalizeVideoMime(rawMime: string, fileName = ''): 'video/mp4' | 'video/webm' {
  const lower = (rawMime || '').toLowerCase();
  const ext = fileName.toLowerCase();
  if (lower === 'video/webm' || ext.endsWith('.webm')) return 'video/webm';
  return 'video/mp4';
}

export function isSupportedVideoFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_VIDEO_MIMES.has(lower)) return true;
  const name = (file.name || '').toLowerCase();
  return /\.(mp4|webm|mov|m4v)$/.test(name);
}

export function isSupportedPhotoFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_PHOTO_MIMES.has(lower) || lower === 'image/jpg') return true;
  const name = (file.name || '').toLowerCase();
  return /\.(jpe?g|png|webp)$/.test(name);
}

export function isSupportedAudioFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_AUDIO_MIMES.has(lower)) return true;
  const name = (file.name || '').toLowerCase();
  return /\.(mp3|m4a|ogg|wav)$/.test(name);
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function makeMediaId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `med_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

export function isMediaReference(val: string | undefined | null): boolean {
  return typeof val === 'string' && /^media:[a-zA-Z0-9_-]+$/.test(val.trim());
}

export function isRenderableMediaUrl(val: string | undefined | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^blob:/i.test(trimmed) ||
    /^media:[a-zA-Z0-9_-]+$/.test(trimmed)
  );
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read media file.'));
    reader.readAsDataURL(blob);
  });
}

function base64PayloadToBlob(base64Payload: string, mimeType: string): Blob {
  const binary = atob(base64Payload);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function compressImageBlob(
  file: Blob,
  maxWidth = 1440,
  maxHeight = 1440,
  quality = 0.84
): Promise<{ blob: Blob; mimeType: 'image/jpeg' | 'image/webp' }> {
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file.'));
      el.src = rawUrl;
    });

    let { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new Error('Image dimensions missing.');
    const scale = Math.min(1, maxWidth / w, maxHeight / h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable.');
    ctx.drawImage(img, 0, 0, w, h);

    const outMime: 'image/jpeg' | 'image/webp' =
      file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

    let currentQuality = quality;
    let outBlob: Blob | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      outBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), outMime, currentQuality)
      );
      if (outBlob && outBlob.size <= 1_800_000) break;
      currentQuality = Math.max(0.5, currentQuality - 0.14);
    }

    if (!outBlob) {
      throw new Error('Could not encode compressed image.');
    }
    return { blob: outBlob, mimeType: outMime };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export async function generateVideoThumbnailBlob(file: File): Promise<Blob | null> {
  const objUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = objUrl;

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('timeout')), 6500);
      video.onloadeddata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('video error'));
      };
    });

    if (video.duration && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(0.8, Math.max(0.05, video.duration * 0.1));
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 1500);
        video.onseeked = () => {
          window.clearTimeout(timer);
          resolve();
        };
      });
    }

    const w = Math.min(720, video.videoWidth || 640);
    const h = Math.max(
      180,
      Math.round((w / Math.max(1, video.videoWidth || 640)) * (video.videoHeight || 360))
    );
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.78)
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

async function tryUploadToFirebaseStorage(
  user: User,
  blob: Blob,
  mimeType: string,
  folder: string,
  mediaId: string,
  onProgress?: (pct: number) => void,
  timeoutMs = 180_000
): Promise<{ url: string | null; errorCode?: string; errorMessage?: string }> {
  try {
    const storage = getStorage(db.app);
    const ext = mimeType.split('/')[1]?.replace('mpeg', 'mp3').replace('quicktime', 'mp4') || 'bin';
    const fileRef = storageRef(storage, `social/${user.uid}/${folder}/${mediaId}.${ext}`);
    const task = uploadBytesResumable(fileRef, blob, { contentType: mimeType });

    const downloadUrl = await new Promise<string>((resolve, reject) => {
      const safetyTimer = window.setTimeout(() => {
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('Storage upload timed out. Please check your internet speed and try again.'));
      }, timeoutMs);

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && onProgress) {
            const pct = Math.min(95, Math.max(5, Math.round((snap.bytesTransferred / snap.totalBytes) * 95)));
            onProgress(pct);
          }
        },
        (err) => {
          window.clearTimeout(safetyTimer);
          reject(err);
        },
        async () => {
          window.clearTimeout(safetyTimer);
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (e) {
            reject(e);
          }
        }
      );
    });
    return { url: downloadUrl };
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    console.warn('Firebase Storage upload unavailable/failed:', e?.code || '', e?.message || err);
    return {
      url: null,
      errorCode: e?.code,
      errorMessage: e?.message || 'Firebase Storage upload failed.',
    };
  }
}

async function uploadToChunkedFirestoreMedia(
  user: User,
  blob: Blob,
  kind: 'image' | 'video',
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm',
  mediaId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Authentication required to upload media.');
  }
  const dataUrl = await readBlobAsDataUrl(blob);
  const commaIdx = dataUrl.indexOf(',');
  const base64Body = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  if (!base64Body) throw new Error('Empty media payload.');

  const chunks: string[] = [];
  for (let i = 0; i < base64Body.length; i += MAX_CHUNK_BASE64_LEN) {
    chunks.push(base64Body.slice(i, i + MAX_CHUNK_BASE64_LEN));
  }
  if (chunks.length > 12) {
    throw new Error('Fallback upload supports up to 4.2 MB. Enable Firebase Storage rules for up to 30 MB videos.');
  }

  onProgress?.(35);

  await setDoc(doc(db, 'socialMedia', mediaId), {
    id: mediaId,
    ownerUid: user.uid,
    kind,
    mimeType,
    chunkCount: chunks.length,
    byteSize: Math.max(1, Math.min(6_000_000, Math.round(blob.size))),
    createdAt: serverTimestamp(),
  });

  // Upload chunks in small batches of 4
  for (let start = 0; start < chunks.length; start += 4) {
    const batch = writeBatch(db);
    const slice = chunks.slice(start, start + 4);
    slice.forEach((payload, offset) => {
      const idx = start + offset;
      batch.set(doc(db, 'socialMedia', mediaId, 'chunks', `c_${idx}`), {
        index: idx,
        payload,
      });
    });
    await batch.commit();
    const pct = 35 + Math.round(((start + slice.length) / chunks.length) * 60);
    onProgress?.(Math.min(97, pct));
  }

  // Warm the local cache immediately so the author sees zero flicker
  const localBlobUrl = URL.createObjectURL(blob);
  const mediaRef = `media:${mediaId}`;
  resolvedUrlCache.set(mediaRef, localBlobUrl);
  onProgress?.(100);
  return mediaRef;
}

export interface UploadedSocialMediaResult {
  id: string;
  kind: 'image' | 'video';
  url: string;
  thumbUrl?: string;
  mimeType: string;
  name: string;
}

export async function uploadSocialAudio(
  user: User,
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ id: string; url: string; mimeType: string; name: string }> {
  if (!isSupportedAudioFile(file)) {
    throw new Error('Supported audio formats: MP3, M4A, OGG, WAV.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error(`Audio exceeds ${MAX_VIDEO_MB_LABEL} limit. Selected: ${formatBytesCompact(file.size)}.`);
  }
  const mediaId = makeMediaId();
  const mimeType = file.type && file.type.startsWith('audio/') ? file.type : 'audio/mpeg';
  onProgress?.(6);
  const result = await tryUploadToFirebaseStorage(
    user,
    file,
    mimeType,
    'nasheed',
    mediaId,
    onProgress,
    180_000
  );
  if (!result.url) {
    throw new Error(
      result.errorCode === 'storage/unauthorized'
        ? 'Firebase Storage permission denied for audio upload. Please allow authenticated uploads in Storage Rules or paste a direct HTTPS MP3 link.'
        : result.errorMessage || 'Could not upload audio file. You can also paste a direct HTTPS MP3 URL.'
    );
  }
  onProgress?.(100);
  return {
    id: mediaId,
    url: result.url,
    mimeType,
    name: file.name.slice(0, 80) || 'nasheed.mp3',
  };
}

export async function uploadSocialMedia(
  user: User,
  file: File,
  options?: {
    preset?: 'post' | 'avatar' | 'cover' | 'story' | 'chat' | 'reel';
    onProgress?: (pct: number) => void;
  }
): Promise<UploadedSocialMediaResult> {
  const isPhoto = isSupportedPhotoFile(file);
  const isVideo = isSupportedVideoFile(file);

  if (!isPhoto && !isVideo) {
    throw new Error('Supported formats: JPG, JPEG, PNG, WEBP photos and MP4, WebM, MOV videos.');
  }

  const preset = options?.preset || 'post';
  const onProgress = options?.onProgress;
  const mediaId = makeMediaId();

  if (isPhoto) {
    onProgress?.(8);
    const maxW = preset === 'avatar' ? 420 : preset === 'cover' ? 1440 : 1380;
    const maxH = preset === 'avatar' ? 420 : preset === 'cover' ? 600 : 1380;
    const { blob, mimeType } = await compressImageBlob(file, maxW, maxH, preset === 'avatar' ? 0.82 : 0.84);
    onProgress?.(22);

    const storageRes = await tryUploadToFirebaseStorage(
      user,
      blob,
      mimeType,
      preset,
      mediaId,
      onProgress,
      45_000
    );
    const finalUrl =
      storageRes.url ||
      (await uploadToChunkedFirestoreMedia(user, blob, 'image', mimeType, mediaId, onProgress));

    onProgress?.(100);
    return {
      id: mediaId,
      kind: 'image',
      url: finalUrl,
      mimeType,
      name: file.name.slice(0, 80) || 'photo.jpg',
    };
  }

  // Video handling (MP4 / WebM / MOV up to 30 MB)
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `Video is ${formatBytesCompact(file.size)}, which exceeds the ${MAX_VIDEO_MB_LABEL} limit. Please trim or compress it under ${MAX_VIDEO_MB_LABEL}.`
    );
  }
  const normalizedVideoMime = normalizeVideoMime(file.type, file.name);

  onProgress?.(6);
  const thumbBlob = await generateVideoThumbnailBlob(file);
  let thumbUrl: string | undefined;
  if (thumbBlob) {
    const thumbId = `${mediaId}_th`;
    const thumbStorageRes = await tryUploadToFirebaseStorage(
      user,
      thumbBlob,
      'image/jpeg',
      `${preset}_thumbs`,
      thumbId,
      undefined,
      20_000
    );
    thumbUrl =
      thumbStorageRes.url ||
      (await uploadToChunkedFirestoreMedia(user, thumbBlob, 'image', 'image/jpeg', thumbId));
  }

  onProgress?.(15);
  const storageVideoRes = await tryUploadToFirebaseStorage(
    user,
    file,
    normalizedVideoMime,
    preset,
    mediaId,
    onProgress,
    180_000
  );

  let finalVideoUrl = storageVideoRes.url;
  if (!finalVideoUrl) {
    if (file.size <= MAX_FIRESTORE_FALLBACK_BYTES) {
      finalVideoUrl = await uploadToChunkedFirestoreMedia(
        user,
        file,
        'video',
        normalizedVideoMime,
        mediaId,
        onProgress
      );
    } else {
      const code = storageVideoRes.errorCode || '';
      if (code === 'storage/unauthorized') {
        throw new Error(
          `Video (${formatBytesCompact(file.size)}) requires Firebase Storage permission. Enable authenticated write in Firebase Storage Rules, or upload a clip under 4.2 MB.`
        );
      }
      throw new Error(
        `Large video upload (${formatBytesCompact(file.size)}) failed because Firebase Storage is unavailable (${code || storageVideoRes.errorMessage || 'network/config error'}). Enable Firebase Storage in your project or upload a clip under 4.2 MB.`
      );
    }
  }

  onProgress?.(100);
  return {
    id: mediaId,
    kind: 'video',
    url: finalVideoUrl,
    thumbUrl,
    mimeType: normalizedVideoMime,
    name: file.name.slice(0, 80) || 'video.mp4',
  };
}

export async function resolveSocialMediaUrl(urlOrRef: string | undefined | null): Promise<string> {
  if (!urlOrRef || typeof urlOrRef !== 'string') return '';
  const trimmed = urlOrRef.trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed) || /^blob:/i.test(trimmed)) {
    return trimmed;
  }

  if (!/^media:[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return '';
  }

  const cached = resolvedUrlCache.get(trimmed);
  if (cached) return cached;

  const existingPromise = inFlightResolutions.get(trimmed);
  if (existingPromise) return existingPromise;

  const mediaId = trimmed.slice('media:'.length);
  const work = (async () => {
    try {
      const metaSnap = await getDoc(doc(db, 'socialMedia', mediaId));
      if (!metaSnap.exists()) return '';
      const meta = metaSnap.data();
      const mimeType = String(meta.mimeType || 'image/jpeg');

      const chunksSnap = await getDocs(collection(db, 'socialMedia', mediaId, 'chunks'));
      const parts: { index: number; payload: string }[] = [];
      chunksSnap.forEach((c) => {
        const d = c.data();
        parts.push({
          index: Number(d.index) || 0,
          payload: String(d.payload || ''),
        });
      });
      parts.sort((a, b) => a.index - b.index);
      const fullBase64 = parts.map((p) => p.payload).join('');
      if (!fullBase64) return '';

      const blob = base64PayloadToBlob(fullBase64, mimeType);
      const blobUrl = URL.createObjectURL(blob);
      resolvedUrlCache.set(trimmed, blobUrl);
      return blobUrl;
    } catch (err) {
      console.warn('Could not resolve social media reference:', mediaId, err);
      return '';
    } finally {
      inFlightResolutions.delete(trimmed);
    }
  })();

  inFlightResolutions.set(trimmed, work);
  return work;
}

export function useResolvedMediaUrl(urlOrRef: string | undefined | null): string {
  const [resolved, setResolved] = useState<string>(() => {
    if (!urlOrRef) return '';
    if (/^https?:\/\//i.test(urlOrRef) || /^blob:/i.test(urlOrRef)) return urlOrRef;
    return resolvedUrlCache.get(urlOrRef) || '';
  });

  useEffect(() => {
    let cancelled = false;
    if (!urlOrRef) {
      setResolved('');
      return;
    }
    if (/^https?:\/\//i.test(urlOrRef) || /^blob:/i.test(urlOrRef)) {
      setResolved(urlOrRef);
      return;
    }
    const cached = resolvedUrlCache.get(urlOrRef);
    if (cached) {
      setResolved(cached);
      return;
    }
    setResolved('');
    void resolveSocialMediaUrl(urlOrRef).then((url) => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [urlOrRef]);

  return resolved;
}

interface SocialMediaImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  onClick?: () => void;
}

export const SocialMediaImage: React.FC<SocialMediaImageProps> = ({
  src,
  alt,
  className = '',
  onClick,
}) => {
  const resolved = useResolvedMediaUrl(src);
  if (!src) return null;

  if (!resolved) {
    return React.createElement('div', {
      className: `animate-pulse bg-[var(--fm-surface-2)] ${className}`,
      'aria-label': alt,
    });
  }

  return React.createElement('img', {
    src: resolved,
    alt,
    className,
    loading: 'lazy',
    onClick,
  });
};

interface SocialMediaVideoProps {
  src?: string | null;
  thumbSrc?: string | null;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
}

export const SocialMediaVideo: React.FC<SocialMediaVideoProps> = ({
  src,
  thumbSrc,
  className = '',
  controls = true,
  autoPlay = false,
  loop = false,
  muted = false,
}) => {
  const resolved = useResolvedMediaUrl(src);
  const resolvedThumb = useResolvedMediaUrl(thumbSrc);
  if (!src) return null;

  if (!resolved) {
    return React.createElement(
      'div',
      {
        className: `flex items-center justify-center bg-[var(--fm-surface-2)] text-xs text-[var(--fm-text-3)] ${className}`,
      },
      resolvedThumb
        ? React.createElement('img', {
            src: resolvedThumb,
            alt: 'Video preview',
            className: 'w-full h-full object-cover opacity-70',
          })
        : 'Loading video...'
    );
  }

  return React.createElement('video', {
    src: resolved,
    poster: resolvedThumb || undefined,
    controls,
    autoPlay,
    loop,
    muted,
    playsInline: true,
    preload: 'metadata',
    className,
  });
};
