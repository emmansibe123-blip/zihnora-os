import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  type UploadTask,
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
  'audio/webm',
  'audio/webm;codecs=opus',
]);

// Up to 200 MB via Firebase Storage resumable transfer; up to 17 MB (~16.2 MiB, <=44 chunks) via chunked Firestore cloud fallback
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const MAX_VIDEO_MB_LABEL = '200 MB';
export const MAX_VIDEO_FIRESTORE_BYTES = 17_000_000;
export const MAX_VIDEO_FIRESTORE_MB_LABEL = '16.2 MB';
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_BYTES = 200 * 1024 * 1024;
export const MAX_PDF_FIRESTORE_BYTES = 17_000_000; // <= 44 Firestore chunks (45 rule cap)
const MAX_CHUNK_BASE64_LEN = 520_000; // Well under Firestore 1 MiB doc cap & 750k rule cap
const MAX_ALLOWED_FIRESTORE_CHUNKS = 45;

const resolvedUrlCache = new Map<string, string>();
const resolvedBlobCache = new Map<string, Blob>();
const inFlightResolutions = new Map<string, Promise<string>>();
const inFlightBlobResolutions = new Map<string, Promise<Blob | null>>();

// Persistent browser-local IndexedDB cache so downloaded/uploaded media NEVER burns Firestore reads twice!
const MEDIA_IDB_NAME = 'zihnora_media_cache_v1';
const MEDIA_IDB_STORE = 'blobs';
const MEDIA_IDB_MAX_ITEMS = 80;
const MEDIA_IDB_MAX_SINGLE_BYTES = 20 * 1024 * 1024;
let mediaIdbPromise: Promise<IDBDatabase | null> | null = null;

function openMediaIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (mediaIdbPromise) return mediaIdbPromise;
  mediaIdbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(MEDIA_IDB_STORE)) {
          const store = dbInst.createObjectStore(MEDIA_IDB_STORE, { keyPath: 'key' });
          store.createIndex('savedAt', 'savedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return mediaIdbPromise;
}

async function readMediaBlobFromIdb(key: string): Promise<Blob | null> {
  const idb = await openMediaIdb();
  if (!idb) return null;
  return new Promise<Blob | null>((resolve) => {
    try {
      const tx = idb.transaction(MEDIA_IDB_STORE, 'readonly');
      const store = tx.objectStore(MEDIA_IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as { blob?: Blob } | undefined;
        resolve(rec?.blob instanceof Blob ? rec.blob : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeMediaBlobToIdb(key: string, blob: Blob): Promise<void> {
  if (blob.size <= 0 || blob.size > MEDIA_IDB_MAX_SINGLE_BYTES) return;
  const idb = await openMediaIdb();
  if (!idb) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = idb.transaction(MEDIA_IDB_STORE, 'readwrite');
      const store = tx.objectStore(MEDIA_IDB_STORE);
      store.put({ key, blob, size: blob.size, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
    // Trim oldest entries asynchronously to keep browser storage tidy
    const tx2 = idb.transaction(MEDIA_IDB_STORE, 'readwrite');
    const store2 = tx2.objectStore(MEDIA_IDB_STORE);
    const countReq = store2.count();
    countReq.onsuccess = () => {
      const total = countReq.result || 0;
      if (total <= MEDIA_IDB_MAX_ITEMS) return;
      let toDelete = total - MEDIA_IDB_MAX_ITEMS;
      const idx = store2.index('savedAt');
      const cursorReq = idx.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor || toDelete <= 0) return;
        cursor.delete();
        toDelete -= 1;
        cursor.continue();
      };
    };
  } catch {
    // Quota/private-mode safe no-op
  }
}

async function hasMediaBlobInIdb(key: string): Promise<boolean> {
  if (resolvedBlobCache.has(key) || resolvedUrlCache.has(key)) return true;
  const b = await readMediaBlobFromIdb(key);
  if (b) {
    resolvedBlobCache.set(key, b);
    if (!resolvedUrlCache.has(key)) {
      resolvedUrlCache.set(key, URL.createObjectURL(b));
    }
    return true;
  }
  return false;
}

export interface UploadProgressDetail {
  pct: number;
  loadedBytes: number;
  totalBytes: number;
  transport: 'storage' | 'firestore';
  phase: 'preparing' | 'thumbnail' | 'uploading' | 'finalizing';
}

export interface ChunkedUploadCheckpoint {
  mediaId: string;
  chunks: string[];
  nextChunkIndex: number;
  metaCreated: boolean;
  thumbUrl?: string;
}

export class UploadAbortedError extends Error {
  constructor(message = 'Upload cancelled by user.') {
    super(message);
    this.name = 'UploadAbortedError';
  }
}

export function normalizeVideoMime(rawMime: string, fileName = ''): 'video/mp4' | 'video/webm' {
  const lower = (rawMime || '').toLowerCase();
  const ext = fileName.toLowerCase();
  if (lower === 'video/webm' || ext.endsWith('.webm')) return 'video/webm';
  return 'video/mp4';
}

export function isSupportedVideoFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_VIDEO_MIMES.has(lower) || lower.startsWith('video/')) return true;
  const name = (file.name || '').toLowerCase();
  return /\.(mp4|webm|mov|m4v|3gp)$/.test(name);
}

export function isSupportedPhotoFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_PHOTO_MIMES.has(lower) || lower === 'image/jpg' || lower.startsWith('image/')) {
    return true;
  }
  const name = (file.name || '').toLowerCase();
  return /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif)$/.test(name);
}

export function isSupportedAudioFile(file: File): boolean {
  const lower = (file.type || '').toLowerCase();
  if (ACCEPTED_AUDIO_MIMES.has(lower)) return true;
  const name = (file.name || '').toLowerCase();
  return /\.(mp3|m4a|ogg|wav)$/.test(name);
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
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

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new UploadAbortedError();
  }
}

