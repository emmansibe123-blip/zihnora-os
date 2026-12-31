import React, { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import { ZIHNORA_VERSION, ZIHNORA_VERSION_HIGHLIGHTS } from '../data/version';
import { subscribeAppManifest } from '../firebase';

export interface AppUpdateNotificationPayload {
  version: string;
  notesBn: string;
  notesEn: string;
  updatedAt: number;
  needsReload: boolean;
}

interface AppUpdatePopupProps {
  language: Language;
  localContentVersion?: number;
  onAppUpdateEvent?: (payload: AppUpdateNotificationPayload) => void;
}

interface VersionManifest {
  version?: string;
  notesBn?: string;
  notesEn?: string;
}

const DISMISSED_UPDATE_KEY = 'zihnora_dismissed_update_version';
const INSTALLED_VERSION_KEY = 'zihnora_installed_version';
const LAST_SEEN_MANIFEST_AT_KEY = 'zihnora_last_seen_manifest_at';
const LAST_VERSION_JSON_FETCH_KEY = 'zihnora_last_version_json_fetch';
const UPDATE_SHOW_COUNTS_KEY = 'zihnora_update_shown_counts_v1';
const MAX_UPDATE_POPUP_SHOWS = 2;
const VERSION_JSON_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes throttle on focus/load

function readUpdateShowCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(UPDATE_SHOW_COUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function canAutoShowUpdate(key: string): boolean {
  if (!key) return false;
  const counts = readUpdateShowCounts();
  return (counts[key] || 0) < MAX_UPDATE_POPUP_SHOWS;
}

function recordAutoShowUpdate(key: string) {
  if (!key) return;
  try {
    const counts = readUpdateShowCounts();
    counts[key] = (counts[key] || 0) + 1;
    localStorage.setItem(UPDATE_SHOW_COUNTS_KEY, JSON.stringify(counts));
  } catch {
    // ignore storage errors
  }
}

export const AppUpdatePopup: React.FC<AppUpdatePopupProps> = ({
  language,
  onAppUpdateEvent,
}) => {
  const isBn = language === 'bn';
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [notesBn, setNotesBn] = useState<string>(ZIHNORA_VERSION_HIGHLIGHTS.bn);
  const [notesEn, setNotesEn] = useState<string>(ZIHNORA_VERSION_HIGHLIGHTS.en);
  const [manifestStamp, setManifestStamp] = useState<number>(0);
  const [needsReload, setNeedsReload] = useState<boolean>(false);
  const [swReloadFn, setSwReloadFn] = useState<(() => void) | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updatingNow, setUpdatingNow] = useState(false);

  const shouldShowForVersion = useCallback((incoming: string): boolean => {
    if (!incoming || incoming === ZIHNORA_VERSION) return false;
    try {
      if (localStorage.getItem(DISMISSED_UPDATE_KEY) === incoming) return false;
      const installed = localStorage.getItem(INSTALLED_VERSION_KEY);
      if (installed === incoming) return false;
    } catch {
      // ignore storage access issues
    }
    return canAutoShowUpdate(`ver:${incoming}`);
  }, []);

  const checkVersionJson = useCallback(async () => {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const lastChecked = Number(localStorage.getItem(LAST_VERSION_JSON_FETCH_KEY) || '0') || 0;
      if (Date.now() - lastChecked < VERSION_JSON_COOLDOWN_MS) return;
      localStorage.setItem(LAST_VERSION_JSON_FETCH_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    try {
      const res = await fetch('/version.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = (await res.json()) as VersionManifest;
      const incoming = typeof manifest.version === 'string' ? manifest.version.trim() : '';
      if (incoming === ZIHNORA_VERSION) {
        try {
          localStorage.setItem(INSTALLED_VERSION_KEY, ZIHNORA_VERSION);
        } catch {}
        return;
      }
      if (shouldShowForVersion(incoming)) {
        recordAutoShowUpdate(`ver:${incoming}`);
        const bn = manifest.notesBn || ZIHNORA_VERSION_HIGHLIGHTS.bn;
        const en = manifest.notesEn || ZIHNORA_VERSION_HIGHLIGHTS.en;
        setRemoteVersion(incoming);
        setNotesBn(bn);
        setNotesEn(en);
        setNeedsReload(true);
        setUpdateAvailable(true);
        setDismissed(false);
        onAppUpdateEvent?.({
          version: incoming,
          notesBn: bn,
          notesEn: en,
          updatedAt: Date.now(),
          needsReload: true,
        });
      }
    } catch {
      // Offline or unreachable — skip silently
    }
  }, [onAppUpdateEvent, shouldShowForVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(INSTALLED_VERSION_KEY, ZIHNORA_VERSION);
    } catch {}

    const swHandler = (event: Event) => {
      const swKey = `sw:${ZIHNORA_VERSION}`;
      try {
        if (localStorage.getItem(DISMISSED_UPDATE_KEY) === swKey) return;
      } catch {}
      if (!canAutoShowUpdate(swKey)) return;
      recordAutoShowUpdate(swKey);
      const detail = (event as CustomEvent<{ reload?: () => void }>).detail;
      if (detail?.reload) {
        setSwReloadFn(() => detail.reload!);
      }
      setRemoteVersion((prev) => prev || ZIHNORA_VERSION);
      setNeedsReload(true);
      setUpdateAvailable(true);
      setDismissed(false);
      onAppUpdateEvent?.({
        version: ZIHNORA_VERSION,
        notesBn: ZIHNORA_VERSION_HIGHLIGHTS.bn,
        notesEn: ZIHNORA_VERSION_HIGHLIGHTS.en,
        updatedAt: Date.now(),
        needsReload: true,
      });
    };

    const whatsNewHandler = () => {
      setRemoteVersion((prev) => prev || ZIHNORA_VERSION);
      setUpdateAvailable(true);
      setDismissed(false);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkVersionJson();
      }
    };

    window.addEventListener('zihnora:sw-update', swHandler);
    window.addEventListener('zihnora:open-whats-new', whatsNewHandler);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    void checkVersionJson();

    const unsubManifest = subscribeAppManifest((manifest) => {
      const incoming = typeof manifest.version === 'string' ? manifest.version.trim() : '';
      const updatedAt = Number(manifest.updatedAt) || 0;
      let lastSeenAt = 0;
      try {
        lastSeenAt = Number(localStorage.getItem(LAST_SEEN_MANIFEST_AT_KEY) || '0') || 0;
      } catch {
        lastSeenAt = 0;
      }

      const versionChanged = Boolean(incoming && shouldShowForVersion(incoming));
      const broadcastKey = `bc:${updatedAt}`;
      const liveBroadcastUpdated =
        updatedAt > 0 && updatedAt > lastSeenAt + 1500 && canAutoShowUpdate(broadcastKey);

      if (versionChanged || liveBroadcastUpdated) {
        if (versionChanged && incoming) recordAutoShowUpdate(`ver:${incoming}`);
        else if (liveBroadcastUpdated) recordAutoShowUpdate(broadcastKey);
        const bn = manifest.notesBn || ZIHNORA_VERSION_HIGHLIGHTS.bn;
        const en = manifest.notesEn || ZIHNORA_VERSION_HIGHLIGHTS.en;
        setRemoteVersion(incoming || ZIHNORA_VERSION);
        setNotesBn(bn);
        setNotesEn(en);
        setManifestStamp(updatedAt || Date.now());
        setNeedsReload(versionChanged);
        setUpdateAvailable(true);
        setDismissed(false);
        onAppUpdateEvent?.({
          version: incoming || ZIHNORA_VERSION,
          notesBn: bn,
          notesEn: en,
          updatedAt: updatedAt || Date.now(),
          needsReload: versionChanged,
        });
      }
    });

    return () => {
      window.removeEventListener('zihnora:sw-update', swHandler);
      window.removeEventListener('zihnora:open-whats-new', whatsNewHandler);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      unsubManifest();
    };
  }, [checkVersionJson, onAppUpdateEvent, shouldShowForVersion]);

  const markManifestSeen = () => {
    try {
      if (remoteVersion && remoteVersion !== ZIHNORA_VERSION) {
        localStorage.setItem(DISMISSED_UPDATE_KEY, remoteVersion);
      } else {
        localStorage.setItem(DISMISSED_UPDATE_KEY, `sw:${ZIHNORA_VERSION}`);
      }
      const stamp = Math.max(manifestStamp, Date.now());
      localStorage.setItem(LAST_SEEN_MANIFEST_AT_KEY, String(stamp));
    } catch {}
  };

  const handleDismiss = () => {
    markManifestSeen();
    setDismissed(true);
  };

  const handleApplyUpdate = async () => {
    setUpdatingNow(true);
    markManifestSeen();
    try {
      if (remoteVersion) {
        localStorage.setItem(INSTALLED_VERSION_KEY, remoteVersion);
        localStorage.setItem(DISMISSED_UPDATE_KEY, remoteVersion);
      }
      if (typeof caches !== 'undefined') {
        const cacheKeys = await caches.keys();
        await Promise.all(
          cacheKeys
            .filter((k) => !k.includes('audio') && !k.includes('fonts'))
            .map((k) => caches.delete(k))
        );
      }
      if (swReloadFn) {
        swReloadFn();
        window.setTimeout(() => window.location.reload(), 650);
        return;
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Proceed to reload anyway
    }
    window.location.reload();
  };

  if (!updateAvailable || dismissed) return null;

  const displayNotes = isBn ? notesBn : notesEn;

  return (
    <div
      className="no-print fixed bottom-20 md:bottom-4 right-4 z-[175] w-[calc(100vw-2rem)] max-w-sm fm-card p-4 border shadow-2xl space-y-3"
      style={{
        background: 'var(--fm-surface)',
        borderColor: 'var(--fm-cyan)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
      }}
      role="dialog"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-cyan)' }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {needsReload
                ? isBn ? 'নতুন অ্যাপ আপডেট এসেছে!' : 'New App Update Available!'
                : isBn ? 'অ্যাপের নতুন পরিবর্তন / আপডেট নোট' : 'Latest App Changelog & Updates'}
            </div>
            <div className="text-[11px] font-mono-num" style={{ color: 'var(--fm-gold)' }}>
              {remoteVersion && remoteVersion !== ZIHNORA_VERSION
                ? `v${ZIHNORA_VERSION} → v${remoteVersion}`
                : `ZIHNORA v${remoteVersion || ZIHNORA_VERSION}`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
          style={{ color: 'var(--fm-muted)' }}
          aria-label="Dismiss update popup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fm-muted)' }}>
        {displayNotes ||
          (isBn
            ? 'উন্নত পারফরম্যান্স, বাগ ফিক্স এবং নতুন ফিচার উপভোগ করতে এখনই অ্যাপ আপডেট করুন। আপনার সংরক্ষিত ডেটা সম্পূর্ণ সুরক্ষিত থাকবে।'
            : 'Tap Update Now for the latest features, fixes, and performance upgrades. Your study history & data stay completely intact.')}
      </p>

      <div className="flex items-center gap-2">
        {needsReload ? (
          <button
            type="button"
            onClick={handleApplyUpdate}
            disabled={updatingNow}
            className="fm-btn-primary flex-1 py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${updatingNow ? 'animate-spin' : ''}`} />
            <span>
              {updatingNow
                ? isBn ? 'আপডেট হচ্ছে...' : 'Updating...'
                : isBn ? 'এখনই আপডেট ও রিলোড' : 'Update & Reload'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDismiss}
            className="fm-btn-primary flex-1 py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isBn ? 'বুঝেছি / ঠিক আছে' : 'Got It'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={needsReload ? handleDismiss : handleApplyUpdate}
          className="fm-btn-secondary py-2 px-3 text-xs cursor-pointer whitespace-nowrap"
        >
          {needsReload ? (isBn ? 'পরে' : 'Later') : isBn ? 'রিলোড দিন' : 'Refresh'}
        </button>
      </div>
    </div>
  );
};
