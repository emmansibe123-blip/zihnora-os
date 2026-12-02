import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import { ZIHNORA_VERSION } from '../data/version';
import { subscribeAppManifest } from '../firebase';

interface AppUpdatePopupProps {
  language: Language;
  localContentVersion?: number;
}

interface VersionManifest {
  version?: string;
  notesBn?: string;
  notesEn?: string;
}

const DISMISSED_UPDATE_KEY = 'zihnora_dismissed_update_version';
const INSTALLED_VERSION_KEY = 'zihnora_installed_version';

export const AppUpdatePopup: React.FC<AppUpdatePopupProps> = ({ language }) => {
  const isBn = language === 'bn';
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<string | null>(null);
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
    return true;
  }, []);

  const checkVersionJson = useCallback(async () => {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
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
        setRemoteVersion(incoming);
        setReleaseNotes(isBn ? manifest.notesBn ?? null : manifest.notesEn ?? null);
        setUpdateAvailable(true);
        setDismissed(false);
      }
    } catch {
      // Offline or unreachable — skip silently
    }
  }, [isBn, shouldShowForVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(INSTALLED_VERSION_KEY, ZIHNORA_VERSION);
    } catch {}

    const swHandler = (event: Event) => {
      const detail = (event as CustomEvent<{ reload?: () => void }>).detail;
      if (detail?.reload) {
        setSwReloadFn(() => detail.reload!);
      }
      setUpdateAvailable(true);
      setDismissed(false);
    };

    window.addEventListener('zihnora:sw-update', swHandler);
    void checkVersionJson();

    const unsubManifest = subscribeAppManifest((manifest) => {
      const incoming = typeof manifest.version === 'string' ? manifest.version.trim() : '';
      if (shouldShowForVersion(incoming)) {
        setRemoteVersion(incoming);
        setReleaseNotes(isBn ? manifest.notesBn || null : manifest.notesEn || null);
        setUpdateAvailable(true);
        setDismissed(false);
      }
    });

    const intervalId = window.setInterval(() => {
      void checkVersionJson();
    }, 60 * 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkVersionJson();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('zihnora:sw-update', swHandler);
      unsubManifest();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkVersionJson, isBn, shouldShowForVersion]);

  const handleDismiss = () => {
    if (remoteVersion) {
      try {
        localStorage.setItem(DISMISSED_UPDATE_KEY, remoteVersion);
      } catch {}
    }
    setDismissed(true);
  };

  const handleApplyUpdate = async () => {
    setUpdatingNow(true);
    try {
      if (remoteVersion) {
        localStorage.setItem(INSTALLED_VERSION_KEY, remoteVersion);
        localStorage.setItem(DISMISSED_UPDATE_KEY, remoteVersion);
      }
      if (typeof caches !== 'undefined') {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((k) => caches.delete(k)));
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

  return (
    <div
      className="no-print fixed bottom-4 right-4 z-[175] w-[calc(100vw-2rem)] max-w-sm fm-card p-4 border shadow-2xl space-y-3"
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
              {isBn ? 'নতুন আপডেট এসেছে!' : 'New Update Available!'}
            </div>
            <div className="text-[11px] font-mono-num" style={{ color: 'var(--fm-gold)' }}>
              {remoteVersion ? `v${ZIHNORA_VERSION} → v${remoteVersion}` : `ZIHNORA Latest Build`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 rounded-lg cursor-pointer hover:opacity-80"
          style={{ color: 'var(--fm-muted)' }}
          aria-label="Dismiss update popup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
        {releaseNotes ||
          (isBn
            ? 'উন্নত পারফরম্যান্স, বাগ ফিক্স এবং নতুন ফিচার উপভোগ করতে এখনই অ্যাপ আপডেট করুন। আপনার সংরক্ষিত ডেটা সম্পূর্ণ সুরক্ষিত থাকবে।'
            : 'Tap Update Now for the latest features, fixes, and performance upgrades. Your study history & data stay completely intact.')}
      </p>

      <div className="flex items-center gap-2">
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
              : isBn ? 'এখনই আপডেট করুন' : 'Update Now'}
          </span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="fm-btn-secondary py-2 px-3 text-xs cursor-pointer whitespace-nowrap"
        >
          {isBn ? 'পরে' : 'Later'}
        </button>
      </div>
    </div>
  );
};