let storageUnavailableUntil = 0;

async function tryUploadToFirebaseStorage(
  user: User,
  blob: Blob,
  mimeType: string,
  folder: string,
  mediaId: string,
  opts?: {
    onProgress?: (pct: number) => void;
    onProgressDetail?: (detail: UploadProgressDetail) => void;
    signal?: AbortSignal;
    onTaskCreated?: (task: UploadTask) => void;
    timeoutMs?: number;
  }
): Promise<{ url: string | null; cancelled?: boolean; errorCode?: string; errorMessage?: string }> {
  if (Date.now() < storageUnavailableUntil && blob.size <= MAX_VIDEO_FIRESTORE_BYTES) {
    return {
      url: null,
      errorCode: 'storage/cached-unavailable',
      errorMessage: 'Using instant Cloud Firestore chunk upload.',
    };
  }
  const timeoutMs = opts?.timeoutMs ?? 240_000;
  try {
    throwIfAborted(opts?.signal);
    const storage = getStorage(db.app);
    const ext = mimeType.split('/')[1]?.replace('mpeg', 'mp3').replace('quicktime', 'mp4') || 'bin';
    const fileRef = storageRef(storage, `social/${user.uid}/${folder}/${mediaId}.${ext}`);
    const task = uploadBytesResumable(fileRef, blob, { contentType: mimeType });
    opts?.onTaskCreated?.(task);

    const downloadUrl = await new Promise<string>((resolve, reject) => {
      let settled = false;

      const onAbort = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new UploadAbortedError());
      };

      if (opts?.signal) {
        opts.signal.addEventListener('abort', onAbort, { once: true });
      }

      const safetyTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('Storage upload timed out. Falling back or retry.'));
      }, timeoutMs);

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0) {
            const pct = Math.min(95, Math.max(5, Math.round((snap.bytesTransferred / snap.totalBytes) * 95)));
            opts?.onProgress?.(pct);
            opts?.onProgressDetail?.({
              pct,
              loadedBytes: snap.bytesTransferred,
              totalBytes: snap.totalBytes,
              transport: 'storage',
              phase: 'uploading',
            });
          }
        },
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(safetyTimer);
          opts?.signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
        async () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(safetyTimer);
          opts?.signal?.removeEventListener('abort', onAbort);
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
    if (err instanceof UploadAbortedError || (err as { code?: string })?.code === 'storage/canceled') {
      return { url: null, cancelled: true, errorCode: 'storage/canceled', errorMessage: 'Upload cancelled.' };
    }
    storageUnavailableUntil = Date.now() + 5 * 60_000;
    const e = err as { code?: string; message?: string };
    return {
      url: null,
      errorCode: e?.code,
      errorMessage: e?.message || 'Firebase Storage upload unavailable.',
    };
  }
}

export async function uploadToChunkedFirestoreMedia(
  user: User,
  blob: Blob,
  kind: 'image' | 'video' | 'audio' | 'pdf' | 'document',
  mimeType: string,
  mediaId: string,
  opts?: {
    onProgress?: (pct: number) => void;
    onProgressDetail?: (detail: UploadProgressDetail) => void;
    signal?: AbortSignal;
    checkpoint?: ChunkedUploadCheckpoint;
    onCheckpoint?: (cp: ChunkedUploadCheckpoint) => void;
  }
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Authentication required to upload media.');
  }
  throwIfAborted(opts?.signal);

  const safeMime = (
    [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/mpeg',
      'audio/wav',
      'application/pdf',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/json',
      'application/octet-stream',
    ].includes(mimeType)
      ? mimeType
      : kind === 'audio'
        ? 'audio/webm'
        : kind === 'document'
          ? 'application/octet-stream'
          : 'application/pdf'
  ) as string;

  let cp: ChunkedUploadCheckpoint;
  if (opts?.checkpoint && opts.checkpoint.chunks.length > 0) {
    cp = opts.checkpoint;
  } else {
    opts?.onProgressDetail?.({
      pct: 10,
      loadedBytes: 0,
      totalBytes: blob.size,
      transport: 'firestore',
      phase: 'preparing',
    });
    const dataUrl = await readBlobAsDataUrl(blob);
    throwIfAborted(opts?.signal);
    const commaIdx = dataUrl.indexOf(',');
    const base64Body = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    if (!base64Body) throw new Error('Empty media payload.');

    const chunks: string[] = [];
    for (let i = 0; i < base64Body.length; i += MAX_CHUNK_BASE64_LEN) {
      chunks.push(base64Body.slice(i, i + MAX_CHUNK_BASE64_LEN));
    }
    if (chunks.length > MAX_ALLOWED_FIRESTORE_CHUNKS) {
      throw new Error(
        `File (${formatBytesCompact(blob.size)}) exceeds the 16.5 MB Firestore Cloud chunk limit. Enable Firebase Storage Rules for files up to 200 MB.`
      );
    }
    cp = {
      mediaId,
      chunks,
      nextChunkIndex: 0,
      metaCreated: false,
    };
    opts?.onCheckpoint?.(cp);
  }

  if (!cp.metaCreated) {
    throwIfAborted(opts?.signal);
    await setDoc(doc(db, 'socialMedia', cp.mediaId), {
      id: cp.mediaId,
      ownerUid: user.uid,
      kind,
      mimeType: safeMime,
      chunkCount: cp.chunks.length,
      byteSize: Math.max(1, Math.min(20_000_000, Math.round(blob.size))),
      createdAt: serverTimestamp(),
    });
    cp = { ...cp, metaCreated: true };
    opts?.onCheckpoint?.(cp);
  }

  const initialPct = 15 + Math.round((cp.nextChunkIndex / cp.chunks.length) * 82);
  opts?.onProgress?.(Math.min(97, initialPct));
  opts?.onProgressDetail?.({
    pct: Math.min(97, initialPct),
    loadedBytes: Math.round((cp.nextChunkIndex / cp.chunks.length) * blob.size),
    totalBytes: blob.size,
    transport: 'firestore',
    phase: 'uploading',
  });

  // Upload chunks in resumable batches of 3 so retries resume cleanly from nextChunkIndex
  for (let start = cp.nextChunkIndex; start < cp.chunks.length; start += 3) {
    throwIfAborted(opts?.signal);
    const batch = writeBatch(db);
    const slice = cp.chunks.slice(start, start + 3);
    slice.forEach((payload, offset) => {
      const idx = start + offset;
      batch.set(doc(db, 'socialMedia', cp.mediaId, 'chunks', `c_${idx}`), {
        index: idx,
        payload,
      });
    });
    await batch.commit();
    const completedChunks = start + slice.length;
    cp = { ...cp, nextChunkIndex: completedChunks };
    opts?.onCheckpoint?.(cp);

    const pct = 15 + Math.round((completedChunks / cp.chunks.length) * 82);
    opts?.onProgress?.(Math.min(97, pct));
    opts?.onProgressDetail?.({
      pct: Math.min(97, pct),
      loadedBytes: Math.round((completedChunks / cp.chunks.length) * blob.size),
      totalBytes: blob.size,
      transport: 'firestore',
      phase: 'uploading',
    });
  }

  const localBlobUrl = URL.createObjectURL(blob);
  const mediaRef = `media:${cp.mediaId}`;
  resolvedUrlCache.set(mediaRef, localBlobUrl);
  resolvedBlobCache.set(mediaRef, blob);
  void writeMediaBlobToIdb(mediaRef, blob);
  opts?.onProgress?.(100);
  opts?.onProgressDetail?.({
    pct: 100,
    loadedBytes: blob.size,
    totalBytes: blob.size,
    transport: 'firestore',
    phase: 'finalizing',
  });
  return mediaRef;
}

