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
  { id: '10', labelBn: '১০ম শ্রেণি', labelEn: 'Class 10' },
  { id: '11', labelBn: 'একাদশ (HSC)', labelEn: 'Class 11' },
  { id: '12', labelBn: 'দ্বাদশ (HSC)', labelEn: 'Class 12' },
];

const CURATED_STARTER_BOOKS: (LibraryBook & { isStarter?: boolean })[] = [
  {
    id: 'starter-6-math',
    title: 'গণিত — ৬ষ্ঠ শ্রেণি (পূর্ণাঙ্গ গাইড ও সূত্র)',
    subject: 'Mathematics',
    classGrade: '6',
    author: 'NCTB Core Reference',
    category: 'textbook',
    coverAccent: '#38bdf8',
    fileUrl: '',
    summary: 'সংখ্যার গল্প, পূর্ণসংখ্যা, ভগ্নাংশ, বীজগাণিতিক রাশি ও জ্যামিতির মৌলিক ধারণা।',
    pagesCount: 164,
    chapterNotes:
      'অধ্যায় ১: সংখ্যার গল্প\n• স্বাভাবিক সংখ্যা, মৌলিক ও যৌগিক সংখ্যা এবং বিভাজ্যতার সহজ নিয়ম।\n\nঅধ্যায় ২: ভগ্নাংশ ও শতকরা\n• প্রকৃত, অপ্রকৃত ও মিশ্র ভগ্নাংশের ল.সা.গু ও গ.সা.গু অনুশীলন।\n\nঅধ্যায় ৩: বীজগাণিতিক রাশি\n• চলক, সহগ এবং সরল সমীকরণের সমাধান কৌশল।',
    isStarter: true,
    createdAt: 1700000001000,
    updatedAt: 1700000001000,
    authorUid: 'system',
  },
  {
    id: 'starter-7-sci',
    title: 'বিজ্ঞান অনুসন্ধানী পাঠ — ৭ম শ্রেণি',
    subject: 'Science',
    classGrade: '7',
    author: 'NCTB Core Reference',
    category: 'textbook',
    coverAccent: '#34d399',
    fileUrl: '',
    summary: 'কোষ ও জীববৈচিত্র্য, পদার্থের গঠন, তাপ, শক্তি এবং পৃথিবী ও মহাবিশ্ব।',
    pagesCount: 182,
    chapterNotes:
      'অধ্যায় ১: জীববৈচিত্র্য ও শ্রেণিবিন্যাস\n• পাঁচ রাজ্য শ্রেণিবিন্যাস ও উদ্ভিদ-প্রাণীর মূল পার্থক্য।\n\nঅধ্যায় ৪: অণু ও পরমাণু\n• প্রোটন, নিউট্রন ও ইলেকট্রনের অবস্থান এবং মৌলিক ও যৌগিক পদার্থ।',
    isStarter: true,
    createdAt: 1700000002000,
    updatedAt: 1700000002000,
    authorUid: 'system',
  },
  {
    id: 'starter-8-ict',
    title: 'তথ্য ও যোগাযোগ প্রযুক্তি — ৮ম শ্রেণি',
    subject: 'ICT',
    classGrade: '8',
    author: 'NCTB Core Reference',
    category: 'textbook',
    coverAccent: '#818cf8',
    fileUrl: '',
    summary: 'কম্পিউটার নেটওয়ার্ক, টপোলজি, স্প্রেডশিট বিশ্লেষণ ও সাইবার নিরাপত্তা।',
    pagesCount: 118,
    chapterNotes:
      'অধ্যায় ২: কম্পিউটার নেটওয়ার্ক\n• LAN, MAN, WAN এবং স্টার, রিং, বাস ও মেশ টপোলজির সুবিধা-অসুবিধা।\n\nঅধ্যায় ৪: স্প্রেডশিট\n• =SUM(), =AVERAGE(), =IF() ফাংশনের ব্যবহার।',
    isStarter: true,
    createdAt: 1700000003000,
    updatedAt: 1700000003000,
    authorUid: 'system',
  },
  {
    id: 'starter-9-phy',
    title: 'পদার্থবিজ্ঞান — ৯ম–১০ম শ্রেণি (SSC)',
    subject: 'Physics',
    classGrade: '9',
    author: 'NCTB / SSC Core',
    category: 'guide',
    coverAccent: '#f59e0b',
    fileUrl: '',
    summary: 'ভৌত রাশি, গতি সমীকরণ, বল, কাজ-ক্ষমতা-শক্তি, আলোর প্রতিফলন ও চলতড়িৎ।',
    pagesCount: 288,
    chapterNotes:
      'অধ্যায় ২: গতির সমীকরণসমূহ\n• v = u + at\n• s = ut + ½at²\n• v² = u² + 2as\n\nঅধ্যায় ৪: কাজ, ক্ষমতা ও শক্তি\n• বিভব শক্তি Ep = mgh এবং গতিশক্তি Ek = ½mv²।',
    isStarter: true,
    createdAt: 1700000004000,
    updatedAt: 1700000004000,
    authorUid: 'system',
  },
  {
    id: 'starter-10-chem',
    title: 'রসায়ন — ১০ম শ্রেণি (মোল ও বিক্রিয়া নোটস)',
    subject: 'Chemistry',
    classGrade: '10',
    author: 'SSC Scholar Notes',
    category: 'notes',
    coverAccent: '#ec4899',
    fileUrl: '',
    summary: 'পর্যায় সারণি, রাসায়নিক বন্ধন, মোলের ধারণা, রাসায়নিক বিক্রিয়া ও জৈব যৌগ।',
    pagesCount: 240,
    chapterNotes:
      'অধ্যায় ৬: মোলের ধারণা ও রাসায়নিক গণনা\n• ১ মোল = 6.023 × 10²³ টি অণু/পরমাণু\n• মোলার ঘনমাত্রা S = (1000 × w) / (M × V)\n\nঅধ্যায় ১১: হাইড্রোকার্বন\n• অ্যালকেন (CnH2n+2), অ্যালকিন (CnH2n), অ্যালকাইন (CnH2n-2)।',
    isStarter: true,
    createdAt: 1700000005000,
    updatedAt: 1700000005000,
    authorUid: 'system',
  },
  {
    id: 'starter-11-hmath',
    title: 'উচ্চতর গণিত ১ম পত্র — একাদশ শ্রেণি (HSC)',
    subject: 'Higher Math',
    classGrade: '11',
    author: 'HSC Master Archive',
    category: 'formula',
    coverAccent: '#06b6d4',
    fileUrl: '',
    summary: 'ম্যাট্রিক্স ও নির্ণায়ক, ভেক্টর, সরলরেখা, বৃত্ত, ত্রিকোণমিতি ও অন্তরীকরণ।',
    pagesCount: 320,
    chapterNotes:
      'ম্যাট্রিক্স ও নির্ণায়ক:\n• কোনো বর্গ ম্যাট্রিক্সের বিপরীতযোগ্যতার শর্ত: |A| ≠ 0\n\nঅন্তরীকরণ (Calculus):\n• d/dx (xⁿ) = n·xⁿ⁻¹\n• d/dx (sin x) = cos x, d/dx (eˣ) = eˣ।',
    isStarter: true,
    createdAt: 1700000006000,
    updatedAt: 1700000006000,
    authorUid: 'system',
  },
  {
    id: 'starter-12-bio',
    title: 'জীববিজ্ঞান ২য় পত্র — দ্বাদশ শ্রেণি (HSC & Medical)',
    subject: 'Biology',
    classGrade: '12',
    author: 'HSC & Medical Capsule',
    category: 'guide',
    coverAccent: '#10b981',
    fileUrl: '',
    summary: 'প্রাণীর বিভিন্নতা, পরিপাক ও শোষণ, রক্ত সঞ্চালন, শ্বসন, স্নায়ুতন্ত্র ও জীনতত্ত্ব।',
    pagesCount: 310,
    chapterNotes:
      'অধ্যায় ৩: মানব শারীরতত্ত্ব — পরিপাক ও শোষণ\n• লালারসের টায়ালিন শ্বেতসারকে মল্টোজে পরিণত করে।\n• পাকস্থলীর অক্সিনটিক কোষ HCl নিঃসরণ করে এবং পেপসিনোজেনকে সক্রিয় পেপসিনে রূপান্তর করে।\n\nঅধ্যায় ৪: রক্ত ও সঞ্চালন\n• RBC গড় আয়ু ১২০ দিন; প্লেটলেট রক্ত জমাট বাঁধতে সাহায্য করে।',
    isStarter: true,
    createdAt: 1700000007000,
    updatedAt: 1700000007000,
    authorUid: 'system',
  },
];

