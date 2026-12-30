import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Cloud,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Language, LibraryBook, LibraryClassGrade } from '../types';
import { getNctbSubjectsForGrade, NCTB_SUBJECTS } from '../data/nctbSubjects';

interface LibraryHubProps {
  language: Language;
  books: LibraryBook[];
  isAdmin: boolean;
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

function toEmbeddableUrl(url: string): string {
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  return url;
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

export const LibraryHub: React.FC<LibraryHubProps> = ({
  language,
  books,
  isAdmin,
  onOpenCreatorLibraryUpload,
}) => {
  const isBn = language === 'bn';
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
  const [activeBook, setActiveBook] = useState<LibraryBook | null>(null);
  const [readerWarmPaper, setReaderWarmPaper] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  const gradeBooks = useMemo(
    () =>
      selectedGrade === 'all'
        ? books
        : books.filter((b) => b.classGrade === selectedGrade),
    [books, selectedGrade]
  );

  // Build complete NCTB subject filter list for the selected grade + any extra custom subject uploaded
  const subjectChips = useMemo(() => {
    const nctbList = getNctbSubjectsForGrade(selectedGrade);
    const list = nctbList.map((sub) => {
      const count = gradeBooks.filter((b) => bookMatchesSubject(b.subject, sub.nameEn)).length;
      return {
        value: sub.nameEn,
        label: isBn ? sub.nameBn : sub.nameEn,
        count,
      };
    });

    // Include any custom book subject not covered by NCTB_SUBJECTS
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

    // Sort so subjects that actually have books appear first cleanly, followed by full NCTB catalog
    return list.sort((a, b) => (b.count > 0 ? 1 : 0) - (a.count > 0 ? 1 : 0));
  }, [gradeBooks, selectedGrade, isBn]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (selectedGrade !== 'all' && book.classGrade !== selectedGrade) return false;
      if (selectedSubject !== 'ALL' && !bookMatchesSubject(book.subject, selectedSubject)) {
        return false;
      }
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

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="fm-hero p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 shrink-0" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'স্মার্ট এনসিটিবি লাইব্রেরি (৬ষ্ঠ–দ্বাদশ শ্রেণি)' : 'Smart NCTB Library (Class 6–12)'}</span>
          </h1>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'সকল এনসিটিবি বিষয়ভিত্তিক শেলফ। নতুন বই আপলোড বা লিংক যুক্ত করলে শ্রেণি ও বিষয় অনুযায়ী স্বয়ংক্রিয়ভাবে নির্ধারিত শেলফে সেট হয়ে যায়।'
              : 'Full Class 6–12 NCTB subject shelves. Books or PDF links you add are automatically organized into their matching class and subject shelf.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && onOpenCreatorLibraryUpload && (
            <button
              type="button"
              onClick={onOpenCreatorLibraryUpload}
              className="fm-btn-primary px-4 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'বই / লিংক যুক্ত করুন' : 'Upload Book / Link'}</span>
            </button>
          )}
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
            <span>
              {isBn ? `বুকমার্ক (${bookmarks.length})` : `Bookmarks (${bookmarks.length})`}
            </span>
          </button>
        </div>
      </section>

      {/* Class 6–12 Selector, Full NCTB Subjects & Search Toolbar */}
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