export async function uploadLibraryPdf(
  user: User,
  file: File,
  onProgress?: (pct: number) => void,
  opts?: {
    signal?: AbortSignal;
    onProgressDetail?: (detail: UploadProgressDetail) => void;
    checkpoint?: ChunkedUploadCheckpoint;
    onCheckpoint?: (cp: ChunkedUploadCheckpoint) => void;
  }
): Promise<{ url: string; storageMode: 'storage' | 'firestore'; sizeMb: number }> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Authentication required to upload PDF books.');
  }
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Only PDF files are supported here.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error(
      `PDF is ${formatBytesCompact(file.size)}, exceeding the 200 MB upload limit.`
    );
  }

  const sizeMb = Math.round((file.size / (1024 * 1024)) * 10) / 10;
  const mediaId = opts?.checkpoint?.mediaId || makeMediaId();
  onProgress?.(5);

  if (!opts?.checkpoint) {
    const storageRes = await tryUploadToFirebaseStorage(
      user,
      file,
      'application/pdf',
      'library',
      mediaId,
      {
        onProgress,
        onProgressDetail: opts?.onProgressDetail,
        signal: opts?.signal,
        timeoutMs: file.size <= MAX_PDF_FIRESTORE_BYTES ? 14_000 : 240_000,
      }
    );

    if (storageRes.cancelled) {
      throw new UploadAbortedError();
    }
    if (storageRes.url) {
      onProgress?.(100);
      return { url: storageRes.url, storageMode: 'storage', sizeMb };
    }
  }

  if (file.size <= MAX_PDF_FIRESTORE_BYTES) {
    const mediaRef = await uploadToChunkedFirestoreMedia(
      user,
      file,
      'pdf',
      'application/pdf',
      mediaId,
      {
        onProgress,
        onProgressDetail: opts?.onProgressDetail,
        signal: opts?.signal,
        checkpoint: opts?.checkpoint,
        onCheckpoint: opts?.onCheckpoint,
      }
    );
    return { url: mediaRef, storageMode: 'firestore', sizeMb };
  }

  throw new Error(
    `PDF (${formatBytesCompact(file.size)}) exceeds the 16.5 MB Firestore Cloud chunk limit because Firebase Storage Rules are not active yet. You can save & read 352+ page PDFs locally on this device, or enable Firebase Storage Rules for large cloud sync.`
  );
}

// =========================================================================
// Personal Cloud File Vault (users/{uid}/vaultFiles/{fileId})
// =========================================================================

export interface CloudVaultFileMeta {
  id: string;
  ownerUid: string;
  name: string;
  category: 'pdf' | 'image' | 'video' | 'document';
  mimeType: string;
  byteSize: number;
  storageUrl: string;
  transport: 'storage' | 'firestore';
  pageCount?: number;
  createdAt: number;
  updatedAt: number;
}

