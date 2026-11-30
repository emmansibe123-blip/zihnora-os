import React, { useState } from 'react';
import { Download, ExternalLink, FileCode2, Smartphone, WifiOff, X } from 'lucide-react';
import type { Language } from '../types';
import { usePWAInstall } from '../utils/usePWAInstall';
import { downloadZihnoraOfflineHtml } from '../utils/offlineDownload';

interface PWAInstallButtonProps {
  language: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);
  const isBn = language === 'bn';

  const handleClick = async () => {
    setDownloadMsg(null);
    setGuideOpen(true);
  };

  const handleDownloadOfflineHtml = async () => {
    if (downloadingHtml) return;
    setDownloadingHtml(true);
    setDownloadMsg(null);
    const res = await downloadZihnoraOfflineHtml();
    setDownloadingHtml(false);
    if (res.ok) {
      setDownloadMsg(
        isBn
          ? 'ZIHNORA-Offline-App.html ডাউনলোড শুরু হয়েছে!'
          : 'ZIHNORA-Offline-App.html download started!'
      );
    } else {
      setDownloadMsg(
        isBn
          ? 'অফলাইন ফাইল তৈরি করা যায়নি — প্রোডাকশন বিল্ড ব্যবহার করুন।'
          : res.error || 'Could not package offline HTML.'
      );
    }
  };

  const handleTriggerPWA = async () => {
    if (isInstallable) {
      await install();
    }
  };

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'fm-btn-primary px-2.5 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap'
            : 'fm-btn-primary w-full px-3 py-2 text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap'
        }
        title={isBn ? 'অ্যাপ ডাউনলোড / সেভ করুন' : 'Download / Save ZIHNORA App'}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {compact
            ? isBn ? 'ডাউনলোড' : 'Save App'
            : isBn ? 'অ্যাপ সেভ / ইনস্টল' : 'Save / Install App'}
        </span>
      </button>

      {guideOpen && (
        <div
          className="no-print fixed inset-0 z-[160] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="fm-card w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                >
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold">
                    {isBn ? 'ZIHNORA সেভ ও ইনস্টল করুন' : 'Save or Install ZIHNORA'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'একটি অফলাইন .html ফাইল হিসেবে ডাউনলোড বা অ্যাপ ইনস্টল করুন'
                      : 'Download as 1 portable .html file or install as an app'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Direct Single Offline HTML Download */}
            <div
              className="p-4 rounded-xl border space-y-2.5"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-accent)' }}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                <FileCode2 className="w-4 h-4" />
                <span>
                  {isBn
                    ? 'সবচেয়ে সহজ: অফলাইন সিঙ্গেল ফাইল (.html)'
                    : 'Easiest: Portable Offline App (.html)'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'আগের Focusmate ফাইলের মতোই পুরো ZIHNORA অ্যাপটি মাত্র ১টি HTML ফাইল হিসেবে সেভ হবে। যেকোনো ফোন বা পিসিতে ইন্টারনেট ছাড়াই ওপেন করতে পারবেন!'
                  : 'Saves the entire ZIHNORA app as a single standalone HTML file—double-click anytime on phone or PC, 100% offline.'}
              </p>
              <button
                type="button"
                onClick={handleDownloadOfflineHtml}
                disabled={downloadingHtml}
                className="fm-btn-primary w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloadingHtml
                    ? isBn ? 'ফাইল প্রস্তুত হচ্ছে...' : 'Preparing file...'
                    : isBn
                      ? 'ZIHNORA-Offline-App.html ডাউনলোড করুন'
                      : 'Download ZIHNORA-Offline-App.html'}
                </span>
              </button>
              <a
                href="/zihnora-offline.html"
                download="ZIHNORA-Offline-App.html"
                className="block text-center text-[11px] font-semibold hover:underline pt-0.5"
                style={{ color: 'var(--fm-cyan)' }}
              >
                {isBn
                  ? 'সরাসরি ডাউনলোড না হলে এখানে রাইট-ক্লিক → Save Link As দিন'
                  : 'Alternative: Direct file link (or Right-click → Save Link As)'}
              </a>
              {downloadMsg && (
                <p className="text-[11px] font-semibold" style={{ color: 'var(--fm-green)' }}>
                  {downloadMsg}
                </p>
              )}
            </div>

            {/* Option 2: PWA Install */}
            {!isInstalled && (
              <div
                className="p-4 rounded-xl border space-y-2.5"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div className="text-xs font-bold">
                  {isBn ? 'অথবা হোম স্ক্রিনে অ্যাপ হিসেবে ইনস্টল (PWA):' : 'Or Install as Home-Screen App (PWA):'}
                </div>

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={handleTriggerPWA}
                    className="fm-btn-secondary w-full py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
                    <span>{isBn ? 'এখনই অ্যাপ ইনস্টল করুন' : 'Install App Now'}</span>
                  </button>
                ) : isIOS ? (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'Safari নিচে Share আইকনে চাপ দিয়ে "Add to Home Screen" সিলেক্ট করুন।'
                      : 'In Safari, tap Share and choose "Add to Home Screen".'}
                  </p>
                ) : (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {inIframe
                      ? isBn
                        ? 'প্রিভিউ বক্সের বাইরে Chrome-এ খুলে মেনু (⋮) → Install App চাপুন।'
                        : 'Open in a direct Chrome tab below, then tap Menu (⋮) → Install App.'
                      : isBn
                        ? 'Chrome/Edge মেনু (⋮) থেকে "Install App / Add to Home Screen" দিন।'
                        : 'Use Chrome/Edge menu (⋮) → "Install app" / "Add to Home screen".'}
                  </p>
                )}

                {inIframe && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fm-btn-secondary w-full py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isBn ? 'Chrome-এ ডাইরেক্ট ট্যাবে খুলুন' : 'Open in Direct Chrome Tab'}</span>
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="fm-btn-secondary w-full py-2 px-3 text-xs font-bold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ language: Language }> = ({ language }) => {
  const { isOnline } = usePWAInstall();
  const [swReload, setSwReload] = useState<(() => void) | null>(null);
  const isBn = language === 'bn';

  React.useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ reload?: () => void }>).detail;
      if (detail?.reload) {
        setSwReload(() => detail.reload!);
      }
    };
    window.addEventListener('zihnora:sw-update', handler);
    return () => window.removeEventListener('zihnora:sw-update', handler);
  }, []);

  if (isOnline && !swReload) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 z-[140] flex flex-col gap-2">
      {swReload && (
        <button
          type="button"
          onClick={() => swReload()}
          className="fm-btn-primary px-3.5 py-2 text-xs font-bold shadow-lg flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>
            {isBn
              ? 'নতুন আপডেট প্রস্তুত — রিলোড করুন'
              : 'Update Ready — Reload App'}
          </span>
        </button>
      )}
      {!isOnline && (
        <div
          className="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-lg"
          style={{
            background: 'var(--fm-surface)',
            borderColor: 'var(--fm-gold)',
            color: 'var(--fm-gold)',
          }}
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>
            {isBn
              ? 'অফলাইন মোড সক্রিয় — লোকাল ডেটা ব্যবহৃত হচ্ছে'
              : 'Offline Mode — Cached app & local storage active'}
          </span>
        </div>
      )}
    </div>
  );
};
