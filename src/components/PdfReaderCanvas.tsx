import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { TextLayer } from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileUp,
  Loader2,
  Maximize2,
  Minimize2,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Language } from '../types';
import { getPdfProgress, savePdfProgress } from '../utils/idb';

let workerConfigured = false;
function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    workerConfigured = true;
  }
}

export type PdfSourceDescriptor =
  | { type: 'blob'; blob: Blob }
  | { type: 'url'; url: string };

interface PdfReaderCanvasProps {
  source: PdfSourceDescriptor;
  progressKey: string;
  title: string;
  language: Language;
  initialBookPageCount?: number;
  onPageCountDetected?: (pages: number) => void;
  onOpenLocalPicker?: () => void;
  onFallbackOpenNewTab?: () => void;
  onSwitchToExternalViewer?: () => void;
}

interface SearchMatchItem {
  page: number;
  snippet: string;
}

interface PageSurfaceProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  renderScale: number;
  shouldRender: boolean;
  defaultSize: { width: number; height: number };
  searchTerm: string;
  onVisiblePage: (pageNum: number) => void;
}

const PageSurface: React.FC<PageSurfaceProps> = ({
  pdfDoc,
  pageNumber,
  renderScale,
  shouldRender,
  defaultSize,
  searchTerm,
  onVisiblePage,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [renderedSize, setRenderedSize] = useState<{ width: number; height: number } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  // Register IntersectionObserver so active page tracking stays accurate while scrolling
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
            onVisiblePage(pageNumber);
          }
        });
      },
      { threshold: [0.4, 0.7] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [pageNumber, onVisiblePage]);

  // Lazy sliding-window page renderer + strict canvas & TextLayer disposal when leaving window
  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: TextLayer | null = null;

    const cleanupDom = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        canvas.width = 0;
        canvas.height = 0;
      }
      if (textLayerRef.current) {
        textLayerRef.current.innerHTML = '';
      }
    };

    if (!shouldRender) {
      cleanupDom();
      setRendering(false);
      setRenderError(null);
      return;
    }

    const runRender = async () => {
      setRendering(true);
      setRenderError(null);
      try {
        const page: PDFPageProxy = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale: renderScale });
        setRenderedSize({
          width: Math.round(viewport.width),
          height: Math.round(viewport.height),
        });

        const canvas = canvasRef.current;
        const textDiv = textLayerRef.current;
        if (!canvas || cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        // pdfjs-dist v6: pass `canvas` (do not also pass conflicting `canvasContext`)
        renderTask = page.render({
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
        if (cancelled) return;

        // Isolate TextLayer rendering so font/text-layer issues never hide the rendered page
        if (textDiv) {
          try {
            textDiv.innerHTML = '';
            textDiv.style.width = `${Math.floor(viewport.width)}px`;
            textDiv.style.height = `${Math.floor(viewport.height)}px`;
            textDiv.style.setProperty('--scale-factor', String(viewport.scale));
            textDiv.style.setProperty('--total-scale-factor', String(viewport.scale));
            const textContent = await page.getTextContent();
            if (cancelled) return;
            textLayerInstance = new TextLayer({
              textContentSource: textContent,
              container: textDiv,
              viewport,
            });
            await textLayerInstance.render();
            if (cancelled) return;

            const q = searchTerm.trim().toLowerCase();
            if (q.length >= 2) {
              const spans = textDiv.querySelectorAll('span');
              spans.forEach((span) => {
                if ((span.textContent || '').toLowerCase().includes(q)) {
                  span.classList.add('zihnora-pdf-match');
                }
              });
            }
          } catch {
            // Keep canvas image visible even if selectable TextLayer fails for a scanned/complex page
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || '');
        const isCancelled =
          cancelled ||
          /Rendering cancelled|RenderingCancelledException|Transport destroyed/i.test(msg);
        if (!isCancelled) {
          console.warn(`PDF page ${pageNumber} render failed:`, err);
          setRenderError(msg.slice(0, 120) || 'Page render failed');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void runRender();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // ignore
      }
      cleanupDom();
    };
  }, [pdfDoc, pageNumber, renderScale, shouldRender, searchTerm, retryTick]);

  const displayW = renderedSize?.width || Math.round(defaultSize.width * renderScale);
  const displayH = renderedSize?.height || Math.round(defaultSize.height * renderScale);

  return (
    <div
      ref={hostRef}
      data-pdf-page={pageNumber}
      className="relative mx-auto my-3 rounded-lg shadow-xl overflow-hidden bg-white border border-slate-700/40 select-text"
      style={{
        width: `${Math.max(240, displayW)}px`,
        height: `${Math.max(320, displayH)}px`,
      }}
    >
      <canvas ref={canvasRef} className="block" />
      <div ref={textLayerRef} className="zihnora-pdf-textlayer" />

      {!shouldRender && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/85 text-slate-400 text-xs font-mono-num">
          Page {pageNumber}
        </div>
      )}

      {shouldRender && rendering && (
        <div className="absolute top-2 right-2 px-2 py-1 rounded-md bg-slate-950/80 text-cyan-300 text-[10px] font-bold flex items-center gap-1 pointer-events-none">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>{pageNumber}</span>
        </div>
      )}

      {shouldRender && !rendering && renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/95 text-slate-200 p-4 text-center z-10">
          <AlertCircle className="w-6 h-6 text-amber-400" />
          <div className="text-xs font-bold">Page {pageNumber} failed to render</div>
          <div className="text-[11px] text-slate-400 max-w-[240px]">{renderError}</div>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};

export const PdfReaderCanvas: React.FC<PdfReaderCanvasProps> = ({
  source,
  progressKey,
  title,
  language,
  initialBookPageCount,
  onPageCountDetected,
  onOpenLocalPicker,
  onFallbackOpenNewTab,
  onSwitchToExternalViewer,
}) => {
  const isBn = language === 'bn';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const pageUpdateTimerRef = useRef<number | null>(null);
  const onPageCountDetectedRef = useRef(onPageCountDetected);
  onPageCountDetectedRef.current = onPageCountDetected;
  const [progressLoadedKey, setProgressLoadedKey] = useState<string | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(initialBookPageCount || 0);
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });
  const [loadingPct, setLoadingPct] = useState<number>(0);
  const [loadingLabel, setLoadingLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<'custom' | 'fit-width' | 'fit-page'>('fit-width');
  const [containerDims, setContainerDims] = useState<{ width: number; height: number }>({
    width: 780,
    height: 540,
  });

  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [portalFullscreen, setPortalFullscreen] = useState(false);

  // Search State
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchProgress, setSearchProgress] = useState(0);
  const [matches, setMatches] = useState<SearchMatchItem[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const searchAbortRef = useRef<boolean>(false);

  // Restore saved reading progress & bookmarks before/as document loads
  useEffect(() => {
    let active = true;
    setProgressLoadedKey(null);
    void getPdfProgress(progressKey)
      .then((saved) => {
        if (!active || !saved) return;
        if (saved.currentPage >= 1) {
          setCurrentPage(saved.currentPage);
          setPageInput(String(saved.currentPage));
        }
        if (saved.zoomScale >= 0.4 && saved.zoomScale <= 3.0) {
          setZoomScale(saved.zoomScale);
        }
        if (saved.fitMode) {
          setFitMode(saved.fitMode);
        }
        if (Array.isArray(saved.bookmarks)) {
          setBookmarks(saved.bookmarks);
        }
      })
      .finally(() => {
        if (active) setProgressLoadedKey(progressKey);
      });
    return () => {
      active = false;
    };
  }, [progressKey]);

  // Observe reader container dimensions for Fit Width / Fit Page responsive scaling
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateDims = () => {
      setContainerDims({
        width: Math.max(280, el.clientWidth - 28),
        height: Math.max(300, el.clientHeight - 28),
      });
    };
    updateDims();
    const ro = new ResizeObserver(updateDims);
    ro.observe(el);
    return () => ro.disconnect();
  }, [portalFullscreen, isFullscreen]);

  // Track native Fullscreen API changes
  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Load PDF document via pdfjs-dist worker (supports 352+ pages cleanly without page limit)
  useEffect(() => {
    ensurePdfWorker();
    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;

    setPdfDoc(null);
    setErrorMsg(null);
    setLoadingPct(5);
    setLoadingLabel(isBn ? 'PDF ডকুমেন্ট প্রস্তুত হচ্ছে...' : 'Preparing PDF document...');

    const loadDoc = async () => {
      try {
        const commonOpts = {
          disableAutoFetch: true,
          disableStream: false,
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
        };
        let taskParams: Parameters<typeof pdfjsLib.getDocument>[0];
        if (source.type === 'blob') {
          const buf = await source.blob.arrayBuffer();
          if (cancelled) return;
          taskParams = {
            ...commonOpts,
            data: new Uint8Array(buf),
          };
        } else {
          taskParams = {
            ...commonOpts,
            url: source.url,
          };
        }

        loadingTask = pdfjsLib.getDocument(taskParams);
        loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
          if (cancelled) return;
          if (total > 0) {
            const pct = Math.min(99, Math.max(8, Math.round((loaded / total) * 100)));
            setLoadingPct(pct);
            const mbLoaded = (loaded / (1024 * 1024)).toFixed(1);
            const mbTotal = (total / (1024 * 1024)).toFixed(1);
            setLoadingLabel(`${mbLoaded} / ${mbTotal} MB (${pct}%)`);
          } else if (loaded > 0) {
            const mbLoaded = (loaded / (1024 * 1024)).toFixed(1);
            setLoadingLabel(`${mbLoaded} MB loaded...`);
          }
        };

        const doc = await loadingTask.promise;
        if (cancelled) {
          void (doc as unknown as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }

        pdfDocRef.current = doc;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        onPageCountDetectedRef.current?.(doc.numPages);

        // Read base viewport of page 1 for crisp proportional placeholders across all 352+ pages
        const firstPage = await doc.getPage(1);
        if (!cancelled) {
          const vp = firstPage.getViewport({ scale: 1.0 });
          setBasePageSize({ width: vp.width, height: vp.height });
        }

        setLoadingPct(100);
        setLoadingLabel('');
      } catch (err) {
        if (cancelled) return;
        const raw = err instanceof Error ? err.message : String(err || '');
        if (/password/i.test(raw)) {
          setErrorMsg(
            isBn
              ? 'এই PDF ফাইলটি পাসওয়ার্ড দিয়ে লক করা। অনুগ্রহ করে আনলক করা PDF ব্যবহার করুন।'
              : 'This PDF is password-protected.'
          );
        } else if (/InvalidPDFException|MissingPDFException/i.test(raw)) {
          setErrorMsg(
            isBn
              ? 'লিংক বা ফাইলটি সঠিক PDF নয় (হয়তো ওয়েবসাইটটি ডিরেক্ট অ্যাক্সেস ব্লক করেছে)। ডিভাইস থেকে ফাইল দিন অথবা নতুন ট্যাবে খুলুন।'
              : 'Invalid or blocked PDF stream. Try loading the file from your device or opening in a new tab.'
          );
        } else {
          setErrorMsg(
            isBn
              ? `PDF লোড করতে সমস্যা হয়েছে: ${raw.slice(0, 140)}`
              : `Could not load PDF: ${raw.slice(0, 140)}`
          );
        }
      }
    };

    void loadDoc();

    return () => {
      cancelled = true;
      searchAbortRef.current = true;
      try {
        void loadingTask?.destroy();
      } catch {
        // ignore
      }
      if (pdfDocRef.current) {
        const curDoc = pdfDocRef.current as unknown as {
          cleanup?: () => Promise<void> | void;
          destroy?: () => Promise<void>;
        };
        try {
          void curDoc.cleanup?.();
          void curDoc.destroy?.();
        } catch {
          // ignore
        }
        pdfDocRef.current = null;
      }
    };
  }, [source, isBn]);

  // Persist reading progress cleanly (debounced 350ms)
  useEffect(() => {
    if (!totalPages) return;
    if (pageUpdateTimerRef.current) window.clearTimeout(pageUpdateTimerRef.current);
    pageUpdateTimerRef.current = window.setTimeout(() => {
      void savePdfProgress({
        key: progressKey,
        currentPage,
        totalPages,
        zoomScale,
        fitMode,
        bookmarks,
        updatedAt: Date.now(),
      });
    }, 350);
    return () => {
      if (pageUpdateTimerRef.current) window.clearTimeout(pageUpdateTimerRef.current);
    };
  }, [progressKey, currentPage, totalPages, zoomScale, fitMode, bookmarks]);

  const effectiveScale = useMemo(() => {
    if (fitMode === 'fit-width') {
      return Math.min(2.6, Math.max(0.45, containerDims.width / Math.max(1, basePageSize.width)));
    }
    if (fitMode === 'fit-page') {
      const byW = containerDims.width / Math.max(1, basePageSize.width);
      const byH = containerDims.height / Math.max(1, basePageSize.height);
      return Math.min(2.6, Math.max(0.4, Math.min(byW, byH)));
    }
    return zoomScale;
  }, [fitMode, zoomScale, containerDims, basePageSize]);

  const scrollToPage = useCallback(
    (target: number) => {
      const clamped = Math.max(1, Math.min(totalPages || 1, Math.round(target)));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      window.requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const pageEl = container.querySelector<HTMLElement>(`[data-pdf-page="${clamped}"]`);
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      });
    },
    [totalPages]
  );

  // Scroll to restored page once BOTH pdfDoc and saved reading progress are ready
  const restoredScrollRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      pdfDoc &&
      totalPages > 0 &&
      progressLoadedKey === progressKey &&
      restoredScrollRef.current !== progressKey
    ) {
      restoredScrollRef.current = progressKey;
      if (currentPage > 1) {
        scrollToPage(currentPage);
      }
    }
  }, [pdfDoc, totalPages, progressLoadedKey, progressKey, currentPage, scrollToPage]);

  const handleVisiblePage = useCallback((pageNum: number) => {
    setCurrentPage(pageNum);
    setPageInput(String(pageNum));
  }, []);

  const toggleBookmark = () => {
    setBookmarks((prev) =>
      prev.includes(currentPage)
        ? prev.filter((p) => p !== currentPage)
        : [...prev, currentPage].sort((a, b) => a - b)
    );
  };

  const toggleFullscreen = async () => {
    if (portalFullscreen) {
      setPortalFullscreen(false);
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    try {
      if (rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
        return;
      }
    } catch {
      // Fallback to crisp fixed portal fullscreen when embedded iframe denies Fullscreen API
    }
    setPortalFullscreen(true);
  };

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const doc = pdfDocRef.current;
    const q = searchQuery.trim().toLowerCase();
    if (!doc || q.length < 2) {
      setMatches([]);
      return;
    }
    searchAbortRef.current = true;
    await new Promise((r) => setTimeout(r, 20));
    searchAbortRef.current = false;

    setSearching(true);
    setSearchProgress(0);
    setMatches([]);
    const found: SearchMatchItem[] = [];

    for (let p = 1; p <= doc.numPages; p += 1) {
      if (searchAbortRef.current) break;
      try {
        const page = await doc.getPage(p);
        const textContent = await page.getTextContent();
        const combined = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ');
        const idx = combined.toLowerCase().indexOf(q);
        if (idx >= 0) {
          const start = Math.max(0, idx - 26);
          const end = Math.min(combined.length, idx + q.length + 34);
          found.push({ page: p, snippet: combined.slice(start, end).trim() });
        }
      } catch {
        // ignore single page extraction failure
      }
      if (p % 10 === 0 || p === doc.numPages) {
        setSearchProgress(Math.round((p / doc.numPages) * 100));
        setMatches([...found]);
      }
    }

    setSearching(false);
    setMatches(found);
    if (found.length > 0) {
      setActiveMatchIdx(0);
      scrollToPage(found[0].page);
    }
  };

  const jumpMatch = (dir: 1 | -1) => {
    if (matches.length === 0) return;
    const nextIdx = (activeMatchIdx + dir + matches.length) % matches.length;
    setActiveMatchIdx(nextIdx);
    scrollToPage(matches[nextIdx].page);
  };

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, i) => i + 1),
    [totalPages]
  );

  const isBookmarked = bookmarks.includes(currentPage);

  const readerNode = (
    <div
      ref={rootRef}
      className={
        portalFullscreen
          ? 'fixed inset-0 z-[320] flex flex-col bg-slate-950 text-white'
          : 'rounded-2xl overflow-hidden border flex flex-col bg-slate-950 text-white'
      }
      style={
        portalFullscreen
          ? undefined
          : {
              borderColor: 'var(--fm-line)',
              height: isFullscreen ? '100vh' : '64vh',
              minHeight: '440px',
            }
      }
    >
      {/* Top Reader Controls Toolbar */}
      <div
        className="px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        style={{ background: 'rgba(15, 23, 42, 0.96)', borderColor: 'rgba(148, 163, 184, 0.18)' }}
      >
        {/* Navigation: Prev / Input / Next */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!pdfDoc || currentPage <= 1}
            onClick={() => scrollToPage(currentPage - 1)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
            title={isBn ? 'আগের পৃষ্ঠা' : 'Previous Page'}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseInt(pageInput, 10);
              if (Number.isFinite(parsed)) scrollToPage(parsed);
            }}
            className="flex items-center gap-1"
          >
            <input
              type="number"
              min={1}
              max={Math.max(1, totalPages)}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(pageInput, 10);
                if (Number.isFinite(parsed) && parsed !== currentPage) scrollToPage(parsed);
              }}
              className="w-12 px-1.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-center font-mono-num text-xs text-white"
              aria-label="Go to page"
            />
            <span className="font-mono-num text-[11px] text-slate-400">
              / {totalPages || '—'}
            </span>
          </form>

          <button
            type="button"
            disabled={!pdfDoc || currentPage >= totalPages}
            onClick={() => scrollToPage(currentPage + 1)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
            title={isBn ? 'পরের পৃষ্ঠা' : 'Next Page'}
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom & Fit Modes */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoomScale(Math.max(0.45, Math.round((effectiveScale - 0.15) * 100) / 100));
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            title={isBn ? 'জুম আউট' : 'Zoom Out'}
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-num text-[11px] w-11 text-center text-slate-200">
            {Math.round(effectiveScale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoomScale(Math.min(2.6, Math.round((effectiveScale + 0.15) * 100) / 100));
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            title={isBn ? 'জুম ইন' : 'Zoom In'}
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setFitMode('fit-width')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              fitMode === 'fit-width' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            {isBn ? 'প্রস্থ' : 'Fit Width'}
          </button>
          <button
            type="button"
            onClick={() => setFitMode('fit-page')}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              fitMode === 'fit-page' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            {isBn ? 'পূর্ণ পৃষ্ঠা' : 'Fit Page'}
          </button>
        </div>

        {/* Bookmark, Search & Fullscreen */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!pdfDoc}
            onClick={toggleBookmark}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
              isBookmarked ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
            title={isBn ? 'এই পৃষ্ঠা বুকমার্ক করুন' : 'Bookmark current page'}
          >
            {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{bookmarks.length > 0 ? bookmarks.length : ''}</span>
          </button>

          <button
            type="button"
            disabled={!pdfDoc}
            onClick={() => setSearchOpen((v) => !v)}
            className={`p-1.5 rounded-lg cursor-pointer ${
              searchOpen ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
            title={isBn ? 'PDF-এর ভেতর খুঁজুন' : 'Search inside PDF'}
            aria-label="Search PDF"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            title={isBn ? 'ফুলস্ক্রিন মোড' : 'Fullscreen mode'}
            aria-label="Toggle fullscreen"
          >
            {portalFullscreen || isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* In-PDF Search Drawer */}
      {searchOpen && (
        <div className="px-3 py-2 border-b bg-slate-900/95 border-white/10 flex flex-wrap items-center gap-2 text-xs shrink-0">
          <form onSubmit={runSearch} className="flex items-center gap-1.5 flex-1 min-w-[200px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'বইয়ের ভেতর শব্দ বা অধ্যায় লিখুন...' : 'Search words across all pages...'}
              className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              disabled={searching || searchQuery.trim().length < 2}
              className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
            >
              {searching ? `${searchProgress}%` : isBn ? 'খুঁজুন' : 'Find'}
            </button>
            {searching && (
              <button
                type="button"
                onClick={() => {
                  searchAbortRef.current = true;
                  setSearching(false);
                }}
                className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
              >
                {isBn ? 'থামান' : 'Stop'}
              </button>
            )}
          </form>

          {matches.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-[11px] text-amber-300">
                {activeMatchIdx + 1}/{matches.length} (p.{matches[activeMatchIdx]?.page})
              </span>
              <button
                type="button"
                onClick={() => jumpMatch(-1)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => jumpMatch(1)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              searchAbortRef.current = true;
              setSearchOpen(false);
              setSearchQuery('');
              setMatches([]);
            }}
            className="p-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Saved Page Bookmarks Strip */}
      {bookmarks.length > 0 && (
        <div className="px-3 py-1.5 border-b bg-slate-900/80 border-white/10 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
          <span className="text-amber-300 font-bold shrink-0">
            {isBn ? 'বুকমার্ক:' : 'Bookmarks:'}
          </span>
          {bookmarks.map((bm) => (
            <button
              key={bm}
              type="button"
              onClick={() => scrollToPage(bm)}
              className={`px-2 py-0.5 rounded-full font-mono-num cursor-pointer transition-colors ${
                bm === currentPage
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              p.{bm}
            </button>
          ))}
        </div>
      )}

      {/* Scrollable Page Canvas Stage (Lazy Windowed Rendering) */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-auto p-3 sm:p-4 bg-slate-900 relative"
      >
        {!pdfDoc && !errorMsg && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center gap-3 text-center px-4">
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            <div className="text-xs font-bold text-white">{title}</div>
            <div className="w-56 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-200"
                style={{ width: `${Math.max(8, loadingPct)}%` }}
              />
            </div>
            <div className="text-[11px] font-mono-num text-cyan-300">
              {loadingLabel || (isBn ? 'লোড হচ্ছে...' : 'Loading PDF...')}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center gap-3 text-center px-6">
            <AlertCircle className="w-9 h-9 text-amber-400" />
            <p className="text-xs sm:text-sm font-bold text-white max-w-md">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {onOpenLocalPicker && (
                <button
                  type="button"
                  onClick={onOpenLocalPicker}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ডিভাইস থেকে PDF খুলুন' : 'Load Local PDF'}</span>
                </button>
              )}
              {onSwitchToExternalViewer && (
                <button
                  type="button"
                  onClick={onSwitchToExternalViewer}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                >
                  {isBn ? 'Google / Drive ভিউয়ার ব্যবহার করুন' : 'Use Drive / Google Viewer'}
                </button>
              )}
              {onFallbackOpenNewTab && (
                <button
                  type="button"
                  onClick={onFallbackOpenNewTab}
                  className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isBn ? 'নতুন ট্যাবে খুলুন ↗' : 'Open New Tab ↗'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {pdfDoc &&
          pageNumbers.map((pageNum) => (
            <PageSurface
              key={`${progressKey}-${pageNum}`}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              renderScale={effectiveScale}
              shouldRender={Math.abs(pageNum - currentPage) <= 2}
              defaultSize={basePageSize}
              searchTerm={searchQuery}
              onVisiblePage={handleVisiblePage}
            />
          ))}
      </div>
    </div>
  );

  if (portalFullscreen && typeof document !== 'undefined') {
    return createPortal(readerNode, document.body);
  }
  return readerNode;
};