export async function uploadCloudVaultFile(
  user: User,
  file: File,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number) => void;
    onProgressDetail?: (detail: UploadProgressDetail) => void;
    checkpoint?: ChunkedUploadCheckpoint;
    onCheckpoint?: (cp: ChunkedUploadCheckpoint) => void;
  }
): Promise<CloudVaultFileMeta> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Sign in with Google to upload files to Cloud Storage.');
  }

  const ext = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();
  let category: 'pdf' | 'image' | 'video' | 'document' = 'document';
  if (mime === 'application/pdf' || ext.endsWith('.pdf')) category = 'pdf';
  else if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(ext)) category = 'image';
  else if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/.test(ext)) category = 'video';

  if (file.size > MAX_PDF_BYTES) {
    throw new Error(`File exceeds 200 MB cloud limit (${formatBytesCompact(file.size)}).`);
  }

  const fileId = opts?.checkpoint?.mediaId || makeMediaId();
  let storageUrl = '';
  let transport: 'storage' | 'firestore' = 'storage';
  let finalMime = file.type || 'application/octet-stream';

  if (category === 'video') {
    finalMime = normalizeVideoMime(file.type, file.name);
  } else if (category === 'pdf') {
    finalMime = 'application/pdf';
  } else if (category === 'image') {
    finalMime = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  } else if (!['text/plain', 'text/markdown', 'text/csv', 'application/json'].includes(finalMime)) {
    finalMime = ext.endsWith('.md')
      ? 'text/markdown'
      : ext.endsWith('.csv')
        ? 'text/csv'
        : ext.endsWith('.json')
          ? 'application/json'
          : ext.endsWith('.txt')
            ? 'text/plain'
            : 'application/octet-stream';
  }

  if (!opts?.checkpoint) {
    const res = await tryUploadToFirebaseStorage(
      user,
      file,
      finalMime,
      'vault',
      fileId,
      {
        onProgress: opts?.onProgress,
        onProgressDetail: opts?.onProgressDetail,
        signal: opts?.signal,
        timeoutMs: file.size <= MAX_VIDEO_FIRESTORE_BYTES ? 14_000 : 240_000,
      }
    );
    if (res.cancelled) throw new UploadAbortedError();
    if (res.url) {
      storageUrl = res.url;
      transport = 'storage';
    }
  }

  if (!storageUrl) {
    if (file.size > MAX_VIDEO_FIRESTORE_BYTES) {
      throw new Error(
        `Cloud upload above 16.5 MB (${formatBytesCompact(file.size)}) requires active Firebase Storage Rules. You can save it locally on this device instead.`
      );
    }
    transport = 'firestore';
    storageUrl = await uploadToChunkedFirestoreMedia(
      user,
      file,
      category,
      finalMime,
      fileId,
      {
        onProgress: opts?.onProgress,
        onProgressDetail: opts?.onProgressDetail,
        signal: opts?.signal,
        checkpoint: opts?.checkpoint,
        onCheckpoint: opts?.onCheckpoint,
      }
    );
  }

  const now = Date.now();
  await setDoc(doc(db, 'users', user.uid, 'vaultFiles', fileId), {
    id: fileId,
    ownerUid: user.uid,
    name: (file.name || 'file').slice(0, 160),
    category,
    mimeType: finalMime,
    byteSize: Math.max(1, file.size),
    storageUrl,
    transport,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  opts?.onProgress?.(100);
  return {
    id: fileId,
    ownerUid: user.uid,
    name: (file.name || 'file').slice(0, 160),
    category,
    mimeType: finalMime,
    byteSize: Math.max(1, file.size),
    storageUrl,
    transport,
    createdAt: now,
    updatedAt: now,
  };
}

export async function listCloudVaultFiles(user: User): Promise<CloudVaultFileMeta[]> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) return [];
  const snap = await getDocs(
    query(collection(db, 'users', user.uid, 'vaultFiles'), orderBy('updatedAt', 'desc'))
  );
  return snap.docs.map((d) => {
    const data = d.data();
    const toMs = (v: unknown) =>
      typeof v === 'number'
        ? v
        : (v as { toMillis?: () => number })?.toMillis?.() ?? Date.now();
    return {
      id: String(data.id || d.id),
      ownerUid: String(data.ownerUid || user.uid),
      name: String(data.name || 'file'),
      category: (data.category as CloudVaultFileMeta['category']) || 'document',
      mimeType: String(data.mimeType || 'application/octet-stream'),
      byteSize: Number(data.byteSize || 0),
      storageUrl: String(data.storageUrl || ''),
      transport: (data.transport as 'storage' | 'firestore') || 'firestore',
      pageCount: typeof data.pageCount === 'number' ? data.pageCount : undefined,
      createdAt: toMs(data.createdAt),
      updatedAt: toMs(data.updatedAt),
    };
  });
}

