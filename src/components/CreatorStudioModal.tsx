import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AcademicLevel,
  CreatorContentPack,
  CreatorContentType,
  CreatorQuestionItem,
  Language,
} from '../types';
import { BATCH_CATALOG } from '../utils/storage';

interface CreatorStudioModalProps {
  language: Language;
  packs: CreatorContentPack[];
  onSavePack: (pack: CreatorContentPack) => void;
  onDeletePack: (id: string) => void;
  onClose: () => void;
}

function parseRawContentToItems(
  rawText: string,
  targetType: CreatorContentType
): CreatorQuestionItem[] {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  // 1. Try JSON import first
  if (clean.startsWith('[') || clean.startsWith('{')) {
    try {
      const parsed = JSON.parse(clean);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : Array.isArray(parsed?.questions)
            ? parsed.questions
            : null;
      if (arr && arr.length > 0) {
        return arr.map((row: Record<string, unknown>, idx: number) => ({
          id: `citem-${Date.now()}-${idx}`,
          type: (row.type as CreatorContentType) || targetType,
          question: String(row.question || row.stem || row.title || `Item ${idx + 1}`),
          options: Array.isArray(row.options) ? row.options.map(String) : undefined,
          correctIndex: typeof row.correctIndex === 'number' ? row.correctIndex : 0,
          answer: String(row.answer || row.solution || row.content || ''),
          subQuestions: Array.isArray(row.subQuestions) ? row.subQuestions.map(String) : undefined,
          explanation: row.explanation ? String(row.explanation) : undefined,
        }));
      }
    } catch {
      // Fallback to text/csv parser
    }
  }

  // 2. Try CSV (question,optA,optB,optC,optD,correctIndex(0-3 or A-D),explanation)
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
  if (targetType === 'mcq' && lines.length >= 1 && lines[0].includes(',') && !lines[0].includes('?')) {
    const dataLines = lines[0].toLowerCase().includes('question') ? lines.slice(1) : lines;
    const csvItems: CreatorQuestionItem[] = [];
    for (let i = 0; i < dataLines.length; i++) {
      const cols = dataLines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length >= 5) {
        const rawAns = (cols[5] || '0').toUpperCase();
        let correctIndex = 0;
        if (rawAns === 'B' || rawAns === '1') correctIndex = 1;
        else if (rawAns === 'C' || rawAns === '2') correctIndex = 2;
        else if (rawAns === 'D' || rawAns === '3') correctIndex = 3;
        const options = cols.slice(1, 5);
        csvItems.push({
          id: `citem-${Date.now()}-${i}`,
          type: 'mcq',
          question: cols[0],
          options,
          correctIndex,
          answer: options[correctIndex] || '',
          explanation: cols[6] || '',
        });
      }
    }
    if (csvItems.length > 0) return csvItems;
  }

  // 3. Smart Block Parser (TXT / MD)
  const blocks = clean
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (targetType === 'note') {
    return blocks.map((blk, idx) => {
      const blkLines = blk.split('\n');
      const heading = blkLines[0].replace(/^#+\s*/, '').trim();
      const body = blkLines.slice(1).join('\n').trim() || blk;
      return {
        id: `citem-${Date.now()}-${idx}`,
        type: 'note',
        question: heading.slice(0, 120) || `Study Note ${idx + 1}`,
        answer: body,
      };
    });
  }

  if (targetType === 'mcq') {
    const items: CreatorQuestionItem[] = [];
    blocks.forEach((blk, idx) => {
      const blkLines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
      if (blkLines.length === 0) return;
      const qLine = blkLines[0].replace(/^(\d+[\.)]|Q\d*[:.])\s*/i, '').trim();
      const optRegex = /^([A-Da-dক-ঘ])[\).:\-]\s*(.+)$/;
      const options: string[] = [];
      let correctIndex = 0;
      let explanation = '';

      for (let i = 1; i < blkLines.length; i++) {
        const line = blkLines[i];
        const m = line.match(optRegex);
        if (m && options.length < 4) {
          options.push(m[2].trim());
        } else if (/^(ans|answer|উত্তর|সঠিক)\s*[:\-]/i.test(line)) {
          const val = line.split(/[:\-]/).slice(1).join(':').trim().toUpperCase();
          if (val.startsWith('B') || val.startsWith('খ') || val === '2') correctIndex = 1;
          else if (val.startsWith('C') || val.startsWith('গ') || val === '3') correctIndex = 2;
          else if (val.startsWith('D') || val.startsWith('ঘ') || val === '4') correctIndex = 3;
          else correctIndex = 0;
        } else if (/^(exp|explanation|ব্যাখ্যা)\s*[:\-]/i.test(line)) {
          explanation = line.split(/[:\-]/).slice(1).join(':').trim();
        }
      }

      if (qLine && options.length >= 2) {
        while (options.length < 4) options.push('—');
        items.push({
          id: `citem-${Date.now()}-${idx}`,
          type: 'mcq',
          question: qLine,
          options,
          correctIndex,
          answer: options[correctIndex] || options[0],
          explanation: explanation || undefined,
        });
      }
    });
    if (items.length > 0) return items;
  }

  // CQ / SQ structured fallback
  return blocks.map((blk, idx) => {
    const blkLines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    const stem = blkLines[0].replace(/^(\d+[\.)]|উদ্দীপক[:.]?|Q[:.]?)\s*/i, '').trim();
    const subs = blkLines.slice(1).filter((l) => /^[(\[?(কখগঘabcd][)\].:-]/i.test(l));
    const answerLines = blkLines
      .slice(1)
      .filter((l) => !/^[(\[?(কখগঘabcd][)\].:-]/i.test(l))
      .join('\n');

    return {
      id: `citem-${Date.now()}-${idx}`,
      type: targetType,
      question: stem || `Question ${idx + 1}`,
      subQuestions: subs.length > 0 ? subs : undefined,
      answer: answerLines || blkLines.slice(1).join('\n') || 'See teacher guidance.',
    };
  });
}