function toEmbeddableUrl(url: string): string {
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  return url;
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
  const [activeBook, setActiveBook] = useState<(LibraryBook & { isStarter?: boolean }) | null>(null);
  const [readerWarmPaper, setReaderWarmPaper] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  const allBooks = useMemo(() => {
    const merged: (LibraryBook & { isStarter?: boolean })[] = [...books];
    const existingIds = new Set(books.map((b) => b.id));
    CURATED_STARTER_BOOKS.forEach((b) => {
      if (!existingIds.has(b.id)) merged.push(b);
    });
    return merged;
  }, [books]);

  const subjectOptions = useMemo(() => {
    const subs = new Set<string>();
    allBooks.forEach((b) => {
      if (selectedGrade === 'all' || b.classGrade === selectedGrade) {
        subs.add(b.subject);
      }
    });
    return ['ALL', ...Array.from(subs)];
  }, [allBooks, selectedGrade]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBooks.filter((book) => {
      if (selectedGrade !== 'all' && book.classGrade !== selectedGrade) return false;
      if (selectedSubject !== 'ALL' && book.subject !== selectedSubject) return false;
      if (onlyBookmarked && !bookmarks.includes(book.id)) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.subject.toLowerCase().includes(q) ||
        (book.author || '').toLowerCase().includes(q) ||
        (book.summary || '').toLowerCase().includes(q)
      );
    });
  }, [allBooks, selectedGrade, selectedSubject, onlyBookmarked, bookmarks, searchQuery]);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  };

  const categoryLabel = (cat: LibraryBook['category']) => {
    if (cat === 'textbook') return isBn ? 'পাঠ্যবই' : 'Textbook';
    if (cat === 'guide') return isBn ? 'গাইড' : 'Guide';
    if (cat === 'notes') return isBn ? 'নোটস' : 'Notes';
    return isBn ? 'সূত্র শিট' : 'Formula';
  };

  const gradeBadge = (g: LibraryClassGrade) => {
    const found = CLASS_GRADES.find((c) => c.id === g);
    return found ? (isBn ? found.labelBn : found.labelEn) : `Class ${g}`;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="fm-hero p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-extrabold flex items-center gap-2.5">
            <BookOpen className="w-6 h-6" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'স্মার্ট বুক লাইব্রেরি (৬ষ্ঠ–দ্বাদশ শ্রেণি)' : 'Smart Study Library (Class 6–12)'}</span>
          </h1>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? '৬ষ্ঠ থেকে দ্বাদশ শ্রেণির পাঠ্যবই, সূত্র ও ক্রিয়েটরের আপলোড করা PDF ও অধ্যায় নোট — সব একই শেলফে অ্যানিমেটেড ৩ডি প্রিভিউ ও ইন-বিল্ট রিডারসহ।'
              : 'Browse Class 6–12 books, formulas, and Creator-uploaded PDFs & chapter notes on an interactive 3D bookshelf with built-in reader.'}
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
              <span>{isBn ? 'নতুন বই আপলোড করুন' : 'Upload Book'}</span>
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

      {/* Class 6–12 Selector & Search Toolbar */}
      <section className="fm-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CLASS_GRADES.map((g) => {
            const active = selectedGrade === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGrade(g.id);
                  setSelectedSubject('ALL');
                }}
                className="px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-all whitespace-nowrap"
                style={{
                  background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                  color: active ? 'var(--fm-accent-text)' : 'var(--fm-text)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                }}
              >
                {isBn ? g.labelBn : g.labelEn}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            {subjectOptions.map((sub) => {
              const active = selectedSubject === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubject(sub)}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  style={{
                    background: active ? 'var(--fm-accent-soft)' : 'transparent',
                    color: active ? 'var(--fm-cyan)' : 'var(--fm-muted)',
                    borderColor: active ? 'var(--fm-cyan)' : 'var(--fm-line)',
                  }}
                >
                  {sub === 'ALL' ? (isBn ? 'সব বিষয়' : 'All Subjects') : sub}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--fm-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'বই বা লেখকের নাম খুঁজুন...' : 'Search book, subject, author...'}
              className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </section>

      {/* Animated 3D Bookshelf Grid */}
      {filteredBooks.length === 0 ? (
        <div className="fm-card p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto opacity-50" style={{ color: 'var(--fm-muted)' }} />
          <div className="text-sm font-bold">
            {isBn ? 'এই ফিল্টারে কোনো বই পাওয়া যায়নি' : 'No books matched your filters'}
          </div>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'অন্য শ্রেণি বা বিষয় বেছে নিন, অথবা সার্চ পরিষ্কার করুন।'
              : 'Try selecting another class or clearing your search query.'}
          </p>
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
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold border"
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
                        className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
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
                          : 'Curated academic book & chapter notes ready to study.')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t text-[11px]" style={{ borderColor: 'var(--fm-line)' }}>
                      <div className="flex items-center gap-2 font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                        <span>{categoryLabel(book.category)}</span>
                        {book.pagesCount ? <span>· {book.pagesCount}p</span> : null}
                        {!book.isStarter && (
                          <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--fm-cyan)' }}>
                            <Cloud className="w-3 h-3" />
                          </span>
                        )}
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

                  {activeBook.fileUrl && (
                    <a
                      href={activeBook.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{isBn ? 'PDF খুলুন' : 'Open PDF'}</span>
                    </a>
                  )}

                  {activeBook.fileDataUrl && (
                    <a
                      href={activeBook.fileDataUrl}
                      download={`${activeBook.title.slice(0, 40)}.pdf`}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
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