export async function renameCloudVaultFile(
  user: User,
  fileId: string,
  newName: string
): Promise<void> {
  const clean = newName.trim().slice(0, 160);
  if (!clean) return;
  await updateDoc(doc(db, 'users', user.uid, 'vaultFiles', fileId), {
    name: clean,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCloudVaultFile(user: User, fileId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', user.uid, 'vaultFiles', fileId));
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
    throw new Error(`Audio exceeds 50 MB limit. Selected: ${formatBytesCompact(file.size)}.`);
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
    { onProgress, timeoutMs: 180_000 }
  );
  if (!result.url) {
    throw new Error(
      result.errorCode === 'storage/unauthorized'
        ? 'Firebase Storage permission denied for audio upload. Allow authenticated uploads in Storage Rules or paste a direct HTTPS MP3 link.'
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
    onProgressDetail?: (detail: UploadProgressDetail) => void;
    signal?: AbortSignal;
    onTaskCreated?: (task: UploadTask) => void;
    checkpoint?: ChunkedUploadCheckpoint;
    onCheckpoint?: (cp: ChunkedUploadCheckpoint) => void;
  }
): Promise<UploadedSocialMediaResult> {
  const isPhoto = isSupportedPhotoFile(file);
  const isVideo = isSupportedVideoFile(file);

  if (!isPhoto && !isVideo) {
    throw new Error('Supported formats: JPG, JPEG, PNG, WEBP photos and MP4, WebM, MOV videos.');
  }

  throwIfAborted(options?.signal);
  const preset = options?.preset || 'post';
  const onProgress = options?.onProgress;
  const mediaId = options?.checkpoint?.mediaId || makeMediaId();

  if (isPhoto) {
    onProgress?.(8);
    options?.onProgressDetail?.({
      pct: 8,
      loadedBytes: 0,
      totalBytes: file.size,
      transport: 'storage',
      phase: 'preparing',
    });
    const maxW = preset === 'avatar' ? 420 : preset === 'cover' ? 1440 : 1380;
    const maxH = preset === 'avatar' ? 420 : preset === 'cover' ? 600 : 1380;
    const { blob, mimeType } = await compressImageBlob(file, maxW, maxH, preset === 'avatar' ? 0.82 : 0.84);
    throwIfAborted(options?.signal);
    onProgress?.(22);

    const storageRes = await tryUploadToFirebaseStorage(
      user,
      blob,
      mimeType,
      preset,
      mediaId,
      {
        onProgress,
        onProgressDetail: options?.onProgressDetail,
        signal: options?.signal,
        onTaskCreated: options?.onTaskCreated,
        timeoutMs: 5_000,
      }
    );
    if (storageRes.cancelled) throw new UploadAbortedError();

    const finalUrl =
      storageRes.url ||
      (await uploadToChunkedFirestoreMedia(user, blob, 'image', mimeType, mediaId, {
        onProgress,
        onProgressDetail: options?.onProgressDetail,
        signal: options?.signal,
        checkpoint: options?.checkpoint,
        onCheckpoint: options?.onCheckpoint,
      }));

    onProgress?.(100);
    return {
      id: mediaId,
      kind: 'image',
      url: finalUrl,
      mimeType,
      name: file.name.slice(0, 80) || 'photo.jpg',
    };
  }

  // Video handling (MP4 / WebM / MOV: up to 200 MB via Firebase Storage; up to 16.5 MB resumable Firestore chunk fallback)
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `Video is ${formatBytesCompact(file.size)}, which exceeds the ${MAX_VIDEO_MB_LABEL} upload cap.`
    );
  }
  const normalizedVideoMime = normalizeVideoMime(file.type, file.name);

  onProgress?.(4);
  options?.onProgressDetail?.({
    pct: 4,
    loadedBytes: 0,
    totalBytes: file.size,
    transport: file.size <= MAX_VIDEO_FIRESTORE_BYTES ? 'firestore' : 'storage',
    phase: 'thumbnail',
  });

  let thumbUrl: string | undefined = options?.checkpoint?.thumbUrl;
  let thumbStorageFailed = false;
  if (!thumbUrl) {
    try {
      const thumbBlob = await generateVideoThumbnailBlob(file);
      throwIfAborted(options?.signal);
      if (thumbBlob) {
        const thumbId = `${mediaId}_th`;
        const thumbStorageRes = await tryUploadToFirebaseStorage(
          user,
          thumbBlob,
          'image/jpeg',
          `${preset}_thumbs`,
          thumbId,
          { signal: options?.signal, timeoutMs: 4_000 }
        );
        if (thumbStorageRes.cancelled) throw new UploadAbortedError();
        if (!thumbStorageRes.url) {
          thumbStorageFailed = true;
        }
        try {
          thumbUrl =
            thumbStorageRes.url ||
            (await uploadToChunkedFirestoreMedia(user, thumbBlob, 'image', 'image/jpeg', thumbId, {
              signal: options?.signal,
            }));
        } catch (thumbErr) {
          if (thumbErr instanceof UploadAbortedError) throw thumbErr;
          console.warn('Video thumbnail Firestore upload failed (continuing with video):', thumbErr);
          thumbUrl = undefined;
        }
      }
    } catch (thumbErr) {
      if (thumbErr instanceof UploadAbortedError) throw thumbErr;
      console.warn('Video thumbnail generation skipped (continuing with video):', thumbErr);
      thumbUrl = undefined;
    }
  }

  throwIfAborted(options?.signal);
  onProgress?.(10);

  let finalVideoUrl: string | null = null;
  let storageVideoRes: { url: string | null; cancelled?: boolean; errorCode?: string; errorMessage?: string } = {
    url: null,
  };

  const skipDuplicateStorageProbe = thumbStorageFailed && file.size <= MAX_VIDEO_FIRESTORE_BYTES;
  if (!options?.checkpoint && !skipDuplicateStorageProbe) {
    storageVideoRes = await tryUploadToFirebaseStorage(
      user,
      file,
      normalizedVideoMime,
      preset,
      mediaId,
      {
        onProgress,
        onProgressDetail: options?.onProgressDetail,
        signal: options?.signal,
        onTaskCreated: options?.onTaskCreated,
        timeoutMs: file.size <= MAX_VIDEO_FIRESTORE_BYTES ? 5_000 : 300_000,
      }
    );
    if (storageVideoRes.cancelled) throw new UploadAbortedError();
    finalVideoUrl = storageVideoRes.url;
  }

  if (!finalVideoUrl) {
    if (file.size <= MAX_VIDEO_FIRESTORE_BYTES) {
      finalVideoUrl = await uploadToChunkedFirestoreMedia(
        user,
        file,
        'video',
        normalizedVideoMime,
        mediaId,
        {
          onProgress,
          onProgressDetail: options?.onProgressDetail,
          signal: options?.signal,
          checkpoint: options?.checkpoint,
          onCheckpoint: (cp) => options?.onCheckpoint?.({ ...cp, thumbUrl }),
        }
      );
    } else {
      const code = storageVideoRes.errorCode || '';
      if (code === 'storage/unauthorized') {
        throw new Error(
          `Video (${formatBytesCompact(file.size)}) requires Firebase Storage write permission in Firebase Console (Rules). Files up to ${MAX_VIDEO_FIRESTORE_MB_LABEL} sync directly through Cloud Firestore without extra setup.`
        );
      }
      throw new Error(
        `Video (${formatBytesCompact(file.size)}) requires active Firebase Storage (${code || storageVideoRes.errorMessage || 'unavailable'}). Videos up to ${MAX_VIDEO_FIRESTORE_MB_LABEL} upload cleanly through built-in chunked Cloud sync.`
      );
    }
  }

  onProgress?.(100);
  options?.onProgressDetail?.({
    pct: 100,
    loadedBytes: file.size,
    totalBytes: file.size,
    transport: storageVideoRes.url ? 'storage' : 'firestore',
    phase: 'finalizing',
  });

  return {
    id: mediaId,
    kind: 'video',
    url: finalVideoUrl,
    thumbUrl,
    mimeType: normalizedVideoMime,
    name: file.name.slice(0, 80) || 'video.mp4',
  };
}

export async function resolveSocialMediaBlob(urlOrRef: string | undefined | null): Promise<Blob | null> {
  if (!urlOrRef || typeof urlOrRef !== 'string') return null;
  const trimmed = urlOrRef.trim();
  if (!trimmed) return null;

  if (/^media:[a-zA-Z0-9_-]+$/.test(trimmed)) {
    const cachedBlob = resolvedBlobCache.get(trimmed);
    if (cachedBlob) return cachedBlob;
    const inflight = inFlightBlobResolutions.get(trimmed);
    if (inflight) return inflight;

    const mediaId = trimmed.slice('media:'.length);
    const work = (async () => {
      try {
        // 1. Check persistent IndexedDB cache first -> ZERO Firestore reads on page refresh!
        const idbBlob = await readMediaBlobFromIdb(trimmed);
        if (idbBlob) {
          resolvedBlobCache.set(trimmed, idbBlob);
          if (!resolvedUrlCache.has(trimmed)) {
            resolvedUrlCache.set(trimmed, URL.createObjectURL(idbBlob));
          }
          return idbBlob;
        }

        const metaSnap = await getDoc(doc(db, 'socialMedia', mediaId));
        if (!metaSnap.exists()) return null;
        const meta = metaSnap.data();
        const mimeType = String(meta.mimeType || 'application/octet-stream');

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
        if (!fullBase64) return null;

        const blob = base64PayloadToBlob(fullBase64, mimeType);
        resolvedBlobCache.set(trimmed, blob);
        if (!resolvedUrlCache.has(trimmed)) {
          resolvedUrlCache.set(trimmed, URL.createObjectURL(blob));
        }
        // Save to IndexedDB so future loads cost 0 Firestore reads
        void writeMediaBlobToIdb(trimmed, blob);
        return blob;
      } catch (err) {
        console.warn('Could not resolve social media blob:', mediaId, err);
        return null;
      } finally {
        inFlightBlobResolutions.delete(trimmed);
      }
    })();

    inFlightBlobResolutions.set(trimmed, work);
    return work;
  }

  return null;
}

export async function resolveSocialMediaUrl(urlOrRef: string | undefined | null): Promise<string> {
  if (!urlOrRef || typeof urlOrRef !== 'string') return '';
  const trimmed = urlOrRef.trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed) || /^blob:/i.test(trimmed) || /^data:image\//i.test(trimmed)) {
    return trimmed;
  }

  if (!/^media:[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return '';
  }

  const cached = resolvedUrlCache.get(trimmed);
  if (cached) return cached;

  const existingPromise = inFlightResolutions.get(trimmed);
  if (existingPromise) return existingPromise;

  const work = (async () => {
    try {
      const blob = await resolveSocialMediaBlob(trimmed);
      if (!blob) return '';
      const existingUrl = resolvedUrlCache.get(trimmed);
      if (existingUrl) return existingUrl;
      const blobUrl = URL.createObjectURL(blob);
      resolvedUrlCache.set(trimmed, blobUrl);
      return blobUrl;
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
    if (/^https?:\/\//i.test(urlOrRef) || /^blob:/i.test(urlOrRef) || /^data:image\//i.test(urlOrRef)) return urlOrRef;
    return resolvedUrlCache.get(urlOrRef) || '';
  });

  useEffect(() => {
    let cancelled = false;
    if (!urlOrRef) {
      setResolved('');
      return;
    }
    if (/^https?:\/\//i.test(urlOrRef) || /^blob:/i.test(urlOrRef) || /^data:image\//i.test(urlOrRef)) {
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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src, resolved]);

  if (!src) return null;

  const trimmed = src.trim();
  const isResolvableMedia = /^media:[a-zA-Z0-9_-]+$/.test(trimmed);
  const fallbackChar = (alt || 'Z').trim().charAt(0).toUpperCase() || 'Z';

  if (failed || (!resolved && !isResolvableMedia)) {
    return React.createElement(
      'div',
      {
        className: `flex items-center justify-center bg-[var(--fm-surface-2)] text-[var(--fm-accent)] font-bold select-none ${className}`,
        'aria-label': alt,
        onClick,
      },
      fallbackChar
    );
  }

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
    onError: () => setFailed(true),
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
  const isChunkedMedia = Boolean(src && /^media:[a-zA-Z0-9_-]+$/.test(src.trim()));
  const alreadyCached = Boolean(src && (resolvedUrlCache.has(src.trim()) || !isChunkedMedia));
  // Tap-to-load Firestore chunked videos when not autoPlay -> stops Feed from downloading 5-16 MB per video on mount!
  const [activated, setActivated] = useState<boolean>(autoPlay || alreadyCached);
  const [userClicked, setUserClicked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!src) {
      setActivated(false);
      setUserClicked(false);
      return;
    }
    const key = src.trim();
    if (autoPlay || !/^media:[a-zA-Z0-9_-]+$/.test(key) || resolvedUrlCache.has(key)) {
      setActivated(true);
      return;
    }
    setActivated(false);
    setUserClicked(false);
    // Warm from local IndexedDB (0 Firestore reads!) if already watched before
    void hasMediaBlobInIdb(key).then((found) => {
      if (!cancelled && found) {
        setActivated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [src, autoPlay]);

  const resolved = useResolvedMediaUrl(activated ? src : null);
  const resolvedThumb = useResolvedMediaUrl(thumbSrc);
  if (!src) return null;

  if (!activated) {
    return React.createElement(
      'button',
      {
        type: 'button',
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          setUserClicked(true);
          setActivated(true);
        },
        className: `relative flex items-center justify-center overflow-hidden bg-slate-950 cursor-pointer group ${className}`,
        'aria-label': 'Play video',
      },
      resolvedThumb
        ? React.createElement('img', {
            src: resolvedThumb,
            alt: 'Video thumbnail',
            loading: 'lazy',
            className: 'w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity',
          })
        : React.createElement('div', {
            className: 'w-full h-full min-h-[180px] bg-slate-900',
          }),
      React.createElement(
        'div',
        {
          className:
            'absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/30 group-hover:bg-black/20 transition-colors',
        },
        React.createElement(
          'span',
          {
            className:
              'w-12 h-12 rounded-full bg-indigo-600/95 text-white flex items-center justify-center shadow-lg text-lg pl-0.5',
          },
          '▶'
        ),
        React.createElement(
          'span',
          {
            className:
              'px-2 py-0.5 rounded-md bg-black/70 text-[11px] font-semibold text-white',
          },
          'Tap to load & play'
        )
      )
    );
  }

  if (!resolved) {
    return React.createElement(
      'div',
      {
        className: `relative flex items-center justify-center overflow-hidden bg-[var(--fm-surface-2)] text-xs text-[var(--fm-muted)] ${className}`,
      },
      resolvedThumb
        ? React.createElement('img', {
            src: resolvedThumb,
            alt: 'Video preview',
            className: 'w-full h-full object-cover opacity-50',
          })
        : null,
      React.createElement(
        'span',
        {
          className: 'absolute px-2.5 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold',
        },
        'Loading video...'
      )
    );
  }

  return React.createElement('video', {
    src: resolved,
    poster: resolvedThumb || undefined,
    controls,
    autoPlay: autoPlay || userClicked,
    loop,
    muted,
    playsInline: true,
    preload: 'metadata',
    className,
  });
};

function normalizeVoiceNoteMime(rawMimeType: string): 'audio/webm' | 'audio/ogg' | 'audio/mp4' | 'audio/mpeg' | 'audio/wav' {
  const clean = (rawMimeType || '').split(';')[0].trim().toLowerCase();
  if (clean === 'audio/mp4' || clean === 'audio/x-m4a' || clean === 'audio/m4a' || clean === 'audio/aac' || clean === 'video/mp4') {
    return 'audio/mp4';
  }
  if (clean === 'audio/ogg' || clean === 'application/ogg') return 'audio/ogg';
  if (clean === 'audio/mpeg' || clean === 'audio/mp3') return 'audio/mpeg';
  if (clean === 'audio/wav' || clean === 'audio/x-wav') return 'audio/wav';
  return 'audio/webm';
}

export async function uploadChatVoiceNote(
  user: User,
  blob: Blob,
  rawMimeType: string,
  onProgress?: (pct: number) => void
): Promise<{ url: string; mimeType: string }> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Sign in required to send voice messages.');
  }
  if (blob.size <= 0 || blob.size > 12 * 1024 * 1024) {
    throw new Error('Voice message must be under 12 MB.');
  }
  const safeAudioMime = normalizeVoiceNoteMime(rawMimeType || blob.type);
  const mediaId = makeMediaId();
  onProgress?.(12);

  const storageRes = await tryUploadToFirebaseStorage(
    user,
    blob,
    safeAudioMime,
    'voice',
    mediaId,
    { onProgress, timeoutMs: 3_500 }
  );
  if (storageRes.url) {
    onProgress?.(100);
    return { url: storageRes.url, mimeType: safeAudioMime };
  }

  const mediaRef = await uploadToChunkedFirestoreMedia(
    user,
    blob,
    'audio',
    safeAudioMime,
    mediaId,
    { onProgress }
  );
  return { url: mediaRef, mimeType: safeAudioMime };
}

interface SocialMediaAudioProps {
  src?: string | null;
  className?: string;
}

function formatAudioClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const SocialMediaAudio: React.FC<SocialMediaAudioProps> = ({ src, className = '' }) => {
  const [reloadTick, setReloadTick] = useState(0);
  const resolved = useResolvedMediaUrl(src ? `${src}${reloadTick > 0 && /^media:/.test(src) ? '' : ''}` : null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const fallbackCtxRef = React.useRef<AudioContext | null>(null);
  const fallbackSourceRef = React.useRef<AudioBufferSourceNode | null>(null);
  const fallbackTimerRef = React.useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [useWebAudioOnly, setUseWebAudioOnly] = useState(false);

  const effectiveSrc = manualUrl || resolved;

  const stopFallbackAudio = React.useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (fallbackSourceRef.current) {
      try {
        fallbackSourceRef.current.onended = null;
        fallbackSourceRef.current.stop();
      } catch {
        // ignore stop error
      }
      fallbackSourceRef.current = null;
    }
  }, []);

  useEffect(() => {
    stopFallbackAudio();
    setManualUrl(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setFailed(false);
    setUseWebAudioOnly(false);
    return () => {
      stopFallbackAudio();
    };
  }, [src, stopFallbackAudio]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !effectiveSrc) return;
    el.load();
  }, [effectiveSrc, reloadTick]);

  if (!src) return null;

  const syncDurationFromElement = (el: HTMLAudioElement) => {
    const d = el.duration;
    if (Number.isFinite(d) && d > 0) {
      setDuration(d);
      return;
    }
    try {
      if (el.seekable && el.seekable.length > 0) {
        const end = el.seekable.end(el.seekable.length - 1);
        if (Number.isFinite(end) && end > 0) {
          setDuration(end);
        }
      }
    } catch {
      // ignore seekable error
    }
  };

  const handleRetry = () => {
    stopFallbackAudio();
    setFailed(false);
    setUseWebAudioOnly(false);
    if (src && /^media:/.test(src)) {
      resolvedUrlCache.delete(src);
      resolvedBlobCache.delete(src);
      void resolveSocialMediaUrl(src).then((url) => {
        if (url) {
          setManualUrl(url);
        } else {
          setFailed(true);
        }
      });
    }
    setReloadTick((t) => t + 1);
  };

  const playViaWebAudioFallback = async (url: string) => {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) {
        setFailed(true);
        return;
      }
      const ctx = fallbackCtxRef.current || new AC();
      fallbackCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      let buf: ArrayBuffer;
      if (src && /^media:/.test(src) && resolvedBlobCache.has(src)) {
        buf = await resolvedBlobCache.get(src)!.arrayBuffer();
      } else {
        const resp = await fetch(url);
        if (!resp.ok) {
          setFailed(true);
          return;
        }
        buf = await resp.arrayBuffer();
      }
      const audioBuf = await ctx.decodeAudioData(buf);
      stopFallbackAudio();

      const source = ctx.createBufferSource();
      source.buffer = audioBuf;
      source.connect(ctx.destination);
      const startedAt = ctx.currentTime;
      setDuration(audioBuf.duration || 1);
      setCurrentTime(0);
      setPlaying(true);
      setFailed(false);

      fallbackSourceRef.current = source;
      fallbackTimerRef.current = window.setInterval(() => {
        const elapsed = Math.max(0, ctx.currentTime - startedAt);
        setCurrentTime(Math.min(audioBuf.duration || elapsed, elapsed));
      }, 100);

      source.onended = () => {
        stopFallbackAudio();
        setPlaying(false);
        setCurrentTime(0);
      };
      source.start(0);
    } catch {
      stopFallbackAudio();
      setPlaying(false);
      setFailed(true);
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!effectiveSrc) return;
    if (playing) {
      if (fallbackSourceRef.current) {
        stopFallbackAudio();
        setPlaying(false);
        return;
      }
      el?.pause();
      return;
    }
    if (!el || useWebAudioOnly) {
      void playViaWebAudioFallback(effectiveSrc);
      return;
    }
    el.volume = 1;
    el.muted = false;
    el.play()
      .then(() => {
        setPlaying(true);
        setFailed(false);
        syncDurationFromElement(el);
      })
      .catch(() => {
        setUseWebAudioOnly(true);
        void playViaWebAudioFallback(effectiveSrc);
      });
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const val = Number(e.target.value);
    if (el && Number.isFinite(val)) {
      el.currentTime = val;
      setCurrentTime(val);
    }
  };

  const safeDur = Number.isFinite(duration) && duration > 0 ? duration : Math.max(currentTime, 1);

  return React.createElement(
    'div',
    {
      className: `flex items-center gap-2.5 min-w-[205px] max-w-[260px] py-1 px-1.5 rounded-xl bg-black/20 ${className}`,
    },
    React.createElement('audio', {
      ref: audioRef,
      src: effectiveSrc || undefined,
      preload: 'metadata',
      playsInline: true,
      className: 'sr-only',
      onLoadedMetadata: (e: React.SyntheticEvent<HTMLAudioElement>) => {
        syncDurationFromElement(e.currentTarget);
      },
      onDurationChange: (e: React.SyntheticEvent<HTMLAudioElement>) => {
        syncDurationFromElement(e.currentTarget);
      },
      onTimeUpdate: (e: React.SyntheticEvent<HTMLAudioElement>) => {
        const cur = e.currentTarget.currentTime || 0;
        setCurrentTime(cur);
        if (!Number.isFinite(e.currentTarget.duration)) {
          syncDurationFromElement(e.currentTarget);
        }
      },
      onEnded: () => {
        setPlaying(false);
        setCurrentTime(0);
      },
      onPause: () => setPlaying(false),
      onPlay: () => setPlaying(true),
      onError: () => {
        setPlaying(false);
        if (effectiveSrc && !fallbackSourceRef.current) {
          // Keep the Play button usable on mobile via Web Audio API decoding instead of locking into failed state
          setUseWebAudioOnly(true);
        }
      },
    }),
    !effectiveSrc
      ? React.createElement(
          'div',
          { className: 'text-[11px] opacity-85 py-1 px-1.5 flex items-center gap-2' },
          'Loading voice...'
        )
      : failed
        ? React.createElement(
            'button',
            {
              type: 'button',
              onClick: handleRetry,
              className: 'text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer',
            },
            'Retry Voice'
          )
        : React.createElement(
            React.Fragment,
            null,
            React.createElement(
              'button',
              {
                type: 'button',
                onClick: togglePlay,
                'aria-label': playing ? 'Pause voice message' : 'Play voice message',
                className:
                  'w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shrink-0 shadow cursor-pointer hover:scale-105 transition-transform',
              },
              playing
                ? React.createElement(
                    'svg',
                    { viewBox: '0 0 24 24', className: 'w-3.5 h-3.5 fill-current' },
                    React.createElement('rect', { x: '6', y: '5', width: '4', height: '14', rx: '1' }),
                    React.createElement('rect', { x: '14', y: '5', width: '4', height: '14', rx: '1' })
                  )
                : React.createElement(
                    'svg',
                    { viewBox: '0 0 24 24', className: 'w-3.5 h-3.5 fill-current ml-0.5' },
                    React.createElement('polygon', { points: '6,4 20,12 6,20' })
                  )
            ),
            React.createElement(
              'div',
              { className: 'flex-1 min-w-0 flex flex-col gap-0.5' },
              React.createElement('input', {
                type: 'range',
                min: 0,
                max: safeDur,
                step: 0.1,
                value: Math.min(currentTime, safeDur),
                onChange: handleSeek,
                className: 'w-full accent-white h-1.5 cursor-pointer',
                'aria-label': 'Voice progress',
              }),
              React.createElement(
                'div',
                { className: 'flex items-center justify-between text-[10px] opacity-85 font-mono leading-none' },
                React.createElement('span', null, formatAudioClock(currentTime)),
                React.createElement(
                  'span',
                  null,
                  Number.isFinite(duration) && duration > 0 ? formatAudioClock(duration) : 'Voice'
                )
              )
            )
          )
  );
};
