import type { FocusmateState } from '../types';

const DB_NAME = 'zihnora_vault_db';
const DB_VERSION = 2;
const STORE_SNAPSHOTS = 'snapshots';
const STORE_RESOURCES = 'resource_files';
const STORE_VAULT_META = 'local_vault_meta';
const STORE_VAULT_BLOBS = 'local_vault_blobs';
const STORE_PDF_PROGRESS = 'pdf_reading_progress';
const LIVE_MIRROR_ID = 'zihnora-live-state-mirror';

export interface StateSnapshotMeta {
  id: string;
  label: string;
  createdAt: number;
  sizeKb: number;
  payload: FocusmateState;
}

export interface StoredResourceBlob {
  id: string;
  filename: string;
  mimeType: string;
  dataUrl: string;
  addedAt: number;
}

export type VaultFileCategory = 'pdf' | 'image' | 'video' | 'document';

export interface LocalVaultFileMeta {
  id: string;
  name: string;
  category: VaultFileCategory;
  mimeType: string;
  byteSize: number;
  addedAt: number;
  updatedAt: number;
  storageScope: 'local';
  pageCount?: number;
  linkedBookId?: string;
}

export interface PdfReadingProgress {
  key: string;
  currentPage: number;
  totalPages: number;
  zoomScale: number;
  fitMode: 'custom' | 'fit-width' | 'fit-page';
  bookmarks: number[];
  updatedAt: number;
}

export interface StorageUsageBreakdown {
  vaultFileCount: number;
  vaultBytes: number;
  legacyResourceCount: number;
  snapshotCount: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
}