      {/* Animated 3D Bookshelf Grid */}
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
            {books.length === 0
              ? isBn
                ? 'ক্রিয়েটর স্টুডিও থেকে PDF, Google Drive লিংক বা নোট আপলোড করলেই তা স্বয়ংক্রিয়ভাবে নির্ধারিত শ্রেণি ও এনসিটিবি বিষয়ের শেলফে চলে আসবে।'
                : 'Upload a PDF, Google Drive link, or readable text from Creator Studio — it will automatically appear in its matching class and NCTB subject shelf.'
              : isBn
                ? 'অন্য শ্রেণি বা বিষয় বেছে নিন, অথবা নতুন বই আপলোড করুন।'
                : 'Select another class or subject, or upload a new book.'}
          </p>
          {isAdmin && onOpenCreatorLibraryUpload && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenCreatorLibraryUpload}
                className="fm-btn-primary px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isBn ? 'প্রথম বই আপলোড করুন' : 'Upload First Book'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBooks.map((book, idx) => {
            const isSaved = bookmarks.includes(book.id);
            const accent = book.coverAccent || '#38bdf8';
            return (
              <motion.div
                key={book.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                className="fm-perspective"
              >
                <article
                  onClick={() => setActiveBook(book)}
                  className="fm-card fm-book-card group cursor-pointer flex flex-col justify-between overflow-hidden h-full"
                >
                  {/* 3D Animated Book Cover Header */}
                  <div
                    className="relative p-5 min-h-[155px] flex flex-col justify-between overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${accent}38 0%, rgba(15, 23, 42, 0.92) 85%)`,
                      borderBottom: '1px solid var(--fm-line)',
                    }}
                  >
                    <div className="fm-book-spine" />
                    <div
                      className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full blur-2xl opacity-40 group-hover:opacity-75 transition-opacity"
                      style={{ background: accent }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-2 pl-2">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold border truncate"
                        style={{
                          background: 'rgba(15, 23, 42, 0.72)',
                          borderColor: `${accent}66`,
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

                    <div className="relative z-10 pl-2 pt-4">
                      <h3 className="font-display text-base font-extrabold leading-snug line-clamp-2 text-white">
                        {book.title}
                      </h3>
                      <div className="text-[11px] mt-1 font-medium" style={{ color: 'var(--fm-muted)' }}>
                        {book.author || 'ZIHNORA Academic Archive'}
                      </div>
                    </div>
                  </div>

                  {/* Card Body & Meta */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                      {book.summary ||
                        (isBn
                          ? 'পড়াশোনা ও রিভিশনের জন্য সংরক্ষিত ডিজিটাল বই।'
                          : 'Academic book & chapter notes ready to study.')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t text-[11px]" style={{ borderColor: 'var(--fm-line)' }}>
                      <div className="flex items-center gap-2 font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                        <span>{categoryLabel(book.category)}</span>
                        {book.pagesCount ? <span>· {book.pagesCount}p</span> : null}
                        <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--fm-cyan)' }}>
                          <Cloud className="w-3 h-3" />
                        </span>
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

      {/* Built-In Interactive Book & PDF Reader Modal */}
      <AnimatePresence>
        {activeBook && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="fm-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              {/* Reader Top Header */}
              <div
                className="p-4 sm:p-5 border-b flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: activeBook.coverAccent || 'var(--fm-cyan)' }}>
                    <span>{gradeBadge(activeBook.classGrade)}</span>
                    <span>·</span>
                    <span>{activeBook.subject}</span>
                    <span>·</span>
                    <span>{categoryLabel(activeBook.category)}</span>
                  </div>
                  <h2 className="font-display text-lg font-extrabold truncate mt-0.5">
                    {activeBook.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeBook.chapterNotes && (
                    <button
                      type="button"
                      onClick={() => setReaderWarmPaper((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      style={{
                        background: readerWarmPaper ? '#f6f1e7' : 'var(--fm-input)',
                        color: readerWarmPaper ? '#2c2216' : 'var(--fm-muted)',
                        borderColor: readerWarmPaper ? '#b45309' : 'var(--fm-line)',
                      }}
                    >
                      {readerWarmPaper ? (isBn ? 'Sepia পেপার' : 'Sepia Paper') : isBn ? 'ডার্ক রিডার' : 'Dark Glass'}
                    </button>
                  )}

                  {(() => {
                    const rawUrl = activeBook.fileUrl?.trim() || '';
                    const safeFileUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
                    if (!safeFileUrl) return null;
                    return (
                      <a
                        href={safeFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isBn ? 'PDF খুলুন' : 'Open PDF'}</span>
                      </a>
                    );
                  })()}

                  {(() => {
                    const rawData = activeBook.fileDataUrl?.trim() || '';
                    const safeDataUrl =
                      /^data:application\/pdf;base64,/i.test(rawData) || /^https?:\/\//i.test(rawData)
                        ? rawData
                        : '';
                    if (!safeDataUrl) return null;
                    return (
                      <a
                        href={safeDataUrl}
                        download={`${activeBook.title.slice(0, 40).replace(/[<>:"/\\|?*]+/g, '_')}.pdf`}
                        className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ডাউনলোড' : 'Download'}</span>
                      </a>
                    );
                  })()}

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

              {/* Reader Content Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                {activeBook.summary && (
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                    {activeBook.summary}
                  </p>
                )}

                {activeBook.fileDataUrl && (
                  <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--fm-line)', height: '55vh' }}>
                    <iframe
                      title={activeBook.title}
                      src={activeBook.fileDataUrl}
                      className="w-full h-full bg-white"
                    />
                  </div>
                )}

                {!activeBook.fileDataUrl && activeBook.fileUrl && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                      <Layers className="w-3.5 h-3.5" />
                      <span>{isBn ? 'ইন-বিল্ট PDF প্রিভিউ' : 'Built-in PDF Viewer'}</span>
                    </div>
                    <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--fm-line)', height: '55vh' }}>
                      <iframe
                        title={activeBook.title}
                        src={toEmbeddableUrl(activeBook.fileUrl)}
                        className="w-full h-full bg-white"
                        allow="autoplay"
                      />
                    </div>
                  </div>
                )}

                {activeBook.chapterNotes && (
                  <div
                    className="p-5 sm:p-6 rounded-2xl border space-y-3"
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
                    <div className="text-sm sm:text-[15px] leading-[1.75] whitespace-pre-wrap font-medium">
                      {activeBook.chapterNotes}
                    </div>
                  </div>
                )}

                {!activeBook.chapterNotes && !activeBook.fileUrl && !activeBook.fileDataUrl && (
                  <div className="p-8 rounded-xl border text-center text-xs" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'এই বইয়ে এখনো PDF বা টেক্সট যুক্ত করা হয়নি।'
                      : 'No PDF link or chapter text attached to this book yet.'}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
