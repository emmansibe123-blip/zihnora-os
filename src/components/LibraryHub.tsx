import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
  ExternalLink,
  File,
  FileImage,
  FileText,
  FileUp,
  FileVideo,
  FolderOpen,
  HardDrive,
  Info,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Language, LibraryBook, LibraryClassGrade } from '../types';
import { getNctbSubjectsForGrade, NCTB_SUBJECTS } from '../data/nctbSubjects';
import {
  deleteLocalVaultFile,
  getLocalVaultBlob,
  getStorageUsageBreakdown,
  listLocalVaultMeta,
  renameLocalVaultFile,
  saveLocalVaultFile,
  updateLocalVaultFilePages,
  type LocalVaultFileMeta,
  type StorageUsageBreakdown,
  type VaultFileCategory,
} from '../utils/idb';
import {
  deleteCloudVaultFile,
  formatBytesCompact,
  isMediaReference,
  listCloudVaultFiles,
  renameCloudVaultFile,
  resolveSocialMediaBlob,
  resolveSocialMediaUrl,
  UploadAbortedError,
  uploadCloudVaultFile,
  type ChunkedUploadCheckpoint,
  type CloudVaultFileMeta,
  type UploadProgressDetail,
} from '../socialMedia';
import { PdfReaderCanvas, type PdfSourceDescriptor } from './PdfReaderCanvas';

interface LibraryHubProps {
  language: Language;
  books: LibraryBook[];
  isAdmin: boolean;
  fbUser?: FirebaseUser | null;
  onRequestSignIn?: () => void;
  onOpenCreatorLibraryUpload?: () => void;
}

const BOOKMARK_KEY = 'zihnora_library_bookmarks_v1';

const CLASS_GRADES: { id: LibraryClassGrade | 'all'; labelBn: string; labelEn: string }[] = [
  { id: 'all', labelBn: 'সকল শ্রেণি', labelEn: 'All Classes' },
  { id: '6', labelBn: '৬ষ্ঠ শ্রেণি', labelEn: 'Class 6' },
  { id: '7', labelBn: '৭ম শ্রেণি', labelEn: 'Class 7' },
  { id: '8', labelBn: '৮ম শ্রেণি', labelEn: 'Class 8' },
  { id: '9', labelBn: '৯ম শ্রেণি', labelEn: 'Class 9' },
  { id: '10', labelBn: '১০ম (SSC)', labelEn: 'Class 10 (SSC)' },
  { id: '11', labelBn: 'একাদশ (HSC)', labelEn: 'Class 11 (HSC)' },
  { id: '12', labelBn: 'দ্বাদশ (HSC)', labelEn: 'Class 12 (HSC)' },
];

type UnifiedVaultItem =
  | {
      origin: 'local';
      id: string;
      name: string;
      category: VaultFileCategory;
      mimeType: string;
      byteSize: number;
      addedAt: number;
      updatedAt: number;
      pageCount?: number;
    }
  | {
      origin: 'cloud';
      id: string;
      name: string;
      category: VaultFileCategory;
      mimeType: string;
      byteSize: number;
      addedAt: number;
      updatedAt: number;
      pageCount?: number;
      storageUrl: string;
      transport: 'storage' | 'firestore';
    };

function normalizeWebUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|blob:|data:|media:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractDriveId(url: string): string | null {
  const norm = normalizeWebUrl(url);
  const match1 = norm.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=|uc\?export=download&id=)([^/?&#]+)/i
  );
  if (match1?.[1]) return match1[1];
  const match2 = norm.match(/docs\.google\.com\/(?:document|presentation|spreadsheets)\/d\/([^/?&#]+)/i);
  if (match2?.[1]) return match2[1];
  const match3 = norm.match(/[?&]id=([^&#]+)/i);
  if (match3?.[1] && norm.includes('drive.google.com')) return match3[1];
  return null;
}

function getEmbeddablePdfUrls(rawUrl: string) {
  const norm = normalizeWebUrl(rawUrl);
  const driveId = extractDriveId(norm);
  const isDrive = Boolean(driveId);
  const drivePreview = driveId ? `https://drive.google.com/file/d/${driveId}/preview` : '';
  const gview = norm ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(norm)}` : '';
  const direct = norm;
  const defaultEngine: 'pdfjs' | 'drive' | 'gview' = isDrive ? 'drive' : 'pdfjs';

  return {
    rawUrl: norm,
    driveId,
    isDrive,
    drivePreview,
    gview,
    direct,
    defaultEngine,
  };
}

function bookMatchesSubject(bookSubject: string, filterSubjectEn: string): boolean {
  const a = bookSubject.trim().toLowerCase();
  const b = filterSubjectEn.trim().toLowerCase();
  if (a === b) return true;
  const meta = NCTB_SUBJECTS.find(
    (s) => s.nameEn.toLowerCase() === b || s.nameBn.toLowerCase() === b
  );
  if (!meta) return a.includes(b) || b.includes(a);
  if (a === meta.nameBn.toLowerCase()) return true;
  return meta.keywords.some((kw) => a.includes(kw.toLowerCase()));
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}

export const LibraryHub: React.FC<LibraryHubProps> = ({
  language,
  books,
  isAdmin,
  fbUser = null,
  onRequestSignIn,
  onOpenCreatorLibraryUpload,
}) => {
  const isBn = language === 'bn';
  const [hubTab, setHubTab] = useState<'bookshelf' | 'vault'>('bookshelf');

  // --- Bookshelf States ---
  const [selectedGrade, setSelectedGrade] = useState<LibraryClassGrade | 'all'>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // --- Active Book PDF Reader States ---
  const [activeBook, setActiveBook] = useState<LibraryBook | null>(null);
  const [readerWarmPaper, setReaderWarmPaper] = useState(true);
  const [viewerEngine, setViewerEngine] = useState<'auto' | 'pdfjs' | 'gview' | 'drive'>('auto');
  const [localBookBlob, setLocalBookBlob] = useState<Blob | null>(null);
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [localFileSizeMb, setLocalFileSizeMb] = useState<number | null>(null);
  const [cloudBookBlob, setCloudBookBlob] = useState<Blob | null>(null);
  const [dataUrlBookBlob, setDataUrlBookBlob] = useState<Blob | null>(null);
  const [proxyPdfBlob, setProxyPdfBlob] = useState<Blob | null>(null);
  const [proxyLoading, setProxyLoading] = useState(false);
  const [proxyFailed, setProxyFailed] = useState(false);
  const [detectedBookPages, setDetectedBookPages] = useState<number | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);

  // --- My File Vault (Local & Cloud) States ---
  const [localVaultItems, setLocalVaultItems] = useState<LocalVaultFileMeta[]>([]);
  const [cloudVaultItems, setCloudVaultItems] = useState<CloudVaultFileMeta[]>([]);
  const [usageStats, setUsageStats] = useState<StorageUsageBreakdown>({
    vaultFileCount: 0,
    vaultBytes: 0,
    legacyResourceCount: 0,
    snapshotCount: 0,
    browserUsageBytes: null,
    browserQuotaBytes: null,
  });
  const [vaultCategory, setVaultCategory] = useState<'all' | VaultFileCategory>('all');
  const [vaultOriginFilter, setVaultOriginFilter] = useState<'all' | 'local' | 'cloud'>('all');
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultLoading, setVaultLoading] = useState(false);

  // Vault Upload Progress, Cancel & Retry States
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadModeLabel, setUploadModeLabel] = useState<'local' | 'cloud' | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadDetail, setUploadDetail] = useState<UploadProgressDetail | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedCloudFile, setFailedCloudFile] = useState<File | null>(null);
  const [failedCloudCheckpoint, setFailedCloudCheckpoint] = useState<ChunkedUploadCheckpoint | undefined>(
    undefined
  );
  const vaultAbortRef = useRef<AbortController | null>(null);
  const vaultLocalInputRef = useRef<HTMLInputElement | null>(null);
  const vaultCloudInputRef = useRef<HTMLInputElement | null>(null);

  // Vault Rename & Preview States
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [previewItem, setPreviewItem] = useState<UnifiedVaultItem | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [previewTextContent, setPreviewTextContent] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const rawBookUrl = activeBook?.fileUrl?.trim() || '';
  const isChunkedCloudPdf = isMediaReference(rawBookUrl);

  const refreshVault = useCallback(async () => {
    setVaultLoading(true);
    try {
      const [localMeta, stats] = await Promise.all([
        listLocalVaultMeta(),
        getStorageUsageBreakdown(),
      ]);
      setLocalVaultItems(localMeta);
      setUsageStats(stats);

      if (fbUser) {
        try {
          const cloudList = await listCloudVaultFiles(fbUser);
          setCloudVaultItems(cloudList);
        } catch (err) {
          console.warn('Cloud vault list failed:', err);
          setCloudVaultItems([]);
        }
      } else {
        setCloudVaultItems([]);
      }
    } finally {
      setVaultLoading(false);
    }
  }, [fbUser]);

  useEffect(() => {
    void refreshVault();
  }, [refreshVault]);

  // Restore saved local PDF Blob & resolve cloud PDF Blob when opening a book
  useEffect(() => {
    setViewerEngine('auto');
    setLocalBookBlob(null);
    setLocalFileName(null);
    setLocalFileSizeMb(null);
    setCloudBookBlob(null);
    setDataUrlBookBlob(null);
    setProxyPdfBlob(null);
    setProxyFailed(false);
    setProxyLoading(false);
    setDetectedBookPages(null);
    if (!activeBook) return;

    // 1. Check saved local device PDF in IndexedDB v2
    const savedId = localStorage.getItem(`zihnora_book_res_${activeBook.id}`);
    if (savedId) {
      void Promise.all([getLocalVaultBlob(savedId), listLocalVaultMeta()]).then(([blob, metas]) => {
        if (!blob) return;
        const meta = metas.find((m) => m.id === savedId);
        setLocalBookBlob(blob);
        setLocalFileName(meta?.name || `${activeBook.title}.pdf`);
        setLocalFileSizeMb(Math.round((blob.size / (1024 * 1024)) * 10) / 10);
      });
    }

    // 2. If inline fileDataUrl present
    if (activeBook.fileDataUrl?.trim()) {
      void dataUrlToBlob(activeBook.fileDataUrl.trim())
        .then((blob) => setDataUrlBookBlob(blob))
        .catch(() => {});
    }

    // 3. If Firestore chunked cloud media reference (`media:...`)
    if (rawBookUrl && isMediaReference(rawBookUrl)) {
      setProxyLoading(true);
      void resolveSocialMediaBlob(rawBookUrl)
        .then((blob) => {
          if (blob) setCloudBookBlob(blob);
          else setProxyFailed(true);
        })
        .catch(() => setProxyFailed(true))
        .finally(() => setProxyLoading(false));
    }
  }, [activeBook, rawBookUrl]);

  const handleLocalPdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeBook) return;

    const sizeMb = Math.round((file.size / (1024 * 1024)) * 10) / 10;
    setLocalFileName(file.name);
    setLocalFileSizeMb(sizeMb);
    setLocalBookBlob(file);

    try {
      const saved = await saveLocalVaultFile(file, { linkedBookId: activeBook.id });
      if (saved) {
        localStorage.setItem(`zihnora_book_res_${activeBook.id}`, saved.id);
        void refreshVault();
      }
    } catch {
      // ignore quota warning, live file Blob still works for current session
    }
  };

  const pdfMeta = useMemo(() => {
    if (!rawBookUrl || isChunkedCloudPdf) return null;
    return getEmbeddablePdfUrls(rawBookUrl);
  }, [rawBookUrl, isChunkedCloudPdf]);

  // Fetch external PDF bytes through SSRF-safe App Proxy when using PDF.js engine
  useEffect(() => {
    if (
      !activeBook ||
      localBookBlob ||
      activeBook.fileDataUrl ||
      isChunkedCloudPdf ||
      !pdfMeta
    ) {
      return;
    }

    const wantsPdfJsProxy =
      viewerEngine === 'pdfjs' ||
      (viewerEngine === 'auto' && pdfMeta.defaultEngine === 'pdfjs');

    if (!wantsPdfJsProxy) return;

    const controller = new AbortController();
    setProxyLoading(true);
    setProxyFailed(false);
    setProxyPdfBlob(null);

    fetch(`/api/proxy/pdf?url=${encodeURIComponent(pdfMeta.rawUrl)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || (!ct.includes('pdf') && !ct.includes('octet-stream'))) {
          throw new Error('Proxy returned non-PDF response');
        }
        const blob = await res.blob();
        if (blob.size < 100) throw new Error('Empty PDF');
        setProxyPdfBlob(new Blob([blob], { type: 'application/pdf' }));
        setProxyLoading(false);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setProxyFailed(true);
        setProxyLoading(false);
      });

    return () => controller.abort();
  }, [activeBook, localBookBlob, isChunkedCloudPdf, pdfMeta, viewerEngine, iframeKey]);

  const activePdfJsSource = useMemo<PdfSourceDescriptor | null>(() => {
    if (localBookBlob) return { type: 'blob', blob: localBookBlob };
    if (dataUrlBookBlob) return { type: 'blob', blob: dataUrlBookBlob };
    if (cloudBookBlob) return { type: 'blob', blob: cloudBookBlob };
    if (proxyPdfBlob && (viewerEngine === 'auto' || viewerEngine === 'pdfjs')) {
      return { type: 'blob', blob: proxyPdfBlob };
    }
    return null;
  }, [localBookBlob, dataUrlBookBlob, cloudBookBlob, proxyPdfBlob, viewerEngine]);

  const vaultPreviewSource = useMemo<PdfSourceDescriptor | null>(() => {
    if (previewBlob) return { type: 'blob', blob: previewBlob };
    if (!previewUrl) return null;
    if (/^blob:/i.test(previewUrl) || /^data:/i.test(previewUrl)) {
      return { type: 'url', url: previewUrl };
    }
    if (/^https?:\/\//i.test(previewUrl)) {
      return { type: 'url', url: `/api/proxy/pdf?url=${encodeURIComponent(previewUrl)}` };
    }
    return null;
  }, [previewBlob, previewUrl]);

  const handleVaultPageCountDetected = useCallback(
    (pages: number) => {
      if (previewItem?.origin === 'local' && pages > 0 && previewItem.pageCount !== pages) {
        void updateLocalVaultFilePages(previewItem.id, pages).then(() => void refreshVault());
      }
    },
    [previewItem, refreshVault]
  );

  const openExternalPdfSafely = useCallback((url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, []);

  const externalFallbackIframeSrc = useMemo(() => {
    if (activePdfJsSource || !pdfMeta) return '';
    if (viewerEngine === 'gview') return pdfMeta.gview;
    if (viewerEngine === 'drive') return pdfMeta.drivePreview || pdfMeta.gview;
    if (viewerEngine === 'auto' && (pdfMeta.isDrive || proxyFailed)) {
      return pdfMeta.isDrive ? pdfMeta.drivePreview : pdfMeta.gview;
    }
    return '';
  }, [activePdfJsSource, pdfMeta, viewerEngine, proxyFailed]);

  const downloadableBookUrl = useMemo(() => {
    if (localBookBlob) return URL.createObjectURL(localBookBlob);
    if (cloudBookBlob) return URL.createObjectURL(cloudBookBlob);
    if (proxyPdfBlob) return URL.createObjectURL(proxyPdfBlob);
    if (activeBook?.fileDataUrl?.trim()) return activeBook.fileDataUrl.trim();
    if (pdfMeta?.rawUrl && /^https?:\/\//i.test(pdfMeta.rawUrl)) return pdfMeta.rawUrl;
    return '';
  }, [localBookBlob, cloudBookBlob, proxyPdfBlob, activeBook?.fileDataUrl, pdfMeta]);

  useEffect(() => {
    return () => {
      if (downloadableBookUrl.startsWith('blob:')) {
        URL.revokeObjectURL(downloadableBookUrl);
      }
    };
  }, [downloadableBookUrl]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  const gradeBooks = useMemo(
    () => (selectedGrade === 'all' ? books : books.filter((b) => b.classGrade === selectedGrade)),
    [books, selectedGrade]
  );

  const subjectChips = useMemo(() => {
    const nctbList = getNctbSubjectsForGrade(selectedGrade);
    const list = nctbList.map((sub) => {
      const count = gradeBooks.filter((b) => bookMatchesSubject(b.subject, sub.nameEn)).length;
      return { value: sub.nameEn, label: isBn ? sub.nameBn : sub.nameEn, count };
    });

    gradeBooks.forEach((b) => {
      const rawSub = b.subject.trim();
      if (!rawSub) return;
      const covered = nctbList.some((sub) => bookMatchesSubject(rawSub, sub.nameEn));
      const alreadyCustom = list.some((c) => c.value.toLowerCase() === rawSub.toLowerCase());
      if (!covered && !alreadyCustom) {
        const count = gradeBooks.filter(
          (item) => item.subject.trim().toLowerCase() === rawSub.toLowerCase()
        ).length;
        list.push({ value: rawSub, label: rawSub, count });
      }
    });

    return list.sort((a, b) => (b.count > 0 ? 1 : 0) - (a.count > 0 ? 1 : 0));
  }, [gradeBooks, selectedGrade, isBn]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (selectedGrade !== 'all' && book.classGrade !== selectedGrade) return false;
      if (selectedSubject !== 'ALL' && !bookMatchesSubject(book.subject, selectedSubject)) return false;
      if (onlyBookmarked && !bookmarks.includes(book.id)) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.subject.toLowerCase().includes(q) ||
        (book.author || '').toLowerCase().includes(q) ||
        (book.summary || '').toLowerCase().includes(q)
      );
    });
  }, [books, selectedGrade, selectedSubject, onlyBookmarked, bookmarks, searchQuery]);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  };

  const categoryLabel = (cat: LibraryBook['category']) => {
    const low = String(cat || '').toLowerCase();
    if (low === 'textbook') return isBn ? 'পাঠ্যবই' : 'Textbook';
    if (low === 'guide' || low === 'board guide') return isBn ? 'গাইড' : 'Guide';
    if (low === 'notes' || low === 'formula book') return isBn ? 'নোটস / সূত্র' : 'Notes / Formula';
    return cat || (isBn ? 'বই' : 'Book');
  };

  const gradeBadge = (g: LibraryClassGrade) => {
    const found = CLASS_GRADES.find((c) => c.id === g);
    return found ? (isBn ? found.labelBn : found.labelEn) : `Class ${g}`;
  };

  // --- File Vault Upload Handlers (Strictly Differentiated Local vs Cloud) ---
  const handleVaultLocalUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setFailedCloudFile(null);
    setUploadBusy(true);
    setUploadModeLabel('local');

    try {
      const list = Array.from(files);
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i];
        setUploadFileName(file.name);
        setUploadDetail({
          pct: Math.round(((i + 0.5) / list.length) * 100),
          loadedBytes: file.size,
          totalBytes: file.size,
          transport: 'firestore',
          phase: 'uploading',
        });
        const meta = await saveLocalVaultFile(file);
        if (!meta) {
          throw new Error(
            isBn
              ? `${file.name} ডিভাইস স্টোরেজে সেভ করা যায়নি (স্টোরেজ পূর্ণ হতে পারে)।`
              : `Could not save ${file.name} to device storage.`
          );
        }
      }
      await refreshVault();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Local upload failed.');
    } finally {
      setUploadBusy(false);
      setUploadModeLabel(null);
      setUploadDetail(null);
    }
  };

  const runVaultCloudUpload = async (
    file: File,
    resumeCheckpoint?: ChunkedUploadCheckpoint
  ) => {
    if (!fbUser) {
      onRequestSignIn?.();
      setUploadError(
        isBn
          ? 'Cloud Storage-এ ফাইল আপলোড করতে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
          : 'Sign in with Google to upload files to Cloud Storage.'
      );
      return;
    }

    const controller = new AbortController();
    vaultAbortRef.current = controller;
    let latestCheckpoint = resumeCheckpoint;

    setUploadError(null);
    setFailedCloudFile(null);
    setUploadBusy(true);
    setUploadModeLabel('cloud');
    setUploadFileName(file.name);
    setUploadDetail({
      pct: 5,
      loadedBytes: 0,
      totalBytes: file.size,
      transport: 'storage',
      phase: 'preparing',
    });

    try {
      await uploadCloudVaultFile(fbUser, file, {
        signal: controller.signal,
        checkpoint: resumeCheckpoint,
        onCheckpoint: (cp) => {
          latestCheckpoint = cp;
        },
        onProgressDetail: (detail) => setUploadDetail(detail),
      });
      setFailedCloudCheckpoint(undefined);
      setFailedCloudFile(null);
      await refreshVault();
    } catch (err) {
      if (err instanceof UploadAbortedError) {
        setUploadError(isBn ? 'আপলোড বাতিল করা হয়েছে।' : 'Upload cancelled.');
        setFailedCloudFile(file);
        setFailedCloudCheckpoint(latestCheckpoint);
      } else {
        setUploadError(err instanceof Error ? err.message : 'Cloud upload failed.');
        setFailedCloudFile(file);
        setFailedCloudCheckpoint(latestCheckpoint);
      }
    } finally {
      vaultAbortRef.current = null;
      setUploadBusy(false);
      setUploadModeLabel(null);
      setUploadDetail(null);
    }
  };

  const handleVaultCloudInput = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await runVaultCloudUpload(files[0]);
  };

  const unifiedVaultItems = useMemo<UnifiedVaultItem[]>(() => {
    const locals: UnifiedVaultItem[] = localVaultItems.map((m) => ({
      origin: 'local',
      id: m.id,
      name: m.name,
      category: m.category,
      mimeType: m.mimeType,
      byteSize: m.byteSize,
      addedAt: m.addedAt,
      updatedAt: m.updatedAt,
      pageCount: m.pageCount,
    }));
    const clouds: UnifiedVaultItem[] = cloudVaultItems.map((c) => ({
      origin: 'cloud',
      id: c.id,
      name: c.name,
      category: c.category,
      mimeType: c.mimeType,
      byteSize: c.byteSize,
      addedAt: c.createdAt,
      updatedAt: c.updatedAt,
      pageCount: c.pageCount,
      storageUrl: c.storageUrl,
      transport: c.transport,
    }));

    const q = vaultSearch.trim().toLowerCase();
    return [...clouds, ...locals]
      .filter((item) => {
        if (vaultOriginFilter !== 'all' && item.origin !== vaultOriginFilter) return false;
        if (vaultCategory !== 'all' && item.category !== vaultCategory) return false;
        if (q && !item.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [localVaultItems, cloudVaultItems, vaultOriginFilter, vaultCategory, vaultSearch]);

  const cloudTotalBytes = useMemo(
    () => cloudVaultItems.reduce((acc, c) => acc + (c.byteSize || 0), 0),
    [cloudVaultItems]
  );

  // Open Preview for any Local or Cloud Vault item
  const openVaultPreview = async (item: UnifiedVaultItem) => {
    setPreviewItem(item);
    setPreviewBlob(null);
    setPreviewUrl('');
    setPreviewTextContent(null);
    setPreviewLoading(true);

    try {
      if (item.origin === 'local') {
        const blob = await getLocalVaultBlob(item.id);
        if (!blob) throw new Error('File blob missing');
        setPreviewBlob(blob);
        const objUrl = URL.createObjectURL(blob);
        setPreviewUrl(objUrl);

        if (
          item.category === 'document' &&
          (/\.(txt|md|csv|json|log|html)$/i.test(item.name) || item.mimeType.startsWith('text/'))
        ) {
          const text = await blob.slice(0, 400_000).text();
          setPreviewTextContent(text);
        }
      } else {
        if (isMediaReference(item.storageUrl)) {
          const blob = await resolveSocialMediaBlob(item.storageUrl);
          if (blob) {
            setPreviewBlob(blob);
            setPreviewUrl(URL.createObjectURL(blob));
            if (
              item.category === 'document' &&
              (/\.(txt|md|csv|json)$/i.test(item.name) || item.mimeType.startsWith('text/'))
            ) {
              setPreviewTextContent(await blob.slice(0, 400_000).text());
            }
          } else {
            const url = await resolveSocialMediaUrl(item.storageUrl);
            setPreviewUrl(url);
          }
        } else {
          setPreviewUrl(item.storageUrl);
        }
      }
    } catch {
      setPreviewUrl('');
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleDownloadVaultItem = async (item: UnifiedVaultItem) => {
    let href = '';
    let revokeLater = false;
    if (item.origin === 'local') {
      const blob = await getLocalVaultBlob(item.id);
      if (!blob) return;
      href = URL.createObjectURL(blob);
      revokeLater = true;
    } else if (isMediaReference(item.storageUrl)) {
      const blob = await resolveSocialMediaBlob(item.storageUrl);
      if (!blob) return;
      href = URL.createObjectURL(blob);
      revokeLater = true;
    } else {
      href = item.storageUrl;
    }
    const a = document.createElement('a');
    a.href = href;
    a.download = item.name;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revokeLater) window.setTimeout(() => URL.revokeObjectURL(href), 2500);
  };

  const handleCommitRename = async (item: UnifiedVaultItem) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingKey(null);
      return;
    }
    if (item.origin === 'local') {
      await renameLocalVaultFile(item.id, trimmed);
    } else if (fbUser) {
      await renameCloudVaultFile(fbUser, item.id, trimmed);
    }
    setRenamingKey(null);
    await refreshVault();
  };

  const handleDeleteVaultItem = async (item: UnifiedVaultItem) => {
    if (item.origin === 'local') {
      await deleteLocalVaultFile(item.id);
    } else if (fbUser) {
      await deleteCloudVaultFile(fbUser, item.id);
    }
    await refreshVault();
  };

  const vaultIcon = (cat: VaultFileCategory) => {
    if (cat === 'pdf') return <FileText className="w-4 h-4 text-rose-400" />;
    if (cat === 'image') return <FileImage className="w-4 h-4 text-emerald-400" />;
    if (cat === 'video') return <FileVideo className="w-4 h-4 text-cyan-400" />;
    return <File className="w-4 h-4 text-amber-400" />;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="fm-hero fm-hero-atmosphere p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 shrink-0" style={{ color: 'var(--fm-cyan)' }} />
            <span>
              {isBn
                ? 'স্মার্ট লাইব্রেরি ও ফাইল ভল্ট (৩৫২+ পৃষ্ঠা PDF রিডার)'
                : 'Smart Library & File Vault (352+ Page PDF Reader)'}
            </span>
          </h1>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? '৬ষ্ঠ–১২শ শ্রেণির পাঠ্যবই, ৩৫২+ পৃষ্ঠার PDF রিডার (জুম, সার্চ, বুকমার্ক, রিডিং প্রগ্রেস সেভ) এবং ডিভাইস ও ক্লাউড ফাইল ম্যানেজার।'
              : 'Class 6–12 NCTB shelves, 352+ page canvas PDF reader with zoom/search/bookmarks/progress restore, and separate Local & Cloud File Manager.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <button
              type="button"
              onClick={() => setHubTab('bookshelf')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: hubTab === 'bookshelf' ? 'var(--fm-accent)' : 'transparent',
                color: hubTab === 'bookshelf' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isBn ? 'পাঠ্যবই শেলফ' : 'Bookshelf'}</span>
            </button>
            <button
              type="button"
              onClick={() => setHubTab('vault')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: hubTab === 'vault' ? 'var(--fm-accent)' : 'transparent',
                color: hubTab === 'vault' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `আমার ফাইল ভল্ট (${localVaultItems.length + cloudVaultItems.length})`
                  : `My File Vault (${localVaultItems.length + cloudVaultItems.length})`}
              </span>
            </button>
          </div>

          {hubTab === 'bookshelf' && isAdmin && onOpenCreatorLibraryUpload && (
            <button
              type="button"
              onClick={onOpenCreatorLibraryUpload}
              className="fm-btn-primary px-4 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'বই / লিংক যুক্ত করুন' : 'Upload Book / Link'}</span>
            </button>
          )}
          {hubTab === 'bookshelf' && (
            <button
              type="button"
              onClick={() => setOnlyBookmarked((v) => !v)}
              className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                borderColor: onlyBookmarked ? 'var(--fm-gold)' : 'var(--fm-line)',
                color: onlyBookmarked ? 'var(--fm-gold)' : 'var(--fm-text)',
              }}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBn ? `বুকমার্ক (${bookmarks.length})` : `Bookmarks (${bookmarks.length})`}</span>
            </button>
          )}
        </div>
      </section>

      {/* =================================================================
          TAB 1: NCTB BOOKSHELF (PRESERVED + ENHANCED PDF READER)
         ================================================================= */}
      {hubTab === 'bookshelf' && (
        <>
          <section className="fm-card p-4 space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {CLASS_GRADES.map((g) => {
                const active = selectedGrade === g.id;
                const count =
                  g.id === 'all' ? books.length : books.filter((b) => b.classGrade === g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGrade(g.id);
                      setSelectedSubject('ALL');
                    }}
                    className="px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-all whitespace-nowrap flex items-center gap-1.5"
                    style={{
                      background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                      color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                      borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                    }}
                  >
                    <span>{isBn ? g.labelBn : g.labelEn}</span>
                    {count > 0 && (
                      <span
                        className="font-mono-num text-[10px] px-1.5 py-0.2 rounded-md"
                        style={{
                          background: active ? 'rgba(0,0,0,0.2)' : 'var(--fm-surface)',
                          color: active ? 'var(--fm-accent-text)' : 'var(--fm-cyan)',
                        }}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2.5 border-t"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              <div className="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => setSelectedSubject('ALL')}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  style={{
                    background: selectedSubject === 'ALL' ? 'var(--fm-accent-soft)' : 'transparent',
                    color: selectedSubject === 'ALL' ? 'var(--fm-cyan)' : 'var(--fm-muted)',
                    borderColor: selectedSubject === 'ALL' ? 'var(--fm-cyan)' : 'var(--fm-line)',
                  }}
                >
                  {isBn ? `সব এনসিটিবি বিষয় (${gradeBooks.length})` : `All NCTB Subjects (${gradeBooks.length})`}
                </button>
                {subjectChips.map((sub) => {
                  const active = selectedSubject === sub.value;
                  return (
                    <button
                      key={sub.value}
                      type="button"
                      onClick={() => setSelectedSubject(sub.value)}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap flex items-center gap-1"
                      style={{
                        background: active ? 'var(--fm-accent-soft)' : 'transparent',
                        color: active
                          ? 'var(--fm-cyan)'
                          : sub.count > 0
                            ? 'var(--fm-text)'
                            : 'var(--fm-muted)',
                        borderColor: active ? 'var(--fm-cyan)' : 'var(--fm-line)',
                        opacity: sub.count > 0 || active ? 1 : 0.78,
                      }}
                    >
                      <span>{sub.label}</span>
                      {sub.count > 0 && (
                        <span className="font-mono-num text-[10px]" style={{ color: 'var(--fm-cyan)' }}>
                          ({sub.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <Search
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--fm-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isBn ? 'বই বা বিষয়ের নাম খুঁজুন...' : 'Search book, subject, author...'}
                  className="fm-input w-full pl-8 pr-3 py-2 text-xs"
                />
              </div>
            </div>
          </section>

          {filteredBooks.length === 0 ? (
            <div className="fm-card p-10 text-center space-y-3">
              <BookOpen className="w-9 h-9 mx-auto opacity-55" style={{ color: 'var(--fm-cyan)' }} />
              <div className="text-sm sm:text-base font-extrabold">
                {books.length === 0
                  ? isBn
                    ? 'আপনার লাইব্রেরি শেলফ প্রস্তুত রয়েছে'
                    : 'Your NCTB Library Shelf is Ready'
                  : isBn
                    ? 'এই শ্রেণি বা বিষয়ে এখনো কোনো বই যুক্ত হয়নি'
                    : 'No books uploaded in this class/subject yet'}
              </div>
              <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'ক্রিয়েটর স্টুডিও থেকে PDF, Google Drive লিংক বা নোট আপলোড করুন অথবা "আমার ফাইল ভল্ট" ট্যাব থেকে আপনার ৩৫২+ পৃষ্ঠার যেকোনো PDF সরাসরি পড়ুন।'
                  : 'Publish books from Creator Studio or open your own 352+ page PDFs directly in My File Vault.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setHubTab('vault')}
                  className="fm-btn-secondary px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>{isBn ? 'আমার ফাইল ভল্টে যান' : 'Open My File Vault'}</span>
                </button>
                {isAdmin && onOpenCreatorLibraryUpload && (
                  <button
                    type="button"
                    onClick={onOpenCreatorLibraryUpload}
                    className="fm-btn-primary px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isBn ? 'প্রথম বই আপলোড করুন' : 'Upload First Book'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredBooks.map((book, idx) => {
                const isSaved = bookmarks.includes(book.id);
                const accent = book.coverAccent || '#38bdf8';
                return (
                  <motion.div
                    key={book.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.2) }}
                    className="fm-perspective"
                  >
                    <article
                      onClick={() => setActiveBook(book)}
                      className="fm-card fm-book-card group cursor-pointer flex flex-col justify-between overflow-hidden h-full transition-all duration-200 hover:-translate-y-1 hover:border-[var(--fm-accent)]/50"
                    >
                      <div
                        className="relative p-5 min-h-[164px] flex flex-col justify-between overflow-hidden"
                        style={{
                          background: `linear-gradient(140deg, ${accent}42 0%, rgba(10, 18, 34, 0.94) 82%)`,
                          borderBottom: '1px solid var(--fm-line)',
                        }}
                      >
                        <div className="fm-book-spine" />
                        <div className="relative z-10 flex items-center justify-between gap-2 pl-2">
                          <span
                            className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold border truncate"
                            style={{
                              background: 'rgba(8, 14, 26, 0.78)',
                              borderColor: `${accent}70`,
                              color: accent,
                            }}
                          >
                            {gradeBadge(book.classGrade)} · {book.subject}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBookmark(book.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                            style={{ color: isSaved ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                            aria-label="Toggle Bookmark"
                          >
                            {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                          </button>
                        </div>

                        <div className="relative z-10 pl-2 pt-5">
                          <h3 className="font-display text-[17px] font-extrabold leading-snug line-clamp-2 text-white">
                            {book.title}
                          </h3>
                          <div className="text-[11px] mt-1 font-medium" style={{ color: 'rgba(203, 213, 225, 0.76)' }}>
                            {book.author || 'ZIHNORA Academic Archive'}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                          {book.summary ||
                            (isBn
                              ? 'পড়াশোনা ও রিভিশনের জন্য সংরক্ষিত ডিজিটাল বই।'
                              : 'Academic book & chapter notes ready to study.')}
                        </p>

                        <div
                          className="flex items-center justify-between gap-2 pt-2.5 border-t text-[11px]"
                          style={{ borderColor: 'var(--fm-line)' }}
                        >
                          <div className="flex items-center gap-2 font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                            <span>{categoryLabel(book.category)}</span>
                            {book.pagesCount ? <span>· {book.pagesCount}p</span> : null}
                            <Cloud className="w-3 h-3" style={{ color: 'var(--fm-cyan)' }} />
                          </div>

                          <span
                            className="font-extrabold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                            style={{ color: accent }}
                          >
                            <span>{isBn ? 'পড়ুন' : 'Read'}</span>
                            <Sparkles className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </article>
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* =================================================================
          TAB 2: MY FILE VAULT (LOCAL DEVICE vs GENUINE CLOUD STORAGE)
         ================================================================= */}
      {hubTab === 'vault' && (
        <div className="space-y-4">
          {/* Upload Action Cards & Honest Storage Usage Bar */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Local Upload Card */}
            <div className="lg:col-span-4 fm-card p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                    <HardDrive className="w-4 h-4" />
                    <span>{isBn ? 'লোকাল ডিভাইস আপলোড' : 'Local Device Upload'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {isBn ? 'অফলাইন · শুধু এই ডিভাইস' : 'Local · Device Only'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? '৩৫২+ পৃষ্ঠার বড় PDF, ভিডিও, ছবি বা নোট সরাসরি ব্রাউজারের IndexedDB ভল্টে সেভ থাকে (ক্লাউডে আপলোড হয় না)।'
                    : 'Saves large 352+ page PDFs, videos, images & documents strictly inside this browser IndexedDB vault (NOT synced to Cloud).'}
                </p>
              </div>

              <div>
                <input
                  ref={vaultLocalInputRef}
                  type="file"
                  multiple
                  accept=".pdf,image/*,video/*,.txt,.md,.csv,.json,.doc,.docx"
                  onChange={(e) => {
                    void handleVaultLocalUpload(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadBusy}
                  onClick={() => vaultLocalInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileUp className="w-4 h-4" />
                  <span>{isBn ? 'ডিভাইস থেকে ফাইল যোগ করুন' : 'Upload to Local Device Vault'}</span>
                </button>
              </div>
            </div>

            {/* Cloud Upload Card */}
            <div className="lg:col-span-4 fm-card p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-cyan-400">
                    <Cloud className="w-4 h-4" />
                    <span>{isBn ? 'ক্লাউড স্টোরেজ আপলোড' : 'Cloud Storage Upload'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {fbUser
                      ? isBn
                        ? 'Google ক্লাউড সংযুক্ত'
                        : 'Cloud Connected'
                      : isBn
                        ? 'সাইন-ইন প্রয়োজন'
                        : 'Sign-In Required'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'সাইন-ইন করা থাকলে ফাইল সরাসরি ক্লাউডে সংরক্ষিত হয় (১৬.৫ MB পর্যন্ত বিল্ট-ইন Firestore ক্লাউড, Firebase Storage অ্যাক্টিভ থাকলে ২০০ MB)।'
                    : 'Uploads to Firebase Cloud (up to 16.5 MB via Firestore sync, or up to 200 MB with active Firebase Storage Rules).'}
                </p>
              </div>

              <div>
                <input
                  ref={vaultCloudInputRef}
                  type="file"
                  accept=".pdf,image/*,video/*,.txt,.md,.csv,.json"
                  onChange={(e) => {
                    void handleVaultCloudInput(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                {fbUser ? (
                  <button
                    type="button"
                    disabled={uploadBusy}
                    onClick={() => vaultCloudInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isBn ? 'ক্লাউডে ফাইল আপলোড করুন' : 'Upload to Cloud Storage'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestSignIn?.()}
                    className="w-full py-2.5 px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>{isBn ? 'ক্লাউড আপলোডের জন্য সাইন-ইন করুন' : 'Sign In for Cloud Upload'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Real Storage Usage Summary Card */}
            <div className="lg:col-span-4 fm-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'স্টোরেজ ব্যবহার' : 'Storage Usage'}
                </span>
                <button
                  type="button"
                  onClick={() => void refreshVault()}
                  className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                  title="Refresh storage stats"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${vaultLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'লোকাল ডিভাইস ভল্ট:' : 'Local Vault Files:'}
                  </span>
                  <span className="font-mono-num font-bold text-emerald-400">
                    {formatBytesCompact(usageStats.vaultBytes)} ({usageStats.vaultFileCount})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'ক্লাউড ভল্ট ফাইল:' : 'Cloud Saved Files:'}
                  </span>
                  <span className="font-mono-num font-bold text-cyan-400">
                    {formatBytesCompact(cloudTotalBytes)} ({cloudVaultItems.length})
                  </span>
                </div>
                {usageStats.browserQuotaBytes ? (
                  <>
                    <div className="h-1.5 rounded-full overflow-hidden bg-black/30 mt-1">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              2,
                              Math.round(
                                ((usageStats.browserUsageBytes || usageStats.vaultBytes) /
                                  Math.max(1, usageStats.browserQuotaBytes)) *
                                  100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-mono-num flex justify-between" style={{ color: 'var(--fm-muted)' }}>
                      <span>
                        {isBn ? 'ব্রাউজার ব্যবহৃত:' : 'Browser quota:'}{' '}
                        {formatBytesCompact(usageStats.browserUsageBytes || 0)}
                      </span>
                      <span>{formatBytesCompact(usageStats.browserQuotaBytes)}</span>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </section>

          {/* Active Upload Progress / Cancel / Retry Banner */}
          {(uploadBusy || uploadError) && (
            <section
              className="fm-card p-3.5 space-y-2 border"
              style={{
                borderColor: uploadError ? 'var(--fm-red)' : 'var(--fm-cyan)',
              }}
            >
              {uploadBusy && uploadDetail && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold truncate">
                      {uploadModeLabel === 'local'
                        ? isBn
                          ? `ডিভাইসে সেভ হচ্ছে: ${uploadFileName}`
                          : `Saving locally: ${uploadFileName}`
                        : isBn
                          ? `ক্লাউডে আপলোড হচ্ছে (${uploadDetail.transport === 'storage' ? 'Storage' : 'Firestore'}): ${uploadFileName}`
                          : `Uploading to Cloud (${uploadDetail.transport}): ${uploadFileName}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-cyan-300 font-bold">
                        {formatBytesCompact(uploadDetail.loadedBytes)} /{' '}
                        {formatBytesCompact(uploadDetail.totalBytes)} ({uploadDetail.pct}%)
                      </span>
                      {uploadModeLabel === 'cloud' && (
                        <button
                          type="button"
                          onClick={() => vaultAbortRef.current?.abort()}
                          className="px-2.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold text-[11px] cursor-pointer"
                        >
                          {isBn ? 'বাতিল' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-black/30">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-150"
                      style={{ width: `${Math.max(4, uploadDetail.pct)}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-rose-400 font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                  {failedCloudFile && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void runVaultCloudUpload(failedCloudFile, failedCloudCheckpoint)}
                        className="px-3 py-1 rounded-lg bg-cyan-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isBn ? 'আবার চেষ্টা করুন' : 'Retry Cloud'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const dt = new DataTransfer();
                          dt.items.add(failedCloudFile);
                          setFailedCloudFile(null);
                          setFailedCloudCheckpoint(undefined);
                          setUploadError(null);
                          void handleVaultLocalUpload(dt.files);
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer"
                      >
                        {isBn ? 'ডিভাইসে সেভ করুন' : 'Save Locally Instead'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Category Filters & Search Toolbar */}
          <section className="fm-card p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', labelBn: 'সব', labelEn: 'All' },
                  { id: 'pdf', labelBn: 'PDF', labelEn: 'PDF' },
                  { id: 'image', labelBn: 'ছবি', labelEn: 'Image' },
                  { id: 'video', labelBn: 'ভিডিও', labelEn: 'Video' },
                  { id: 'document', labelBn: 'ডকুমেন্ট', labelEn: 'Document' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setVaultCategory(c.id)}
                  className="px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer"
                  style={{
                    background: vaultCategory === c.id ? 'var(--fm-accent)' : 'var(--fm-input)',
                    color: vaultCategory === c.id ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                    borderColor: vaultCategory === c.id ? 'var(--fm-accent)' : 'var(--fm-line)',
                  }}
                >
                  {isBn ? c.labelBn : c.labelEn}
                </button>
              ))}

              <span className="mx-1 text-white/20">|</span>

              {(
                [
                  { id: 'all', labelBn: 'লোকাল ও ক্লাউড', labelEn: 'All Origins' },
                  { id: 'local', labelBn: 'ডিভাইস (Local)', labelEn: 'Local Only' },
                  { id: 'cloud', labelBn: 'ক্লাউড (Cloud)', labelEn: 'Cloud Saved' },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setVaultOriginFilter(o.id)}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                  style={{
                    background: vaultOriginFilter === o.id ? 'var(--fm-accent-soft)' : 'transparent',
                    color: vaultOriginFilter === o.id ? 'var(--fm-cyan)' : 'var(--fm-muted)',
                    borderColor: vaultOriginFilter === o.id ? 'var(--fm-cyan)' : 'var(--fm-line)',
                  }}
                >
                  {isBn ? o.labelBn : o.labelEn}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--fm-muted)' }}
              />
              <input
                type="text"
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder={isBn ? 'ফাইলের নাম খুঁজুন...' : 'Search files...'}
                className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </section>

          {/* File List */}
          {unifiedVaultItems.length === 0 ? (
            <div className="fm-card p-10 text-center space-y-2">
              <FolderOpen className="w-9 h-9 mx-auto opacity-50" style={{ color: 'var(--fm-cyan)' }} />
              <div className="text-sm font-bold">
                {isBn ? 'এখনো কোনো ফাইল যোগ করা হয়নি' : 'No files in your Vault yet'}
              </div>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'উপর থেকে লোকাল ডিভাইস বা ক্লাউড স্টোরেজে PDF, ছবি, ভিডিও বা ডকুমেন্ট আপলোড করুন।'
                  : 'Upload PDFs (352+ pages supported), images, videos, or documents to Local Device or Cloud Storage above.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {unifiedVaultItems.map((item) => {
                const rowKey = `${item.origin}:${item.id}`;
                const isRenaming = renamingKey === rowKey;
                return (
                  <div
                    key={rowKey}
                    className="fm-card p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-black/25 border border-white/10 flex items-center justify-center shrink-0">
                        {vaultIcon(item.category)}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleCommitRename(item);
                                if (e.key === 'Escape') setRenamingKey(null);
                              }}
                              autoFocus
                              className="fm-input flex-1 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void handleCommitRename(item)}
                              className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingKey(null)}
                              className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs sm:text-sm font-extrabold truncate">{item.name}</div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {item.origin === 'local' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                              <HardDrive className="w-3 h-3" />
                              <span>{isBn ? 'লোকাল · শুধু এই ডিভাইস' : 'Local · Device Only'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
                              <Cloud className="w-3 h-3" />
                              <span>
                                {isBn
                                  ? `ক্লাউড সংরক্ষিত (${item.transport === 'storage' ? 'Storage' : 'Firestore'})`
                                  : `Cloud Saved (${item.transport === 'storage' ? 'Storage' : 'Firestore'})`}
                              </span>
                            </span>
                          )}

                          <span className="font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                            {formatBytesCompact(item.byteSize)}
                          </span>
                          {item.pageCount ? (
                            <span className="font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                              · {item.pageCount}p
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t text-xs"
                      style={{ borderColor: 'var(--fm-line)' }}
                    >
                      <button
                        type="button"
                        onClick={() => void openVaultPreview(item)}
                        className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3 text-cyan-400" />
                        <span>{isBn ? 'প্রিভিউ' : 'Preview'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadVaultItem(item)}
                        className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3 text-emerald-400" />
                        <span>{isBn ? 'ডাউনলোড' : 'Download'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRenamingKey(rowKey);
                          setRenameDraft(item.name);
                        }}
                        className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3 text-amber-400" />
                        <span>{isBn ? 'রিনেম' : 'Rename'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteVaultItem(item)}
                        className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isBn ? 'মুছুন' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          BOOK PDF & CHAPTER READER MODAL (352+ PAGES POWERED BY PDF.JS)
         ================================================================= */}
      <AnimatePresence>
        {activeBook && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-2 sm:p-5 bg-black/80">
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              className="fm-card w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden"
            >
              <div
                className="p-3.5 sm:p-4 border-b flex flex-wrap items-center justify-between gap-2.5"
                style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
              >
                <div className="min-w-0 flex-1">
                  <div
                    className="flex flex-wrap items-center gap-2 text-[11px] font-bold"
                    style={{ color: activeBook.coverAccent || 'var(--fm-cyan)' }}
                  >
                    <span>{gradeBadge(activeBook.classGrade)}</span>
                    <span>·</span>
                    <span>{activeBook.subject}</span>
                    <span>·</span>
                    <span>{categoryLabel(activeBook.category)}</span>
                    {detectedBookPages ? (
                      <>
                        <span>·</span>
                        <span className="font-mono-num">{detectedBookPages} Pages</span>
                      </>
                    ) : null}
                  </div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold truncate mt-0.5">
                    {activeBook.title}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {activeBook.chapterNotes && (
                    <button
                      type="button"
                      onClick={() => setReaderWarmPaper((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                      style={{
                        background: readerWarmPaper ? '#f6f1e7' : 'var(--fm-input)',
                        color: readerWarmPaper ? '#2c2216' : 'var(--fm-muted)',
                        borderColor: readerWarmPaper ? '#b45309' : 'var(--fm-line)',
                      }}
                    >
                      {readerWarmPaper ? (isBn ? 'Sepia' : 'Sepia') : isBn ? 'ডার্ক' : 'Dark'}
                    </button>
                  )}

                  {pdfMeta?.rawUrl && /^https?:\/\//i.test(pdfMeta.rawUrl) && (
                    <a
                      href={pdfMeta.rawUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fm-btn-secondary px-2.5 py-1.5 text-xs font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{isBn ? 'নতুন ট্যাব ↗' : 'New Tab ↗'}</span>
                    </a>
                  )}

                  {downloadableBookUrl && (
                    <a
                      href={downloadableBookUrl}
                      download={`${activeBook.title.slice(0, 40).replace(/[<>:"/\\|?*]+/g, '_')}.pdf`}
                      className="fm-btn-secondary px-2.5 py-1.5 text-xs font-bold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isBn ? 'ডাউনলোড' : 'Download'}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveBook(null)}
                    className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--fm-muted)' }}
                    aria-label="Close reader"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
                <input
                  ref={localFileInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={handleLocalPdfSelect}
                  className="hidden"
                />

                {(localBookBlob || activeBook.fileDataUrl || isChunkedCloudPdf || activeBook.fileUrl) && (
                  <div className="space-y-2.5">
                    <div
                      className="p-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2"
                      style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--fm-cyan)' }} />
                        <span className="text-xs font-extrabold">
                          {isBn ? '৩৫২+ পৃষ্ঠা PDF রিডার' : '352+ Page PDF Reader'}
                        </span>
                        {localFileName && (
                          <span className="text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {isBn ? 'লোকাল ডিভাইস:' : 'Local:'} {localFileName}
                              {localFileSizeMb ? ` (${localFileSizeMb} MB)` : ''}
                            </span>
                          </span>
                        )}
                        {!localBookBlob && isChunkedCloudPdf && (
                          <span className="text-[11px] font-semibold text-cyan-300 inline-flex items-center gap-1 bg-cyan-500/15 px-2 py-0.5 rounded-full">
                            <Cloud className="w-3 h-3" />
                            <span>
                              {cloudBookBlob
                                ? isBn
                                  ? 'ক্লাউড PDF প্রস্তুত'
                                  : 'Cloud PDF Ready'
                                : isBn
                                  ? 'ক্লাউড PDF লোড হচ্ছে...'
                                  : 'Loading Cloud PDF...'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!localBookBlob && !activeBook.fileDataUrl && !isChunkedCloudPdf && pdfMeta && (
                          <div className="flex items-center gap-1 bg-black/25 p-1 rounded-xl border border-white/10 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setViewerEngine('pdfjs')}
                              className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                viewerEngine === 'pdfjs' ||
                                (viewerEngine === 'auto' && pdfMeta.defaultEngine === 'pdfjs' && !proxyFailed)
                                  ? 'bg-emerald-500 text-white'
                                  : 'text-white/75'
                              }`}
                            >
                              {isBn ? 'স্মার্ট রিডার' : 'Smart Reader'}
                            </button>
                            {pdfMeta.isDrive && (
                              <button
                                type="button"
                                onClick={() => setViewerEngine('drive')}
                                className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                  viewerEngine === 'drive' ||
                                  (viewerEngine === 'auto' && pdfMeta.isDrive)
                                    ? 'bg-cyan-500 text-white'
                                    : 'text-white/75'
                                }`}
                              >
                                {isBn ? 'ড্রাইভ' : 'Drive'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setViewerEngine('gview')}
                              className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                viewerEngine === 'gview' ||
                                (viewerEngine === 'auto' && !pdfMeta.isDrive && proxyFailed)
                                  ? 'bg-cyan-500 text-white'
                                  : 'text-white/75'
                              }`}
                            >
                              {isBn ? 'Google ভিউয়ার' : 'Google View'}
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => localFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 border border-emerald-500/25 cursor-pointer"
                        >
                          <FileUp className="w-3.5 h-3.5" />
                          <span>{isBn ? 'ডিভাইস থেকে PDF' : 'Load Local PDF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIframeKey((k) => k + 1)}
                          className="p-1.5 rounded-lg border border-white/10 text-white/70 hover:text-white cursor-pointer"
                          title={isBn ? 'রিফ্রেশ' : 'Reload'}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* PDF.js Canvas Reader for Local Blobs, Cloud Chunked Blobs, DataURL Blobs & Proxied Direct PDFs */}
                    {activePdfJsSource ? (
                      <PdfReaderCanvas
                        source={activePdfJsSource}
                        progressKey={`book_${activeBook.id}`}
                        title={activeBook.title}
                        language={language}
                        initialBookPageCount={activeBook.pagesCount}
                        onPageCountDetected={setDetectedBookPages}
                        onOpenLocalPicker={() => localFileInputRef.current?.click()}
                        onFallbackOpenNewTab={
                          pdfMeta?.rawUrl
                            ? () => openExternalPdfSafely(pdfMeta.rawUrl)
                            : undefined
                        }
                        onSwitchToExternalViewer={
                          pdfMeta ? () => setViewerEngine(pdfMeta.isDrive ? 'drive' : 'gview') : undefined
                        }
                      />
                    ) : proxyLoading ? (
                      <div className="rounded-2xl border border-white/10 bg-slate-900 h-[440px] flex flex-col items-center justify-center gap-3">
                        <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
                        <div className="text-xs font-bold text-white">
                          {isBn ? 'সুরক্ষিত প্রক্সি দিয়ে PDF স্ট্রিম লোড হচ্ছে...' : 'Streaming PDF through proxy...'}
                        </div>
                      </div>
                    ) : externalFallbackIframeSrc ? (
                      <div className="space-y-2">
                        {pdfMeta?.isDrive && (
                          <div className="p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-[11px] flex items-center gap-2 text-amber-200">
                            <Info className="w-4 h-4 shrink-0" />
                            <span>
                              {isBn
                                ? 'Google Drive লিংক প্রাইভেট হলে প্রিভিউ আসবে না — অথবা আপনার ডাউনলোড করা ৩৫২+ পৃষ্ঠার PDF-টি উপরে "ডিভাইস থেকে PDF" বাটনে খুললে ফুল সার্চ, জুম ও বুকমার্ক সহ পড়তে পারবেন।'
                                : 'Google Drive must allow "Anyone with link". Or click "Load Local PDF" above to open your downloaded 352+ page PDF with Search, Zoom & Bookmarks.'}
                            </span>
                          </div>
                        )}
                        {!pdfMeta?.isDrive && (
                          <div className="p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-[11px] flex items-center gap-2 text-amber-200">
                            <Info className="w-4 h-4 shrink-0" />
                            <span>
                              {isBn
                                ? 'সাদা দেখালে এই ওয়েবসাইটটি বাহ্যিক প্রিভিউ ব্লক করেছে — উপরে "নতুন ট্যাব ↗" অথবা "ডিভাইস থেকে PDF" বাটনে আপনার ডাউনলোড করা বইটি খুলুন।'
                                : 'If this frame appears blank, the remote host blocks embedded viewing — click "New Tab ↗" or "Load Local PDF" above.'}
                            </span>
                          </div>
                        )}
                        <div
                          className="rounded-2xl overflow-hidden border bg-slate-900"
                          style={{ borderColor: 'var(--fm-line)', height: '62vh', minHeight: '420px' }}
                        >
                          <iframe
                            key={`${iframeKey}-${externalFallbackIframeSrc}`}
                            title={activeBook.title}
                            src={externalFallbackIframeSrc}
                            className="w-full h-full bg-white"
                            allow="autoplay"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-slate-900 h-[360px] flex flex-col items-center justify-center gap-3 p-6 text-center">
                        <AlertCircle className="w-8 h-8 text-amber-400" />
                        <p className="text-xs font-bold text-white max-w-md">
                          {isBn
                            ? 'এই লিংক থেকে সরাসরি PDF বাইট পাওয়া যায়নি। আপনার ডিভাইসের ডাউনলোড করা PDF সিলেক্ট করুন অথবা নতুন ট্যাবে খুলুন।'
                            : 'Could not stream direct PDF bytes from this URL. Select your local PDF or open in a new tab.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => localFileInputRef.current?.click()}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileUp className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ডিভাইস থেকে PDF খুলুন' : 'Load Local PDF'}</span>
                          </button>
                          {pdfMeta && (
                            <a
                              href={pdfMeta.rawUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{isBn ? 'নতুন ট্যাব ↗' : 'New Tab ↗'}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeBook.chapterNotes && (
                  <div
                    className="p-5 rounded-2xl border space-y-2.5"
                    style={{
                      background: readerWarmPaper ? '#f6f1e7' : 'var(--fm-input)',
                      color: readerWarmPaper ? '#2c2216' : 'var(--fm-text)',
                      borderColor: readerWarmPaper ? 'rgba(180, 83, 9, 0.35)' : 'var(--fm-line)',
                    }}
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold opacity-80">
                      <FileText className="w-4 h-4" />
                      <span>{isBn ? 'অধ্যায়ভিত্তিক নোট ও মূল সূত্র' : 'Chapter Notes & Key Formulas'}</span>
                    </div>
                    <div className="text-sm leading-[1.75] whitespace-pre-wrap font-medium">
                      {activeBook.chapterNotes}
                    </div>
                  </div>
                )}

                {!activeBook.chapterNotes &&
                  !activeBook.fileUrl &&
                  !activeBook.fileDataUrl &&
                  !localBookBlob && (
                    <div
                      className="p-8 rounded-xl border text-center text-xs space-y-3"
                      style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                    >
                      <p>
                        {isBn
                          ? 'এই বইয়ে এখনো PDF লিংক যুক্ত হয়নি — তবে আপনি ডিভাইস থেকে ফাইল ওপেন করতে পারবেন।'
                          : 'No PDF link attached yet — load a PDF file directly from your device.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => localFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/25 font-bold cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ডিভাইস থেকে PDF ওপেন করুন' : 'Open Local PDF from Device'}</span>
                      </button>
                    </div>
                  )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =================================================================
          MY FILE VAULT PREVIEW MODAL (PDF.js / Image / Video / Document)
         ================================================================= */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[230] bg-black/80 flex items-center justify-center p-2 sm:p-5"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="fm-card w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="p-3.5 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
            >
              <div className="min-w-0 flex items-center gap-2.5">
                {vaultIcon(previewItem.category)}
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate">{previewItem.name}</div>
                  <div className="text-[11px] flex items-center gap-2" style={{ color: 'var(--fm-muted)' }}>
                    <span>
                      {previewItem.origin === 'local'
                        ? isBn
                          ? 'লোকাল ফাইল (শুধু এই ডিভাইস)'
                          : 'Local File (On Device Only)'
                        : isBn
                          ? 'ক্লাউড সংরক্ষিত'
                          : 'Cloud Saved'}
                    </span>
                    <span>·</span>
                    <span className="font-mono-num">{formatBytesCompact(previewItem.byteSize)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleDownloadVaultItem(previewItem)}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ডাউনলোড' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Close file preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3.5 sm:p-5 bg-slate-950/60">
              {previewLoading ? (
                <div className="h-[360px] flex items-center justify-center gap-2 text-xs text-cyan-300">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>{isBn ? 'ফাইল প্রস্তুত হচ্ছে...' : 'Loading preview...'}</span>
                </div>
              ) : previewItem.category === 'pdf' && vaultPreviewSource ? (
                <PdfReaderCanvas
                  source={vaultPreviewSource}
                  progressKey={`vault_${previewItem.origin}_${previewItem.id}`}
                  title={previewItem.name}
                  language={language}
                  initialBookPageCount={previewItem.pageCount}
                  onPageCountDetected={handleVaultPageCountDetected}
                />
              ) : previewItem.category === 'image' && previewUrl ? (
                <div className="flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt={previewItem.name}
                    className="max-w-full max-h-[76vh] rounded-xl object-contain shadow-xl"
                  />
                </div>
              ) : previewItem.category === 'video' && previewUrl ? (
                <div className="flex items-center justify-center">
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    className="w-full max-h-[76vh] rounded-xl bg-black"
                  />
                </div>
              ) : previewTextContent !== null ? (
                <pre className="p-4 rounded-xl bg-slate-900 border border-white/10 text-xs text-slate-100 whitespace-pre-wrap font-mono overflow-auto max-h-[70vh]">
                  {previewTextContent}
                </pre>
              ) : (
                <div className="h-[260px] flex flex-col items-center justify-center gap-3 text-center">
                  <File className="w-10 h-10 opacity-60 text-amber-400" />
                  <p className="text-xs max-w-md" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'এই ডকুমেন্ট ফরম্যাটটি ব্রাউজারে সরাসরি প্রিভিউযোগ্য নয় — ডাউনলোড বাটনে ক্লিক করে ফাইলটি ওপেন করুন।'
                      : 'This document format cannot be rendered inline. Click Download to open it on your device.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
