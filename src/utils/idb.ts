import type { FocusmateState } from '../types';

const DB_NAME = 'zihnora_vault_db';
const DB_VERSION = 1;
const STORE_SNAPSHOTS = 'snapshots';
const STORE_RESOURCES = 'resource_files';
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

export async function saveResourceFileToIDB(file: File): Promise<StoredResourceBlob | null> {
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });
    const db = await openVaultDB();
    const entry: StoredResourceBlob = {
      id: `resblob-${Date.now()}`,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataUrl,
      addedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RESOURCES, 'readwrite');
      tx.objectStore(STORE_RESOURCES).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return entry;
  } catch {
    return null;
  }
}

export async function getResourceFileFromIDB(id: string): Promise<StoredResourceBlob | null> {
  try {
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
