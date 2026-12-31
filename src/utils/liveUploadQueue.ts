import type { SocialMediaAttachment } from '../types';

export interface PendingLiveUploadItem {
  id: string; // liveId
  liveId: string;
  ownerUid: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  title: string;
  baseContent: string;
  subject: string;
  feeling: string;
  existingPostId?: string;
  attempts: number;
  lastError: string;
  createdAt: number;
  nextRetryAt: number;
  status: 'pending' | 'uploading' | 'failed';
  blob: Blob;
}

export type PendingLiveUploadMeta = Omit<PendingLiveUploadItem, 'blob'>;

const DB_NAME = 'zihnora_live_upload_queue_v1';
const STORE_NAME = 'pending_replays';
const DB_VERSION = 1;
const QUEUE_EVENT = 'zihnora:live-upload-queue-changed';

export function emitLiveUploadQueueChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(QUEUE_EVENT));
  }
}

export function subscribeLiveUploadQueueChanges(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(QUEUE_EVENT, listener);
  return () => window.removeEventListener(QUEUE_EVENT, listener);
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('ownerUid', 'ownerUid', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open IndexedDB queue.'));
  });
}

function isQuotaErrorMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('resource-exhausted') ||
    lower.includes('quota') ||
    lower.includes('exceeded') ||
    lower.includes('too many requests')
  );
}

export function computeNextRetryDelayMs(attempts: number, errorMessage: string): number {
  const safeAttempt = Math.max(1, attempts);
  if (isQuotaErrorMessage(errorMessage)) {
    // Back off generously on quota exhaustion so we never hammer Firestore
    const minutes = [10, 30, 60];
    return minutes[Math.min(safeAttempt - 1, minutes.length - 1)] * 60_000;
  }
  const minutes = [1, 3, 10, 30];
  return minutes[Math.min(safeAttempt - 1, minutes.length - 1)] * 60_000;
}

export async function enqueuePendingLiveUpload(params: {
  liveId: string;
  ownerUid: string;
  file: File;
  title: string;
  baseContent: string;
  subject: string;
  feeling: string;
  existingPostId?: string;
  lastError: string;
}): Promise<boolean> {
  try {
    const db = await openQueueDb();
    const now = Date.now();
    const item: PendingLiveUploadItem = {
      id: params.liveId,
      liveId: params.liveId,
      ownerUid: params.ownerUid,
      fileName: params.file.name || `zihnora-live-${params.liveId}.webm`,
      mimeType: params.file.type || 'video/webm',
      byteSize: params.file.size,
      title: params.title,
      baseContent: params.baseContent,
      subject: params.subject || 'General',
      feeling: params.feeling,
      existingPostId: params.existingPostId,
      attempts: 1,
      lastError: params.lastError.slice(0, 320),
      createdAt: now,
      nextRetryAt: now + computeNextRetryDelayMs(1, params.lastError),
      status: 'pending',
      blob: params.file,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to store pending live replay.'));
    });
    db.close();
    emitLiveUploadQueueChanged();
    return true;
  } catch (err) {
    console.warn('Could not enqueue live replay into IndexedDB:', err);
    return false;
  }
}

export async function listPendingLiveUploads(ownerUid: string): Promise<PendingLiveUploadMeta[]> {
  if (!ownerUid) return [];
  try {
    const db = await openQueueDb();
    const items = await new Promise<PendingLiveUploadItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const idx = tx.objectStore(STORE_NAME).index('ownerUid');
      const req = idx.getAll(ownerUid);
      req.onsuccess = () => resolve((req.result as PendingLiveUploadItem[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read queue.'));
    });
    db.close();
    return items
      .map(({ blob: _blob, ...meta }) => meta)
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function getPendingLiveUploadItem(id: string): Promise<PendingLiveUploadItem | null> {
  try {
    const db = await openQueueDb();
    const item = await new Promise<PendingLiveUploadItem | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as PendingLiveUploadItem | undefined);
      req.onerror = () => reject(req.error || new Error('Failed to read queued item.'));
    });
    db.close();
    return item || null;
  } catch {
    return null;
  }
}

export async function updatePendingLiveUploadState(
  id: string,
  patch: Partial<Omit<PendingLiveUploadItem, 'id' | 'blob'>>
): Promise<void> {
  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as PendingLiveUploadItem | undefined;
        if (!existing) return;
        store.put({ ...existing, ...patch });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to update queue item.'));
    });
    db.close();
    emitLiveUploadQueueChanged();
  } catch {
    // ignore state update failure
  }
}

export async function removePendingLiveUpload(id: string): Promise<void> {
  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to remove queued item.'));
    });
    db.close();
    emitLiveUploadQueueChanged();
  } catch {
    // ignore delete failure
  }
}

export async function downloadPendingLiveUpload(id: string): Promise<boolean> {
  const item = await getPendingLiveUploadItem(id);
  if (!item) return false;
  const objUrl = URL.createObjectURL(item.blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = item.fileName || `zihnora-live-${item.liveId}.webm`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
  return true;
}

export function buildRetrySuccessContent(baseContent: string): string {
  return baseContent.trim();
}

export function sanitizeMediaAttachmentForPost(media: SocialMediaAttachment): SocialMediaAttachment {
  return {
    id: media.id,
    kind: media.kind === 'video' ? 'video' : 'image',
    url: media.url,
    ...(media.thumbUrl ? { thumbUrl: media.thumbUrl } : {}),
    ...(media.mimeType ? { mimeType: media.mimeType } : {}),
    ...(media.name ? { name: media.name } : {}),
  };
}