export const CreatorStudioModal: React.FC<CreatorStudioModalProps> = ({
  language,
  packs,
  onSavePack,
  onDeletePack,
  onClose,
}) => {
  const isBn = language === 'bn';
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [level, setLevel] = useState<AcademicLevel>('hsc');
  const [batchTag, setBatchTag] = useState('Public / All');
  const [contentType, setContentType] = useState<CreatorContentType>('mcq');
  const [rawText, setRawText] = useState('');
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [previewItems, setPreviewItems] = useState<CreatorQuestionItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    const txt = await file.text();
    setRawText(txt);
    const parsed = parseRawContentToItems(txt, contentType);
    setPreviewItems(parsed);
    setStatusMsg(
      isBn
        ? `${file.name} থেকে ${parsed.length}টি আইটেম অটো-কনভার্ট হয়েছে!`
        : `Auto-converted ${parsed.length} items from ${file.name}!`
    );
  };

  const handleAutoConvert = () => {
    const parsed = parseRawContentToItems(rawText, contentType);
    setPreviewItems(parsed);
    setStatusMsg(
      parsed.length > 0
        ? isBn
          ? `${parsed.length}টি ${contentType.toUpperCase()} আইটেম প্রস্তুত হয়েছে।`
          : `Parsed ${parsed.length} ${contentType.toUpperCase()} items ready to publish.`
        : isBn
          ? 'প্রশ্ন বা নোট প্যারাগ্রাফ আকারে (ফাঁকা লাইন দিয়ে আলাদা করে) লিখুন।'
          : 'Separate items with blank lines to parse cleanly.'
    );
  };

  const handlePublishPack = () => {
    const items = previewItems.length > 0 ? previewItems : parseRawContentToItems(rawText, contentType);
    if (!title.trim() || items.length === 0) {
      setStatusMsg(isBn ? 'শিরোনাম ও অন্তত ১টি কনভার্টেড আইটেম প্রয়োজন।' : 'Please enter a title and at least 1 converted item.');
      return;
    }
    const pack: CreatorContentPack = {
      id: `pack-${Date.now()}`,
      title: title.trim(),
      subject: subject.trim() || 'General',
      level,
      batchTag: batchTag.trim() || 'Public / All',
      contentType,
      items,
      rawSourceName: sourceFileName || undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onSavePack(pack);
    setTitle('');
    setRawText('');
    setSourceFileName('');
    setPreviewItems([]);
    setStatusMsg(isBn ? 'নতুন কনটেন্ট প্যাক সফলভাবে পাবলিশ হয়েছে!' : 'Content pack published to Study Hub!');
  };

  return (
    <div
      className="no-print fixed inset-0 z-[195] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="fm-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--fm-surface)' }}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--fm-line)' }}>
          <div>
            <h2 className="font-display text-xl font-extrabold flex items-center gap-2">
              <Layers className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'ক্রিয়েটর কনটেন্ট ও অটো-কনভার্টার স্টুডিও' : 'Creator Content & Auto-Converter Studio'}</span>
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'যেকোনো .txt, .md, .csv, .json ফাইল আপলোড বা লেখা পেস্ট করে সাথে সাথে MCQ, CQ, SQ ও নোটে রূপান্তর করুন।'
                : 'Upload .txt, .md, .csv, .json files or paste raw text to auto-convert into MCQ, CQ, SQ & Study Notes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer hover:opacity-80"
            style={{ background: 'var(--fm-input)', color: 'var(--fm-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Upload & Convert Column */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কনটেন্ট শিরোনাম' : 'Pack Title'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isBn ? 'যেমন: ভেক্টর স্পেশাল ২০ MCQ' : 'e.g., Physics Vector MCQ Set'}
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বিষয় (Subject)' : 'Subject'}
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Physics / Biology / Math"
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'একাডেমিক স্তর' : 'Academic Level'}
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as AcademicLevel)}
                  className="fm-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="junior">{isBn ? 'নিম্ন মাধ্যমিক' : 'Junior (6-8)'}</option>
                  <option value="ssc">SSC</option>
                  <option value="hsc">HSC</option>
                  <option value="admission">{isBn ? 'এডমিশন' : 'Admission'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ফরম্যাট ধরন' : 'Content Type'}
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as CreatorContentType)}
                  className="fm-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="mcq">MCQ</option>
                  <option value="cq">CQ (সৃজনশীল)</option>
                  <option value="sq">SQ (সংক্ষিপ্ত)</option>
                  <option value="note">Study Notes</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ব্যাচ ট্যাগ' : 'Batch Access'}
                </label>
                <select
                  value={batchTag}
                  onChange={(e) => setBatchTag(e.target.value)}
                  className="fm-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="Public / All">{isBn ? 'সবার জন্য' : 'Public / All'}</option>
                  {BATCH_CATALOG.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="fm-btn-secondary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{isBn ? 'ফাইল আপলোড (.txt/.md/.csv/.json)' : 'Upload File (.txt/.md/.csv/.json)'}</span>
                <input
                  type="file"
                  accept=".txt,.md,.csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {sourceFileName && (
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--fm-green)' }}>
                  {sourceFileName}
                </span>
              )}
            </div>

            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isBn
                  ? 'এখানে প্রশ্ন/নোট পেস্ট করুন (একটি প্রশ্নের পর এক লাইন ফাঁকা দিন):\n1. বলের SI একক কী?\nA) নিউটন\nB) জুল\nC) ওয়াট\nD) প্যাস্কেল\nAns: A\nExp: F = ma অনুযায়ী kg·m/s² = নিউটন।'
                  : 'Paste raw questions or notes here (separate blocks with a blank line)...'
              }
              className="fm-input w-full px-3.5 py-2.5 text-xs font-mono"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAutoConvert}
                className="fm-btn-secondary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--fm-cyan)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isBn ? 'অটো-কনভার্ট প্রিভিউ' : 'Auto-Convert Preview'}</span>
              </button>
              <button
                type="button"
                onClick={handlePublishPack}
                className="fm-btn-primary px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'পাবলিশ করুন' : 'Publish to Study Hub'}</span>
              </button>
            </div>

            {statusMsg && (
              <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--fm-green)' }}>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {previewItems.length > 0 && (
              <div className="p-3 rounded-xl border space-y-2 max-h-44 overflow-y-auto" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                  {isBn ? `প্রিভিউ (${previewItems.length}টি আইটেম):` : `Preview (${previewItems.length} items):`}
                </div>
                {previewItems.map((it, idx) => (
                  <div key={it.id} className="text-xs border-b pb-1.5 last:border-b-0" style={{ borderColor: 'var(--fm-line)' }}>
                    <div className="font-semibold">
                      {idx + 1}. {it.question}
                    </div>
                    {it.options && (
                      <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                        ✓ {it.options[it.correctIndex ?? 0]}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Published Packs Column */}
          <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l pt-4 lg:pt-0 lg:pl-5" style={{ borderColor: 'var(--fm-line)' }}>
            <h3 className="font-display text-sm font-extrabold flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? `পাবলিশড কনটেন্ট প্যাক (${packs.length})` : `Published Packs (${packs.length})`}</span>
            </h3>
            {packs.length === 0 ? (
              <div className="p-5 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো কোনো ক্রিয়েটর প্যাক পাবলিশ করা হয়নি।' : 'No creator packs published yet.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {packs.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl border flex items-start justify-between gap-2"
                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{p.title}</div>
                      <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                        {p.level.toUpperCase()} · {p.subject} · {p.contentType.toUpperCase()} · {p.items.length} items
                      </div>
                      <div className="text-[10px] mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                        Batch: {p.batchTag}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeletePack(p.id)}
                      className="p-1.5 rounded-lg cursor-pointer hover:opacity-80 shrink-0"
                      style={{ color: 'var(--fm-red)' }}
                      title="Delete pack"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Batch Access Codes Directory for Creator */}
            <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isBn ? 'ব্যাচ অ্যাক্সেস কোডসমূহ (ছাত্রদের দিন)' : 'Batch Access Codes Directory'}</span>
              </div>
              <p className="text-[10px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'ছাত্র-ছাত্রীরা "স্টাডি ও একাডেমিক → ব্যাচ অ্যাক্সেস" বা "সেটিংস"-এ এই কোড দিয়ে প্রাইভেট প্যাক আনলক করবে:'
                  : 'Students enter these codes in Study & Academic → Batch Access or Preferences:'}
              </p>
              <div className="space-y-1.5">
                {BATCH_CATALOG.map((b) => (
                  <div
                    key={b.code}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px]"
                    style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-surface)' }}
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>{b.code}</span>
                      <span className="ml-2 truncate" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? b.titleBn : b.titleEn}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(b.code);
                        setCopiedCode(b.code);
                        window.setTimeout(() => setCopiedCode(null), 1500);
                      }}
                      className="p-1 rounded cursor-pointer shrink-0"
                      style={{ color: copiedCode === b.code ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                      title="Copy Batch Code"
                    >
                      {copiedCode === b.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
