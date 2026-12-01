import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileDown,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AcademicLevel,
  CreatorContentPack,
  CreatorContentType,
  CreatorExamSettings,
  CreatorQuestionItem,
  Language,
} from '../types';
import {
  type BatchCatalogItem,
  getAllBatches,
  loadCustomBatches,
  saveCustomBatches,
} from '../utils/storage';

interface CreatorStudioModalProps {
  language: Language;
  packs: CreatorContentPack[];
  onSavePack: (pack: CreatorContentPack) => void;
  onDeletePack: (id: string) => void;
  onClose: () => void;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

// Smart parser for Text, Markdown, CSV, and JSON with LaTeX preservation
export function parseRawContentToItems(
  rawText: string,
  targetType: CreatorContentType
): CreatorQuestionItem[] {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  // 1. JSON Import Check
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
        return arr.map((row: Record<string, unknown>, idx: number) => {
          let opts: string[] | undefined = Array.isArray(row.options)
            ? row.options.map(String)
            : undefined;
          let correctIndex = typeof row.correctIndex === 'number' ? row.correctIndex : 0;
          const ans = String(row.answer || row.solution || row.content || '');

          if (targetType === 'mcq' && (!opts || opts.length < 2)) {
            // Try extracting options if buried in answer or question
            opts = ['Option A', 'Option B', 'Option C', 'Option D'];
          }

          return {
            id: `citem-${Date.now()}-${idx}`,
            type: (row.type as CreatorContentType) || targetType,
            question: String(row.question || row.stem || row.title || `Question ${idx + 1}`),
            options: opts,
            correctIndex,
            answer: ans || (opts && opts[correctIndex] ? opts[correctIndex] : ''),
            subQuestions: Array.isArray(row.subQuestions) ? row.subQuestions.map(String) : undefined,
            explanation: row.explanation ? String(row.explanation) : undefined,
          };
        });
      }
    } catch {
      // Fall through to text/block parser
    }
  }

  // 2. CSV Line Parser
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
  if (targetType === 'mcq' && lines.length >= 1 && lines[0].includes(',') && !lines[0].includes('?')) {
    const dataLines = lines[0].toLowerCase().includes('question') ? lines.slice(1) : lines;
    const csvItems: CreatorQuestionItem[] = [];
    for (let i = 0; i < dataLines.length; i++) {
      const cols = dataLines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length >= 5) {
        const rawAns = (cols[5] || '0').toUpperCase();
        let correctIndex = 0;
        if (rawAns === 'B' || rawAns === '1' || rawAns === 'খ') correctIndex = 1;
        else if (rawAns === 'C' || rawAns === '2' || rawAns === 'গ') correctIndex = 2;
        else if (rawAns === 'D' || rawAns === '3' || rawAns === 'ঘ') correctIndex = 3;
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

  // 3. Smart Block Parser (TXT / Markdown)
  // Split by double line breaks or question number patterns (e.g., "1.", "Q1:", "১.")
  let rawBlocks = clean.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);

  // If there are no double linebreaks, try splitting by question numbering: "\n(?=\d+[\.\)]|\(\d+\)|Q\d+[:\.])"
  if (rawBlocks.length <= 1 && clean.length > 60) {
    const splitByNum = clean.split(/\n(?=(?:Q?\d+|[১-৯]+)[\.\)]|\(\d+\))/i).map((b) => b.trim()).filter(Boolean);
    if (splitByNum.length > 1) {
      rawBlocks = splitByNum;
    }
  }

  if (targetType === 'note') {
    return rawBlocks.map((blk, idx) => {
      const blkLines = blk.split('\n');
      const heading = blkLines[0].replace(/^#+\s*/, '').trim();
      const body = blkLines.slice(1).join('\n').trim() || blk;
      return {
        id: `citem-${Date.now()}-${idx}`,
        type: 'note',
        question: heading.slice(0, 160) || `Study Note ${idx + 1}`,
        answer: body,
      };
    });
  }

  if (targetType === 'mcq') {
    const items: CreatorQuestionItem[] = [];

    rawBlocks.forEach((blk, idx) => {
      const blkLines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
      if (blkLines.length === 0) return;

      // Extract Question Text from top lines
      let qText = '';
      const contentLines: string[] = [];
      const optionPrefixRegex = /^[\(\[]?([A-Da-dক-ঘ1-4])[\)\]\.\:\-]\s*(.+)$/;

      for (let i = 0; i < blkLines.length; i++) {
        const line = blkLines[i];
        if (!qText && !optionPrefixRegex.test(line) && !/^(ans|answer|উত্তর|সঠিক|exp|explanation|ব্যাখ্যা)[:\-]/i.test(line)) {
          qText = line.replace(/^(\d+[\.\)]|[১-৯]+[\.\)]|Q\d*[:\.])\s*/i, '').trim();
        } else {
          contentLines.push(line);
        }
      }

      if (!qText && blkLines[0]) {
        qText = blkLines[0].replace(/^(\d+[\.\)]|[১-৯]+[\.\)]|Q\d*[:\.])\s*/i, '').trim();
      }

      const options: string[] = [];
      let correctIndex = 0;
      let explanation = '';

      // Check for single-line multi-options: e.g. "A) opt1 B) opt2 C) opt3 D) opt4" or "(ক) opt1 (খ) opt2 ..."
      const joinedContent = contentLines.join('\n');
      const inlineOptRegex = /(?:\(|\[)?([A-Da-dক-ঘ1-4])(?:\)|\]|\.|\:|\-)\s*([^\n\(\[A-Da-dক-ঘ1-4]+)/g;
      const inlineMatches = Array.from(joinedContent.matchAll(inlineOptRegex));

      if (inlineMatches.length >= 4) {
        for (let m = 0; m < 4; m++) {
          options.push(inlineMatches[m][2].trim());
        }
      } else {
        // Line-by-line option scanning
        for (const line of contentLines) {
          const m = line.match(optionPrefixRegex);
          if (m && options.length < 4) {
            options.push(m[2].trim());
          } else if (/^(ans|answer|উত্তর|সঠিক)\s*[:\-]/i.test(line)) {
            const val = line.split(/[:\-]/).slice(1).join(':').trim().toUpperCase();
            if (val.startsWith('B') || val.startsWith('খ') || val === '2' || val === '২') correctIndex = 1;
            else if (val.startsWith('C') || val.startsWith('গ') || val === '3' || val === '৩') correctIndex = 2;
            else if (val.startsWith('D') || val.startsWith('ঘ') || val === '4' || val === '৪') correctIndex = 3;
            else correctIndex = 0;
          } else if (/^(exp|explanation|ব্যাখ্যা)\s*[:\-]/i.test(line)) {
            explanation = line.split(/[:\-]/).slice(1).join(':').trim();
          }
        }
      }

      // If still fewer than 4 options, look at raw lines inside the block as fallback
      if (options.length < 2 && contentLines.length >= 4) {
        for (let i = 0; i < Math.min(4, contentLines.length); i++) {
          const cleanedOpt = contentLines[i].replace(/^[\(\[]?[A-Da-dক-ঘ1-4][\)\]\.\:\-]\s*/, '').trim();
          if (cleanedOpt && !/^(ans|exp|উত্তর|ব্যাখ্যা)/i.test(cleanedOpt)) {
            options.push(cleanedOpt);
          }
        }
      }

      // Pad options to 4 if at least 2 were found
      if (options.length >= 2) {
        while (options.length < 4) {
          options.push(options.length === 2 ? 'অপশন ৩' : 'অপশন ৪');
        }

        items.push({
          id: `citem-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'mcq',
          question: qText || `Question ${idx + 1}`,
          options,
          correctIndex,
          answer: options[correctIndex] || options[0],
          explanation: explanation || undefined,
        });
      }
    });

    if (items.length > 0) return items;
  }

  // 4. CQ / SQ / Structured Fallback
  return rawBlocks.map((blk, idx) => {
    const blkLines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    const stem = blkLines[0].replace(/^(\d+[\.\)]|[১-৯]+[\.\)]|উদ্দীপক[:.]?|Q[:.]?)\s*/i, '').trim();
    const subs = blkLines.slice(1).filter((l) => /^[(\[?(কখগঘabcd1-4][)\].:-]/i.test(l));
    const answerLines = blkLines
      .slice(1)
      .filter((l) => !/^[(\[?(কখগঘabcd1-4][)\].:-]/i.test(l))
      .join('\n');

    return {
      id: `citem-${Date.now()}-${idx}`,
      type: targetType,
      question: stem || `Question ${idx + 1}`,
      subQuestions: subs.length > 0 ? subs : undefined,
      answer: answerLines || blkLines.slice(1).join('\n') || 'সঠিক উত্তর/নির্দেশনা সংরক্ষিত নেই।',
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

  // Navigation tab in Creator Studio
  const [studioTab, setStudioTab] = useState<'editor' | 'ai' | 'settings'>('editor');
  const [panelView, setPanelView] = useState<'packs' | 'batches'>('packs');
  const [packFilter, setPackFilter] = useState<'published' | 'draft'>('published');
  const [packSearch, setPackSearch] = useState('');

  // Editing Pack Fields
  const [packId, setPackId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [level, setLevel] = useState<AcademicLevel>('hsc');
  const [batchTag, setBatchTag] = useState('Public / All');
  const [contentType, setContentType] = useState<CreatorContentType>('mcq');
  const [rawText, setRawText] = useState('');
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [previewItems, setPreviewItems] = useState<CreatorQuestionItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Exam Settings
  const [examDuration, setExamDuration] = useState<number>(15);
  const [examMarks, setExamMarks] = useState<number>(1);
  const [examNegative, setExamNegative] = useState<number>(0.25);
  const [examShuffle, setExamShuffle] = useState<boolean>(true);
  const [packStatus, setPackStatus] = useState<'published' | 'draft'>('published');

  // AI Topic Generator States
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState<number>(10);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Dynamic Batch Manager States
  const [allBatchesList, setAllBatchesList] = useState<BatchCatalogItem[]>(() => getAllBatches());
  const [customBatchesList, setCustomBatchesList] = useState<BatchCatalogItem[]>(() => loadCustomBatches());
  const [newBatchCode, setNewBatchCode] = useState('');
  const [newBatchTag, setNewBatchTag] = useState('');
  const [newBatchTitleBn, setNewBatchTitleBn] = useState('');
  const [newBatchTitleEn, setNewBatchTitleEn] = useState('');
  const [newBatchLevel, setNewBatchLevel] = useState<AcademicLevel>('hsc');
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [copiedBatchCode, setCopiedBatchCode] = useState<string | null>(null);

  useEffect(() => {
    setAllBatchesList(getAllBatches());
  }, [customBatchesList]);

  // Handle parsing text into preview items
  const handleAutoConvert = () => {
    const parsed = parseRawContentToItems(rawText, contentType);
    setPreviewItems(parsed);
    if (parsed.length > 0) {
      setStatusMsg({
        text: isBn
          ? `${parsed.length}টি ${contentType.toUpperCase()} আইটেম সফলভাবে কনভার্ট হয়েছে!`
          : `Successfully converted ${parsed.length} ${contentType.toUpperCase()} items!`,
        type: 'success',
      });
    } else {
      setStatusMsg({
        text: isBn
          ? 'কনভার্ট করার মতো প্রশ্ন পাওয়া যায়নি। এক লাইনে প্রশ্ন এবং পরের লাইনগুলোতে ৪টি অপশন (ক/খ/গ/ঘ বা A/B/C/D) দিন।'
          : 'Could not parse questions. Ensure questions and 4 options (A/B/C/D) are separated by lines.',
        type: 'error',
      });
    }
  };

  // Handle File Upload (.txt, .md, .csv, .json, .pdf)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }

    try {
      const txt = await file.text();
      setRawText(txt);
      const parsed = parseRawContentToItems(txt, contentType);
      setPreviewItems(parsed);
      setStatusMsg({
        text: isBn
          ? `${file.name} থেকে ${parsed.length}টি আইটেম অটো-কনভার্ট হয়েছে!`
          : `Auto-converted ${parsed.length} items from ${file.name}!`,
        type: 'success',
      });
    } catch {
      setStatusMsg({
        text: isBn ? 'ফাইলটি পড়তে সমস্যা হয়েছে।' : 'Failed to read file content.',
        type: 'error',
      });
    }
  };

  // Handle AI Question Generation
  const handleGenerateWithAI = async () => {
    if (!aiTopic.trim()) {
      setStatusMsg({
        text: isBn ? 'অনুগ্রহ করে অধ্যায় বা টপিকের নাম লিখুন।' : 'Please enter chapter or topic name.',
        type: 'error',
      });
      return;
    }

    setAiBusy(true);
    setStatusMsg(null);

    try {
      const promptCombined = `${aiTopic.trim()}${aiCustomPrompt.trim() ? `. Focus: ${aiCustomPrompt.trim()}` : ''}`;
      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: contentType === 'mcq' ? 'mcq' : contentType === 'cq' ? 'cq' : 'notes',
          subject,
          academicLevel: level,
          language: isBn ? 'bn' : 'en',
          count: aiCount,
          prompt: promptCombined,
        }),
      });

      if (!res.ok) {
        throw new Error(`AI Server responded with ${res.status}`);
      }

      const data = await res.json();
      const rawQuestions = Array.isArray(data?.questions)
        ? data.questions
        : Array.isArray(data?.mcqs)
          ? data.mcqs
          : null;

      if (contentType === 'mcq' && rawQuestions && rawQuestions.length > 0) {
        const generatedItems: CreatorQuestionItem[] = rawQuestions.map((q: any, i: number) => {
          const opts: string[] = Array.isArray(q.options) && q.options.length >= 2
            ? q.options.slice(0, 4)
            : ['অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ'];
          while (opts.length < 4) opts.push('—');
          const correctIdx = typeof q.correctIndex === 'number' ? q.correctIndex : 0;
          return {
            id: `ai-item-${Date.now()}-${i}`,
            type: 'mcq',
            question: q.question || `Question ${i + 1}`,
            options: opts,
            correctIndex: correctIdx,
            answer: opts[correctIdx] || opts[0],
            explanation: q.explanation || '',
          };
        });

        setPreviewItems(generatedItems);
        // Also build readable text in the editor
        const formattedText = generatedItems
          .map((item, idx) => {
            const letter = ['A', 'B', 'C', 'D'][item.correctIndex ?? 0] || 'A';
            return `${idx + 1}. ${item.question}\nA) ${item.options?.[0]}\nB) ${item.options?.[1]}\nC) ${item.options?.[2]}\nD) ${item.options?.[3]}\nAns: ${letter}\nExp: ${item.explanation || ''}`;
          })
          .join('\n\n');
        setRawText(formattedText);
        if (!title.trim()) {
          setTitle(`${aiTopic.trim()} — ${aiCount} MCQ`);
        }
        setStudioTab('editor');
        setStatusMsg({
          text: isBn
            ? `AI সফলভাবে ${generatedItems.length}টি প্রশ্ন তৈরি করেছে! নিচে প্রিভিউ ও এডিট করুন।`
            : `AI generated ${generatedItems.length} questions! Review and edit below.`,
          type: 'success',
        });
      } else if (data?.text) {
        const parsed = parseRawContentToItems(data.text, contentType);
        setRawText(data.text);
        setPreviewItems(parsed);
        setStudioTab('editor');
        setStatusMsg({
          text: isBn ? 'AI থেকে কনটেন্ট প্রস্তুত করা হয়েছে!' : 'Content generated from AI!',
          type: 'success',
        });
      }
    } catch (err) {
      console.error(err);
      setStatusMsg({
        text: isBn
          ? 'AI সার্ভার থেকে প্রশ্ন জেনারেট করা যায়নি। নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।'
          : 'Could not generate questions via AI. Please check server connection.',
        type: 'error',
      });
    } finally {
      setAiBusy(false);
    }
  };

  // Inline Preview Item Updates
  const handleUpdateItemQuestion = (index: number, newQuestion: string) => {
    setPreviewItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], question: newQuestion };
      return next;
    });
  };

  const handleUpdateItemOption = (itemIndex: number, optionIndex: number, newText: string) => {
    setPreviewItems((prev) => {
      const next = [...prev];
      const curOptions = [...(next[itemIndex].options || ['', '', '', ''])];
      curOptions[optionIndex] = newText;
      next[itemIndex] = {
        ...next[itemIndex],
        options: curOptions,
        answer: curOptions[next[itemIndex].correctIndex ?? 0] || '',
      };
      return next;
    });
  };

  const handleSetCorrectIndex = (itemIndex: number, correctIdx: number) => {
    setPreviewItems((prev) => {
      const next = [...prev];
      const curOptions = next[itemIndex].options || [];
      next[itemIndex] = {
        ...next[itemIndex],
        correctIndex: correctIdx,
        answer: curOptions[correctIdx] || '',
      };
      return next;
    });
  };

  const handleUpdateItemExplanation = (itemIndex: number, newExp: string) => {
    setPreviewItems((prev) => {
      const next = [...prev];
      next[itemIndex] = { ...next[itemIndex], explanation: newExp };
      return next;
    });
  };

  const handleDeleteItem = (index: number) => {
    setPreviewItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddNewEmptyItem = () => {
    const newItem: CreatorQuestionItem = {
      id: `citem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: contentType,
      question: isBn ? 'নতুন প্রশ্ন লিখুন...' : 'Enter new question here...',
      options: contentType === 'mcq' ? ['অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ'] : undefined,
      correctIndex: 0,
      answer: '',
      explanation: '',
    };
    setPreviewItems((prev) => [...prev, newItem]);
  };

  // Publish / Save Pack
  const handlePublishPack = (forcedStatus?: 'published' | 'draft') => {
    const finalStatus = forcedStatus || packStatus;
    const items = previewItems.length > 0 ? previewItems : parseRawContentToItems(rawText, contentType);

    if (!title.trim() || items.length === 0) {
      setStatusMsg({
        text: isBn ? 'শিরোনাম এবং অন্তত ১টি প্রশ্ন/আইটেম প্রয়োজন।' : 'Please enter pack title and at least 1 item.',
        type: 'error',
      });
      return;
    }

    const examSettings: CreatorExamSettings = {
      durationMinutes: examDuration,
      marksPerQuestion: examMarks,
      negativeMarks: examNegative,
      shuffleOptions: examShuffle,
    };

    const pack: CreatorContentPack = {
      id: packId || `pack-${Date.now()}`,
      title: title.trim(),
      subject: subject.trim() || 'General',
      level,
      batchTag: batchTag.trim() || 'Public / All',
      contentType,
      items,
      rawSourceName: sourceFileName || undefined,
      examSettings,
      status: finalStatus,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    onSavePack(pack);
    setPackId(null);
    setTitle('');
    setRawText('');
    setSourceFileName('');
    setPreviewItems([]);
    setStatusMsg({
      text: finalStatus === 'draft'
        ? (isBn ? 'ড্রাফট হিসেবে সংরক্ষণ করা হয়েছে!' : 'Saved as draft!')
        : (isBn ? 'নতুন কনটেন্ট প্যাক সফলভাবে পাবলিশ হয়েছে এবং ইউজারের কাছে নোটিফিকেশন পৌঁছেছে!' : 'Published live & broadcast to all users!'),
      type: 'success',
    });
  };

  // Edit existing pack
  const handleEditPack = (p: CreatorContentPack) => {
    setPackId(p.id);
    setTitle(p.title);
    setSubject(p.subject);
    setLevel(p.level);
    setBatchTag(p.batchTag);
    setContentType(p.contentType);
    setPreviewItems(p.items);
    if (p.examSettings) {
      setExamDuration(p.examSettings.durationMinutes || 15);
      setExamMarks(p.examSettings.marksPerQuestion || 1);
      setExamNegative(p.examSettings.negativeMarks || 0.25);
      setExamShuffle(Boolean(p.examSettings.shuffleOptions));
    }
    setPackStatus(p.status || 'published');
    setStudioTab('editor');
    setStatusMsg({
      text: isBn ? `"${p.title}" এডিটের জন্য লোড হয়েছে।` : `Loaded "${p.title}" for editing.`,
      type: 'success',
    });
  };

  // Duplicate pack
  const handleDuplicatePack = (p: CreatorContentPack) => {
    const dupe: CreatorContentPack = {
      ...p,
      id: `pack-${Date.now()}`,
      title: `${p.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onSavePack(dupe);
    setStatusMsg({
      text: isBn ? 'প্যাকটির একটি কপি তৈরি হয়েছে!' : 'Pack duplicated successfully!',
      type: 'success',
    });
  };

  // Export pack as JSON
  const handleExportPackJSON = (p: CreatorContentPack) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(p, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `${p.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_pack.json`);
    dlAnchor.click();
  };

  // Custom Batch Management
  const handleSaveCustomBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newBatchCode.trim().toUpperCase();
    if (!cleanCode) return;

    const newBatch: BatchCatalogItem = {
      code: cleanCode,
      tag: newBatchTag.trim() || cleanCode,
      titleBn: newBatchTitleBn.trim() || cleanCode,
      titleEn: newBatchTitleEn.trim() || cleanCode,
      level: newBatchLevel,
    };

    const updated = [...customBatchesList.filter((b) => b.code.toUpperCase() !== cleanCode), newBatch];
    setCustomBatchesList(updated);
    saveCustomBatches(updated);
    setNewBatchCode('');
    setNewBatchTag('');
    setNewBatchTitleBn('');
    setNewBatchTitleEn('');
    setShowBatchForm(false);
    setStatusMsg({
      text: isBn ? `নতুন ব্যাচ "${cleanCode}" সফলভাবে যুক্ত হয়েছে!` : `Batch "${cleanCode}" added!`,
      type: 'success',
    });
  };

  const handleDeleteCustomBatch = (code: string) => {
    const updated = customBatchesList.filter((b) => b.code.toUpperCase() !== code.toUpperCase());
    setCustomBatchesList(updated);
    saveCustomBatches(updated);
  };

  const filteredPacks = useMemo(() => {
    const q = packSearch.trim().toLowerCase();
    return packs
      .filter((p) => (packFilter === 'draft' ? p.status === 'draft' : p.status !== 'draft'))
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.subject.toLowerCase().includes(q) || p.batchTag.toLowerCase().includes(q));
  }, [packs, packFilter, packSearch]);

  return (
    <div
      className="no-print fixed inset-0 z-[195] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="fm-card w-full max-w-6xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--fm-surface)' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--fm-line)' }}>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold flex items-center gap-2.5">
              <Sparkles className="w-6 h-6" style={{ color: 'var(--fm-gold)' }} />
              <span>{isBn ? 'ক্রিয়েটর কনটেন্ট ও অটো-কনভার্টার স্টুডিও Pro' : 'Creator Content & Auto-Converter Studio Pro'}</span>
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'MCQ, CQ, SQ ও নোট অটো-কনভার্ট, AI টপিক জেনারেটর, পরীক্ষার টাইমার সেটিংস এবং রিয়েল-টাইম ব্যাচ পাবলিশিং'
                : 'Auto-convert MCQ/CQ, AI topic generation, exam timing controls, and instant multi-batch broadcasting.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer hover:opacity-80"
            style={{ background: 'var(--fm-input)', color: 'var(--fm-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <button
              type="button"
              onClick={() => setStudioTab('editor')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'editor' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'editor' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isBn ? 'কনভার্টার ও এডিটর' : 'Converter & Editor'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('ai')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'ai' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'ai' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{isBn ? 'AI টপিক জেনারেটর' : 'AI Topic Generator'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('settings')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'settings' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'settings' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{isBn ? 'পরীক্ষার সেটিংস' : 'Exam Settings'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePublishPack('draft')}
              className="fm-btn-secondary px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              {isBn ? 'ড্রাফট সেভ করুন' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={() => handlePublishPack('published')}
              className="fm-btn-primary px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isBn ? 'পাবলিশ করুন (Live Push)' : 'Publish Live to Users'}</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className="p-3 rounded-xl border text-xs font-semibold flex items-center gap-2"
            style={{
              background: statusMsg.type === 'success' ? 'rgba(78, 205, 196, 0.1)' : 'rgba(255, 107, 107, 0.1)',
              borderColor: statusMsg.type === 'success' ? 'var(--fm-green)' : 'var(--fm-red)',
              color: statusMsg.type === 'success' ? 'var(--fm-green)' : 'var(--fm-red)',
            }}
          >
            {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <X className="w-4 h-4 shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* 2-Column Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Editor / AI / Exam Settings */}
          <div className="lg:col-span-7 space-y-4">
            {/* Metadata Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'প্যাক শিরোনাম' : 'Pack Title'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isBn ? 'যেমন: ভেক্টর স্পেশাল ২০ MCQ' : 'e.g. Physics Vector 20 MCQ'}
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
                  placeholder="Physics / Biology / Chemistry"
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
                  className="fm-input w-full px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="junior">{isBn ? '৬ষ্ঠ–৮ম শ্রেণি' : 'Junior (6-8)'}</option>
                  <option value="ssc">SSC</option>
                  <option value="hsc">HSC</option>
                  <option value="admission">{isBn ? 'এডমিশন' : 'Admission'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'কনটেন্ট ধরন' : 'Content Type'}
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as CreatorContentType)}
                  className="fm-input w-full px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="mcq">MCQ (৪ অপশন কুইজ)</option>
                  <option value="cq">CQ (সৃজনশীল প্রশ্ন)</option>
                  <option value="sq">SQ (সংক্ষিপ্ত প্রশ্ন)</option>
                  <option value="note">Study Notes (লেকচার নোট)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ব্যাচ এক্সেস' : 'Batch Access'}
                </label>
                <select
                  value={batchTag}
                  onChange={(e) => setBatchTag(e.target.value)}
                  className="fm-input w-full px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="Public / All">{isBn ? 'সকলের জন্য (Public)' : 'Public / All'}</option>
                  {allBatchesList.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code} — {isBn ? b.titleBn : b.titleEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* TAB 1: Editor & File Converter */}
            {studioTab === 'editor' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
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
                  <button
                    type="button"
                    onClick={handleAutoConvert}
                    className="fm-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isBn ? 'অটো-কনভার্ট প্রিভিউ' : 'Auto-Convert Preview'}</span>
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    isBn
                      ? 'এখানে প্রশ্ন ও অপশন পেস্ট করুন (প্রশ্নের পর ফাঁকা লাইন দিন):\n\n1. বলের SI একক কোনটি?\nA) জুল\nB) নিউটন\nC) ওয়াট\nD) প্যাস্কেল\nAns: B\nExp: F = ma অনুযায়ী বলের একক kg·m/s² বা নিউটন (N)।'
                      : 'Paste raw questions & options here (separate items with blank lines)...'
                  }
                  className="fm-input w-full px-3.5 py-2.5 text-xs font-mono leading-relaxed"
                />

                {/* Interactive Live Preview & Inline Editor */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                      <Eye className="w-4 h-4" />
                      <span>{isBn ? `ইন্টারঅ্যাক্টিভ লাইভ প্রিভিউ (${previewItems.length}টি প্রশ্ন)` : `Interactive Live Preview (${previewItems.length} items)`}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddNewEmptyItem}
                      className="fm-btn-secondary px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'নতুন প্রশ্ন যোগ' : 'Add Question'}</span>
                    </button>
                  </div>

                  {previewItems.length === 0 ? (
                    <div className="p-6 rounded-xl border text-center text-xs space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                      <p>{isBn ? 'এখনো কোনো প্রশ্ন প্রিভিউতে নেই।' : 'No preview items converted yet.'}</p>
                      <p className="text-[11px]">{isBn ? 'উপরে টেক্সট পেস্ট করে "অটো-কনভার্ট প্রিভিউ" চাপুন অথবা "AI টপিক জেনারেটর" ট্যাব ব্যবহার করুন।' : 'Paste text above and click Auto-Convert or use AI Topic Generator.'}</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {previewItems.map((item, qIdx) => (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl border space-y-2.5"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-xs shrink-0" style={{ color: 'var(--fm-cyan)' }}>
                              #{qIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={item.question}
                              onChange={(e) => handleUpdateItemQuestion(qIdx, e.target.value)}
                              className="fm-input flex-1 px-2.5 py-1 text-xs font-semibold"
                              placeholder={isBn ? 'প্রশ্নের বিবরণ...' : 'Question stem...'}
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(qIdx)}
                              className="p-1 rounded-lg text-rose-400 hover:text-rose-300 cursor-pointer"
                              title="Delete Question"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* 4 Editable Options for MCQ */}
                          {item.type === 'mcq' && item.options && item.options.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {item.options.map((opt, oIdx) => {
                                const isCorrect = (item.correctIndex ?? 0) === oIdx;
                                const letter = isBn ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][oIdx] : ['(A)', '(B)', '(C)', '(D)'][oIdx];
                                return (
                                  <div
                                    key={oIdx}
                                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs"
                                    style={{
                                      background: isCorrect ? 'rgba(78, 205, 196, 0.12)' : 'var(--fm-surface)',
                                      borderColor: isCorrect ? 'var(--fm-green)' : 'var(--fm-line)',
                                    }}
                                  >
                                    <input
                                      type="radio"
                                      name={`correct-${item.id}`}
                                      checked={isCorrect}
                                      onChange={() => handleSetCorrectIndex(qIdx, oIdx)}
                                      className="cursor-pointer"
                                      title="Mark as correct answer"
                                    />
                                    <span className="font-bold shrink-0 text-[11px]" style={{ color: isCorrect ? 'var(--fm-green)' : 'var(--fm-muted)' }}>
                                      {letter}
                                    </span>
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => handleUpdateItemOption(qIdx, oIdx, e.target.value)}
                                      className="bg-transparent border-0 outline-hidden flex-1 text-xs"
                                      placeholder={`Option ${oIdx + 1}`}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Explanation */}
                          <div className="pt-1">
                            <input
                              type="text"
                              value={item.explanation || ''}
                              onChange={(e) => handleUpdateItemExplanation(qIdx, e.target.value)}
                              placeholder={isBn ? 'ব্যাখ্যা (ঐচ্ছিক): e.g. F = ma...' : 'Explanation (Optional)...'}
                              className="fm-input w-full px-2.5 py-1 text-[11px]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: AI Topic Generator */}
            {studioTab === 'ai' && (
              <div className="p-4 rounded-xl border space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                  <h3 className="text-sm font-extrabold">{isBn ? 'Gemini AI টপিক জেনারেটর' : 'Gemini AI Topic Generator'}</h3>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'অধ্যায় বা নির্দিষ্ট টপিকের নাম' : 'Chapter or Topic Name'}
                    </label>
                    <input
                      type="text"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder={isBn ? 'যেমন: নিউটনিয়ান বলবিদ্যা (ঘর্ষণ, কৌণিক ভরবেগ, রকেট)' : 'e.g., Newtonian Mechanics & Friction'}
                      className="fm-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'প্রশ্নের সংখ্যা' : 'Question Count'}
                      </label>
                      <select
                        value={aiCount}
                        onChange={(e) => setAiCount(Number(e.target.value))}
                        className="fm-input w-full px-3 py-2 text-xs"
                      >
                        <option value={5}>৫টি প্রশ্ন (Quick)</option>
                        <option value={10}>১০টি প্রশ্ন (Standard)</option>
                        <option value={15}>১৫টি প্রশ্ন (Comprehensive)</option>
                        <option value={20}>২০টি প্রশ্ন (Full Exam)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'টার্গেট পরীক্ষা' : 'Exam Target'}
                      </label>
                      <select
                        value={level}
                        onChange={(e) => setLevel(e.target.value as AcademicLevel)}
                        className="fm-input w-full px-3 py-2 text-xs"
                      >
                        <option value="junior">Class 6–8 Foundation</option>
                        <option value="ssc">SSC Board Prep</option>
                        <option value="hsc">HSC Board Standard</option>
                        <option value="admission">Medical & Engineering Admission</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'অতিরিক্ত নির্দেশিকা (ঐচ্ছিক)' : 'Extra Instructions (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={aiCustomPrompt}
                      onChange={(e) => setAiCustomPrompt(e.target.value)}
                      placeholder={isBn ? 'যেমন: ম্যাথ ও ট্রিকি অপশন বেশি রাখো' : 'e.g. Include conceptual traps & formulas'}
                      className="fm-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleGenerateWithAI}
                    className="fm-btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {aiBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isBn ? 'AI প্রশ্ন তৈরি করছে...' : 'Generating Questions...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>{isBn ? 'AI দিয়ে প্রশ্ন তৈরি করুন' : 'Generate Questions with AI'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: Exam Settings */}
            {studioTab === 'settings' && (
              <div className="p-4 rounded-xl border space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                  <h3 className="text-sm font-extrabold">{isBn ? 'পরীক্ষার অ্যাডভান্সড সেটিংস' : 'Advanced Exam Settings'}</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'পরীক্ষার সময় (Timer মিনিট)' : 'Exam Duration (Minutes)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={examDuration}
                      onChange={(e) => setExamDuration(Math.max(1, Number(e.target.value)))}
                      className="fm-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'প্রতি প্রশ্নের নম্বর' : 'Marks per Question'}
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      max={10}
                      value={examMarks}
                      onChange={(e) => setExamMarks(Number(e.target.value))}
                      className="fm-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'নেগেটিভ মার্কিং' : 'Negative Marking'}
                    </label>
                    <select
                      value={examNegative}
                      onChange={(e) => setExamNegative(Number(e.target.value))}
                      className="fm-input w-full px-3 py-2 text-xs"
                    >
                      <option value={0}>{isBn ? 'নেই (0.00)' : 'None (0.00)'}</option>
                      <option value={0.25}>-0.25 (Standard Board/DU)</option>
                      <option value={0.50}>-0.50 (Strict Medical)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'পাবলিশ স্ট্যাটাস' : 'Publish Status'}
                    </label>
                    <select
                      value={packStatus}
                      onChange={(e) => setPackStatus(e.target.value as 'published' | 'draft')}
                      className="fm-input w-full px-3 py-2 text-xs font-semibold"
                    >
                      <option value="published">{isBn ? 'সরাসরি পাবলিশ (Live)' : 'Published (Live)'}</option>
                      <option value="draft">{isBn ? 'ড্রাফট (Draft - ছাত্রদের লুকানো)' : 'Draft (Hidden from students)'}</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examShuffle}
                      onChange={(e) => setExamShuffle(e.target.checked)}
                      className="rounded"
                    />
                    <span>{isBn ? 'ছাত্রদের জন্য অপশনগুলো অটোমেটিক এলোমেলো (Shuffle) করো' : 'Shuffle options randomly for each student'}</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Advanced Pack & Batch Manager */}
          <div className="lg:col-span-5 space-y-4 border-t lg:border-t-0 lg:border-l pt-4 lg:pt-0 lg:pl-5" style={{ borderColor: 'var(--fm-line)' }}>
            {/* Panel View Switcher */}
            <div className="flex items-center gap-2 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <button
                type="button"
                onClick={() => setPanelView('packs')}
                className="flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: panelView === 'packs' ? 'var(--fm-accent)' : 'transparent',
                  color: panelView === 'packs' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isBn ? `প্যাকসমূহ (${packs.length})` : `Packs (${packs.length})`}</span>
              </button>
              <button
                type="button"
                onClick={() => setPanelView('batches')}
                className="flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: panelView === 'batches' ? 'var(--fm-accent)' : 'transparent',
                  color: panelView === 'batches' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isBn ? 'ডাইনামিক ব্যাচ' : 'Batch Manager'}</span>
              </button>
            </div>

            {/* Sub-view 1: Packs Manager (Published & Drafts) */}
            {panelView === 'packs' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPackFilter('published')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                      style={{
                        background: packFilter === 'published' ? 'var(--fm-accent-soft)' : 'transparent',
                        color: packFilter === 'published' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                      }}
                    >
                      {isBn ? 'পাবলিশড' : 'Published'} ({packs.filter((p) => p.status !== 'draft').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPackFilter('draft')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                      style={{
                        background: packFilter === 'draft' ? 'var(--fm-accent-soft)' : 'transparent',
                        color: packFilter === 'draft' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                      }}
                    >
                      {isBn ? 'ড্রাফটস' : 'Drafts'} ({packs.filter((p) => p.status === 'draft').length})
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
                  <input
                    type="text"
                    value={packSearch}
                    onChange={(e) => setPackSearch(e.target.value)}
                    placeholder={isBn ? 'প্যাক খুঁজুন...' : 'Search packs...'}
                    className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>

                {filteredPacks.length === 0 ? (
                  <div className="p-6 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                    {isBn ? 'কোনো প্যাক পাওয়া যায়নি।' : 'No packs found.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {filteredPacks.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl border space-y-2"
                        style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{p.title}</div>
                            <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                              {p.level.toUpperCase()} · {p.subject} · {p.contentType.toUpperCase()} ({p.items.length})
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Batch: {p.batchTag}
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons: Edit, Duplicate, Export JSON, Delete */}
                        <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                          <button
                            type="button"
                            onClick={() => handleEditPack(p)}
                            className="p-1 rounded text-cyan-400 hover:text-cyan-300 cursor-pointer"
                            title="Edit Pack"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicatePack(p)}
                            className="p-1 rounded text-amber-400 hover:text-amber-300 cursor-pointer"
                            title="Duplicate Pack"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportPackJSON(p)}
                            className="p-1 rounded text-emerald-400 hover:text-emerald-300 cursor-pointer"
                            title="Export as JSON"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePack(p.id)}
                            className="p-1 rounded text-rose-400 hover:text-rose-300 cursor-pointer"
                            title="Delete Pack"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sub-view 2: Dynamic Batch Manager */}
            {panelView === 'batches' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold" style={{ color: 'var(--fm-gold)' }}>
                    {isBn ? 'সকল সক্রিয় ব্যাচ কোড' : 'All Active Batch Codes'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBatchForm((v) => !v)}
                    className="fm-btn-secondary px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isBn ? '+ নতুন ব্যাচ' : '+ Add Batch'}</span>
                  </button>
                </div>

                {showBatchForm && (
                  <form onSubmit={handleSaveCustomBatch} className="p-3.5 rounded-xl border space-y-2.5 text-xs" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-accent)' }}>
                    <div className="font-bold" style={{ color: 'var(--fm-cyan)' }}>
                      {isBn ? 'নতুন কাস্টম ব্যাচ যোগ করুন' : 'Add New Custom Batch'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Batch Code (e.g. ZHN-ENG26)"
                        value={newBatchCode}
                        onChange={(e) => setNewBatchCode(e.target.value)}
                        className="fm-input px-2.5 py-1.5 text-xs font-mono uppercase"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Tag Name (e.g. English Master 26)"
                        value={newBatchTag}
                        onChange={(e) => setNewBatchTag(e.target.value)}
                        className="fm-input px-2.5 py-1.5 text-xs"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="বাংলা নাম (e.g. স্পেশাল ইংরেজি ব্যাচ)"
                        value={newBatchTitleBn}
                        onChange={(e) => setNewBatchTitleBn(e.target.value)}
                        className="fm-input px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={newBatchLevel}
                        onChange={(e) => setNewBatchLevel(e.target.value as AcademicLevel)}
                        className="fm-input px-2.5 py-1.5 text-xs"
                      >
                        <option value="junior">Junior (6-8)</option>
                        <option value="ssc">SSC</option>
                        <option value="hsc">HSC</option>
                        <option value="admission">Admission</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowBatchForm(false)}
                        className="fm-btn-secondary px-3 py-1 text-xs cursor-pointer"
                      >
                        {isBn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        className="fm-btn-primary px-3.5 py-1 text-xs font-bold cursor-pointer"
                      >
                        {isBn ? 'সংরক্ষণ করুন' : 'Save Batch'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                  {allBatchesList.map((b) => {
                    const isCustom = customBatchesList.some((cb) => cb.code.toUpperCase() === b.code.toUpperCase());
                    return (
                      <div
                        key={b.code}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[11px]"
                        style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-input)' }}
                      >
                        <div className="min-w-0">
                          <span className="font-mono-num font-bold" style={{ color: 'var(--fm-cyan)' }}>
                            {b.code}
                          </span>
                          <span className="ml-2 text-slate-300 truncate">
                            {isBn ? b.titleBn : b.titleEn}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(b.code);
                              setCopiedBatchCode(b.code);
                              setTimeout(() => setCopiedBatchCode(null), 1500);
                            }}
                            className="p-1 rounded cursor-pointer"
                            style={{ color: copiedBatchCode === b.code ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                            title="Copy Code"
                          >
                            {copiedBatchCode === b.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomBatch(b.code)}
                              className="p-1 rounded text-rose-400 hover:text-rose-300 cursor-pointer"
                              title="Delete Custom Batch"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
