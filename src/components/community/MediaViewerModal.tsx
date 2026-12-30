import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { SocialMediaAttachment } from '../../types';
import { useResolvedMediaUrl } from '../../socialMedia';

interface MediaViewerModalProps {
  items: SocialMediaAttachment[];
  initialIndex?: number;
  title?: string;
  onClose: () => void;
}

export const MediaViewerModal: React.FC<MediaViewerModalProps> = ({
  items,
  initialIndex = 0,
  title,
  onClose,
}) => {
  const [index, setIndex] = useState(Math.max(0, Math.min(items.length - 1, initialIndex)));
  const [zoom, setZoom] = useState<number>(1);
  const current = items[index];
  const resolvedUrl = useResolvedMediaUrl(current?.url);
  const resolvedThumb = useResolvedMediaUrl(current?.thumbUrl);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        setZoom(1);
        setIndex((prev) => (prev + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        setZoom(1);
        setIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [items.length, onClose]);

  if (!current) return null;

  const modal = (
    <div
      className="fixed inset-0 w-screen h-[100dvh] z-[220] bg-black/95 backdrop-blur-sm flex flex-col"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Full screen media viewer"
    >
      {/* Top Toolbar */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b border-white/10 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{title || current.name || 'Media Viewer'}</div>
          {items.length > 1 && (
            <div className="text-xs text-white/60 tabular-nums">
              {index + 1} / {items.length}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {current.kind === 'image' && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Zoom Out"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums px-1.5 text-white/80">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Zoom In"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  title="Reset Zoom"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
            aria-label="Close media viewer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-auto p-4"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setIndex((prev) => (prev - 1 + items.length) % items.length);
            }}
            className="absolute left-3 sm:left-5 z-10 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            aria-label="Previous media"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {!resolvedUrl ? (
          <div className="text-xs text-white/70">Loading media...</div>
        ) : current.kind === 'image' ? (
          <img
            src={resolvedUrl}
            alt={current.name || 'Full view'}
            className="max-h-[82vh] max-w-full object-contain rounded-lg transition-transform duration-200 select-none"
            style={{ transform: `scale(${zoom})`, cursor: zoom > 1 ? 'zoom-out' : 'zoom-in' }}
            onClick={() => setZoom((z) => (z === 1 ? 1.75 : 1))}
          />
        ) : (
          <video
            src={resolvedUrl}
            poster={resolvedThumb || undefined}
            controls
            autoPlay
            playsInline
            className="max-h-[82vh] max-w-full rounded-lg bg-black shadow-2xl"
          />
        )}

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setIndex((prev) => (prev + 1) % items.length);
            }}
            className="absolute right-3 sm:right-5 z-10 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            aria-label="Next media"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