export function classifyVaultCategory(mimeType: string, filename: string): VaultFileCategory {
  const mime = (mimeType || '').toLowerCase();
  const ext = (filename || '').toLowerCase();
  if (mime === 'application/pdf' || ext.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/.test(ext)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|avi)$/.test(ext)) return 'video';
  return 'document';
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RESOURCES)) {
        db.createObjectStore(STORE_RESOURCES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_VAULT_META)) {
        db.createObjectStore(STORE_VAULT_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_VAULT_BLOBS)) {
        db.createObjectStore(STORE_VAULT_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PDF_PROGRESS)) {
        db.createObjectStore(STORE_PDF_PROGRESS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function saveLiveStateToIDB(state: FocusmateState): Promise<void> {
  try {
    const db = await openVaultDB();
    const raw = JSON.stringify(state);
    const meta: StateSnapshotMeta = {
      id: LIVE_MIRROR_ID,
      label: 'Auto-Mirror Live State',
      createdAt: Date.now(),
      sizeKb: Math.round((new Blob([raw]).size / 1024) * 10) / 10,
      payload: state,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB errors silently
  }
}

export async function loadLiveStateFromIDB(): Promise<FocusmateState | null> {
  try {
    const db = await openVaultDB();
    const entry = await new Promise<StateSnapshotMeta | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).get(LIVE_MIRROR_ID);
      req.onsuccess = () => resolve((req.result as StateSnapshotMeta) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return entry?.payload ?? null;
  } catch {
    return null;
  }
}

export async function saveSnapshotToIDB(label: string, state: FocusmateState): Promise<StateSnapshotMeta | null> {
  try {
    const db = await openVaultDB();
    const raw = JSON.stringify(state);
    const meta: StateSnapshotMeta = {
      id: `snap-${Date.now()}`,
      label,
      createdAt: Date.now(),
      sizeKb: Math.round((new Blob([raw]).size / 1024) * 10) / 10,
      payload: state,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      store.put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Keep last 12 manual snapshots (never evict the live mirror)
    const all = await listSnapshotsFromIDB();
    if (all.length > 12) {
      const toDelete = all.slice(12);
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      toDelete.forEach((s) => store.delete(s.id));
    }
    db.close();
    return meta;
  } catch {
    return null;
  }
}

export async function listSnapshotsFromIDB(): Promise<StateSnapshotMeta[]> {
  try {
    const db = await openVaultDB();
    const items = await new Promise<StateSnapshotMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StateSnapshotMeta[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items
      .filter((item) => item.id !== LIVE_MIRROR_ID)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function deleteSnapshotFromIDB(id: string): Promise<void> {
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

/**
 * Legacy helper preserved for backward compatibility.
 * Also stores large binary blobs cleanly in local_vault_blobs if dataUrl conversion isn't ideal.
 */
export async function saveResourceFileToIDB(file: File): Promise<StoredResourceBlob | null> {
  try {
    const meta = await saveLocalVaultFile(file);
    if (meta) {
      return {
        id: meta.id,
        filename: meta.name,
        mimeType: meta.mimeType,
        dataUrl: '',
        addedAt: meta.addedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getResourceFileFromIDB(id: string): Promise<StoredResourceBlob | null> {
  try {
    // First check v2 binary Blob vault
    const blob = await getLocalVaultBlob(id);
    if (blob) {
      const db = await openVaultDB();
      const meta = await new Promise<LocalVaultFileMeta | null>((resolve) => {
        const tx = db.transaction(STORE_VAULT_META, 'readonly');
        const req = tx.objectStore(STORE_VAULT_META).get(id);
        req.onsuccess = () => resolve((req.result as LocalVaultFileMeta) ?? null);
        req.onerror = () => resolve(null);
      });
      db.close();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
      return {
        id,
        filename: meta?.name || 'file.pdf',
        mimeType: meta?.mimeType || blob.type || 'application/pdf',
        dataUrl,
        addedAt: meta?.addedAt || Date.now(),
      };
    }

    const db = await openVaultDB();
    const entry = await new Promise<StoredResourceBlob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_RESOURCES, 'readonly');
      const req = tx.objectStore(STORE_RESOURCES).get(id);
      req.onsuccess = () => resolve((req.result as StoredResourceBlob) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return entry;
  } catch {
    return null;
  }
}

export async function deleteResourceFileFromIDB(id: string): Promise<void> {
  await deleteLocalVaultFile(id);
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RESOURCES, 'readwrite');
      tx.objectStore(STORE_RESOURCES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

// =========================================================================
// V2 Binary Blob File Vault (supports 352+ page PDFs, Video, Images, Docs)
// =========================================================================

export async function saveLocalVaultFile(
  file: File,
  opts?: {
    id?: string;
    linkedBookId?: string;
    pageCount?: number;
  }
): Promise<LocalVaultFileMeta | null> {
  try {
    const db = await openVaultDB();
    const id = opts?.id || `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const mimeType =
      file.type ||
      (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');
    const meta: LocalVaultFileMeta = {
      id,
      name: file.name || 'untitled',
      category: classifyVaultCategory(mimeType, file.name),
      mimeType,
      byteSize: file.size,
      addedAt: now,
      updatedAt: now,
      storageScope: 'local',
      pageCount: opts?.pageCount,
      linkedBookId: opts?.linkedBookId,
    };

    const blobCopy = file.slice(0, file.size, mimeType);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_VAULT_META, STORE_VAULT_BLOBS], 'readwrite');
      tx.objectStore(STORE_VAULT_META).put(meta);
      tx.objectStore(STORE_VAULT_BLOBS).put({ id, blob: blobCopy });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return meta;
  } catch (err) {
    console.error('saveLocalVaultFile failed:', err);
    return null;
  }
}

export async function listLocalVaultMeta(): Promise<LocalVaultFileMeta[]> {
  try {
    const db = await openVaultDB();
    const items = await new Promise<LocalVaultFileMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT_META, 'readonly');
      const req = tx.objectStore(STORE_VAULT_META).getAll();
      req.onsuccess = () => resolve((req.result as LocalVaultFileMeta[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function getLocalVaultBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openVaultDB();
    const row = await new Promise<{ id: string; blob: Blob } | null>((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_VAULT_BLOBS).get(id);
      req.onsuccess = () => resolve((req.result as { id: string; blob: Blob }) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (row?.blob) {
      db.close();
      return row.blob;
    }

    // Fallback: check legacy resource_files store & convert base64 if present
    const legacy = await new Promise<StoredResourceBlob | null>((resolve) => {
      const tx = db.transaction(STORE_RESOURCES, 'readonly');
      const req = tx.objectStore(STORE_RESOURCES).get(id);
      req.onsuccess = () => resolve((req.result as StoredResourceBlob) ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (legacy?.dataUrl) {
      const res = await fetch(legacy.dataUrl);
      return await res.blob();
    }
    return null;
  } catch {
    return null;
  }
}

export async function renameLocalVaultFile(id: string, newName: string): Promise<LocalVaultFileMeta | null> {
  const cleanName = newName.trim();
  if (!cleanName) return null;
  try {
    const db = await openVaultDB();
    const existing = await new Promise<LocalVaultFileMeta | null>((resolve) => {
      const tx = db.transaction(STORE_VAULT_META, 'readonly');
      const req = tx.objectStore(STORE_VAULT_META).get(id);
      req.onsuccess = () => resolve((req.result as LocalVaultFileMeta) ?? null);
      req.onerror = () => resolve(null);
    });
    if (!existing) {
      db.close();
      return null;
    }
    const updated: LocalVaultFileMeta = {
      ...existing,
      name: cleanName.slice(0, 140),
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT_META, 'readwrite');
      tx.objectStore(STORE_VAULT_META).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return updated;
  } catch {
    return null;
  }
}

export async function updateLocalVaultFilePages(id: string, pageCount: number): Promise<void> {
  try {
    const db = await openVaultDB();
    const existing = await new Promise<LocalVaultFileMeta | null>((resolve) => {
      const tx = db.transaction(STORE_VAULT_META, 'readonly');
      const req = tx.objectStore(STORE_VAULT_META).get(id);
      req.onsuccess = () => resolve((req.result as LocalVaultFileMeta) ?? null);
      req.onerror = () => resolve(null);
    });
    if (!existing) {
      db.close();
      return;
    }
    const updated: LocalVaultFileMeta = {
      ...existing,
      pageCount,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT_META, 'readwrite');
      tx.objectStore(STORE_VAULT_META).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function deleteLocalVaultFile(id: string): Promise<void> {
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_VAULT_META, STORE_VAULT_BLOBS], 'readwrite');
      tx.objectStore(STORE_VAULT_META).delete(id);
      tx.objectStore(STORE_VAULT_BLOBS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

// =========================================================================
// PDF Reading Progress & Per-Page Bookmarks
// =========================================================================

const PDF_PROGRESS_LS_PREFIX = 'zihnora_pdf_prog_v1_';

export async function savePdfProgress(progress: PdfReadingProgress): Promise<void> {
  try {
    localStorage.setItem(`${PDF_PROGRESS_LS_PREFIX}${progress.key}`, JSON.stringify(progress));
  } catch {
    // ignore LS cap
  }
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PDF_PROGRESS, 'readwrite');
      tx.objectStore(STORE_PDF_PROGRESS).put(progress);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore IDB error
  }
}

export async function getPdfProgress(key: string): Promise<PdfReadingProgress | null> {
  try {
    const db = await openVaultDB();
    const row = await new Promise<PdfReadingProgress | null>((resolve) => {
      const tx = db.transaction(STORE_PDF_PROGRESS, 'readonly');
      const req = tx.objectStore(STORE_PDF_PROGRESS).get(key);
      req.onsuccess = () => resolve((req.result as PdfReadingProgress) ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (row) return row;
  } catch {
    // fall through to LS
  }

  try {
    const raw = localStorage.getItem(`${PDF_PROGRESS_LS_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as PdfReadingProgress) : null;
  } catch {
    return null;
  }
}

export async function getStorageUsageBreakdown(): Promise<StorageUsageBreakdown> {
  let vaultFiles: LocalVaultFileMeta[] = [];
  let legacyResourceCount = 0;
  let snapshotCount = 0;
  try {
    vaultFiles = await listLocalVaultMeta();
    const diag = await getIDBDiagnostics();
    legacyResourceCount = diag.resourceCount;
    snapshotCount = diag.snapshotCount;
  } catch {
    // ignore
  }

  const vaultBytes = vaultFiles.reduce((acc, f) => acc + (Number(f.byteSize) || 0), 0);

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') browserUsageBytes = est.usage;
      if (typeof est.quota === 'number') browserQuotaBytes = est.quota;
    }
  } catch {
    // ignore
  }

  return {
    vaultFileCount: vaultFiles.length,
    vaultBytes,
    legacyResourceCount,
    snapshotCount,
    browserUsageBytes,
    browserQuotaBytes,
  };
}

export async function getIDBDiagnostics(): Promise<{
  available: boolean;
  snapshotCount: number;
  resourceCount: number;
}> {
  if (typeof indexedDB === 'undefined') {
    return { available: false, snapshotCount: 0, resourceCount: 0 };
  }
  try {
    const db = await openVaultDB();
    const snapshotCount = await new Promise<number>((resolve) => {
      const req = db.transaction(STORE_SNAPSHOTS, 'readonly').objectStore(STORE_SNAPSHOTS).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
    const resourceCount = await new Promise<number>((resolve) => {
      const req = db.transaction(STORE_RESOURCES, 'readonly').objectStore(STORE_RESOURCES).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
    db.close();
    return { available: true, snapshotCount, resourceCount };
  } catch {
    return { available: false, snapshotCount: 0, resourceCount: 0 };
  }
}
