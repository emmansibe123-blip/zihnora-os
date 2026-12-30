import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Megaphone,
  Mic,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  Upload,
  Users,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  AcademicLevel,
  CreatorContentPack,
  CreatorContentType,
  CreatorExamSettings,
  CreatorQuestionItem,
  Language,
  LibraryBook,
  LibraryClassGrade,
} from '../types';
import {
  type BatchCatalogItem,
  getAllBatches,
  loadCustomBatches,
  saveCustomBatches,
} from '../utils/storage';
import {
  bulkPublishExamResults,
  deleteAudioNoteFromFirestore,
  getAudioNoteFromFirestore,
  getLocalDateKey,
  publishAppManifestToFirestore,
  publishLiveAnnouncementToFirestore,
  publishReviewedExamResult,
  saveAudioNoteToFirestore,
  subscribeAppManifest,
  subscribeCustomBatches,
  subscribeExamResults,
  subscribeLiveAnnouncement,
  subscribeStudentAttendance,
  syncCustomBatchesToFirestore,
  type AnnouncementPriority,
  type ExamResultRecord,
  type LiveAnnouncement,
  type StudentAttendanceRecord,
} from '../firebase';
import { ZIHNORA_VERSION, ZIHNORA_VERSION_HIGHLIGHTS } from '../data/version';
import { MathText } from './MathText';
import {
  getCqPartLabels,
  getExpectedCqPartCount,
  isMathSubject,
  normalizeCqItemForDisplay,
} from '../utils/cqHelpers';
import {
  detectClassGradeFromText,
  detectSubjectFromText,
  getNctbSubjectsForGrade,
} from '../data/nctbSubjects';
import { uploadLibraryPdf, formatBytesCompact } from '../socialMedia';
import { saveResourceFileToIDB } from '../utils/idb';

function downloadUtf8Csv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatOrdinalRank(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

interface CreatorStudioModalProps {
  language: Language;
  packs: CreatorContentPack[];
  libraryBooks?: LibraryBook[];
  creatorUser?: FirebaseUser | null;
  cloudSyncReady?: boolean;
  initialTab?: 'editor' | 'ai' | 'settings' | 'attendance' | 'results' | 'notice' | 'library';
  onSavePack: (pack: CreatorContentPack) => void;
  onDeletePack: (id: string) => void;
  onSaveLibraryBook?: (book: LibraryBook) => void;
  onDeleteLibraryBook?: (id: string) => void;
  onClose: () => void;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function stripLeadingOptionMarker(opt: string): string {
  return String(opt || '')
    .replace(/^[\(\[]?[A-Da-dক-ঘ1-4][\)\]\.\:\-]\s*/, '')
    .trim();
}

function resolveOptionSlot(marker: string): number {
  const m = marker.trim().toLowerCase();
  if (m === 'b' || m === 'খ' || m === '2' || m === '২') return 1;
  if (m === 'c' || m === 'গ' || m === '3' || m === '৩') return 2;
  if (m === 'd' || m === 'ঘ' || m === '4' || m === '৪') return 3;
  return 0;
}

export function extractMcqOptionsFromText(rawText: string): {
  questionPrefix: string;
  options: string[];
  correctIndex: number;
  explanation: string;
} {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);

  let rawAnsVal = '';
  let explanation = '';
  const bodyLines: string[] = [];

  for (const line of lines) {
    if (/^[\[\(]?\s*(?:ans|answer|উত্তর(?:\s*মালা)?|সঠিক(?:\s*উত্তর)?)\s*[:ঃ\-\=\]]/i.test(line)) {
      rawAnsVal = line
        .replace(/^[\[\(]?\s*(?:ans|answer|উত্তর(?:\s*মালা)?|সঠিক(?:\s*উত্তর)?)\s*[:ঃ\-\=\]]\s*/i, '')
        .replace(/[\]\)]$/, '')
        .trim();
    } else if (/^[\[\(]?\s*(?:exp|explanation|ব্যাখ্যা(?:\s*মালা)?|সমাধান|solution)\s*[:ঃ\-\=\]]/i.test(line)) {
      explanation = line
        .replace(/^[\[\(]?\s*(?:exp|explanation|ব্যাখ্যা(?:\s*মালা)?|সমাধান|solution)\s*[:ঃ\-\=\]]\s*/i, '')
        .replace(/[\]\)]$/, '')
        .trim();
    } else {
      bodyLines.push(line);
    }
  }

  const bodyJoined = bodyLines.join('\n');

  // Scan option markers cleanly without truncating on internal letters inside option text
  const getFamily = (ch: string) => {
    const low = ch.trim().toLowerCase();
    if (/[ক-ঘ]/.test(low)) return 'bn';
    if (/[1-4]/.test(low)) return 'num';
    return 'en';
  };

  const markerRegex =
    /(?:^|[\s\n])(?:[\(\[]([A-Da-dক-ঘ1-4])[\)\]]\s*|([A-Da-dক-ঘ1-4])(?:\)|\.(?!\d)|\:(?!\d))\s+)/g;
  const markers: Array<{ index: number; endIndex: number; slot: number; family: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = markerRegex.exec(bodyJoined)) !== null) {
    const token = match[1] || match[2] || '';
    const slot = resolveOptionSlot(token);
    const family = getFamily(token);

    if (markers.length === 0) {
      if (slot === 0) {
        markers.push({
          index: match.index,
          endIndex: match.index + match[0].length,
          slot,
          family,
        });
      }
      continue;
    }

    const last = markers[markers.length - 1];
    if (slot === 0 && markers.length === 1) {
      markers[0] = {
        index: match.index,
        endIndex: match.index + match[0].length,
        slot,
        family,
      };
      continue;
    }

    if (slot === last.slot + 1 && family === last.family) {
      markers.push({
        index: match.index,
        endIndex: match.index + match[0].length,
        slot,
        family,
      });
      if (markers.length === 4) break;
    }
  }

  let questionPrefix = '';
  let options: string[] = [];

  if (markers.length >= 2) {
    questionPrefix = bodyJoined.slice(0, markers[0].index).trim();
    options = markers
      .map((mk, idx) => {
        const nextStart = idx + 1 < markers.length ? markers[idx + 1].index : bodyJoined.length;
        return bodyJoined
          .slice(mk.endIndex, nextStart)
          .replace(/\n+/g, ' ')
          .trim();
      })
      .filter(Boolean);
  } else {
    // Fallback: line-by-line option prefix matching
    const lineOptRegex = /^[\(\[]?([A-Da-dক-ঘ1-4])[\)\]\.\:\-]\s*(.+)$/;
    const lineOpts: string[] = [];
    const qLines: string[] = [];
    for (const line of bodyLines) {
      const m = line.match(lineOptRegex);
      if (m && lineOpts.length < 4) {
        lineOpts.push(m[2].trim());
      } else if (lineOpts.length === 0) {
        qLines.push(line);
      }
    }
    questionPrefix = qLines.join(' ').trim();
    options = lineOpts;
  }

  // Robust answer slot resolution (standalone letters/numbers only, or matching option text)
  let correctIndex = 0;
  if (rawAnsVal) {
    const valTrim = rawAnsVal.trim();
    if (/^[\(\[]?(?:B|খ|2|২)(?:[\)\]\.\:\-\—\।\s]|$)/i.test(valTrim)) {
      correctIndex = 1;
    } else if (/^[\(\[]?(?:C|গ|3|৩)(?:[\)\]\.\:\-\—\।\s]|$)/i.test(valTrim)) {
      correctIndex = 2;
    } else if (/^[\(\[]?(?:D|ঘ|4|৪)(?:[\)\]\.\:\-\—\।\s]|$)/i.test(valTrim)) {
      correctIndex = 3;
    } else if (/^[\(\[]?(?:A|ক|1|১)(?:[\)\]\.\:\-\—\।\s]|$)/i.test(valTrim)) {
      correctIndex = 0;
    } else if (/[\(\[]\s*([খB2২])\s*[\)\]]/i.test(rawAnsVal)) {
      correctIndex = 1;
    } else if (/[\(\[]\s*([গC3৩])\s*[\)\]]/i.test(rawAnsVal)) {
      correctIndex = 2;
    } else if (/[\(\[]\s*([ঘD4৪])\s*[\)\]]/i.test(rawAnsVal)) {
      correctIndex = 3;
    } else if (/[\(\[]\s*([কA1১])\s*[\)\]]/i.test(rawAnsVal)) {
      correctIndex = 0;
    } else if (options.length > 0) {
      const cleanVal = stripLeadingOptionMarker(rawAnsVal).toLowerCase();
      for (let i = 0; i < options.length; i++) {
        const optClean = stripLeadingOptionMarker(options[i]).toLowerCase();
        if (optClean === cleanVal || (cleanVal.length >= 2 && (optClean.includes(cleanVal) || cleanVal.includes(optClean)))) {
          correctIndex = i;
          break;
        }
      }
    }
  }

  return {
    questionPrefix,
    options,
    correctIndex,
    explanation,
  };
}

export function splitRawQuestions(text: string): string[] {
  const clean = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  // 1. Numbered questions: 1. or ১. or Q1. or • ১. or (1) or ১। or 1.প্রশ্ন
  const qNumRegex = /(?:^|\n)\s*(?:[•●▪▸►➤❖\-*]\s*)?(?:\(?\s*Q?\s*(?:\d{1,4}|[০-৯]{1,4})\s*[\.\)\।](?!\d))\s*/gi;
  const matches = [...clean.matchAll(qNumRegex)];
  if (matches.length > 1) {
    const blocks: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const matchStart = matches[i].index! + (clean[matches[i].index!] === '\n' ? 1 : 0);
      const nextMatchStart = i + 1 < matches.length ? matches[i + 1].index! : clean.length;
      const chunk = clean.slice(matchStart, nextMatchStart).trim();
      if (chunk) blocks.push(chunk);
    }
    if (blocks.length > 1) return blocks;
  }

  // 2. Blank line blocks (double newlines) with nested question splitting
  const blankLineBlocks = clean.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
  if (blankLineBlocks.length > 1) {
    const allSubBlocks: string[] = [];
    for (const blk of blankLineBlocks) {
      const subMatches = [...blk.matchAll(qNumRegex)];
      if (subMatches.length > 1) {
        for (let i = 0; i < subMatches.length; i++) {
          const mStart = subMatches[i].index! + (blk[subMatches[i].index!] === '\n' ? 1 : 0);
          const mEnd = i + 1 < subMatches.length ? subMatches[i + 1].index! : blk.length;
          const chunk = blk.slice(mStart, mEnd).trim();
          if (chunk) allSubBlocks.push(chunk);
        }
      } else {
        allSubBlocks.push(blk);
      }
    }
    if (allSubBlocks.length > 1) return allSubBlocks;
  }

  return blankLineBlocks.length > 0 ? blankLineBlocks : [clean];
}

export function extractAnswerAndExplanationFromBody(body: string): { ansLetter: string; explanation: string } {
  const text = String(body || '').trim();
  if (!text) return { ansLetter: '', explanation: '' };

  // 1. Remove leading [উত্তর | উত্তরমালা | সঠিক উত্তর | ans | answer]
  let work = text.replace(/^(?:\[|\()? *(?:উত্তর(?:\s*মালা|\s*পত্র)?|সঠিক(?:\s*উত্তর)?|ans(?:wer)?)\s*[:\-\.\]]*\s*/i, '').trim();

  // 2. Extract standalone answer token (ক, খ, গ, ঘ, A, B, C, D, 1, 2, 3, 4) — never first char of a word!
  let ansLetter = '';
  const tokenMatch = work.match(
    /^(?:[\(\[]\s*([A-Da-dক-ঘ1-4])\s*[\)\]]\s*(?:[-–—:\.\।]\s*)?|([A-Da-dক-ঘ1-4])(?:[\)\]\.\:\-\—\।]+\s*|\s+(?=[-–—:\.]|\S|$)|\s*$))/
  );
  if (tokenMatch) {
    ansLetter = tokenMatch[1] || tokenMatch[2] || '';
    work = work.slice(tokenMatch[0].length).trim();
  }

  // 3. Remove leading [ব্যাখ্যা | explanation | exp | সমাধান | solution | কারণ]
  work = work.replace(/^(?:\[|\()? *(?:ব্যাখ্যা(?:\s*মালা)?|explanation|exp|সমাধান|solution|কারণ)\s*[:\-\.\]]*\s*/i, '').trim();

  const explanation = work || text;
  return { ansLetter, explanation };
}

export function splitDocAndExplanations(rawText: string): { questionsText: string; bulkExpText: string } {
  const clean = String(rawText || '').replace(/\r\n/g, '\n').trim();
  const splitHeaderRegex =
    /(?:^|\n)\s*(?:[-=*#~_]{2,}\s*(?:উত্তর(?:\s*মালা|\s*শীট|\s*শিট|\s*পত্র|\s*ও\s*(?:ব্যাখ্যা|সমাধান))?|ব্যাখ্যা(?:\s*মালা)?|সমাধান(?:\s*মালা)?|answers?\s*(?:key|sheet)?|solutions?)[^\n]*[-=*#~_]{2,}|#{1,6}\s*(?:উত্তর(?:\s*মালা|\s*শীট|\s*শিট|\s*পত্র|\s*ও\s*(?:ব্যাখ্যা|সমাধান))|ব্যাখ্যা\s*মালা|সমাধান\s*মালা|answer\s*keys?|answers?\s*(?:&|and)\s*explanations?|solutions?)|(?:উত্তর(?:\s*মালা|\s*শীট|\s*শিট|\s*পত্র|\s*ও\s*(?:ব্যাখ্যা|সমাধান))|ব্যাখ্যা\s*মালা|সমাধান\s*মালা|answer\s*keys?|answers?\s*(?:&|and)\s*explanations?|solutions?\s*(?:&|and)\s*explanations?|answer\s*sheet))\s*[:\-\=\n]/i;

  const match = clean.match(splitHeaderRegex);
  if (!match) {
    return { questionsText: clean, bulkExpText: '' };
  }

  const idx = match.index!;
  const questionsText = clean.slice(0, idx).trim();
  const bulkExpText = clean.slice(idx + match[0].length).trim();
  return { questionsText, bulkExpText };
}

export function parseBulkExplanations(
  expText: string
): Map<number, { raw: string; ansLetter: string; explanation: string }> {
  const clean = String(expText || '').replace(/\r\n/g, '\n').trim();
  const map = new Map<number, { raw: string; ansLetter: string; explanation: string }>();
  if (!clean) return map;

  const regex = /(?:^|\n)\s*(?:[•●▪▸►➤❖\-*#~]\s*)?(?:\(?\s*Q?\s*(\d{1,4}|[০-৯]{1,4})\s*[\.\)\:\।\]]|\b(\d{1,4}|[০-৯]{1,4})[\.\)\:\।\]])\s*/gi;
  const matches = [...clean.matchAll(regex)];

  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const numMatch = matches[i][1] || matches[i][2];
      let num = i + 1;
      if (numMatch) {
        const enNum = numMatch.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
        num = parseInt(enNum, 10);
      }

      const start = matches[i].index! + matches[i][0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : clean.length;
      const body = clean.slice(start, end).trim();

      const { ansLetter, explanation } = extractAnswerAndExplanationFromBody(body);
      map.set(num, { raw: body, ansLetter, explanation });
    }
  } else {
    const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
    lines.forEach((l, idx) => {
      const { ansLetter, explanation } = extractAnswerAndExplanationFromBody(l);
      map.set(idx + 1, { raw: l, ansLetter, explanation });
    });
  }

  return map;
}

// Smart parser for Text, Markdown, CSV, and JSON with LaTeX preservation & Bulk Explanations
export function parseRawContentToItems(
  rawText: string,
  targetType: CreatorContentType,
  externalBulkExp?: string
): CreatorQuestionItem[] {
  const { questionsText, bulkExpText: docBulkExp } = splitDocAndExplanations(rawText);
  const combinedBulkExp = (externalBulkExp && externalBulkExp.trim()) ? externalBulkExp.trim() : docBulkExp;
  const bulkExpMap = parseBulkExplanations(combinedBulkExp);
  const clean = (questionsText || rawText).replace(/\r\n/g, '\n').trim();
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
            ? row.options.map((o) => stripLeadingOptionMarker(String(o)))
            : undefined;
          const correctIndex = typeof row.correctIndex === 'number' ? row.correctIndex : 0;
          const ans = String(row.answer || row.solution || row.content || '');

          if (targetType === 'mcq' && (!opts || opts.length < 2)) {
            const extracted = extractMcqOptionsFromText(`${String(row.question || '')}\n${ans}`);
            opts =
              extracted.options.length >= 2
                ? extracted.options
                : ['Option A', 'Option B', 'Option C', 'Option D'];
          }

          const qNum = idx + 1;
          const bulkItem = bulkExpMap.get(qNum);
          const finalExp = (row.explanation ? String(row.explanation) : undefined) || (bulkItem ? bulkItem.explanation : undefined);

          return {
            id: `citem-${Date.now()}-${idx}`,
            type: (row.type as CreatorContentType) || targetType,
            question: String(row.question || row.stem || row.title || `Question ${idx + 1}`),
            options: opts,
            correctIndex,
            answer: ans || (opts && opts[correctIndex] ? opts[correctIndex] : ''),
            subQuestions: Array.isArray(row.subQuestions) ? row.subQuestions.map(String) : undefined,
            explanation: finalExp,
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
        const options = cols.slice(1, 5).map(stripLeadingOptionMarker);
        const qNum = i + 1;
        const bulkItem = bulkExpMap.get(qNum);
        const finalExp = cols[6] || (bulkItem ? bulkItem.explanation : '');
        csvItems.push({
          id: `citem-${Date.now()}-${i}`,
          type: 'mcq',
          question: cols[0],
          options,
          correctIndex,
          answer: options[correctIndex] || '',
          explanation: finalExp,
        });
      }
    }
    if (csvItems.length > 0) return csvItems;
  }

  // 3. Smart Question & Block Parser (TXT / Markdown / PDF text)
  const rawBlocks = splitRawQuestions(clean);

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

      // Extract explicit serial number (e.g. "46.", "• ৪৬.", "(46)") before stripping it
      let explicitQNum: number | null = null;
      const numLeadMatch = blk.match(
        /^\s*(?:[•●▪▸►➤❖\-*]\s*)?(?:\(?\s*Q?\s*(\d{1,4}|[০-৯]{1,4})\s*[\.\)\।])/i
      );
      if (numLeadMatch?.[1]) {
        const enDigits = numLeadMatch[1].replace(/[০-৯]/g, (d) =>
          String('০১২৩৪৫৬৭৮৯'.indexOf(d))
        );
        const parsedNum = parseInt(enDigits, 10);
        if (Number.isFinite(parsedNum) && parsedNum > 0) {
          explicitQNum = parsedNum;
        }
      }

      const parsedMcq = extractMcqOptionsFromText(blk);
      const qStripRegex = /^(?:[•●▪▸►➤❖\-*]\s*)?(?:\(?\s*Q?\s*(?:\d{1,4}|[০-৯]{1,4})\s*[\.\)\।:]|\(?Q\d*[:\.\)])\s*/i;
      let qText = parsedMcq.questionPrefix.replace(qStripRegex, '').trim();

      if (!qText && blkLines[0]) {
        qText = blkLines[0].replace(qStripRegex, '').trim();
      }

      const options = parsedMcq.options.map(stripLeadingOptionMarker);

      // Fallback if options weren't labeled with prefixes
      if (options.length < 2 && blkLines.length >= 5) {
        for (let i = 1; i <= 4; i++) {
          const cleanedOpt = stripLeadingOptionMarker(blkLines[i]);
          if (cleanedOpt && !/^(ans|exp|উত্তর|ব্যাখ্যা)/i.test(cleanedOpt)) {
            options.push(cleanedOpt);
          }
        }
      }

      if (options.length >= 2) {
        while (options.length < 4) {
          options.push(options.length === 2 ? 'অপশন ৩' : 'অপশন ৪');
        }
        const finalOpts = options.slice(0, 4);

        // Bind bulk explanation using explicit question number first, then sequential index
        const qNum = explicitQNum ?? (idx + 1);
        const bulkEntry = bulkExpMap.get(qNum) ?? bulkExpMap.get(idx + 1);

        let finalCorrectIndex = parsedMcq.correctIndex;
        if (bulkEntry) {
          if (bulkEntry.ansLetter) {
            const valUpper = bulkEntry.ansLetter.toUpperCase();
            if (/^[Bখ2২]/.test(valUpper)) finalCorrectIndex = 1;
            else if (/^[Cগ3৩]/.test(valUpper)) finalCorrectIndex = 2;
            else if (/^[Dঘ4৪]/.test(valUpper)) finalCorrectIndex = 3;
            else if (/^[Aক1১]/.test(valUpper)) finalCorrectIndex = 0;
          } else if (bulkEntry.raw) {
            const cleanBulkAns = stripLeadingOptionMarker(
              bulkEntry.raw.replace(/^(?:উত্তর(?:\s*মালা)?|সঠিক(?:\s*উত্তর)?|ans(?:wer)?)\s*[:ঃ\-\=\.\]]*\s*/i, '')
            ).toLowerCase();
            const matchedOptIdx = finalOpts.findIndex((o) => {
              const oc = stripLeadingOptionMarker(o).toLowerCase();
              return oc === cleanBulkAns || (cleanBulkAns.length >= 2 && (oc.includes(cleanBulkAns) || cleanBulkAns.includes(oc)));
            });
            if (matchedOptIdx >= 0) finalCorrectIndex = matchedOptIdx;
          }
        }

        const finalExp =
          (bulkEntry?.explanation && bulkEntry.explanation !== bulkEntry.ansLetter ? bulkEntry.explanation : '') ||
          parsedMcq.explanation ||
          (bulkEntry ? bulkEntry.explanation : undefined);

        items.push({
          id: `citem-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'mcq',
          question: qText || `Question ${idx + 1}`,
          options: finalOpts,
          correctIndex: finalCorrectIndex,
          answer: finalOpts[finalCorrectIndex] || finalOpts[0],
          explanation: finalExp,
        });
      }
    });

    if (items.length > 0) return items;
  }

  // 4. CQ / SQ Dedicated Parser (handles bulleted ক/খ/গ/ঘ + "১ নং প্রশ্নের উত্তর" + multi-line stems & solutions)
  if (targetType === 'cq' || targetType === 'sq') {
    const cqParsed = parseCqContentToItems(rawText, targetType, externalBulkExp);
    if (cqParsed.length > 0) return cqParsed;
  }

  // Fallback
  return rawBlocks.map((blk, idx) => {
    const blkLines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    const stem = blkLines[0].replace(/^(\d+[\.\)\।]|[০-৯]+[\.\)\।]|উদ্দীপক[:.]?|Q[:.]?)\s*/i, '').trim();
    const subs = blkLines
      .slice(1)
      .filter((l) => /^(?:[•●▪▸►➤❖\-*]+\s*)?[\(\[]?[কখগঘabcd][\)\]\.\।:\-]/i.test(l))
      .map((l) => l.replace(/^[•●▪▸►➤❖\-*\s]+/, '').trim());
    const answerLines = blkLines
      .slice(1)
      .filter((l) => !/^(?:[•●▪▸►➤❖\-*]+\s*)?[\(\[]?[কখগঘabcd][\)\]\.\।:\-]/i.test(l))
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

function bnToEnDigitsStr(str: string): string {
  return String(str || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
}

function stripMdHdr(line: string): string {
  return String(line || '').replace(/^[\s#>*_`]+|[*_`]+$/g, '').trim();
}

export function parseCqContentToItems(
  rawText: string,
  targetType: 'cq' | 'sq',
  externalBulkExp?: string
): CreatorQuestionItem[] {
  const clean = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  const lines = clean.split('\n');

  const numberedAnsHeaderRegex =
    /^(?:[\(\[]?(\d+|[০-৯]+)[\)\]]?\s*(?:নং|নম্বর|no\.?)?\s*(?:সৃজনশীল\s*)?(?:প্রশ্নের|প্রশ্ন|question|cq)?\s*(?:এর\s*)?(?:উত্তর|সমাধান|answer|solution)|(?:প্রশ্ন|question|cq|ans(?:wer)?|solution)\s*[-:#.]?\s*(\d+|[০-৯]+)\s*(?:নং|নম্বর)?\s*(?:এর\s*)?(?:উত্তর|সমাধান|answer|solution)?)\s*[:.\-—।]*$/i;

  const generalAnsHeaderRegex =
    /^(?:[-=*#~]{3,}\s*)?(?:উত্তর(?:\s*মালা|\s*ও\s*সমাধান|\s*পত্র|\s*সমূহ)?|সমাধান(?:\s*মালা|\s*সমূহ)?|answers?\s*(?:&|and)?\s*solutions?|model\s*answers?|solutions?)\s*[:.\-—।]*$/i;

  const explicitQHeaderRegex =
    /^(?:সৃজনশীল\s*প্রশ্ন|প্রশ্ন|cq|question)\s*[-:#.]?\s*(\d+|[০-৯]+)\s*(?:নং|নম্বর)?\s*(?:[:.\-।]|$)/i;

  const numberedLineRegex = /^[\(\[]?(\d+|[০-৯]+)[\.\)\।]\s+(.+)$/;

  const subQRegex =
    /^(?:[•●▪▸►➤❖\-*]+\s*)?(?:\*\*|__)?\s*([\(\[]?[কখগঘabcd][)\]\.\।:\-])\s*(.+)$/i;

  const inlineSubSolRegex =
    /^(?:[•●▪▸►➤❖\-*]+\s*)?(?:\*\*|__)?\s*[\(\[]?[কখগঘabcd][\)\]\.\।:\-]?\s*(?:এর\s*)?(?:সমাধান|উত্তর|answer|solution)\s*[:.\-—]/i;

  const inlineGenSolRegex =
    /^(?:[•●▪▸►➤❖\-*]+\s*)?(?:\*\*|__)?\s*(?:উত্তর|সমাধান|answer|solution|model\s*answer)\s*[:.\-—]/i;

  const parseNumberedAnsHeader = (hdr: string): number | null => {
    if (!/(?:উত্তর|সমাধান|answer|solution)/i.test(hdr)) return null;
    const m = hdr.match(numberedAnsHeaderRegex);
    if (!m) return null;
    const rawNum = m[1] || m[2];
    if (!rawNum) return null;
    const n = parseInt(bnToEnDigitsStr(rawNum), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const countSubQs = (arr: string[]) =>
    arr.filter((l) => subQRegex.test(l.trim()) && !inlineSubSolRegex.test(l.trim())).length;

  const lookaheadIsQuestionBlock = (startIdx: number): boolean => {
    for (let j = startIdx; j < Math.min(lines.length, startIdx + 10); j++) {
      const t = lines[j].trim();
      if (!t) continue;
      if (parseNumberedAnsHeader(stripMdHdr(t)) !== null) return false;
      if (inlineSubSolRegex.test(t) || inlineGenSolRegex.test(t)) return false;
      if (subQRegex.test(t)) return true;
    }
    return false;
  };

  const questionBlocks: Array<{ num: number; lines: string[] }> = [];
  const answerMap = new Map<number, string[]>();

  let mode: 'question' | 'answer' = 'question';
  let currentQ: { num: number; lines: string[] } | null = null;
  let currentAnsNum = 1;

  const flushCurrentQ = () => {
    if (currentQ && currentQ.lines.some((l) => l.trim().length > 0)) {
      questionBlocks.push(currentQ);
    }
    currentQ = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const hdr = stripMdHdr(trimmed);

    // 1. Numbered CQ Answer Header ("১ নং প্রশ্নের উত্তর", "২ নং প্রশ্নের সমাধান:", etc.)
    const ansNum = parseNumberedAnsHeader(hdr);
    if (ansNum !== null) {
      flushCurrentQ();
      mode = 'answer';
      currentAnsNum = ansNum;
      if (!answerMap.has(ansNum)) answerMap.set(ansNum, []);
      continue;
    }

    // 2. General Answer Section Header ("উত্তরমালা:", "সমাধান:", etc.)
    if (hdr && generalAnsHeaderRegex.test(hdr) && (questionBlocks.length > 0 || currentQ)) {
      flushCurrentQ();
      mode = 'answer';
      if (!answerMap.has(currentAnsNum)) answerMap.set(currentAnsNum, []);
      continue;
    }

    // 3. Explicit CQ Question Header ("প্রশ্ন ১:", "সৃজনশীল প্রশ্ন ২", "CQ 1:")
    if (hdr && !/(?:উত্তর|সমাধান|answer|solution)/i.test(hdr)) {
      const expQMatch = hdr.match(explicitQHeaderRegex);
      if (expQMatch) {
        flushCurrentQ();
        mode = 'question';
        const qNum = parseInt(bnToEnDigitsStr(expQMatch[1]), 10) || questionBlocks.length + 1;
        const remainder = hdr.slice(expQMatch[0].length).trim();
        currentQ = { num: qNum, lines: remainder ? [remainder] : [] };
        continue;
      }
    }

    // 4. Numbered Question Start ("১। ...", "2. ...")
    const numStartMatch = trimmed.match(numberedLineRegex);
    if (
      numStartMatch &&
      !inlineSubSolRegex.test(trimmed) &&
      !inlineGenSolRegex.test(trimmed) &&
      (mode === 'question' || lookaheadIsQuestionBlock(i + 1))
    ) {
      const qNum = parseInt(bnToEnDigitsStr(numStartMatch[1]), 10) || questionBlocks.length + 1;
      const shouldStartNew =
        mode === 'answer' ||
        !currentQ ||
        (targetType === 'cq' && countSubQs(currentQ.lines) >= 1) ||
        targetType === 'sq';
      if (shouldStartNew) {
        flushCurrentQ();
        mode = 'question';
        currentQ = { num: qNum, lines: [numStartMatch[2].trim()] };
        continue;
      }
    }

    if (mode === 'answer') {
      const arr = answerMap.get(currentAnsNum) ?? [];
      arr.push(trimmed);
      answerMap.set(currentAnsNum, arr);
      continue;
    }

    // Mode === 'question'
    if (!trimmed) {
      // Blank line after a complete CQ (with >= 2 sub-questions) splits an unnumbered next CQ cleanly
      if (currentQ && targetType === 'cq' && countSubQs(currentQ.lines) >= 2) {
        let nextNonEmpty = '';
        for (let k = i + 1; k < lines.length; k++) {
          if (lines[k].trim()) {
            nextNonEmpty = lines[k].trim();
            break;
          }
        }
        if (
          nextNonEmpty &&
          !subQRegex.test(nextNonEmpty) &&
          !inlineSubSolRegex.test(nextNonEmpty) &&
          !inlineGenSolRegex.test(nextNonEmpty) &&
          parseNumberedAnsHeader(stripMdHdr(nextNonEmpty)) === null &&
          !generalAnsHeaderRegex.test(stripMdHdr(nextNonEmpty))
        ) {
          flushCurrentQ();
          continue;
        }
      }
      if (currentQ && currentQ.lines.length > 0) {
        currentQ.lines.push('');
      }
      continue;
    }

    if (!currentQ) {
      currentQ = { num: questionBlocks.length + 1, lines: [] };
    }
    currentQ.lines.push(trimmed);
  }
  flushCurrentQ();

  // Also parse optional external Bulk Answer Sheet ("১ নং প্রশ্নের উত্তর..." or "1. ...")
  if (externalBulkExp && externalBulkExp.trim()) {
    const extLines = externalBulkExp.replace(/\r\n/g, '\n').split('\n');
    let extAnsNum = 1;
    let sawHeader = false;
    for (const rawL of extLines) {
      const t = rawL.trim();
      const hdr = stripMdHdr(t);
      const ansN = parseNumberedAnsHeader(hdr);
      if (ansN !== null) {
        sawHeader = true;
        extAnsNum = ansN;
        if (!answerMap.has(extAnsNum)) answerMap.set(extAnsNum, []);
        continue;
      }
      const numOnly = t.match(/^[\(\[]?(\d+|[০-৯]+)[\.\)\।]\s*(.*)$/);
      if (numOnly && !sawHeader) {
        extAnsNum = parseInt(bnToEnDigitsStr(numOnly[1]), 10) || extAnsNum;
        if (!answerMap.has(extAnsNum)) answerMap.set(extAnsNum, []);
        if (numOnly[2].trim()) {
          answerMap.get(extAnsNum)!.push(numOnly[2].trim());
        }
        continue;
      }
      if (!answerMap.has(extAnsNum)) answerMap.set(extAnsNum, []);
      answerMap.get(extAnsNum)!.push(t);
    }
  }

  return questionBlocks.map((qb, idx) => {
    const stemLines: string[] = [];
    const subs: string[] = [];
    const inlineAnsLines: string[] = [];
    let inInlineAns = false;

    for (const line of qb.lines) {
      const t = line.trim();
      if (!t) {
        if (inInlineAns && inlineAnsLines.length > 0) inlineAnsLines.push('');
        continue;
      }
      if (inInlineAns) {
        inlineAnsLines.push(t);
        continue;
      }
      if (inlineSubSolRegex.test(t) || inlineGenSolRegex.test(t)) {
        inInlineAns = true;
        inlineAnsLines.push(t);
        continue;
      }
      if (targetType === 'cq') {
        const subMatch = t.match(subQRegex);
        if (subMatch) {
          const cleanMarker = subMatch[1].replace(/\*\*|__/g, '').trim();
          const cleanBody = subMatch[2].replace(/\*\*$/g, '').trim();
          subs.push(`${cleanMarker} ${cleanBody}`.trim());
          continue;
        }
        if (subs.length > 0) {
          subs[subs.length - 1] = `${subs[subs.length - 1]} ${t}`;
          continue;
        }
      }
      stemLines.push(t);
    }

    if (stemLines.length > 0) {
      stemLines[0] = stemLines[0]
        .replace(/^(?:\d+|[০-৯]+)[\.\)\।]\s*/, '')
        .replace(/^(?:উদ্দীপক|প্রশ্ন|CQ|Question)\s*(?:\d+|[০-৯]+)?\s*[:.\-।]?\s*/i, '')
        .trim();
    }

    const stemText = stemLines.filter(Boolean).join('\n').trim();
    const mappedAnsLines = answerMap.get(qb.num) ?? answerMap.get(idx + 1) ?? [];
    const combinedAns = [...inlineAnsLines, ...mappedAnsLines]
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return {
      id: `citem-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      type: targetType,
      question: stemText || `Question ${idx + 1}`,
      subQuestions: subs.length > 0 ? subs : undefined,
      answer: combinedAns || 'সঠিক উত্তর/সমাধান সংরক্ষিত নেই।',
    };
  });
}

export const CreatorStudioModal: React.FC<CreatorStudioModalProps> = ({
  language,
  packs,
  libraryBooks = [],
  creatorUser = null,
  cloudSyncReady = false,
  initialTab,
  onSavePack,
  onDeletePack,
  onSaveLibraryBook,
  onDeleteLibraryBook,
  onClose,
}) => {
  const isBn = language === 'bn';

  // Navigation tab in Creator Studio
  const [studioTab, setStudioTab] = useState<
    'editor' | 'ai' | 'settings' | 'attendance' | 'results' | 'notice' | 'library'
  >(initialTab || 'editor');

  useEffect(() => {
    if (initialTab) {
      setStudioTab(initialTab);
    }
  }, [initialTab]);
  const [panelView, setPanelView] = useState<'packs' | 'batches'>('packs');
  const [packFilter, setPackFilter] = useState<'published' | 'draft'>('published');
  const [packSearch, setPackSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Live Attendance Sheet, Exam Results & Notice Banner States
  const [attendanceRows, setAttendanceRows] = useState<StudentAttendanceRecord[]>([]);
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'present' | 'absent'>('all');
  const [examResults, setExamResults] = useState<ExamResultRecord[]>([]);
  const [resultExamFilter, setResultExamFilter] = useState<string>('ALL');
  const [resultSearch, setResultSearch] = useState('');
  const [examComments, setExamComments] = useState<Record<string, string>>({});
  const [examScores, setExamScores] = useState<Record<string, string>>({});
  const [publishingResultId, setPublishingResultId] = useState<string | null>(null);
  const [bulkPublishingResults, setBulkPublishingResults] = useState(false);
  const [reviewingResultRow, setReviewingResultRow] = useState<ExamResultRecord | null>(null);
  const [inspectImgSrc, setInspectImgSrc] = useState<string | null>(null);
  const [showMeritPrintModal, setShowMeritPrintModal] = useState(false);
  const [cqEvalBusyId, setCqEvalBusyId] = useState<string | null>(null);
  const [cqEvalFeedback, setCqEvalFeedback] = useState<
    Record<
      string,
      {
        suggestedScore: number;
        extractedSummary: string;
        strengths: string[];
        missingPoints: string[];
        creatorComment: string;
      }
    >
  >({});
  const [liveNotice, setLiveNotice] = useState<LiveAnnouncement | null>(null);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticePriority, setNoticePriority] = useState<AnnouncementPriority>('exam');
  const [noticeBusy, setNoticeBusy] = useState(false);
  const [appUpdateVer, setAppUpdateVer] = useState<string>(ZIHNORA_VERSION);
  const [appUpdateNotesBn, setAppUpdateNotesBn] = useState<string>(ZIHNORA_VERSION_HIGHLIGHTS.bn);
  const [appUpdateNotesEn, setAppUpdateNotesEn] = useState<string>(ZIHNORA_VERSION_HIGHLIGHTS.en);
  const [appUpdateBusy, setAppUpdateBusy] = useState(false);

  // Editing Pack Fields
  const [packId, setPackId] = useState<string | null>(null);
  const [editingCreatedAt, setEditingCreatedAt] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [level, setLevel] = useState<AcademicLevel>('hsc');
  const [batchTag, setBatchTag] = useState('Public / All');
  const [contentType, setContentType] = useState<CreatorContentType>('mcq');
  const [packMode, setPackMode] = useState<'study' | 'exam'>('exam');
  const [rawText, setRawText] = useState('');
  const [bulkExplanationsText, setBulkExplanationsText] = useState('');
  const [showBulkExpBox, setShowBulkExpBox] = useState(false);
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [previewItems, setPreviewItems] = useState<CreatorQuestionItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);

  // Track last converted signature & manual preview edits so edited rawText always publishes fresh items
  const lastParsedSigRef = useRef<string>('');
  const manualPreviewEditedRef = useRef<boolean>(false);

  // Library Book Upload & Manager States (Class 6-12)
  const [libBookId, setLibBookId] = useState<string | null>(null);
  const [libBookCreatedAt, setLibBookCreatedAt] = useState<number | null>(null);
  const [libTitle, setLibTitle] = useState('');
  const [libAuthor, setLibAuthor] = useState('NCTB / ZIHNORA');
  const [libGrade, setLibGrade] = useState<LibraryClassGrade>('9');
  const [libSubject, setLibSubject] = useState('Physics');
  const [libGradeManual, setLibGradeManual] = useState(false);
  const [libSubjectManual, setLibSubjectManual] = useState(false);
  const [libAutoDetectedNote, setLibAutoDetectedNote] = useState(false);
  const [libCategory, setLibCategory] = useState('Textbook');
  const [libAccent, setLibAccent] = useState('#5d83f5');
  const [libPages, setLibPages] = useState('160');
  const [libFileUrl, setLibFileUrl] = useState('');
  const [libFileDataUrl, setLibFileDataUrl] = useState<string | undefined>(undefined);
  const [libFileName, setLibFileName] = useState('');
  const [libUploadPct, setLibUploadPct] = useState<number | null>(null);
  const [libPendingIdbId, setLibPendingIdbId] = useState<string | null>(null);
  const [libSummary, setLibSummary] = useState('');
  const [libNotes, setLibNotes] = useState('');
  const [libSearch, setLibSearch] = useState('');
  const [libGradeFilter, setLibGradeFilter] = useState<'ALL' | LibraryClassGrade>('ALL');
  const [customPackBatchInput, setCustomPackBatchInput] = useState(false);

  // Exam Settings & Auto Schedule Window
  const [examDuration, setExamDuration] = useState<number>(30);
  const [examMarks, setExamMarks] = useState<number>(1);
  const [examNegative, setExamNegative] = useState<number>(0.25);
  const [examShuffle, setExamShuffle] = useState<boolean>(true);
  const [examAllowAnytime, setExamAllowAnytime] = useState<boolean>(true);
  const [examStartInput, setExamStartInput] = useState<string>('');
  const [examEndInput, setExamEndInput] = useState<string>('');
  const [packStatus, setPackStatus] = useState<'published' | 'draft'>('published');

  // Voice Note Recording & Audio Preview State per Item
  const [recordingItemIndex, setRecordingItemIndex] = useState<number | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [audioBusyIndex, setAudioBusyIndex] = useState<number | null>(null);
  const [audioPreviewMap, setAudioPreviewMap] = useState<Record<string, string>>({});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  // AI Topic Generator States
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState<number>(10);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgressText, setAiProgressText] = useState('');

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

  // Real-time Attendance, Exam Results & Live Announcement subscriptions
  useEffect(() => {
    const unsubAtt = subscribeStudentAttendance(
      creatorUser,
      (rows) => setAttendanceRows(rows),
      (err) => console.error('Attendance sync error:', err)
    );
    const unsubRes = subscribeExamResults(
      creatorUser,
      (rows) => setExamResults(rows),
      (err) => console.error('Exam results sync error:', err)
    );
    const unsubNotice = subscribeLiveAnnouncement((notice) => {
      setLiveNotice(notice);
      if (notice) {
        setNoticeTitle((prev) => (prev ? prev : notice.title));
        setNoticeMessage((prev) => (prev ? prev : notice.message));
        setNoticePriority(notice.priority);
      }
    });
    const unsubManifest = subscribeAppManifest((manifest) => {
      if (manifest.version) setAppUpdateVer(manifest.version);
      if (manifest.notesBn) setAppUpdateNotesBn(manifest.notesBn);
      if (manifest.notesEn) setAppUpdateNotesEn(manifest.notesEn);
    });
    const unsubBatches = subscribeCustomBatches((batches) => {
      saveCustomBatches(batches);
      setCustomBatchesList(batches);
    });
    return () => {
      unsubAtt();
      unsubRes();
      unsubNotice();
      unsubManifest();
      unsubBatches();
    };
  }, [creatorUser]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toLocalDateTimeInput = (ms?: number): string => {
    if (!ms || !Number.isFinite(ms)) return '';
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const stopRecordingStream = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecordingItemIndex(null);
    setRecordingSeconds(0);
  };

  const handleToggleVoiceRecord = async (itemIndex: number) => {
    if (recordingItemIndex === itemIndex) {
      stopRecordingStream();
      return;
    }
    if (recordingItemIndex !== null) {
      stopRecordingStream();
    }
    if (!creatorUser || !cloudSyncReady) {
      setStatusMsg({
        text: isBn
          ? 'ভয়েস নোট ক্লাউডে সেভ করতে Creator Gmail দিয়ে Google লগইন থাকা প্রয়োজন।'
          : 'Sign in with Creator Gmail to attach cloud voice notes.',
        type: 'error',
      });
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMsg({
        text: isBn ? 'এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্টেড নয়।' : 'Microphone recording is not supported in this browser.',
        type: 'error',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        if (chunks.length === 0) return;

        const actualType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: actualType });
        const durationSec = Math.max(1, Math.round(((Date.now() - startedAt) / 1000) * 10) / 10);

        setAudioBusyIndex(itemIndex);
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Audio read error'));
            reader.readAsDataURL(blob);
          });

          if (dataUrl.length > 345_000) {
            setStatusMsg({
              text: isBn
                ? 'অডিও ক্লিপটি ৩৫০KB-এর বেশি হয়ে গেছে। অনুগ্রহ করে ৪৫ সেকেন্ডের মধ্যে সংক্ষিপ্ত ভয়েস নোট রেকর্ড করুন।'
                : 'Audio clip exceeds 350KB limit. Please record a shorter clip (under 45s).',
              type: 'error',
            });
            return;
          }

          const noteId = `an-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const ok = await saveAudioNoteToFirestore(
            noteId,
            { packId: packId || undefined, dataUrl, mimeType: actualType, durationSec },
            creatorUser
          );
          if (ok) {
            setAudioPreviewMap((prev) => ({ ...prev, [noteId]: dataUrl }));
            setPreviewItems((prev) => {
              const next = [...prev];
              if (next[itemIndex]) {
                next[itemIndex] = { ...next[itemIndex], audioNoteId: noteId };
              }
              return next;
            });
            setStatusMsg({
              text: isBn
                ? `🎙️ #${itemIndex + 1} প্রশ্নে ভয়েস নোট যুক্ত হয়েছে (${durationSec}s)!`
                : `🎙️ Voice explanation attached to #${itemIndex + 1} (${durationSec}s)!`,
              type: 'success',
            });
          }
        } catch {
          setStatusMsg({
            text: isBn ? 'ভয়েস নোট সেভ করতে সমস্যা হয়েছে।' : 'Failed to save voice note.',
            type: 'error',
          });
        } finally {
          setAudioBusyIndex(null);
        }
      };

      setRecordingItemIndex(itemIndex);
      setRecordingSeconds(0);
      recorder.start(300);

      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 59) {
            stopRecordingStream();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setStatusMsg({
        text: isBn
          ? 'মাইক্রোফোন পারমিশন পাওয়া যায়নি। ব্রাউজার থেকে মাইক্রোফোন Allow করুন।'
          : 'Microphone permission denied. Please allow microphone access.',
        type: 'error',
      });
    }
  };

  const handleUploadAudioFile = async (itemIndex: number, file: File) => {
    if (!creatorUser || !cloudSyncReady) {
      setStatusMsg({
        text: isBn ? 'ভয়েস নোট আপলোড করতে Creator Gmail দিয়ে লগইন করুন।' : 'Sign in with Creator Gmail to upload audio.',
        type: 'error',
      });
      return;
    }
    if (file.size > 245 * 1024) {
      setStatusMsg({
        text: isBn
          ? 'অডিও ফাইল ২৪০KB-এর কম হতে হবে (ছোট MP3/OGG/WebM ভয়েস ক্লিপ)।'
          : 'Audio file must be under 240KB.',
        type: 'error',
      });
      return;
    }
    setAudioBusyIndex(itemIndex);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      const noteId = `an-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const ok = await saveAudioNoteToFirestore(
        noteId,
        { packId: packId || undefined, dataUrl, mimeType: file.type || 'audio/mpeg', durationSec: 0 },
        creatorUser
      );
      if (ok) {
        setAudioPreviewMap((prev) => ({ ...prev, [noteId]: dataUrl }));
        setPreviewItems((prev) => {
          const next = [...prev];
          if (next[itemIndex]) {
            next[itemIndex] = { ...next[itemIndex], audioNoteId: noteId };
          }
          return next;
        });
        setStatusMsg({
          text: isBn ? `🔊 #${itemIndex + 1} প্রশ্নে অডিও ব্যাখ্যা যুক্ত হয়েছে!` : `🔊 Audio explanation uploaded for #${itemIndex + 1}!`,
          type: 'success',
        });
      }
    } catch {
      setStatusMsg({
        text: isBn ? 'অডিও আপলোড করতে সমস্যা হয়েছে।' : 'Failed to upload audio file.',
        type: 'error',
      });
    } finally {
      setAudioBusyIndex(null);
    }
  };

  const handleLoadAudioPreview = async (noteId: string) => {
    if (audioPreviewMap[noteId]) return;
    const note = await getAudioNoteFromFirestore(noteId);
    if (note?.dataUrl) {
      setAudioPreviewMap((prev) => ({ ...prev, [noteId]: note.dataUrl }));
    }
  };

  const handleRemoveVoiceNote = (itemIndex: number, noteId: string) => {
    setPreviewItems((prev) => {
      const next = [...prev];
      if (next[itemIndex]) {
        const copy = { ...next[itemIndex] };
        delete copy.audioNoteId;
        next[itemIndex] = copy;
      }
      return next;
    });
    void deleteAudioNoteFromFirestore(noteId, creatorUser);
  };

  // Auto-sync rawText + bulkExplanationsText into preview when creator pastes without manual preview edits
  useEffect(() => {
    const sig = `${contentType}\0${rawText}\0${bulkExplanationsText}`;
    if (!rawText.trim()) {
      if (!manualPreviewEditedRef.current && previewItems.length > 0) {
        setPreviewItems([]);
        lastParsedSigRef.current = sig;
      }
      return;
    }
    if (manualPreviewEditedRef.current || sig === lastParsedSigRef.current) return;
    const timer = window.setTimeout(() => {
      const parsed = parseRawContentToItems(rawText, contentType, bulkExplanationsText);
      if (parsed.length > 0) {
        setPreviewItems(parsed);
        lastParsedSigRef.current = sig;
        if (!packId && contentType === 'mcq' && parsed.length > 40) {
          setPackMode('study');
        }
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [rawText, bulkExplanationsText, contentType, packId]);

  // Handle parsing text into preview items
  const handleAutoConvert = () => {
    const parsed = parseRawContentToItems(rawText, contentType, bulkExplanationsText);
    manualPreviewEditedRef.current = false;
    lastParsedSigRef.current = `${contentType}\0${rawText}\0${bulkExplanationsText}`;
    setPreviewItems(parsed);
    if (parsed.length > 0) {
      if (!packId && contentType === 'mcq' && parsed.length > 40) {
        setPackMode('study');
      }
      const expCount = parsed.filter((it) => Boolean(it.explanation && it.explanation.trim())).length;
      setStatusMsg({
        text: isBn
          ? `${parsed.length}টি ${contentType.toUpperCase()} আইটেম সফলভাবে কনভার্ট হয়েছে${expCount > 0 ? ` (${expCount}টিতে ব্যাখ্যা যুক্ত হয়েছে)` : ''}!`
          : `Successfully converted ${parsed.length} ${contentType.toUpperCase()} items${expCount > 0 ? ` (${expCount} with explanations)` : ''}!`,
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
      let txt = '';
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        const rawLatin = new TextDecoder('latin1').decode(buf);
        const textChunks: string[] = [];
        const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
        let m: RegExpExecArray | null;
        while ((m = tjRegex.exec(rawLatin)) !== null) {
          const decoded = m[1]
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, ' ')
            .replace(/\\t/g, ' ')
            .replace(/\\\(/g, '(')
            .replace(/\\\)/g, ')')
            .replace(/\\\\/g, '\\');
          if (decoded.trim()) textChunks.push(decoded);
        }
        txt = textChunks.join(' ').replace(/\s{2,}/g, ' ').trim();
        if (txt.length < 25) {
          setStatusMsg({
            text: isBn
              ? 'এই PDF-টি স্ক্যান করা ছবি বা কমপ্রেসড স্ট্রিম। অনুগ্রহ করে প্রশ্নগুলো কপি করে নিচে পেস্ট করুন অথবা .txt/.md/.csv/.json ফাইল আপলোড করুন।'
              : 'This PDF uses compressed/scanned streams. Copy-paste the text below or upload .txt/.md/.csv/.json.',
            type: 'error',
          });
          return;
        }
      } else {
        txt = await file.text();
      }
      setRawText(txt);
      const parsed = parseRawContentToItems(txt, contentType, bulkExplanationsText);
      setPreviewItems(parsed);
      if (!packId && contentType === 'mcq' && parsed.length > 40) {
        setPackMode('study');
      }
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
    } finally {
      e.target.value = '';
    }
  };

  // Handle Image / Question Paper Photo Upload via AI Vision OCR
  const handleImageUploadToPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSourceFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }

    setOcrBusy(true);
    setStatusMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const mimeType = file.type || 'image/jpeg';

      const res = await fetch(`${API_BASE}/api/ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: contentType === 'mcq' ? 'mcq' : contentType === 'cq' ? 'cq' : 'notes',
          subject,
          academicLevel: level,
          language: isBn ? 'bn' : 'en',
          count: Math.min(20, Math.max(5, aiCount)),
          image: { mimeType, data: base64Data },
          prompt:
            contentType === 'mcq'
              ? 'Extract every MCQ visible in this question paper image accurately with all 4 options, correct answer index, and brief explanation.'
              : contentType === 'cq'
                ? isMathSubject(subject)
                  ? 'Extract the Mathematics Creative Questions (CQ stem + EXACTLY 3 sub-questions ক, খ, গ and 3 labeled solutions ক. সমাধান:, খ. সমাধান:, গ. সমাধান: — NO ঘ part).'
                  : 'Extract the Creative Questions (CQ stem + 4 sub-questions ক, খ, গ, ঘ and 4 labeled solutions ক. সমাধান:, খ. সমাধান:, গ. সমাধান:, ঘ. সমাধান:) from this image.'
                : 'Transcribe and structure the study notes or short questions from this image clearly.',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `AI Vision returned ${res.status}`);
      }

      const rawQuestions = Array.isArray(data?.questions)
        ? data.questions
        : Array.isArray(data?.mcqs)
          ? data.mcqs
          : null;

      if (contentType === 'mcq' && rawQuestions && rawQuestions.length > 0) {
        const generatedItems: CreatorQuestionItem[] = rawQuestions.map((q: any, i: number) => {
          const opts: string[] =
            Array.isArray(q.options) && q.options.length >= 2
              ? q.options.slice(0, 4)
              : ['অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ'];
          while (opts.length < 4) opts.push('—');
          const correctIdx = typeof q.correctIndex === 'number' ? q.correctIndex : 0;
          return {
            id: `ocr-item-${Date.now()}-${i}`,
            type: 'mcq',
            question: q.question || `Question ${i + 1}`,
            options: opts,
            correctIndex: correctIdx,
            answer: opts[correctIdx] || opts[0],
            explanation: q.explanation || '',
          };
        });
        setPreviewItems(generatedItems);
        setRawText(
          generatedItems
            .map((item, idx) => {
              const letter = ['A', 'B', 'C', 'D'][item.correctIndex ?? 0] || 'A';
              return `${idx + 1}. ${item.question}\nA) ${item.options?.[0]}\nB) ${item.options?.[1]}\nC) ${item.options?.[2]}\nD) ${item.options?.[3]}\nAns: ${letter}\nExp: ${item.explanation || ''}`;
            })
            .join('\n\n')
        );
        setStatusMsg({
          text: isBn
            ? `ছবি থেকে ${generatedItems.length}টি MCQ অটো-এক্সট্র্যাক্ট হয়েছে!`
            : `Extracted ${generatedItems.length} MCQs from photo!`,
          type: 'success',
        });
      } else if (data?.text) {
        const parsed = parseRawContentToItems(data.text, contentType);
        setRawText(data.text);
        setPreviewItems(parsed);
        setStatusMsg({
          text: isBn
            ? `ছবি থেকে ${parsed.length}টি আইটেম সফলভাবে কনভার্ট হয়েছে!`
            : `Extracted ${parsed.length} items from photo!`,
          type: 'success',
        });
      } else {
        throw new Error(isBn ? 'ছবি থেকে কোনো প্রশ্ন পাওয়া যায়নি।' : 'No questions could be extracted from the image.');
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : isBn ? 'ছবি প্রসেস করা যায়নি।' : 'Could not process image.',
        type: 'error',
      });
    } finally {
      setOcrBusy(false);
    }
  };

  // Handle AI Question Generation (supports up to 50+ MCQs via reliable sequential batching)
  const handleGenerateWithAI = async () => {
    if (!aiTopic.trim()) {
      setStatusMsg({
        text: isBn ? 'অনুগ্রহ করে অধ্যায় বা টপিকের নাম লিখুন।' : 'Please enter chapter or topic name.',
        type: 'error',
      });
      return;
    }

    setAiBusy(true);
    setAiProgressText('');
    setStatusMsg(null);

    try {
      const targetMode = contentType === 'mcq' ? 'mcq' : contentType === 'cq' ? 'cq' : 'notes';

      if (targetMode === 'mcq') {
        // Chunk requests > 18 to avoid Gemini token truncation / serverless timeout
        const batchSizes: number[] = [];
        let remaining = aiCount;
        while (remaining > 0) {
          const chunk = Math.min(18, remaining);
          batchSizes.push(chunk);
          remaining -= chunk;
        }

        const collected: CreatorQuestionItem[] = [];
        const seenStems = new Set<string>();

        for (let bIdx = 0; bIdx < batchSizes.length; bIdx++) {
          const batchCount = batchSizes[bIdx];
          setAiProgressText(
            isBn
              ? `AI প্রশ্ন তৈরি করছে (${collected.length}/${aiCount})... ধাপ ${bIdx + 1}/${batchSizes.length}`
              : `Generating MCQs (${collected.length}/${aiCount})... Batch ${bIdx + 1}/${batchSizes.length}`
          );

          const avoidList = collected
            .slice(-24)
            .map((item) => item.question.slice(0, 80))
            .join(' | ');
          const batchPrompt = `${aiTopic.trim()}${aiCustomPrompt.trim() ? `. Focus: ${aiCustomPrompt.trim()}` : ''}${
            avoidList
              ? `. Generate ${batchCount} fresh, unique MCQs WITHOUT repeating these previous questions: [${avoidList}]`
              : ''
          }`;

          const res = await fetch(`${API_BASE}/api/ai/assist`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'mcq',
              subject,
              academicLevel: level,
              language: isBn ? 'bn' : 'en',
              count: batchCount,
              prompt: batchPrompt,
            }),
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || `AI Server responded with ${res.status}`);
          }

          const rawQuestions = Array.isArray(data?.questions)
            ? data.questions
            : Array.isArray(data?.mcqs)
              ? data.mcqs
              : [];

          rawQuestions.forEach((q: any, i: number) => {
            const stem = String(q.question || '').trim();
            const normStem = stem.toLowerCase().replace(/\s+/g, ' ');
            if (!stem || seenStems.has(normStem)) return;
            seenStems.add(normStem);

            const opts: string[] =
              Array.isArray(q.options) && q.options.length >= 2
                ? q.options.slice(0, 4).map((o: unknown) => stripLeadingOptionMarker(String(o)))
                : ['অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ'];
            while (opts.length < 4) opts.push('—');
            const correctIdx =
              typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
                ? q.correctIndex
                : 0;

            collected.push({
              id: `ai-item-${Date.now()}-${bIdx}-${i}`,
              type: 'mcq',
              question: stem,
              options: opts,
              correctIndex: correctIdx,
              answer: opts[correctIdx] || opts[0],
              explanation: q.explanation || '',
            });
          });
        }

        const finalItems = collected.slice(0, aiCount);
        if (finalItems.length === 0) {
          throw new Error(isBn ? 'AI থেকে কোনো কনটেন্ট পাওয়া যায়নি।' : 'AI returned empty content.');
        }

        setPreviewItems(finalItems);
        const formattedText = finalItems
          .map((item, idx) => {
            const letter = ['A', 'B', 'C', 'D'][item.correctIndex ?? 0] || 'A';
            return `${idx + 1}. ${item.question}\nA) ${item.options?.[0]}\nB) ${item.options?.[1]}\nC) ${item.options?.[2]}\nD) ${item.options?.[3]}\nAns: ${letter}\nExp: ${item.explanation || ''}`;
          })
          .join('\n\n');
        setRawText(formattedText);
        if (!title.trim()) {
          setTitle(`${aiTopic.trim()} — ${finalItems.length} MCQ`);
        }
        if (finalItems.length > 40) {
          setPackMode('study');
        } else {
          setPackMode('exam');
          setExamDuration(Math.max(15, finalItems.length));
        }
        setStudioTab('editor');
        setStatusMsg({
          text: isBn
            ? `AI সফলভাবে ${finalItems.length}টি ইউনিক MCQ প্রশ্ন তৈরি করেছে! নিচে প্রিভিউ ও এডিট করুন।`
            : `AI generated ${finalItems.length} unique MCQs! Review and edit below.`,
          type: 'success',
        });
      } else {
        const expectedCqParts = getExpectedCqPartCount(subject);
        const typeDirective =
          contentType === 'sq'
            ? `Generate ${aiCount} crisp Bangladeshi board-standard Short Questions (SQ) with direct model answers separated by blank lines.`
            : contentType === 'cq'
              ? expectedCqParts === 3
                ? `Generate ${aiCount} Mathematics/Higher Math Creative Questions (CQ). Format each CQ strictly as numbered উদ্দীপক + EXACTLY 3 sub-questions (ক, খ, গ totaling 2+4+4=10 marks, DO NOT generate ঘ), followed by "১ নং প্রশ্নের উত্তর" and 3 labeled solutions ("ক. সমাধান:", "খ. সমাধান:", "গ. সমাধান:").`
                : `Generate ${aiCount} Creative Questions (CQ). Format each CQ strictly as numbered উদ্দীপক + 4 sub-questions (ক, খ, গ, ঘ totaling 1+2+3+4=10 marks), followed by "১ নং প্রশ্নের উত্তর" and 4 labeled solutions ("ক. সমাধান:", "খ. সমাধান:", "গ. সমাধান:", "ঘ. সমাধান:").`
              : '';
        const promptCombined = `${aiTopic.trim()}${aiCustomPrompt.trim() ? `. Focus: ${aiCustomPrompt.trim()}` : ''}${typeDirective ? `. ${typeDirective}` : ''}`;
        const res = await fetch(`${API_BASE}/api/ai/assist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: targetMode,
            subject,
            academicLevel: level,
            language: isBn ? 'bn' : 'en',
            count: aiCount,
            prompt: promptCombined,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `AI Server responded with ${res.status}`);
        }

        if (data?.text) {
          const parsed = parseRawContentToItems(data.text, contentType);
          setRawText(data.text);
          setPreviewItems(parsed);
          if (!title.trim()) {
            setTitle(`${aiTopic.trim()} — ${contentType.toUpperCase()}`);
          }
          if (contentType === 'cq') {
            setExamMarks(10);
            setExamNegative(0);
            setExamDuration(Math.max(20, (parsed.length || 1) * 20));
          }
          setStudioTab('editor');
          setStatusMsg({
            text: isBn
              ? `AI থেকে ${parsed.length}টি ${contentType.toUpperCase()} কনটেন্ট প্রস্তুত হয়েছে!`
              : `Generated ${parsed.length} ${contentType.toUpperCase()} items from AI!`,
            type: 'success',
          });
        } else {
          throw new Error(isBn ? 'AI থেকে কোনো কনটেন্ট পাওয়া যায়নি।' : 'AI returned empty content.');
        }
      }
    } catch (err) {
      console.error(err);
      setStatusMsg({
        text:
          err instanceof Error && err.message
            ? err.message
            : isBn
              ? 'AI সার্ভার থেকে প্রশ্ন জেনারেট করা যায়নি। নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।'
              : 'Could not generate questions via AI. Please check server connection.',
        type: 'error',
      });
    } finally {
      setAiBusy(false);
      setAiProgressText('');
    }
  };

  // Inline Preview Item Updates
  const handleUpdateItemQuestion = (index: number, newQuestion: string) => {
    manualPreviewEditedRef.current = true;
    setPreviewItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], question: newQuestion };
      return next;
    });
  };

  const handleUpdateItemOption = (itemIndex: number, optionIndex: number, newText: string) => {
    manualPreviewEditedRef.current = true;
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
    manualPreviewEditedRef.current = true;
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

  const handleUpdateItemAnswer = (itemIndex: number, newAnswer: string) => {
    manualPreviewEditedRef.current = true;
    setPreviewItems((prev) => {
      const next = [...prev];
      next[itemIndex] = { ...next[itemIndex], answer: newAnswer };
      return next;
    });
  };

  const handleUpdateItemSubQuestions = (itemIndex: number, rawLines: string) => {
    manualPreviewEditedRef.current = true;
    setPreviewItems((prev) => {
      const next = [...prev];
      const lines = rawLines.split('\n').map((l) => l.trim()).filter(Boolean);
      next[itemIndex] = {
        ...next[itemIndex],
        subQuestions: lines.length > 0 ? lines : undefined,
      };
      return next;
    });
  };

  const handleUpdateItemExplanation = (itemIndex: number, newExp: string) => {
    manualPreviewEditedRef.current = true;
    setPreviewItems((prev) => {
      const next = [...prev];
      next[itemIndex] = { ...next[itemIndex], explanation: newExp };
      return next;
    });
  };

  const handleDeleteItem = (index: number) => {
    manualPreviewEditedRef.current = true;
    setPreviewItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddNewEmptyItem = () => {
    manualPreviewEditedRef.current = true;
    const labels = getCqPartLabels(subject);
    const defaultSubs = labels.map((l) => `${l}) ...`);
    const defaultCqAnswer = labels.map((l) => `${l}. সমাধান:\n...`).join('\n\n');
    const newItem: CreatorQuestionItem = {
      id: `citem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: contentType,
      question:
        contentType === 'note'
          ? isBn ? 'নোটের শিরোনাম লিখুন...' : 'Enter note heading...'
          : contentType === 'cq'
            ? isBn ? 'নতুন উদ্দীপক লিখুন...' : 'Enter CQ stem here...'
            : isBn ? 'নতুন প্রশ্ন লিখুন...' : 'Enter new question here...',
      options: contentType === 'mcq' ? ['অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ'] : undefined,
      correctIndex: contentType === 'mcq' ? 0 : undefined,
      subQuestions: contentType === 'cq' ? defaultSubs : undefined,
      answer:
        contentType === 'mcq'
          ? ''
          : contentType === 'cq'
            ? defaultCqAnswer
            : isBn ? 'সঠিক উত্তর / নোটের বিবরণ লিখুন...' : 'Enter answer / note details...',
      explanation: '',
    };
    setPreviewItems((prev) => [...prev, newItem]);
  };

  const handleResetEditor = () => {
    manualPreviewEditedRef.current = false;
    lastParsedSigRef.current = '';
    setPackId(null);
    setEditingCreatedAt(null);
    setTitle('');
    setRawText('');
    setBulkExplanationsText('');
    setShowBulkExpBox(false);
    setPackMode('exam');
    setExamAllowAnytime(true);
    setExamStartInput('');
    setExamEndInput('');
    setSourceFileName('');
    setPreviewItems([]);
    setStatusMsg(null);
  };

  // Publish / Save Pack
  const handlePublishPack = (forcedStatus?: 'published' | 'draft') => {
    const finalStatus = forcedStatus || packStatus;
    const currentSig = `${contentType}\0${rawText}\0${bulkExplanationsText}`;
    const shouldReparse =
      previewItems.length === 0 ||
      (!manualPreviewEditedRef.current && rawText.trim().length > 0 && currentSig !== lastParsedSigRef.current);
    const rawItems = shouldReparse
      ? parseRawContentToItems(rawText, contentType, bulkExplanationsText)
      : previewItems;

    const items = rawItems.map((it) => {
      if (contentType !== 'cq' && it.type !== 'cq') return it;
      const norm = normalizeCqItemForDisplay(it.subQuestions, it.answer, subject);
      return {
        ...it,
        subQuestions: norm.subQuestions.length > 0 ? norm.subQuestions : undefined,
        answer: norm.cleanedAnswer || it.answer,
      };
    });

    if (!title.trim() || items.length === 0) {
      setStatusMsg({
        text: isBn ? 'শিরোনাম এবং অন্তত ১টি প্রশ্ন/আইটেম প্রয়োজন।' : 'Please enter pack title and at least 1 item.',
        type: 'error',
      });
      return;
    }

    const parsedStart = !examAllowAnytime && examStartInput ? new Date(examStartInput).getTime() : undefined;
    const parsedEnd = !examAllowAnytime && examEndInput ? new Date(examEndInput).getTime() : undefined;
    const validStart = parsedStart && Number.isFinite(parsedStart) ? parsedStart : undefined;
    const validEnd = parsedEnd && Number.isFinite(parsedEnd) ? parsedEnd : undefined;

    if (validStart && validEnd && validEnd <= validStart) {
      setStatusMsg({
        text: isBn ? 'এক্সাম শেষ হওয়ার সময় শুরুর সময়ের পরে হতে হবে।' : 'Exam end time must be after start time.',
        type: 'error',
      });
      return;
    }

    const examSettings: CreatorExamSettings = {
      durationMinutes: examDuration,
      marksPerQuestion: examMarks,
      negativeMarks: contentType === 'cq' ? 0 : examNegative,
      shuffleOptions: contentType === 'mcq' ? examShuffle : false,
      allowAnytime: examAllowAnytime,
      ...(validStart ? { scheduledAt: validStart } : {}),
      ...(validEnd ? { closesAt: validEnd } : {}),
    };

    const effectiveMode: 'study' | 'exam' =
      contentType === 'mcq' || contentType === 'cq' ? packMode : 'study';

    const nowMs = Date.now();
    const pack: CreatorContentPack = {
      id: packId || `pack-${nowMs}`,
      title: title.trim(),
      subject: subject.trim() || 'General',
      level,
      batchTag: batchTag.trim() || 'Public / All',
      contentType,
      packMode: effectiveMode,
      items,
      rawSourceName: sourceFileName || undefined,
      examSettings,
      status: finalStatus,
      createdAt: editingCreatedAt || nowMs,
      updatedAt: nowMs,
    };

    onSavePack(pack);
    setPackId(null);
    setEditingCreatedAt(null);
    setTitle('');
    setRawText('');
    setBulkExplanationsText('');
    setShowBulkExpBox(false);
    setExamAllowAnytime(true);
    setExamStartInput('');
    setExamEndInput('');
    setSourceFileName('');
    setPreviewItems([]);
    setStatusMsg({
      text: finalStatus === 'draft'
        ? (isBn ? 'ড্রাফট হিসেবে সংরক্ষণ করা হয়েছে!' : 'Saved as draft!')
        : cloudSyncReady
          ? (isBn ? 'নতুন কনটেন্ট প্যাক ক্লাউডে পাবলিশ হয়েছে এবং সকল স্টুডেন্টের কাছে পৌঁছে গেছে!' : 'Published live to cloud & broadcast to all students!')
          : (isBn ? 'লোকাল স্টোরেজে সেভ হয়েছে! সব স্টুডেন্টের ফোনে পাঠাতে Creator Gmail দিয়ে Google লগইন করুন।' : 'Saved locally! Sign in with Creator Gmail to sync live to all students.'),
      type: 'success',
    });
  };

  // Edit existing pack
  const handleEditPack = (p: CreatorContentPack) => {
    setPackId(p.id);
    setEditingCreatedAt(p.createdAt || null);
    setTitle(p.title);
    setSubject(p.subject);
    setLevel(p.level);
    setBatchTag(p.batchTag);
    setContentType(p.contentType);
    setPackMode(p.packMode || (p.contentType === 'mcq' && p.items.length > 40 ? 'study' : 'exam'));
    setBulkExplanationsText('');
    setShowBulkExpBox(false);
    setPreviewItems(p.items);
    const restoredRaw = p.items
      .map((item, idx) => {
        if (item.type === 'mcq' && item.options && item.options.length > 0) {
          const letter = ['A', 'B', 'C', 'D'][item.correctIndex ?? 0] || 'A';
          return `${idx + 1}. ${item.question}\nA) ${item.options[0] || ''}\nB) ${item.options[1] || ''}\nC) ${item.options[2] || ''}\nD) ${item.options[3] || ''}\nAns: ${letter}${item.explanation ? `\nExp: ${item.explanation}` : ''}`;
        }
        const subs = item.subQuestions?.length ? `\n${item.subQuestions.join('\n')}` : '';
        return `${idx + 1}. ${item.question}${subs}\n${item.answer || ''}`;
      })
      .join('\n\n');
    setRawText(restoredRaw);
    if (p.examSettings) {
      setExamDuration(p.examSettings.durationMinutes || 30);
      setExamMarks(p.examSettings.marksPerQuestion || 1);
      setExamNegative(p.examSettings.negativeMarks ?? 0.25);
      setExamShuffle(Boolean(p.examSettings.shuffleOptions));
      const anytime = p.examSettings.allowAnytime ?? (!p.examSettings.scheduledAt && !p.examSettings.closesAt);
      setExamAllowAnytime(anytime);
      setExamStartInput(toLocalDateTimeInput(p.examSettings.scheduledAt));
      setExamEndInput(toLocalDateTimeInput(p.examSettings.closesAt));
    } else {
      setExamAllowAnytime(true);
      setExamStartInput('');
      setExamEndInput('');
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
    void syncCustomBatchesToFirestore(updated, creatorUser ?? null);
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
    void syncCustomBatchesToFirestore(updated, creatorUser ?? null);
  };

  const filteredPacks = useMemo(() => {
    const q = packSearch.trim().toLowerCase();
    return packs
      .filter((p) => (packFilter === 'draft' ? p.status === 'draft' : p.status !== 'draft'))
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.subject.toLowerCase().includes(q) || p.batchTag.toLowerCase().includes(q));
  }, [packs, packFilter, packSearch]);

  const todayKey = getLocalDateKey();

  const attendanceSummary = useMemo(() => {
    const total = attendanceRows.length;
    const present = attendanceRows.filter((r) => r.lastSeenDate === todayKey).length;
    const absent = Math.max(0, total - present);
    return { total, present, absent };
  }, [attendanceRows, todayKey]);

  const filteredAttendanceRows = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    return attendanceRows.filter((r) => {
      const isPresent = r.lastSeenDate === todayKey;
      if (attendanceFilter === 'present' && !isPresent) return false;
      if (attendanceFilter === 'absent' && isPresent) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.maskedEmail.toLowerCase().includes(q)
      );
    });
  }, [attendanceRows, attendanceFilter, attendanceSearch, todayKey]);

  const distinctExamTitles = useMemo(() => {
    return Array.from(new Set(examResults.map((r) => r.examTitle))).filter(Boolean);
  }, [examResults]);

  const filteredExamResults = useMemo(() => {
    const q = resultSearch.trim().toLowerCase();
    return examResults.filter((r) => {
      if (resultExamFilter !== 'ALL' && r.examTitle !== resultExamFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.maskedEmail.toLowerCase().includes(q) ||
        r.examTitle.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q)
      );
    });
  }, [examResults, resultExamFilter, resultSearch]);

  const handlePublishNotice = async (active: boolean) => {
    if (!creatorUser || !cloudSyncReady) {
      setStatusMsg({
        text: isBn
          ? 'লাইভ নোটিশ পাঠাতে Creator Gmail দিয়ে Google লগইন থাকা প্রয়োজন।'
          : 'Sign in with verified Creator Gmail to publish live notices.',
        type: 'error',
      });
      return;
    }
    if (active && !noticeTitle.trim() && !noticeMessage.trim()) {
      setStatusMsg({
        text: isBn ? 'নোটিশের শিরোনাম বা বার্তা লিখুন।' : 'Enter a notice title or message.',
        type: 'error',
      });
      return;
    }
    setNoticeBusy(true);
    try {
      await publishLiveAnnouncementToFirestore(
        {
          title: noticeTitle.trim() || (isBn ? 'ZIHNORA লাইভ নোটিশ' : 'ZIHNORA Live Notice'),
          message: noticeMessage.trim(),
          priority: noticePriority,
          active,
        },
        creatorUser
      );
      setStatusMsg({
        text: active
          ? isBn
            ? '📢 লাইভ নোটিশ সকল শিক্ষার্থীর ড্যাশবোর্ডে পাঠানো হয়েছে!'
            : '📢 Live announcement pushed to all students!'
          : isBn
            ? 'লাইভ নোটিশটি বন্ধ করা হয়েছে।'
            : 'Live announcement turned off.',
        type: 'success',
      });
    } catch {
      setStatusMsg({
        text: isBn ? 'নোটিশ পাঠাতে সমস্যা হয়েছে।' : 'Failed to update live announcement.',
        type: 'error',
      });
    } finally {
      setNoticeBusy(false);
    }
  };

  const handlePushAppChangelog = async () => {
    if (!creatorUser || !cloudSyncReady) {
      setStatusMsg({
        text: isBn
          ? 'অ্যাপ আপডেট মেসেজ পাঠাতে Creator Gmail দিয়ে Google লগইন থাকা প্রয়োজন।'
          : 'Sign in with verified Creator Gmail to broadcast app updates.',
        type: 'error',
      });
      return;
    }
    if (!appUpdateNotesBn.trim() && !appUpdateNotesEn.trim()) {
      setStatusMsg({
        text: isBn ? 'পরিবর্তন বা আপডেটের নোট লিখুন।' : 'Enter changelog notes to broadcast.',
        type: 'error',
      });
      return;
    }
    setAppUpdateBusy(true);
    try {
      await publishAppManifestToFirestore(
        {
          version: appUpdateVer.trim() || ZIHNORA_VERSION,
          notesBn: appUpdateNotesBn.trim() || appUpdateNotesEn.trim(),
          notesEn: appUpdateNotesEn.trim() || appUpdateNotesBn.trim(),
        },
        creatorUser
      );
      setStatusMsg({
        text: isBn
          ? '✨ অ্যাপ আপডেট ও পরিবর্তনের মেসেজ সকল ব্যবহারকারীর কাছে রিয়েল-টাইম পাঠানো হয়েছে!'
          : '✨ App changelog broadcast sent live to all active users!',
        type: 'success',
      });
    } catch {
      setStatusMsg({
        text: isBn ? 'আপডেট মেসেজ পাঠাতে সমস্যা হয়েছে।' : 'Failed to broadcast app changelog.',
        type: 'error',
      });
    } finally {
      setAppUpdateBusy(false);
    }
  };

  const isDataSheetTab =
    studioTab === 'attendance' || studioTab === 'results' || studioTab === 'notice' || studioTab === 'library';

  const runLibraryAutoClassify = (sampleText: string, forceGrade = false, forceSub = false) => {
    const detectedGrade = detectClassGradeFromText(sampleText);
    const activeGrade = detectedGrade || libGrade;
    if (detectedGrade && (forceGrade || !libGradeManual)) {
      setLibGrade(detectedGrade);
      setLibAutoDetectedNote(true);
    }
    const detectedSubject = detectSubjectFromText(sampleText, activeGrade);
    if (detectedSubject && (forceSub || !libSubjectManual)) {
      setLibSubject(detectedSubject);
      setLibAutoDetectedNote(true);
    }
  };

  const handleLibraryFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLibFileName(file.name);
    const baseName = file.name.replace(/\.[^.]+$/, '');
    if (!libTitle.trim()) {
      setLibTitle(baseName);
    }
    runLibraryAutoClassify(`${baseName} ${libTitle} ${libFileUrl}`);

    if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')) {
      try {
        const text = await file.text();
        setLibNotes(text.slice(0, 145_000));
        setLibFileDataUrl(undefined);
        setStatusMsg({
          text: isBn ? `${file.name} বইয়ের পাঠ্যবস্তু হিসেবে লোড হয়েছে!` : `Loaded text content from ${file.name}!`,
          type: 'success',
        });
      } catch {
        setStatusMsg({ text: isBn ? 'ফাইল পড়া যায়নি।' : 'Could not read text file.', type: 'error' });
      }
      return;
    }

    if (file.size <= 480 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        if (result.length <= 680_000) {
          setLibFileDataUrl(result);
          setLibPendingIdbId(null);
          setStatusMsg({
            text: isBn ? `${file.name} সরাসরি ক্লাউড আপলোডের জন্য প্রস্তুত!` : `${file.name} ready for direct cloud publish!`,
            type: 'success',
          });
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    // Large PDF (up to 50 MB via Firebase Storage or 16.5 MB via Chunked Firestore)
    setLibFileDataUrl(undefined);
    setLibPendingIdbId(null);

    if (creatorUser) {
      setLibUploadPct(5);
      setStatusMsg({
        text: isBn
          ? `${file.name} (${formatBytesCompact(file.size)}) ক্লাউডে আপলোড হচ্ছে...`
          : `Uploading ${file.name} (${formatBytesCompact(file.size)}) to cloud...`,
        type: 'success',
      });
      try {
        const uploaded = await uploadLibraryPdf(creatorUser, file, (pct) => {
          setLibUploadPct(pct);
        });
        setLibFileUrl(uploaded.url);
        setLibUploadPct(null);
        setStatusMsg({
          text: isBn
            ? `✓ ${file.name} (${uploaded.sizeMb} MB) ক্লাউডে আপলোড সম্পন্ন! নিচে "ক্লাউডে বই পাবলিশ" চাপুন।`
            : `✓ ${file.name} (${uploaded.sizeMb} MB) uploaded to cloud! Click Publish below.`,
          type: 'success',
        });
        return;
      } catch (err) {
        setLibUploadPct(null);
        // Save locally to IndexedDB so user can still attach & read their 362+ page PDF offline
        try {
          const saved = await saveResourceFileToIDB(file);
          if (saved) setLibPendingIdbId(saved.id);
        } catch {
          // ignore IDB error
        }
        const msg = err instanceof Error ? err.message : String(err || '');
        setStatusMsg({
          text: isBn
            ? `${file.name} (${formatBytesCompact(file.size)}): ${msg.includes('16.5 MB') ? 'ফাইলটি ১৬.৫ MB-এর বেশি এবং Firebase Storage অ্যাক্টিভ নেই — ফাইলটি আপনার ডিভাইসে সেভ করা হয়েছে! অন্যদের জন্য নিচে Google Drive লিংক দিন।' : 'ক্লাউড আপলোড ব্যর্থ হয়েছে — আপনার ডিভাইসে সেভ করা হয়েছে; নিচে Google Drive লিংকও দিতে পারেন।'}`
            : `${file.name} (${formatBytesCompact(file.size)}): Saved locally to device. Paste a Google Drive link to share with all students.`,
          type: 'error',
        });
        return;
      }
    }

    try {
      const saved = await saveResourceFileToIDB(file);
      if (saved) setLibPendingIdbId(saved.id);
      setStatusMsg({
        text: isBn
          ? `${file.name} (${formatBytesCompact(file.size)}) ডিভাইসে লোড হয়েছে! সবার জন্য শেয়ার করতে সাইন-ইন করুন অথবা Google Drive লিংক দিন।`
          : `${file.name} loaded locally! Sign in or paste a Google Drive link to share online.`,
        type: 'success',
      });
    } catch {
      setStatusMsg({
        text: isBn ? 'ফাইল লোড করা যায়নি। Google Drive লিংক ব্যবহার করুন।' : 'Could not load file. Please paste a Google Drive link.',
        type: 'error',
      });
    }
  };

  const handlePublishLibraryBook = () => {
    if (!onSaveLibraryBook) return;
    if (!libTitle.trim() || !libSubject.trim()) {
      setStatusMsg({
        text: isBn ? 'বইয়ের নাম ও বিষয় দিন।' : 'Please enter book title and subject.',
        type: 'error',
      });
      return;
    }
    if (!libFileUrl.trim() && !libFileDataUrl && !libNotes.trim() && !libPendingIdbId) {
      setStatusMsg({
        text: isBn
          ? 'PDF ফাইল আপলোড, Google Drive / PDF লিংক অথবা পড়ার টেক্সট দিন।'
          : 'Upload a PDF file, provide a PDF/Drive link, or add readable text.',
        type: 'error',
      });
      return;
    }
    const combinedMeta = `${libTitle} ${libFileName} ${libFileUrl}`;
    const resolvedGrade = libGradeManual
      ? libGrade
      : detectClassGradeFromText(combinedMeta) || libGrade;
    const resolvedSubject = libSubject.trim() || detectSubjectFromText(combinedMeta, resolvedGrade) || 'General';
    const nowMs = Date.now();
    const bookId = libBookId || `lib-${nowMs}`;
    if (libPendingIdbId) {
      try {
        localStorage.setItem(`zihnora_book_res_${bookId}`, libPendingIdbId);
      } catch {
        // ignore
      }
    }
    const book: LibraryBook = {
      id: bookId,
      title: libTitle.trim(),
      author: libAuthor.trim() || 'NCTB / ZIHNORA',
      classGrade: resolvedGrade,
      subject: resolvedSubject,
      category: libCategory.trim() || 'Textbook',
      coverAccent: libAccent,
      fileUrl: libFileUrl.trim(),
      ...(libFileDataUrl ? { fileDataUrl: libFileDataUrl } : {}),
      ...(libNotes.trim() ? { chapterNotes: libNotes.trim() } : {}),
      summary:
        libSummary.trim() ||
        (isBn
          ? `শ্রেণি ${resolvedGrade} — ${resolvedSubject} পাঠ্যবই ও সহায়ক গ্রন্থ।`
          : `Class ${resolvedGrade} ${resolvedSubject} academic book.`),
      pagesCount: Math.max(1, parseInt(libPages, 10) || 120),
      createdAt: libBookCreatedAt || nowMs,
      updatedAt: nowMs,
    };
    onSaveLibraryBook(book);
    setLibBookId(null);
    setLibBookCreatedAt(null);
    setLibTitle('');
    setLibFileUrl('');
    setLibFileDataUrl(undefined);
    setLibPendingIdbId(null);
    setLibFileName('');
    setLibSummary('');
    setLibNotes('');
    setLibGradeManual(false);
    setLibSubjectManual(false);
    setLibAutoDetectedNote(false);
    setStatusMsg({
      text: isBn
        ? `📚 "${book.title}" স্বয়ংক্রিয়ভাবে শ্রেণি ${resolvedGrade} (${resolvedSubject}) শেলফে সেট হয়েছে!`
        : `📚 Published "${book.title}" into Class ${resolvedGrade} (${resolvedSubject}) shelf!`,
      type: 'success',
    });
  };

  const sortedMeritRows = useMemo(
    () =>
      [...filteredExamResults].sort(
        (a, b) =>
          b.percentage - a.percentage ||
          b.score - a.score ||
          a.durationSeconds - b.durationSeconds
      ),
    [filteredExamResults]
  );

  return (
    <>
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
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg sm:text-2xl font-extrabold flex items-center gap-2">
                <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" style={{ color: 'var(--fm-gold)' }} />
                <span>{isBn ? 'ক্রিয়েটর কনটেন্ট ও অটো-কনভার্টার স্টুডিও Pro' : 'Creator Content & Auto-Converter Studio Pro'}</span>
              </h2>
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                style={{
                  background: cloudSyncReady ? 'rgba(78, 205, 196, 0.12)' : 'rgba(232, 201, 138, 0.12)',
                  borderColor: cloudSyncReady ? 'var(--fm-green)' : 'var(--fm-gold)',
                  color: cloudSyncReady ? 'var(--fm-green)' : 'var(--fm-gold)',
                }}
              >
                {cloudSyncReady
                  ? isBn ? '☁️ ক্লাউড সিঙ্ক সক্রিয়' : '☁️ Cloud Sync Live'
                  : isBn ? '⚠️ লোকাল মোড (Google লগইন নেই)' : '⚠️ Local Mode Only'}
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'MCQ, CQ, SQ ও নোট অটো-কনভার্ট, ছবির প্রশ্ন থেকে OCR কনভার্টার, AI টপিক জেনারেটর এবং টাইমড এক্সাম পাবলিশিং'
                : 'Auto-convert MCQ/CQ/SQ/Notes, Image-to-Question OCR, AI topic generator, timed exam controls, and live batch publishing.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer hover:opacity-80 shrink-0"
            style={{ background: 'var(--fm-input)', color: 'var(--fm-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <button
              type="button"
              onClick={() => setStudioTab('editor')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'settings' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'settings' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{isBn ? 'পরীক্ষার সেটিংস' : 'Exam Settings'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('attendance')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'attendance' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'attendance' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>{isBn ? `অ্যাটেনডেন্স (${attendanceSummary.present})` : `Attendance (${attendanceSummary.present})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('results')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'results' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'results' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{isBn ? `এক্সাম রেজাল্ট (${examResults.length})` : `Exam Results (${examResults.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('notice')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'notice' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'notice' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>{isBn ? 'লাইভ নোটিশ' : 'Live Notice'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('library')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                background: studioTab === 'library' ? 'var(--fm-accent)' : 'transparent',
                color: studioTab === 'library' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isBn ? `লাইব্রেরি বই (${libraryBooks.length})` : `Library Books (${libraryBooks.length})`}</span>
            </button>
          </div>

          {!isDataSheetTab && (
            <div className="flex flex-wrap items-center gap-2">
              {packId && (
                <button
                  type="button"
                  onClick={handleResetEditor}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                  style={{ color: 'var(--fm-gold)' }}
                >
                  {isBn ? '+ নতুন প্যাক' : '+ New Pack'}
                </button>
              )}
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
                <span>
                  {packId
                    ? isBn ? 'আপডেট ও লাইভ পুশ' : 'Update & Push Live'
                    : isBn ? 'পাবলিশ করুন (Live Push)' : 'Publish Live to Users'}
                </span>
              </button>
            </div>
          )}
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

        {/* TAB 4: Automatic Student Attendance & Login Sheet */}
        {studioTab === 'attendance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
                  <Users className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মোট নিবন্ধিত শিক্ষার্থী' : 'Total Tracked Students'}</span>
                </div>
                <div className="font-mono-num text-2xl font-extrabold mt-1" style={{ color: 'var(--fm-cyan)' }}>
                  {attendanceSummary.total}
                </div>
              </div>
              <div className="p-4 rounded-xl border" style={{ background: 'rgba(34, 197, 94, 0.08)', borderColor: 'rgba(34, 197, 94, 0.35)' }}>
                <div className="text-[11px] font-bold text-emerald-400">
                  ● {isBn ? `আজ Present (${todayKey})` : `Present Today (${todayKey})`}
                </div>
                <div className="font-mono-num text-2xl font-extrabold mt-1 text-emerald-400">
                  {attendanceSummary.present}
                </div>
              </div>
              <div className="p-4 rounded-xl border" style={{ background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                <div className="text-[11px] font-bold text-rose-400">
                  ● {isBn ? 'আজ Absent' : 'Absent Today'}
                </div>
                <div className="font-mono-num text-2xl font-extrabold mt-1 text-rose-400">
                  {attendanceSummary.absent}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder={isBn ? 'নাম বা মাস্কড জিমেইল খুঁজুন...' : 'Search name or masked Gmail...'}
                    className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg border" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                  {(['all', 'present', 'absent'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setAttendanceFilter(f)}
                      className="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer"
                      style={{
                        background: attendanceFilter === f ? 'var(--fm-accent)' : 'transparent',
                        color: attendanceFilter === f ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                      }}
                    >
                      {f === 'all' ? (isBn ? 'সব' : 'All') : f === 'present' ? '● Present' : '● Absent'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  downloadUtf8Csv(
                    `zihnora_attendance_${todayKey}.csv`,
                    ['#', 'Full Name', 'Masked Gmail', 'Today Status', 'Total Logins', 'Total Logouts', 'Last Seen Date', 'Last Active Time'],
                    filteredAttendanceRows.map((r, idx) => [
                      idx + 1,
                      r.fullName,
                      r.maskedEmail,
                      r.lastSeenDate === todayKey ? 'Present' : 'Absent',
                      r.loginCount,
                      r.logoutCount,
                      r.lastSeenDate || '—',
                      r.lastActiveAt ? new Date(r.lastActiveAt).toLocaleString() : '—',
                    ])
                  );
                }}
                className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isBn ? 'Excel / CSV ডাউনলোড' : 'Download Excel / CSV'}</span>
              </button>
            </div>

            {!cloudSyncReady ? (
              <div className="p-6 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}>
                {isBn
                  ? 'লাইভ অ্যাটেনডেন্স শিট দেখতে Creator Gmail (emmansibe123@gmail.com) দিয়ে Google লগইন করুন।'
                  : 'Sign in with verified Creator Gmail to view live Firestore student attendance.'}
              </div>
            ) : filteredAttendanceRows.length === 0 ? (
              <div className="p-8 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো কোনো স্টুডেন্ট অ্যাটেনডেন্স ডাটা পাওয়া যায়নি।' : 'No student attendance records found yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--fm-line)' }}>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                      <th className="py-2.5 px-3 font-bold">#</th>
                      <th className="py-2.5 px-3 font-bold">{isBn ? 'শিক্ষার্থীর নাম' : 'Full Name'}</th>
                      <th className="py-2.5 px-3 font-bold">{isBn ? 'গোপন জিমেইল' : 'Masked Gmail'}</th>
                      <th className="py-2.5 px-3 font-bold">{isBn ? 'আজকের স্ট্যাটাস' : 'Status'}</th>
                      <th className="py-2.5 px-3 font-bold text-center">{isBn ? 'মোট লগইন' : 'Logins'}</th>
                      <th className="py-2.5 px-3 font-bold text-center">{isBn ? 'মোট লগআউট' : 'Logouts'}</th>
                      <th className="py-2.5 px-3 font-bold">{isBn ? 'সর্বশেষ অ্যাক্টিভ' : 'Last Active'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAttendanceRows.map((row, idx) => {
                      const isPresent = row.lastSeenDate === todayKey;
                      return (
                        <tr key={row.uid} className="border-b last:border-b-0" style={{ borderColor: 'var(--fm-line)' }}>
                          <td className="py-2.5 px-3 font-mono-num" style={{ color: 'var(--fm-muted)' }}>{idx + 1}</td>
                          <td className="py-2.5 px-3 font-bold">{row.fullName}</td>
                          <td className="py-2.5 px-3 font-mono-num" style={{ color: 'var(--fm-cyan)' }}>{row.maskedEmail}</td>
                          <td className="py-2.5 px-3">
                            {isPresent ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border bg-emerald-500/15 text-emerald-400 border-emerald-500/40">
                                ● Present
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border bg-rose-500/15 text-rose-400 border-rose-500/40">
                                ● Absent
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono-num font-bold">{row.loginCount}</td>
                          <td className="py-2.5 px-3 text-center font-mono-num" style={{ color: 'var(--fm-muted)' }}>{row.logoutCount}</td>
                          <td className="py-2.5 px-3 font-mono-num text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                            {row.lastActiveAt ? new Date(row.lastActiveAt).toLocaleString() : row.lastSeenDate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Live Exam Results, Answer Sheet Review & Publish Workflow */}
        {studioTab === 'results' && (() => {
          const pendingResults = filteredExamResults.filter((r) => !r.resultPublished);
          const pendingMcqResults = pendingResults.filter(
            (r) =>
              !(
                r.contentType === 'cq' ||
                (r.writtenAnswers && r.writtenAnswers.length > 0) ||
                (r.writtenAnswerImages && r.writtenAnswerImages.length > 0)
              )
          );
          const reviewedPack = reviewingResultRow
            ? packs.find((pk) => pk.id === reviewingResultRow.packId)
            : null;

          const handlePublishSingleResult = async (row: ExamResultRecord, publishState: boolean) => {
            if (!creatorUser || !cloudSyncReady) return;
            setPublishingResultId(row.id);
            try {
              const comment = (examComments[row.id] ?? row.creatorComment ?? '').trim();
              const isCqRow =
                row.contentType === 'cq' ||
                (row.writtenAnswers && row.writtenAnswers.length > 0) ||
                (row.writtenAnswerImages && row.writtenAnswerImages.length > 0);
              const rawScoreInput = examScores[row.id];
              const hasScoreOverride =
                rawScoreInput !== undefined && rawScoreInput.trim() !== '' && Number.isFinite(Number(rawScoreInput));
              const gradedScore = hasScoreOverride
                ? Math.max(0, Math.min(row.maxScore, Number(rawScoreInput)))
                : isCqRow
                  ? row.score
                  : undefined;

              await publishReviewedExamResult(
                row.id,
                {
                  resultPublished: publishState,
                  creatorComment: comment,
                  ...(gradedScore !== undefined
                    ? { score: gradedScore, maxScore: row.maxScore }
                    : {}),
                },
                creatorUser
              );
              setStatusMsg({
                text: publishState
                  ? isBn
                    ? `✅ ${row.studentName}-এর রেজাল্ট ও কমপ্লিমেন্ট পাবলিশ হয়েছে!`
                    : `✅ Published result & feedback for ${row.studentName}!`
                  : isBn
                    ? `${row.studentName}-এর রেজাল্ট আনপাবলিশ করা হয়েছে।`
                    : `Unpublished result for ${row.studentName}.`,
                type: 'success',
              });
            } catch {
              setStatusMsg({
                text: isBn ? 'রেজাল্ট আপডেট করতে সমস্যা হয়েছে।' : 'Failed to update exam result.',
                type: 'error',
              });
            } finally {
              setPublishingResultId(null);
            }
          };

          const handlePublishPendingMcqs = async () => {
            if (!creatorUser || !cloudSyncReady || pendingMcqResults.length === 0) return;
            setBulkPublishingResults(true);
            try {
              const batchRows: ExamResultRecord[] = [];
              for (const row of pendingMcqResults) {
                const customComment = examComments[row.id];
                const rawScore = examScores[row.id];
                if (
                  (customComment !== undefined && customComment.trim()) ||
                  (rawScore !== undefined && rawScore.trim() !== '')
                ) {
                  const hasScoreOverride =
                    rawScore !== undefined && rawScore.trim() !== '' && Number.isFinite(Number(rawScore));
                  await publishReviewedExamResult(
                    row.id,
                    {
                      resultPublished: true,
                      creatorComment: (customComment ?? row.creatorComment ?? '').trim(),
                      ...(hasScoreOverride
                        ? {
                            score: Math.max(0, Math.min(row.maxScore, Number(rawScore))),
                            maxScore: row.maxScore,
                          }
                        : {}),
                    },
                    creatorUser
                  );
                } else {
                  batchRows.push(row);
                }
              }
              if (batchRows.length > 0) {
                await bulkPublishExamResults(
                  batchRows,
                  isBn ? 'অংশগ্রহণের জন্য ধন্যবাদ — দারুণ প্রচেষ্টা!' : 'Great effort on the MCQ exam!',
                  creatorUser
                );
              }
              setStatusMsg({
                text: isBn
                  ? `✅ ${pendingMcqResults.length}টি পেন্ডিং MCQ রেজাল্ট ১-ক্লিকে পাবলিশ করা হয়েছে!`
                  : `✅ Published ${pendingMcqResults.length} pending MCQ results in one batch!`,
                type: 'success',
              });
            } catch {
              setStatusMsg({
                text: isBn ? 'MCQ রেজাল্ট পাবলিশ করতে সমস্যা হয়েছে।' : 'Failed to batch publish MCQs.',
                type: 'error',
              });
            } finally {
              setBulkPublishingResults(false);
            }
          };

          const handlePublishAllPending = async () => {
            if (!creatorUser || !cloudSyncReady || pendingResults.length === 0) return;
            setBulkPublishingResults(true);
            try {
              const batchRows: ExamResultRecord[] = [];
              for (const row of pendingResults) {
                const customComment = examComments[row.id];
                const rawScoreInput = examScores[row.id];
                const hasScoreOverride =
                  rawScoreInput !== undefined &&
                  rawScoreInput.trim() !== '' &&
                  Number.isFinite(Number(rawScoreInput));
                if ((customComment !== undefined && customComment.trim()) || hasScoreOverride) {
                  await publishReviewedExamResult(
                    row.id,
                    {
                      resultPublished: true,
                      creatorComment: (customComment ?? row.creatorComment ?? '').trim(),
                      ...(hasScoreOverride
                        ? {
                            score: Math.max(0, Math.min(row.maxScore, Number(rawScoreInput))),
                            maxScore: row.maxScore,
                          }
                        : {}),
                    },
                    creatorUser
                  );
                } else {
                  batchRows.push(row);
                }
              }
              if (batchRows.length > 0) {
                await bulkPublishExamResults(batchRows, '', creatorUser);
              }
              setStatusMsg({
                text: isBn
                  ? `✅ মোট ${pendingResults.length}টি অপেক্ষমাণ রেজাল্ট একসাথে পাবলিশ করা হয়েছে!`
                  : `✅ Published all ${pendingResults.length} pending results!`,
                type: 'success',
              });
            } catch {
              setStatusMsg({
                text: isBn ? 'সব রেজাল্ট পাবলিশ করতে সমস্যা হয়েছে।' : 'Failed while publishing results.',
                type: 'error',
              });
            } finally {
              setBulkPublishingResults(false);
            }
          };

          const handleRunCqAiPreCheck = async (row: ExamResultRecord) => {
            setCqEvalBusyId(row.id);
            setStatusMsg(null);
            try {
              const pk = packs.find((p) => p.id === row.packId);
              const qSummary = (pk?.items || [])
                .map((it, qIdx) => {
                  const sAns = row.writtenAnswers?.[qIdx] || '';
                  return `Question ${qIdx + 1}: ${it.question}\n${
                    it.subQuestions?.length ? `Sub-questions:\n${it.subQuestions.join('\n')}\n` : ''
                  }Model Solution:\n${it.answer || '(Use standard NCTB rubric)'}\nStudent Typed Answer:\n${sAns || '(See attached handwritten images)'}`;
                })
                .join('\n\n---\n\n');

              const typedOnlyFallback = (row.writtenAnswers || [])
                .map((a, idx) => `Question ${idx + 1} Student Answer: ${a}`)
                .join('\n\n');

              const imgParts = (row.writtenAnswerImages || [])
                .slice(0, 4)
                .map((im) => {
                  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(im.dataUrl);
                  return m ? { mimeType: m[1], data: m[2] } : { mimeType: 'image/jpeg', data: im.dataUrl };
                });

              const res = await fetch(`${API_BASE}/api/ai/assist`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  mode: 'cq_eval',
                  subject: pk?.subject || row.subject || 'General',
                  academicLevel: pk?.level || 'hsc',
                  language: isBn ? 'bn' : 'en',
                  maxScore: row.maxScore,
                  prompt: `Exam: ${row.examTitle}\nStudent: ${row.studentName}\nMax Marks: ${row.maxScore}\n\n${
                    qSummary || typedOnlyFallback || 'Evaluate the attached handwritten CQ answer sheets.'
                  }`,
                  images: imgParts,
                }),
              });

              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                throw new Error(data?.error || `AI Pre-Check returned ${res.status}`);
              }
              const ev = data?.evaluation;
              if (!ev) {
                throw new Error(isBn ? 'AI মূল্যায়ন পাওয়া যায়নি।' : 'AI evaluation missing.');
              }
              setCqEvalFeedback((prev) => ({
                ...prev,
                [row.id]: {
                  suggestedScore: Number(ev.suggestedScore) || 0,
                  extractedSummary: String(ev.extractedSummary || ''),
                  strengths: Array.isArray(ev.strengths) ? ev.strengths.map(String) : [],
                  missingPoints: Array.isArray(ev.missingPoints) ? ev.missingPoints.map(String) : [],
                  creatorComment: String(ev.creatorComment || ''),
                },
              }));
            } catch (err) {
              setStatusMsg({
                text:
                  err instanceof Error
                    ? err.message
                    : isBn ? 'AI Pre-Check করা যায়নি।' : 'AI Pre-Check failed.',
                type: 'error',
              });
            } finally {
              setCqEvalBusyId(null);
            }
          };

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <select
                    value={resultExamFilter}
                    onChange={(e) => setResultExamFilter(e.target.value)}
                    className="fm-input px-3 py-1.5 text-xs font-semibold max-w-xs"
                  >
                    <option value="ALL">{isBn ? 'সব পরীক্ষা (All Exams)' : 'All Exams'}</option>
                    {distinctExamTitles.map((exTitle) => (
                      <option key={exTitle} value={exTitle}>
                        {exTitle}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
                    <input
                      type="text"
                      value={resultSearch}
                      onChange={(e) => setResultSearch(e.target.value)}
                      placeholder={isBn ? 'শিক্ষার্থী বা বিষয় খুঁজুন...' : 'Search student or subject...'}
                      className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                  <span
                    className="text-[11px] font-bold px-2.5 py-1 rounded-full border"
                    style={{
                      background: pendingResults.length > 0 ? 'rgba(250, 204, 21, 0.12)' : 'rgba(78, 205, 196, 0.12)',
                      borderColor: pendingResults.length > 0 ? 'var(--fm-gold)' : 'var(--fm-green)',
                      color: pendingResults.length > 0 ? 'var(--fm-gold)' : 'var(--fm-green)',
                    }}
                  >
                    {pendingResults.length > 0
                      ? isBn ? `রিভিউ বাকি: ${pendingResults.length}` : `Pending Review: ${pendingResults.length}`
                      : isBn ? 'সব রিভিউ সম্পন্ন' : 'All Reviewed'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {pendingMcqResults.length > 0 && cloudSyncReady && (
                    <button
                      type="button"
                      disabled={bulkPublishingResults}
                      onClick={() => void handlePublishPendingMcqs()}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      style={{ borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
                    >
                      {bulkPublishingResults ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{isBn ? `MCQ পাবলিশ (${pendingMcqResults.length})` : `Publish MCQs (${pendingMcqResults.length})`}</span>
                    </button>
                  )}
                  {pendingResults.length > 0 && cloudSyncReady && (
                    <button
                      type="button"
                      disabled={bulkPublishingResults}
                      onClick={() => void handlePublishAllPending()}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      style={{ borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}
                    >
                      {bulkPublishingResults ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{isBn ? `সব (${pendingResults.length}) পাবলিশ` : `Publish All (${pendingResults.length})`}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={sortedMeritRows.length === 0}
                    onClick={() => setShowMeritPrintModal(true)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    style={{ borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isBn ? 'মেধাতালিকা PDF' : 'Merit PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadUtf8Csv(
                        `zihnora_merit_list_${todayKey}.csv`,
                        ['Rank', 'Student Name', 'Masked Gmail', 'Exam Title', 'Subject', 'Score', 'Max Score', 'Correct', 'Wrong', 'Percentage (%)', 'Published', 'Creator Comment', 'Duration (sec)', 'Submitted At'],
                        sortedMeritRows.map((r, idx) => [
                          formatOrdinalRank(idx + 1),
                          r.studentName,
                          r.maskedEmail,
                          r.examTitle,
                          r.subject,
                          r.score,
                          r.maxScore,
                          r.correctCount,
                          r.wrongCount,
                          `${r.percentage}%`,
                          r.resultPublished ? 'Published' : 'Pending',
                          r.creatorComment || '',
                          r.durationSeconds,
                          r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '—',
                        ])
                      );
                    }}
                    className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isBn ? 'Excel/CSV' : 'Merit CSV'}</span>
                  </button>
                </div>
              </div>

              {/* Answer Sheet Inspection Drawer */}
              {reviewingResultRow && (() => {
                const isCqInspection =
                  reviewingResultRow.contentType === 'cq' ||
                  (reviewingResultRow.writtenAnswers && reviewingResultRow.writtenAnswers.length > 0) ||
                  (reviewingResultRow.writtenAnswerImages && reviewingResultRow.writtenAnswerImages.length > 0) ||
                  reviewedPack?.contentType === 'cq';
                const currentScoreInput =
                  examScores[reviewingResultRow.id] ?? String(reviewingResultRow.score ?? 0);

                return (
                <div className="p-4 rounded-xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--fm-line)' }}>
                    <div>
                      <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                        {isBn
                          ? `📝 উত্তরপত্র পর্যবেক্ষণ — ${reviewingResultRow.studentName} (${reviewingResultRow.examTitle})`
                          : `📝 Answer Sheet Review — ${reviewingResultRow.studentName} (${reviewingResultRow.examTitle})`}
                      </div>
                      <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                        {reviewingResultRow.maskedEmail} · Score: {reviewingResultRow.score}/{reviewingResultRow.maxScore} ({reviewingResultRow.percentage}%)
                        {!isCqInspection && ` · ✓ ${reviewingResultRow.correctCount} / ✗ ${reviewingResultRow.wrongCount}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isCqInspection && (
                        <button
                          type="button"
                          disabled={cqEvalBusyId === reviewingResultRow.id}
                          onClick={() => void handleRunCqAiPreCheck(reviewingResultRow)}
                          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          style={{ borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
                        >
                          {cqEvalBusyId === reviewingResultRow.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {cqEvalBusyId === reviewingResultRow.id
                              ? isBn ? 'AI যাচাই চলছে...' : 'Evaluating...'
                              : isBn ? 'AI প্রি-চেক (Auto Eval)' : 'AI Pre-Check'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReviewingResultRow(null)}
                        className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        {isBn ? 'বন্ধ করুন' : 'Close'}
                      </button>
                    </div>
                  </div>

                  {isCqInspection && cqEvalFeedback[reviewingResultRow.id] && (() => {
                    const aiEval = cqEvalFeedback[reviewingResultRow.id];
                    return (
                      <div
                        className="p-3 rounded-xl border space-y-2 text-xs"
                        style={{ background: 'rgba(130, 228, 237, 0.07)', borderColor: 'var(--fm-cyan)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                            <Bot className="w-4 h-4" />
                            <span>
                              {isBn
                                ? `AI প্রস্তাবিত নম্বর: ${aiEval.suggestedScore} / ${reviewingResultRow.maxScore}`
                                : `AI Suggested Score: ${aiEval.suggestedScore} / ${reviewingResultRow.maxScore}`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setExamScores((prev) => ({
                                ...prev,
                                [reviewingResultRow.id]: String(aiEval.suggestedScore),
                              }));
                              if (aiEval.creatorComment) {
                                setExamComments((prev) => ({
                                  ...prev,
                                  [reviewingResultRow.id]: aiEval.creatorComment,
                                }));
                              }
                            }}
                            className="fm-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            {isBn ? '১-ক্লিকে নম্বর ও মন্তব্য বসান' : 'Apply AI Score & Comment'}
                          </button>
                        </div>
                        {aiEval.extractedSummary && (
                          <div className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                            <strong>{isBn ? 'খাতার সারসংক্ষেপ:' : 'Summary:'}</strong> {aiEval.extractedSummary}
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          {aiEval.strengths.length > 0 && (
                            <div>
                              <div className="font-bold mb-0.5" style={{ color: 'var(--fm-green)' }}>
                                {isBn ? 'সঠিক দিক:' : 'Strengths:'}
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5" style={{ color: 'var(--fm-muted)' }}>
                                {aiEval.strengths.map((s, idx) => <li key={idx}>{s}</li>)}
                              </ul>
                            </div>
                          )}
                          {aiEval.missingPoints.length > 0 && (
                            <div>
                              <div className="font-bold mb-0.5" style={{ color: 'var(--fm-gold)' }}>
                                {isBn ? 'ঘাটতি / পরামর্শ:' : 'Missing Points:'}
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5" style={{ color: 'var(--fm-muted)' }}>
                                {aiEval.missingPoints.map((m, idx) => <li key={idx}>{m}</li>)}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {isCqInspection ? (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {(reviewedPack?.items ||
                        Array.from(
                          {
                            length: Math.max(
                              reviewingResultRow.writtenAnswers?.length || 0,
                              ...(reviewingResultRow.writtenAnswerImages?.map((im) => im.qIndex + 1) || [0])
                            ),
                          },
                          (_, idx) => ({
                            id: `cq-fallback-${idx}`,
                            type: 'cq' as const,
                            question: `${idx + 1} নং প্রশ্ন`,
                            subQuestions: undefined,
                            answer: '',
                          })
                        )
                      ).map((item, qIdx) => {
                        const studentAns = reviewingResultRow.writtenAnswers?.[qIdx] || '';
                        const qImages = (reviewingResultRow.writtenAnswerImages || []).filter(
                          (im) => im.qIndex === qIdx
                        );
                        const normCq = normalizeCqItemForDisplay(
                          item.subQuestions,
                          item.answer,
                          reviewedPack?.subject || reviewingResultRow.subject
                        );
                        return (
                          <div
                            key={item.id || qIdx}
                            className="p-3 rounded-xl border space-y-2.5"
                            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                          >
                            <div className="text-xs font-bold leading-relaxed">
                              <span className="text-[11px] font-mono-num mr-1.5" style={{ color: 'var(--fm-cyan)' }}>
                                {qIdx + 1} নং উদ্দীপক:
                              </span>
                              <MathText text={item.question} className="whitespace-pre-line" />
                            </div>
                            {normCq.subQuestions.length > 0 && (
                              <ul className="text-[11px] space-y-1 pl-2" style={{ color: 'var(--fm-muted)' }}>
                                {normCq.subQuestions.map((sq, sIdx) => (
                                  <li key={`${item.id}-rev-sq-${sIdx}`}>
                                    <MathText text={sq} />
                                  </li>
                                ))}
                              </ul>
                            )}

                            {/* Handwritten Uploaded Photos */}
                            {qImages.length > 0 && (
                              <div
                                className="p-2.5 rounded-lg border space-y-2"
                                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-cyan)' }}
                              >
                                <div className="text-[10px] font-extrabold flex items-center gap-1.5" style={{ color: 'var(--fm-cyan)' }}>
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>
                                    {isBn
                                      ? `📸 শিক্ষার্থীর হাতে লেখা খাতার ছবি (${qImages.length} পৃষ্ঠা — বড় করে দেখতে ক্লিক করুন)`
                                      : `📸 Handwritten Answer Photos (${qImages.length} page(s) — click to zoom)`}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                  {qImages.map((img, imIdx) => (
                                    <button
                                      key={`${item.id}-img-${imIdx}`}
                                      type="button"
                                      onClick={() => setInspectImgSrc(img.dataUrl)}
                                      className="group relative rounded-lg overflow-hidden border cursor-pointer bg-black/40 aspect-[4/3]"
                                      style={{ borderColor: 'var(--fm-line)' }}
                                    >
                                      <img
                                        src={img.dataUrl}
                                        alt={`Q${qIdx + 1} Page ${imIdx + 1}`}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                      />
                                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white flex items-center gap-0.5">
                                        <ZoomIn className="w-2.5 h-2.5" />
                                        {isBn ? `পৃষ্ঠা ${imIdx + 1}` : `P${imIdx + 1}`}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                              <div className="p-2.5 rounded-lg border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)' }}>
                                <div className="text-[10px] font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                                  {isBn ? '✍️ শিক্ষার্থীর লেখা উত্তর / নোট' : '✍️ Student Typed Answer / Note'}
                                </div>
                                <div className="text-xs whitespace-pre-wrap leading-relaxed" style={{ color: studentAns ? 'var(--fm-text)' : 'var(--fm-muted)' }}>
                                  {studentAns || (qImages.length > 0 ? (isBn ? '(উপরের হাতে লেখা ছবি দেখুন)' : '(See uploaded handwritten photos above)') : (isBn ? 'কোনো উত্তর লেখেনি।' : 'No answer written.'))}
                                </div>
                              </div>
                              <div className="p-2.5 rounded-lg border space-y-1" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-green)' }}>
                                <div className="text-[10px] font-extrabold" style={{ color: 'var(--fm-green)' }}>
                                  {isBn ? '✅ মডেল সমাধান' : '✅ Model Solution'}
                                </div>
                                <div className="text-xs whitespace-pre-line leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                                  {normCq.cleanedAnswer ? (
                                    <MathText text={normCq.cleanedAnswer} />
                                  ) : (
                                    <span style={{ color: 'var(--fm-muted)' }}>{isBn ? 'মূল প্যাক পাওয়া যায়নি।' : 'Original pack not loaded.'}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : !reviewedPack ? (
                    <div className="text-xs py-2" style={{ color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'এই পরীক্ষার মূল প্রশ্নপ্যাকটি বর্তমানে তালিকায় পাওয়া যায়নি (সম্ভবত রিমুভ করা হয়েছে), তবে শিক্ষার্থীর স্কোর ও সঠিক/ভুল তথ্য নিচে সংরক্ষিত আছে।'
                        : 'Original question pack not found in active packs; summary scores are preserved below.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                      {reviewedPack.items.map((item, qIdx) => {
                        const chosen = reviewingResultRow.selectedAnswers?.[qIdx] ?? -1;
                        const correctIdx = item.correctIndex ?? 0;
                        const isCorrect = chosen === correctIdx;
                        const isSkipped = chosen < 0;
                        const letters = isBn ? ['ক', 'খ', 'গ', 'ঘ'] : ['A', 'B', 'C', 'D'];
                        return (
                          <div
                            key={item.id || qIdx}
                            className="p-2.5 rounded-lg border text-[11px] space-y-1"
                            style={{
                              background: 'var(--fm-surface)',
                              borderColor: isSkipped
                                ? 'var(--fm-line)'
                                : isCorrect
                                  ? 'rgba(78, 205, 196, 0.5)'
                                  : 'rgba(255, 107, 107, 0.5)',
                            }}
                          >
                            <div className="font-bold">
                              {qIdx + 1}. <MathText text={item.question} />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px]">
                              <span style={{ color: isSkipped ? 'var(--fm-muted)' : isCorrect ? 'var(--fm-green)' : 'var(--fm-red)' }}>
                                {isBn ? 'উত্তর দিয়েছে:' : 'Selected:'}{' '}
                                {isSkipped ? (isBn ? 'উত্তর দেয়নি' : 'Skipped') : `(${letters[chosen] || chosen})`}
                              </span>
                              <span style={{ color: 'var(--fm-green)' }}>
                                {isBn ? 'সঠিক:' : 'Correct:'} ({letters[correctIdx] || correctIdx})
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isCqInspection && (
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                          {isBn ? 'নম্বর:' : 'Marks:'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={reviewingResultRow.maxScore}
                          step={0.5}
                          value={currentScoreInput}
                          onChange={(e) =>
                            setExamScores((prev) => ({
                              ...prev,
                              [reviewingResultRow.id]: e.target.value,
                            }))
                          }
                          className="fm-input w-20 px-2.5 py-1.5 text-xs font-mono-num font-bold text-center"
                        />
                        <span className="text-[11px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>
                          / {reviewingResultRow.maxScore}
                        </span>
                      </div>
                    )}
                    <input
                      type="text"
                      value={examComments[reviewingResultRow.id] ?? reviewingResultRow.creatorComment ?? ''}
                      onChange={(e) =>
                        setExamComments((prev) => ({ ...prev, [reviewingResultRow.id]: e.target.value }))
                      }
                      placeholder={isBn ? 'শিক্ষার্থীর জন্য কমপ্লিমেন্ট বা পরামর্শ লিখুন (যেমন: অসাধারণ পারফরম্যান্স!)...' : 'Write compliment or feedback for the student...'}
                      className="fm-input flex-1 min-w-[220px] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={publishingResultId === reviewingResultRow.id}
                      onClick={() => void handlePublishSingleResult(reviewingResultRow, true)}
                      className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {publishingResultId === reviewingResultRow.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{isBn ? 'রেজাল্ট পাবলিশ করুন' : 'Publish Result'}</span>
                    </button>
                  </div>
                </div>
                );
              })()}

              {!cloudSyncReady ? (
                <div className="p-6 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}>
                  {isBn
                    ? 'লাইভ এক্সাম রেজাল্ট পর্যবেক্ষণ ও পাবলিশ করতে Creator Gmail দিয়ে Google লগইন করুন।'
                    : 'Sign in with verified Creator Gmail to review and publish exam results.'}
                </div>
              ) : filteredExamResults.length === 0 ? (
                <div className="p-8 rounded-xl border text-center text-xs" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  {isBn ? 'এখনো কোনো শিক্ষার্থী এক্সাম সাবমিট করেনি।' : 'No exam submissions yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--fm-line)' }}>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                        <th className="py-2.5 px-3 font-bold">#</th>
                        <th className="py-2.5 px-3 font-bold">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
                        <th className="py-2.5 px-3 font-bold">{isBn ? 'পরীক্ষা ও বিষয়' : 'Exam & Subject'}</th>
                        <th className="py-2.5 px-3 font-bold text-center">{isBn ? 'নম্বর (%)' : 'Score (%)'}</th>
                        <th className="py-2.5 px-3 font-bold text-center">{isBn ? 'সঠিক / ভুল' : 'Right / Wrong'}</th>
                        <th className="py-2.5 px-3 font-bold">{isBn ? 'কমপ্লিমেন্ট / মন্তব্য ও পাবলিশ' : 'Compliment & Publish'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredExamResults.map((row, idx) => {
                        const rank = idx + 1;
                        const mins = Math.floor(row.durationSeconds / 60);
                        const secs = row.durationSeconds % 60;
                        const commentVal = examComments[row.id] ?? row.creatorComment ?? '';
                        const isCqRow =
                          row.contentType === 'cq' ||
                          (row.writtenAnswers && row.writtenAnswers.length > 0) ||
                          (row.writtenAnswerImages && row.writtenAnswerImages.length > 0);
                        const cqPhotoCount = row.writtenAnswerImages?.length ?? 0;
                        const scoreVal = examScores[row.id] ?? String(row.score ?? 0);
                        const isBusy = publishingResultId === row.id;
                        return (
                          <tr key={row.id} className="border-b last:border-b-0 align-top" style={{ borderColor: 'var(--fm-line)' }}>
                            <td className="py-2.5 px-3 font-mono-num font-extrabold" style={{ color: rank <= 3 ? 'var(--fm-gold)' : 'var(--fm-muted)' }}>
                              {formatOrdinalRank(rank)}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold">{row.studentName}</div>
                              <div className="font-mono-num text-[10px]" style={{ color: 'var(--fm-cyan)' }}>{row.maskedEmail}</div>
                              <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>⏱ {mins}m {secs}s</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold flex flex-wrap items-center gap-1.5">
                                <span>{row.examTitle}</span>
                                {isCqRow && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                    CQ লিখিত
                                  </span>
                                )}
                                {cqPhotoCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                    📸 {cqPhotoCount} {isBn ? 'ছবি' : 'photos'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>{row.subject}</div>
                              <div className="mt-1">
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border"
                                  style={{
                                    background: row.resultPublished ? 'rgba(78, 205, 196, 0.12)' : 'rgba(250, 204, 21, 0.12)',
                                    borderColor: row.resultPublished ? 'var(--fm-green)' : 'var(--fm-gold)',
                                    color: row.resultPublished ? 'var(--fm-green)' : 'var(--fm-gold)',
                                  }}
                                >
                                  {row.resultPublished
                                    ? isBn ? '✅ পাবলিশড' : '✅ Published'
                                    : isBn ? '⏳ রিভিউ বাকি' : '⏳ Pending'}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-num">
                              {isCqRow ? (
                                <div className="inline-flex items-center gap-1 justify-center">
                                  <input
                                    type="number"
                                    min={0}
                                    max={row.maxScore}
                                    step={0.5}
                                    value={scoreVal}
                                    onChange={(e) =>
                                      setExamScores((prev) => ({ ...prev, [row.id]: e.target.value }))
                                    }
                                    className="fm-input w-14 px-1.5 py-0.5 text-[11px] font-bold text-center"
                                    title={isBn ? 'প্রাপ্ত নম্বর লিখুন' : 'Enter graded marks'}
                                  />
                                  <span className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                                    /{row.maxScore}
                                  </span>
                                </div>
                              ) : (
                                <>
                                  <div className="font-extrabold" style={{ color: 'var(--fm-green)' }}>
                                    {row.score} / {row.maxScore}
                                  </div>
                                  <div className="text-[10px] font-bold" style={{ color: 'var(--fm-gold)' }}>
                                    {row.percentage}%
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-num">
                              {isCqRow ? (
                                <span className="text-[10px] font-bold" style={{ color: 'var(--fm-cyan)' }}>
                                  {row.totalQuestions} CQ
                                </span>
                              ) : (
                                <>
                                  <span className="text-emerald-400 font-bold">✓ {row.correctCount}</span>
                                  <span className="mx-1 opacity-50">/</span>
                                  <span className="text-rose-400 font-bold">✗ {row.wrongCount}</span>
                                </>
                              )}
                            </td>
                            <td className="py-2.5 px-3 min-w-[260px] space-y-1.5">
                              <input
                                type="text"
                                value={commentVal}
                                onChange={(e) =>
                                  setExamComments((prev) => ({ ...prev, [row.id]: e.target.value }))
                                }
                                placeholder={isBn ? 'কমপ্লিমেন্ট লিখুন (e.g. দারুণ চেষ্টা!)...' : 'Add compliment/feedback...'}
                                className="fm-input w-full px-2.5 py-1 text-[11px]"
                              />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setReviewingResultRow(row)}
                                  className="fm-btn-secondary px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{isBn ? 'উত্তরপত্র' : 'Inspect'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handlePublishSingleResult(row, true)}
                                  className="fm-btn-primary px-2.5 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                                  <span>
                                    {row.resultPublished
                                      ? isBn ? 'কমেন্ট আপডেট' : 'Update'
                                      : isBn ? 'রেজাল্ট পাবলিশ' : 'Publish'}
                                  </span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB 6: Live Announcement Banner Composer */}
        {studioTab === 'notice' && (
          <div className="p-5 rounded-xl border space-y-4" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
                <div>
                  <h3 className="text-sm font-extrabold">
                    {isBn ? '📢 লাইভ নোটিশ পাঠান (Pinned Dashboard Banner)' : '📢 Send Live Announcement Banner'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'এখান থেকে পাবলিশ করলে প্রতিটি শিক্ষার্থীর ড্যাশবোর্ডের একদম উপরে পিনড নোটিশ হিসেবে সাথে সাথে দেখাবে।'
                      : 'Publishes a pinned real-time notice banner at the top of every student’s Dashboard.'}
                  </p>
                </div>
              </div>
              {liveNotice && (
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                  style={{
                    borderColor: liveNotice.active ? 'var(--fm-green)' : 'var(--fm-line)',
                    color: liveNotice.active ? 'var(--fm-green)' : 'var(--fm-muted)',
                  }}
                >
                  {liveNotice.active ? (isBn ? '● এখন লাইভ চলছে' : '● Currently Live') : (isBn ? 'বর্তমানে বন্ধ' : 'Inactive')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'নোটিশের শিরোনাম' : 'Notice Title'}
                </label>
                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder={isBn ? 'যেমন: আজ রাত ৯টায় ফিজিক্স লাইভ মডেল টেস্ট!' : 'e.g. Live Physics Exam Tonight at 9 PM!'}
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'গুরুত্ব (Priority)' : 'Priority'}
                </label>
                <select
                  value={noticePriority}
                  onChange={(e) => setNoticePriority(e.target.value as AnnouncementPriority)}
                  className="fm-input w-full px-3 py-2 text-xs font-semibold"
                >
                  <option value="urgent">{isBn ? '🔴 জরুরি নোটিশ (Urgent)' : '🔴 Urgent'}</option>
                  <option value="exam">{isBn ? '🟡 এক্সাম/রুটিন (Exam)' : '🟡 Exam / Routine'}</option>
                  <option value="info">{isBn ? '🔵 সাধারণ ঘোষণা (Info)' : '🔵 General Info'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'বিস্তারিত বার্তা / রুটিন' : 'Detailed Message / Routine'}
              </label>
              <textarea
                rows={4}
                value={noticeMessage}
                onChange={(e) => setNoticeMessage(e.target.value)}
                placeholder={isBn ? 'ছাত্রদের জন্য রুটিন, পরীক্ষার সময় বা জরুরি নির্দেশনা লিখুন...' : 'Write schedule, exam instructions, or urgent updates for students...'}
                className="fm-input w-full px-3.5 py-2.5 text-xs leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {liveNotice?.active && (
                <button
                  type="button"
                  disabled={noticeBusy}
                  onClick={() => void handlePublishNotice(false)}
                  className="fm-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
                  style={{ color: 'var(--fm-red)' }}
                >
                  {isBn ? 'নোটিশ বন্ধ করুন' : 'Hide Live Notice'}
                </button>
              )}
              <button
                type="button"
                disabled={noticeBusy}
                onClick={() => void handlePublishNotice(true)}
                className="fm-btn-primary px-5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {noticeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Megaphone className="w-3.5 h-3.5" />}
                <span>{isBn ? '📢 লাইভ নোটিশ পাঠান' : '📢 Publish Live Notice'}</span>
              </button>
            </div>

            <div className="pt-4 mt-4 border-t space-y-3" style={{ borderColor: 'var(--fm-line)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
                  <div>
                    <h3 className="text-sm font-extrabold">
                      {isBn
                        ? '✨ অ্যাপ আপডেট ও পরিবর্তনের মেসেজ পাঠান (Live Changelog Push)'
                        : '✨ Broadcast App Update & Changelog (No Reload Needed)'}
                    </h3>
                    <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                      {isBn
                        ? 'অ্যাপে কী পরিবর্তন হয়েছে তা এখান থেকে পাঠালে রিলোড ছাড়াই আপনার এবং প্রতিটি ছাত্রের কাছে সাথে সাথে পপআপ ও ইনবক্সে মেসেজ পৌঁছে যাবে।'
                        : 'Push release notes live so both Creator and every active Student immediately see changes in-app without reloading.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAppUpdateVer(ZIHNORA_VERSION);
                    setAppUpdateNotesBn(ZIHNORA_VERSION_HIGHLIGHTS.bn);
                    setAppUpdateNotesEn(ZIHNORA_VERSION_HIGHLIGHTS.en);
                  }}
                  className="fm-btn-secondary px-3 py-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  {isBn ? `v${ZIHNORA_VERSION} সর্বশেষ নোট লোড` : `Load v${ZIHNORA_VERSION} Notes`}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'ভার্সন নম্বর' : 'Version Tag'}
                  </label>
                  <input
                    type="text"
                    value={appUpdateVer}
                    onChange={(e) => setAppUpdateVer(e.target.value)}
                    placeholder={ZIHNORA_VERSION}
                    className="fm-input w-full px-3 py-2 text-xs font-mono-num"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'কী কী পরিবর্তন হয়েছে (বাংলা নোট)' : 'Changelog Notes (Bangla)'}
                  </label>
                  <textarea
                    rows={2}
                    value={appUpdateNotesBn}
                    onChange={(e) => setAppUpdateNotesBn(e.target.value)}
                    placeholder={ZIHNORA_VERSION_HIGHLIGHTS.bn}
                    className="fm-input w-full px-3 py-2 text-xs leading-relaxed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'ইংরেজি নোট (ঐচ্ছিক)' : 'Changelog Notes (English, optional)'}
                </label>
                <textarea
                  rows={2}
                  value={appUpdateNotesEn}
                  onChange={(e) => setAppUpdateNotesEn(e.target.value)}
                  placeholder={ZIHNORA_VERSION_HIGHLIGHTS.en}
                  className="fm-input w-full px-3 py-2 text-xs leading-relaxed"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={appUpdateBusy}
                  onClick={() => void handlePushAppChangelog()}
                  className="fm-btn-primary px-5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {appUpdateBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>
                    {isBn ? '✨ সবার কাছে আপডেট মেসেজ পাঠান' : '✨ Broadcast Changelog Live'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: Class 6-12 Animated Library Book Uploader */}
        {studioTab === 'library' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl border space-y-3.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-extrabold text-sm" style={{ color: 'var(--fm-gold)' }}>
                  <BookOpen className="w-4 h-4" />
                  <span>{isBn ? 'ক্লাস ৬–১২ লাইব্রেরি বই আপলোড' : 'Upload Class 6–12 Library Book'}</span>
                </div>
                {libBookId && (
                  <button
                    type="button"
                    onClick={() => {
                      setLibBookId(null);
                      setLibBookCreatedAt(null);
                      setLibTitle('');
                      setLibFileUrl('');
                      setLibFileDataUrl(undefined);
                      setLibFileName('');
                      setLibSummary('');
                      setLibNotes('');
                      setLibGradeManual(false);
                      setLibSubjectManual(false);
                      setLibAutoDetectedNote(false);
                    }}
                    className="fm-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                  >
                    {isBn ? '+ নতুন বই' : '+ New Book'}
                  </button>
                )}
              </div>

              {libAutoDetectedNote && (
                <div
                  className="px-3 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5"
                  style={{
                    background: 'var(--fm-accent-soft)',
                    borderColor: 'var(--fm-cyan)',
                    color: 'var(--fm-cyan)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isBn
                      ? `স্বয়ংক্রিয়ভাবে শ্রেণি ${libGrade} ও বিষয় "${libSubject}" শনাক্ত হয়েছে (চাইলে পরিবর্তন করতে পারেন)`
                      : `Auto-detected Class ${libGrade} · ${libSubject} (editable below)`}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'বইয়ের শিরোনাম' : 'Book Title'}
                  </label>
                  <input
                    type="text"
                    value={libTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLibTitle(val);
                      runLibraryAutoClassify(`${val} ${libFileUrl}`);
                    }}
                    placeholder={isBn ? 'যেমন: পদার্থবিজ্ঞান ১ম পত্র (HSC / Class 11)' : 'e.g. Physics 1st Paper (HSC)'}
                    className="fm-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'লেখক / প্রকাশনী' : 'Author / Publisher'}
                  </label>
                  <input
                    type="text"
                    value={libAuthor}
                    onChange={(e) => setLibAuthor(e.target.value)}
                    placeholder="NCTB / Shahjahan Tapan"
                    className="fm-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'শ্রেণি (Class)' : 'Class'}
                  </label>
                  <select
                    value={libGrade}
                    onChange={(e) => {
                      const nextGrade = e.target.value as LibraryClassGrade;
                      setLibGrade(nextGrade);
                      setLibGradeManual(true);
                    }}
                    className="fm-input w-full px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="6">{isBn ? '৬ষ্ঠ শ্রেণি' : 'Class 6'}</option>
                    <option value="7">{isBn ? '৭ম শ্রেণি' : 'Class 7'}</option>
                    <option value="8">{isBn ? '৮ম শ্রেণি' : 'Class 8'}</option>
                    <option value="9">{isBn ? '৯ম শ্রেণি' : 'Class 9'}</option>
                    <option value="10">{isBn ? '১০ম (SSC)' : 'Class 10 (SSC)'}</option>
                    <option value="11">{isBn ? 'একাদশ (HSC)' : 'Class 11 (HSC)'}</option>
                    <option value="12">{isBn ? 'দ্বাদশ (HSC)' : 'Class 12 (HSC)'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'এনসিটিবি বিষয়' : 'NCTB Subject'}
                  </label>
                  <select
                    value={
                      getNctbSubjectsForGrade(libGrade).some((s) => s.nameEn === libSubject)
                        ? libSubject
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setLibSubject('');
                      } else {
                        setLibSubject(e.target.value);
                      }
                      setLibSubjectManual(true);
                    }}
                    className="fm-input w-full px-2.5 py-2 text-xs font-bold"
                  >
                    {getNctbSubjectsForGrade(libGrade).map((sub) => (
                      <option key={sub.id} value={sub.nameEn}>
                        {isBn ? sub.nameBn : sub.nameEn}
                      </option>
                    ))}
                    <option value="__custom__">
                      {isBn ? '+ কাস্টম বিষয় লিখুন...' : '+ Custom Subject...'}
                    </option>
                  </select>
                  {!getNctbSubjectsForGrade(libGrade).some((s) => s.nameEn === libSubject) && (
                    <input
                      type="text"
                      value={libSubject}
                      onChange={(e) => {
                        setLibSubject(e.target.value);
                        setLibSubjectManual(true);
                      }}
                      placeholder={isBn ? 'বিষয়ের নাম লিখুন...' : 'Type subject name...'}
                      className="fm-input w-full px-2.5 py-1.5 text-xs mt-1.5"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'ধরন' : 'Category'}
                  </label>
                  <select
                    value={libCategory}
                    onChange={(e) => setLibCategory(e.target.value)}
                    className="fm-input w-full px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="Textbook">{isBn ? 'পাঠ্যবই (NCTB)' : 'Textbook'}</option>
                    <option value="Board Guide">{isBn ? 'গাইড ও টেস্ট পেপার' : 'Guide & Model Test'}</option>
                    <option value="Formula Book">{isBn ? 'সূত্র ও শর্ট নোট' : 'Formula & Notes'}</option>
                    <option value="Reference">{isBn ? 'রেফারেন্স বই' : 'Reference Book'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'পৃষ্ঠা' : 'Pages'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={libPages}
                    onChange={(e) => setLibPages(e.target.value)}
                    className="fm-input w-full px-2.5 py-2 text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'কভার রঙ:' : 'Cover Color:'}
                  </span>
                  {['#5d83f5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setLibAccent(hex)}
                      className="w-5 h-5 rounded-full cursor-pointer border-2 transition-transform"
                      style={{
                        background: hex,
                        borderColor: libAccent === hex ? '#ffffff' : 'transparent',
                        transform: libAccent === hex ? 'scale(1.15)' : 'scale(1)',
                      }}
                      aria-label={`Select cover color ${hex}`}
                    />
                  ))}
                </div>
                <label className="fm-btn-secondary px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                  <span>
                    {libUploadPct !== null
                      ? isBn
                        ? `আপলোড হচ্ছে ${libUploadPct}%`
                        : `Uploading ${libUploadPct}%`
                      : isBn
                      ? 'PDF (<=50MB) / .txt আপলোড'
                      : 'Upload PDF (<=50MB) / .txt'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={handleLibraryFileSelect}
                    disabled={libUploadPct !== null}
                    className="hidden"
                  />
                </label>
              </div>

              {libUploadPct !== null && (
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-white/10">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-300"
                    style={{ width: `${Math.max(5, libUploadPct)}%` }}
                  />
                </div>
              )}

              {libFileName && (
                <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-green)' }}>
                  ✓ {libFileName}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'PDF / Google Drive ডিরেক্ট লিংক (বড় বইয়ের জন্য)' : 'PDF / Google Drive Link (for large books)'}
                </label>
                <input
                  type="url"
                  value={libFileUrl}
                  onChange={(e) => {
                    const urlVal = e.target.value;
                    setLibFileUrl(urlVal);
                    runLibraryAutoClassify(`${libTitle} ${urlVal}`);
                  }}
                  placeholder="https://drive.google.com/file/d/... বা NCTB PDF URL"
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'বইয়ের সংক্ষিপ্ত বিবরণ' : 'Book Summary'}
                </label>
                <textarea
                  rows={2}
                  value={libSummary}
                  onChange={(e) => setLibSummary(e.target.value)}
                  placeholder={isBn ? 'অধ্যায়সমূহ বা পরীক্ষার গুরুত্ব লিখুন...' : 'Key chapters and exam focus...'}
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'অ্যাপের ভেতরে সরাসরি পড়ার অধ্যায়/নোট টেক্সট (ঐচ্ছিক)' : 'In-App Readable Chapter Text (Optional)'}
                </label>
                <textarea
                  rows={4}
                  value={libNotes}
                  onChange={(e) => setLibNotes(e.target.value)}
                  placeholder={isBn ? 'এখানে বইয়ের অধ্যায় বা সূত্র পেস্ট করলে ছাত্ররা অ্যাপের ভেতরেই সুন্দরভাবে পড়তে পারবে...' : 'Paste readable chapters or study highlights for built-in reader...'}
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handlePublishLibraryBook}
                  className="fm-btn-primary px-5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{libBookId ? (isBn ? 'বই আপডেট করুন' : 'Update Book') : (isBn ? 'লাইব্রেরিতে পাবলিশ করুন' : 'Publish to Library')}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 p-4 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? `প্রকাশিত বই (${libraryBooks.length})` : `Published Books (${libraryBooks.length})`}
                </h3>
                <select
                  value={libGradeFilter}
                  onChange={(e) => setLibGradeFilter(e.target.value as 'ALL' | LibraryClassGrade)}
                  className="fm-input px-2 py-1 text-[11px] font-bold"
                >
                  <option value="ALL">{isBn ? 'সব শ্রেণি' : 'All Classes'}</option>
                  {(['6', '7', '8', '9', '10', '11', '12'] as LibraryClassGrade[]).map((g) => (
                    <option key={g} value={g}>{isBn ? `শ্রেণি ${g}` : `Class ${g}`}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder={isBn ? 'বই খুঁজুন...' : 'Search books...'}
                className="fm-input w-full px-3 py-1.5 text-xs"
              />
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {libraryBooks
                  .filter((b) => libGradeFilter === 'ALL' || b.classGrade === libGradeFilter)
                  .filter((b) => !libSearch.trim() || b.title.toLowerCase().includes(libSearch.toLowerCase()) || b.subject.toLowerCase().includes(libSearch.toLowerCase()))
                  .map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-2"
                      style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="w-2.5 h-8 rounded-full shrink-0" style={{ background: b.coverAccent }} />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{b.title}</div>
                          <div className="text-[10px] truncate" style={{ color: 'var(--fm-muted)' }}>
                            Class {b.classGrade} · {b.subject} · {b.category}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setLibBookId(b.id);
                            setLibBookCreatedAt(b.createdAt);
                            setLibTitle(b.title);
                            setLibAuthor(b.author);
                            setLibGrade(b.classGrade);
                            setLibSubject(b.subject);
                            setLibCategory(b.category);
                            setLibAccent(b.coverAccent);
                            setLibPages(String(b.pagesCount || 120));
                            setLibFileUrl(b.fileUrl || '');
                            setLibFileDataUrl(b.fileDataUrl);
                            setLibSummary(b.summary || '');
                            setLibNotes(b.chapterNotes || '');
                          }}
                          className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                          style={{ color: 'var(--fm-cyan)' }}
                          title={isBn ? 'এডিট' : 'Edit'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {onDeleteLibraryBook && (
                          <button
                            type="button"
                            onClick={() => onDeleteLibraryBook(b.id)}
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                {libraryBooks.length === 0 && (
                  <div className="p-4 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? 'এখনো কোনো বই আপলোড করা হয়নি। বাম পাশ থেকে প্রথম বই আপলোড করুন!' : 'No custom cloud books uploaded yet.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2-Column Main Workspace (Editor / AI / Settings + Packs Manager) */}
        {!isDataSheetTab && (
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                  onChange={(e) => {
                    const nextType = e.target.value as CreatorContentType;
                    setContentType(nextType);
                    if (!packId) {
                      if (nextType === 'cq') {
                        setExamMarks(10);
                        setExamNegative(0);
                        setExamDuration(25);
                      } else if (nextType === 'mcq') {
                        setExamMarks(1);
                        setExamNegative(0.25);
                        setExamDuration(30);
                      }
                    }
                  }}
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
                  {isBn ? 'ব্যাচ এক্সেস (যেকোনো ব্যাচ)' : 'Batch Access (Any Year)'}
                </label>
                <select
                  value={
                    customPackBatchInput ||
                    (batchTag !== 'Public / All' && !allBatchesList.some((b) => b.code === batchTag))
                      ? '__custom_batch__'
                      : batchTag
                  }
                  onChange={(e) => {
                    if (e.target.value === '__custom_batch__') {
                      setCustomPackBatchInput(true);
                      if (batchTag === 'Public / All' || allBatchesList.some((b) => b.code === batchTag)) {
                        setBatchTag('ZHN-HSC28');
                      }
                    } else {
                      setCustomPackBatchInput(false);
                      setBatchTag(e.target.value);
                    }
                  }}
                  className="fm-input w-full px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="Public / All">{isBn ? 'সকলের জন্য (Public)' : 'Public / All'}</option>
                  {allBatchesList.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code} — {isBn ? b.titleBn : b.titleEn}
                    </option>
                  ))}
                  <option value="__custom_batch__">
                    {isBn ? '+ কাস্টম ব্যাচ লিখুন (HSC28 / SSC27...)' : '+ Custom Batch Code (HSC28 / SSC27...)'}
                  </option>
                </select>
                {(customPackBatchInput ||
                  (batchTag !== 'Public / All' && !allBatchesList.some((b) => b.code === batchTag))) && (
                  <input
                    type="text"
                    value={batchTag}
                    onChange={(e) => setBatchTag(e.target.value.toUpperCase())}
                    placeholder="ZHN-HSC28 / ZHN-SSC27"
                    className="fm-input w-full px-2.5 py-1.5 text-xs font-mono-num uppercase mt-1.5"
                  />
                )}
              </div>
            </div>

            {/* Pack Mode & Quick Presets for MCQ & CQ */}
            {(contentType === 'mcq' || contentType === 'cq') && (
              <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold" style={{ color: 'var(--fm-muted)' }}>
                      {isBn ? 'প্যাকের ধরন (মোড):' : 'Pack Mode:'}
                    </span>
                    {contentType === 'cq' && (
                      <span
                        className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border"
                        style={{
                          borderColor: 'var(--fm-cyan)',
                          color: 'var(--fm-cyan)',
                          background: 'rgba(56, 189, 248, 0.1)',
                        }}
                      >
                        {isMathSubject(subject)
                          ? isBn ? '📐 গণিত CQ: ৩টি অংশ (ক, খ, গ)' : '📐 Math CQ: 3 Parts (ক, খ, গ)'
                          : isBn ? '📘 সাধারণ CQ: ৪টি অংশ (ক, খ, গ, ঘ)' : '📘 Standard CQ: 4 Parts (ক, খ, গ, ঘ)'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPackMode('exam');
                        if (contentType === 'cq') {
                          setExamDuration(Math.max(20, (previewItems.length || 1) * 20));
                          setExamMarks(10);
                          setExamNegative(0);
                        } else {
                          setExamDuration(30);
                          setExamMarks(1);
                          setExamNegative(0.25);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer"
                      style={{
                        borderColor: 'var(--fm-cyan)',
                        color: 'var(--fm-cyan)',
                        background: 'rgba(56, 189, 248, 0.08)',
                      }}
                    >
                      {contentType === 'cq'
                        ? isBn ? '⚡ CQ লাইভ পরীক্ষা (১০/প্রশ্ন)' : '⚡ CQ Exam Preset (10/CQ)'
                        : isBn ? '⚡ ৩০ MCQ বোর্ড এক্সাম প্রিসেট' : '⚡ 30-MCQ Exam Preset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPackMode('study')}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer"
                      style={{
                        borderColor: 'var(--fm-gold)',
                        color: 'var(--fm-gold)',
                        background: 'rgba(232, 201, 138, 0.08)',
                      }}
                    >
                      {contentType === 'cq'
                        ? isBn ? '📚 CQ সমাধান ও অনুশীলন শিট' : '📚 CQ Study Sheet Preset'
                        : isBn ? '📚 ১০০ MCQ অনুশীলন ও ব্যাখ্যা প্রিসেট' : '📚 100-MCQ Study Sheet Preset'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPackMode('exam')}
                    className="p-2 rounded-lg border text-left text-[11px] cursor-pointer transition"
                    style={{
                      background: packMode === 'exam' ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                      borderColor: packMode === 'exam' ? 'var(--fm-accent)' : 'var(--fm-line)',
                    }}
                  >
                    <div className="font-extrabold" style={{ color: packMode === 'exam' ? 'var(--fm-accent)' : 'var(--fm-text)' }}>
                      {isBn ? '📝 লাইভ পরীক্ষা (Exam Pack)' : '📝 Live Exam Pack'}
                    </div>
                    <div className="text-[10px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {contentType === 'cq'
                        ? isBn
                          ? 'টাইমারসহ শিক্ষার্থীরা ক, খ, গ(/ঘ) লিখিত উত্তর সাবমিট করবে; আপনি নম্বর ও কমপ্লিমেন্ট দিয়ে পাবলিশ করবেন।'
                          : 'Students write CQ answers under timer; Creator grades & publishes result.'
                        : isBn
                          ? 'সাবমিটের সময় উত্তর দেখাবে না; আপনি রিভিউ করে পাবলিশ করলে ছাত্র রেজাল্ট পাবে।'
                          : 'Hides answers during exam; visible only after Creator reviews & publishes.'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPackMode('study')}
                    className="p-2 rounded-lg border text-left text-[11px] cursor-pointer transition"
                    style={{
                      background: packMode === 'study' ? 'var(--fm-accent-soft)' : 'var(--fm-surface)',
                      borderColor: packMode === 'study' ? 'var(--fm-accent)' : 'var(--fm-line)',
                    }}
                  >
                    <div className="font-extrabold" style={{ color: packMode === 'study' ? 'var(--fm-accent)' : 'var(--fm-text)' }}>
                      {isBn ? '📚 অনুশীলন ও ব্যাখ্যা (Study Sheet)' : '📚 Study & Practice Sheet'}
                    </div>
                    <div className="text-[10px] mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {contentType === 'cq'
                        ? isBn
                          ? '১ নং উদ্দীপক ও নিচে বড় করে ক, খ, গ(/ঘ) সমাধান দেখানোর অনুশীলন শিট।'
                          : 'Spacious CQ study sheet with readable multi-part solutions.'
                        : isBn
                          ? '১০০+ MCQ ও ব্যাখ্যাসহ শুধু পড়া ও সেল্ফ-প্র্যাকটিসের জন্য (কোনো এক্সাম নয়)।'
                          : 'Read & practice with explanations (no timed exam).'}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 1: Editor & File Converter */}
            {studioTab === 'editor' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                      <span>{isBn ? 'ফাইল (.txt/.md/.csv/.json/.pdf)' : 'File (.txt/.md/.csv/.json/.pdf)'}</span>
                      <input
                        type="file"
                        accept=".txt,.md,.csv,.json,.pdf"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <label className="fm-btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                      {ocrBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--fm-gold)' }} />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                      )}
                      <span>
                        {ocrBusy
                          ? isBn ? 'ছবি স্ক্যান হচ্ছে...' : 'Scanning photo...'
                          : isBn ? 'ছবি থেকে প্রশ্ন (AI OCR)' : 'Photo to Questions'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={ocrBusy}
                        onChange={handleImageUploadToPack}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {sourceFileName && (
                    <span className="text-[11px] font-mono-num truncate max-w-[180px]" style={{ color: 'var(--fm-green)' }}>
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
                    contentType === 'cq'
                      ? isBn
                        ? 'এখানে সৃজনশীল প্রশ্ন (উদ্দীপক + ক, খ, গ, ঘ) এবং উত্তর পেস্ট করুন:\n\n১। Δ ABC-এ A + B + C = π ...\n• ক. ...\n• খ. ...\n• গ. ...\n\n১ নং প্রশ্নের উত্তর\nক. সমাধান: ...\nখ. সমাধান: ...'
                        : 'Paste CQ stems (with ক/খ/গ/ঘ or a/b/c/d) and solutions (e.g., ১ নং প্রশ্নের উত্তর)...'
                      : contentType === 'sq'
                        ? isBn
                          ? 'এখানে সংক্ষিপ্ত প্রশ্ন ও উত্তর পেস্ট করুন:\n1. প্রশ্ন...\nউত্তর: ...'
                          : 'Paste short questions and answers...'
                        : contentType === 'note'
                          ? isBn
                            ? 'এখানে লেকচার নোট বা অধ্যায়ের সারসংক্ষেপ পেস্ট করুন...'
                            : 'Paste study notes or chapter summary...'
                          : isBn
                            ? 'এখানে সিরিয়াল অনুযায়ী সব MCQ পেস্ট করুন (নিচে বা আলাদা ব্যাখ্যা শিটে ব্যাখ্যা দিলেও একসাথে কনভার্ট হবে):\n\n1. বলের SI একক কোনটি?\nক) জুল  খ) নিউটন  গ) ওয়াট  ঘ) প্যাস্কেল\n\n(টিপস: একসাথে ১০০টি প্রশ্ন উপরে দিয়ে একদম নিচে "উত্তর ও ব্যাখ্যা:" লিখে ১ থেকে ১০০ ব্যাখ্যা দিলেও অটো-ম্যাপ হবে!)'
                            : 'Paste serial questions here (with inline answers or a bulk "Answers & Explanations:" section at the bottom)...'
                  }
                  className="fm-input w-full px-3.5 py-2.5 text-xs font-mono leading-relaxed"
                />

                {/* Dedicated Bulk Answers / Explanations Sheet (MCQ 1..100 or CQ/SQ Solutions) */}
                {contentType !== 'note' && (
                  <div className="rounded-xl border p-3 space-y-2" style={{ background: 'var(--fm-input)', borderColor: showBulkExpBox ? 'var(--fm-gold)' : 'var(--fm-line)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowBulkExpBox((v) => !v)}
                        className="text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        style={{ color: 'var(--fm-gold)' }}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>
                          {contentType === 'mcq'
                            ? isBn
                              ? '💡 আলাদা উত্তর ও ব্যাখ্যা শিট (একসাথে ১–১০০টি সিরিয়াল ব্যাখ্যা পেস্ট করুন)'
                              : '💡 Bulk Answers & Explanations Sheet (Serial 1..100 auto-mapping)'
                            : isBn
                              ? '💡 আলাদা সমাধান শিট (প্রশ্ন উপরে ও ১ নং, ২ নং উত্তর এখানে পেস্ট করুন)'
                              : '💡 Separate Solutions Sheet (Paste "১ নং প্রশ্নের উত্তর..." here)'}
                        </span>
                        {bulkExplanationsText.trim() && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                            ✓
                          </span>
                        )}
                      </button>
                      {showBulkExpBox && (
                        <button
                          type="button"
                          onClick={handleAutoConvert}
                          className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                          style={{ color: 'var(--fm-cyan)' }}
                        >
                          {isBn ? 'সমাধানসহ কনভার্ট করুন' : 'Convert with Solutions'}
                        </button>
                      )}
                    </div>
                    {showBulkExpBox && (
                      <textarea
                        rows={5}
                        value={bulkExplanationsText}
                        onChange={(e) => setBulkExplanationsText(e.target.value)}
                        placeholder={
                          contentType === 'mcq'
                            ? isBn
                              ? 'উপরের প্রশ্নগুলোর সিরিয়াল অনুযায়ী উত্তর ও ব্যাখ্যা একসাথে পেস্ট করুন:\n1. খ - F = ma অনুযায়ী বলের একক নিউটন।\n2. গ - ত্বরণের মাত্রা LT^-2।\n...'
                              : 'Paste serial answers & explanations matching questions above:\n1. B - Force unit is Newton.\n2. C - ...'
                            : isBn
                              ? 'উপরের সৃজনশীল/সংক্ষিপ্ত প্রশ্নগুলোর সমাধান পেস্ট করুন:\n১ নং প্রশ্নের উত্তর\nক. সমাধান: ...\nখ. সমাধান: ...'
                              : 'Paste numbered solutions matching questions above:\n১ নং প্রশ্নের উত্তর\nক. সমাধান: ...'
                        }
                        className="fm-input w-full px-3 py-2 text-xs font-mono leading-relaxed"
                      />
                    )}
                  </div>
                )}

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

                          {/* Non-MCQ Inline Editors for CQ Sub-Questions & Answer / Note Body */}
                          {item.type !== 'mcq' && (
                            <div className="space-y-2 pt-1">
                              {(item.type === 'cq' || (item.subQuestions && item.subQuestions.length > 0)) && (
                                <div>
                                  <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                                    {isMathSubject(subject)
                                      ? isBn
                                        ? 'উপ-প্রশ্নসমূহ (গণিত: ৩টি অংশ ক, খ, গ)'
                                        : 'Sub-questions (Math: 3 parts ক, খ, গ)'
                                      : isBn
                                        ? 'উপ-প্রশ্নসমূহ (প্রতি লাইনে একটি: ক, খ, গ, ঘ)'
                                        : 'Sub-questions (4 parts ক, খ, গ, ঘ)'}
                                  </label>
                                  <textarea
                                    rows={isMathSubject(subject) ? 3 : 4}
                                    value={(item.subQuestions || []).join('\n')}
                                    onChange={(e) => handleUpdateItemSubQuestions(qIdx, e.target.value)}
                                    placeholder={
                                      isMathSubject(subject)
                                        ? 'ক) ...\nখ) ...\nগ) ...'
                                        : 'ক) ...\nখ) ...\nগ) ...\nঘ) ...'
                                    }
                                    className="fm-input w-full px-2.5 py-1.5 text-[11px] leading-relaxed"
                                  />
                                </div>
                              )}
                              <div>
                                <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                                  {item.type === 'note'
                                    ? isBn ? 'নোটের মূল বিষয়বস্তু' : 'Note Content'
                                    : isBn ? 'সঠিক উত্তর / সমাধান' : 'Model Answer / Solution'}
                                </label>
                                <textarea
                                  rows={item.type === 'note' || item.type === 'cq' ? 4 : 3}
                                  value={item.answer || ''}
                                  onChange={(e) => handleUpdateItemAnswer(qIdx, e.target.value)}
                                  placeholder={
                                    item.type === 'cq'
                                      ? isMathSubject(subject)
                                        ? 'ক. সমাধান: ...\n\nখ. সমাধান: ...\n\nগ. সমাধান: ...'
                                        : 'ক. সমাধান: ...\n\nখ. সমাধান: ...\n\nগ. সমাধান: ...\n\nঘ. সমাধান: ...'
                                      : isBn ? 'উত্তর বা নোটের বিবরণ লিখুন...' : 'Enter answer or note body...'
                                  }
                                  className="fm-input w-full px-2.5 py-1.5 text-xs leading-relaxed"
                                />
                              </div>
                            </div>
                          )}

                          {/* Live Formatted Preview (Math/LaTeX or CQ Structure) */}
                          {(item.type === 'cq' ||
                            /[\\$^_{}]/.test(item.question) ||
                            (item.options || []).some((o) => /[\\$^_{}]/.test(o)) ||
                            (item.subQuestions || []).some((sq) => /[\\$^_{}]/.test(sq)) ||
                            /[\\$^_{}]/.test(item.answer || '') ||
                            /[\\$^_{}]/.test(item.explanation || '')) && (() => {
                            const cqNorm =
                              item.type === 'cq'
                                ? normalizeCqItemForDisplay(item.subQuestions, item.answer || '', subject)
                                : null;
                            return (
                              <div
                                className="p-2.5 rounded-lg border space-y-1.5 text-[11px]"
                                style={{ background: 'var(--fm-surface)', borderColor: 'rgba(56, 189, 248, 0.35)' }}
                              >
                                <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                                  {isBn ? '✨ ফরম্যাটেড প্রিভিউ (শিক্ষার্থী যেভাবে দেখবে)' : '✨ Formatted Student Preview'}
                                </div>
                                <div className="font-semibold leading-relaxed whitespace-pre-line">
                                  <MathText text={item.question} />
                                </div>
                                {(cqNorm ? cqNorm.subQuestions : item.subQuestions || []).length > 0 && (
                                  <ul className="space-y-1 pl-2" style={{ color: 'var(--fm-muted)' }}>
                                    {(cqNorm ? cqNorm.subQuestions : item.subQuestions || []).map((sq, sqIdx) => (
                                      <li key={`${item.id}-p-sq-${sqIdx}`}>
                                        <MathText text={sq} />
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {item.type === 'mcq' && item.options && item.options.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
                                    {item.options.map((opt, oi) => (
                                      <div key={`${item.id}-p-opt-${oi}`} className="text-[11px]">
                                        <span className="font-bold mr-1" style={{ color: oi === (item.correctIndex ?? 0) ? 'var(--fm-green)' : 'var(--fm-muted)' }}>
                                          {isBn ? ['(ক)', '(খ)', '(গ)', '(ঘ)'][oi] : ['(A)', '(B)', '(C)', '(D)'][oi]}
                                        </span>
                                        <MathText text={opt} />
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {item.type !== 'mcq' && (cqNorm?.solutionParts ? (
                                  <div className="space-y-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                                    {cqNorm.solutionParts.map((sp) => (
                                      <div key={sp.label} className="p-2 rounded border" style={{ background: 'var(--fm-input)', borderColor: 'rgba(78, 205, 196, 0.3)' }}>
                                        <div className="text-[10px] font-extrabold" style={{ color: 'var(--fm-green)' }}>
                                          {sp.label} এর সমাধান:
                                        </div>
                                        <div className="whitespace-pre-line leading-relaxed mt-0.5" style={{ color: 'var(--fm-text)' }}>
                                          <MathText text={sp.content} />
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : item.answer ? (
                                  <div className="pt-1.5 border-t whitespace-pre-line leading-relaxed" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-green)' }}>
                                    <MathText text={cqNorm ? cqNorm.cleanedAnswer : item.answer} />
                                  </div>
                                ) : null)}
                              </div>
                            );
                          })()}

                          {/* Explanation & Voice Note Recorder / Uploader */}
                          <div className="pt-1 space-y-2">
                            <input
                              type="text"
                              value={item.explanation || ''}
                              onChange={(e) => handleUpdateItemExplanation(qIdx, e.target.value)}
                              placeholder={isBn ? 'ব্যাখ্যা (ঐচ্ছিক): e.g. F = ma...' : 'Explanation (Optional)...'}
                              className="fm-input w-full px-2.5 py-1 text-[11px]"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={audioBusyIndex === qIdx}
                                  onClick={() => void handleToggleVoiceRecord(qIdx)}
                                  className="px-2.5 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                  style={{
                                    borderColor: recordingItemIndex === qIdx ? 'var(--fm-red)' : 'var(--fm-cyan)',
                                    background: recordingItemIndex === qIdx ? 'rgba(239, 68, 68, 0.14)' : 'rgba(56, 189, 248, 0.08)',
                                    color: recordingItemIndex === qIdx ? 'var(--fm-red)' : 'var(--fm-cyan)',
                                  }}
                                >
                                  {audioBusyIndex === qIdx ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : recordingItemIndex === qIdx ? (
                                    <Square className="w-3 h-3 fill-current" />
                                  ) : (
                                    <Mic className="w-3 h-3" />
                                  )}
                                  <span>
                                    {audioBusyIndex === qIdx
                                      ? isBn ? 'সেভ হচ্ছে...' : 'Saving...'
                                      : recordingItemIndex === qIdx
                                        ? isBn ? `⏹ থামান (${recordingSeconds}s)` : `⏹ Stop (${recordingSeconds}s)`
                                        : item.audioNoteId
                                          ? isBn ? '🎙️ নতুন রেকর্ড' : '🎙️ Re-record'
                                          : isBn ? '🎙️ ভয়েস ব্যাখ্যা' : '🎙️ Record Voice'}
                                  </span>
                                </button>
                                <label
                                  className="px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                  style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>{isBn ? 'অডিও আপলোড' : 'Audio File'}</span>
                                  <input
                                    type="file"
                                    accept="audio/*"
                                    disabled={audioBusyIndex === qIdx}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (f) void handleUploadAudioFile(qIdx, f);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              </div>

                              {item.audioNoteId && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {audioPreviewMap[item.audioNoteId] ? (
                                    <audio
                                      controls
                                      src={audioPreviewMap[item.audioNoteId]}
                                      className="h-7 max-w-[190px]"
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void handleLoadAudioPreview(item.audioNoteId!)}
                                      className="px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                      style={{ borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}
                                    >
                                      <Volume2 className="w-3 h-3" />
                                      <span>{isBn ? 'শুনুন' : 'Listen'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveVoiceNote(qIdx, item.audioNoteId!)}
                                    className="p-1 rounded text-rose-400 hover:text-rose-300 cursor-pointer"
                                    title={isBn ? 'ভয়েস নোট মুছুন' : 'Remove audio note'}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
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
                        <option value={5}>{isBn ? '৫টি প্রশ্ন (Quick)' : '5 Questions (Quick)'}</option>
                        <option value={10}>{isBn ? '১০টি প্রশ্ন (Standard)' : '10 Questions (Standard)'}</option>
                        <option value={15}>{isBn ? '১৫টি প্রশ্ন (Practice)' : '15 Questions (Practice)'}</option>
                        <option value={20}>{isBn ? '২০টি প্রশ্ন (Model)' : '20 Questions (Model)'}</option>
                        <option value={25}>{isBn ? '২৫টি প্রশ্ন (Board Set)' : '25 Questions (Board Set)'}</option>
                        <option value={30}>{isBn ? '৩০টি প্রশ্ন (Board Exam)' : '30 Questions (Board Exam)'}</option>
                        <option value={50}>{isBn ? '৫০টি প্রশ্ন (Mega Bank)' : '50 Questions (Mega Bank)'}</option>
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
                        <span>{aiProgressText || (isBn ? 'AI প্রশ্ন তৈরি করছে...' : 'Generating Questions...')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>{isBn ? `AI দিয়ে ${aiCount}টি প্রশ্ন তৈরি করুন` : `Generate ${aiCount} Questions with AI`}</span>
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

                <div className="pt-2 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examShuffle}
                      onChange={(e) => setExamShuffle(e.target.checked)}
                      className="rounded"
                    />
                    <span>{isBn ? 'ছাত্রদের জন্য অপশনগুলো অটোমেটিক এলোমেলো (Shuffle) করো' : 'Shuffle options randomly for each student'}</span>
                  </label>

                  {/* Auto Exam Schedule & Time Window */}
                  <div className="p-3.5 rounded-xl border space-y-3" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                        <CalendarClock className="w-4 h-4" />
                        <span>{isBn ? 'অটো এক্সাম শিডিউল ও টাইম উইন্ডো' : 'Auto Exam Schedule & Time Window'}</span>
                      </div>
                      <label className="flex items-center gap-1.5 text-[11px] font-bold cursor-pointer" style={{ color: 'var(--fm-green)' }}>
                        <input
                          type="checkbox"
                          checked={examAllowAnytime}
                          onChange={(e) => setExamAllowAnytime(e.target.checked)}
                          className="rounded"
                        />
                        <span>{isBn ? 'যেকোনো সময় Open (Fixed Exam)' : 'Always Open (Anytime)'}</span>
                      </label>
                    </div>

                    {examAllowAnytime ? (
                      <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                        {isBn
                          ? '✅ এই পরীক্ষাটি সবসময় "লাইভ এক্সাম সেন্টার"-এ ফিক্সড থাকবে — যেকোনো শিক্ষার্থী (ব্যাচ অনুযায়ী) চাইলে নিজের সুবিধামতো সময়ে পরীক্ষা দিতে পারবে।'
                          : '✅ Fixed Live Exam is always open in the Live Exam Hall so any eligible student can take it anytime.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                              {isBn ? 'শুরুর তারিখ ও সময় (Auto Open)' : 'Start Date & Time (Auto Open)'}
                            </label>
                            <input
                              type="datetime-local"
                              value={examStartInput}
                              onChange={(e) => setExamStartInput(e.target.value)}
                              className="fm-input w-full px-2.5 py-1.5 text-xs font-mono-num"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                              {isBn ? 'শেষ হওয়ার তারিখ ও সময় (Auto Close)' : 'End Date & Time (Auto Close)'}
                            </label>
                            <input
                              type="datetime-local"
                              value={examEndInput}
                              onChange={(e) => setExamEndInput(e.target.value)}
                              className="fm-input w-full px-2.5 py-1.5 text-xs font-mono-num"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const now = Date.now();
                              setExamStartInput(toLocalDateTimeInput(now));
                              setExamEndInput(toLocalDateTimeInput(now + 60 * 60 * 1000));
                            }}
                            className="px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer"
                            style={{ borderColor: 'var(--fm-cyan)', color: 'var(--fm-cyan)' }}
                          >
                            {isBn ? '⏱️ এখন থেকে ১ ঘণ্টা' : '⏱️ 1 Hour Window'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setHours(20, 0, 0, 0);
                              const e = new Date(d.getTime() + 60 * 60 * 1000);
                              setExamStartInput(toLocalDateTimeInput(d.getTime()));
                              setExamEndInput(toLocalDateTimeInput(e.getTime()));
                            }}
                            className="px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer"
                            style={{ borderColor: 'var(--fm-gold)', color: 'var(--fm-gold)' }}
                          >
                            {isBn ? '🌙 আজ রাত ৮টা–৯টা' : '🌙 Tonight 8–9 PM'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold truncate">{p.title}</span>
                              <span
                                className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border"
                                style={{
                                  borderColor: (p.packMode || (p.contentType === 'mcq' && p.items.length > 40 ? 'study' : 'exam')) === 'exam' ? 'var(--fm-cyan)' : 'var(--fm-gold)',
                                  color: (p.packMode || (p.contentType === 'mcq' && p.items.length > 40 ? 'study' : 'exam')) === 'exam' ? 'var(--fm-cyan)' : 'var(--fm-gold)',
                                }}
                              >
                                {(p.packMode || (p.contentType === 'mcq' && p.items.length > 40 ? 'study' : 'exam')) === 'exam'
                                  ? (isBn ? '📝 লাইভ এক্সাম' : '📝 Live Exam')
                                  : (isBn ? '📚 অনুশীলন' : '📚 Study')}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                              {p.level.toUpperCase()} · {p.subject} · {p.contentType.toUpperCase()} ({p.items.length})
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Batch: {p.batchTag}
                              {p.examSettings?.scheduledAt && !p.examSettings?.allowAnytime && (
                                <span className="ml-1.5 text-amber-300">
                                  · 🕒 {new Date(p.examSettings.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </span>
                              )}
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
                          {confirmDeleteId === p.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeletePack(p.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold cursor-pointer"
                              >
                                {isBn ? 'মুছুন' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer"
                                style={{ color: 'var(--fm-muted)' }}
                              >
                                {isBn ? 'না' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1 rounded text-rose-400 hover:text-rose-300 cursor-pointer"
                              title="Delete Pack"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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
        )}
      </div>

      {inspectImgSrc && (
        <div
          className="fixed inset-0 z-[220] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setInspectImgSrc(null)}
        >
          <button
            type="button"
            onClick={() => setInspectImgSrc(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={inspectImgSrc}
            alt="Student Handwritten Answer Zoom"
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>

    {showMeritPrintModal && (
      <div
        className="fixed inset-0 z-[240] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        onClick={() => setShowMeritPrintModal(false)}
      >
        <div
          id="printable-merit-list"
          className="fm-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
          style={{ background: 'var(--fm-surface)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--fm-line)' }}>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--fm-cyan)' }}>
                ZIHNORA OFFICIAL EXAM MERIT LIST
              </div>
              <h3 className="font-display text-xl font-extrabold mt-0.5">
                {resultExamFilter === 'ALL'
                  ? isBn ? 'সম্মিলিত মেধাতালিকা (All Exams)' : 'Combined Batch Merit Sheet'
                  : resultExamFilter}
              </h3>
              <div className="text-xs mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? `তারিখ: ${todayKey} · মোট পরীক্ষার্থী: ${sortedMeritRows.length} জন`
                  : `Date: ${todayKey} · Total Examinees: ${sortedMeritRows.length}`}
              </div>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="fm-btn-primary px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isBn ? 'প্রিন্ট / Save as PDF' : 'Print / Save PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMeritPrintModal(false)}
                className="p-2 rounded-xl cursor-pointer"
                style={{ background: 'var(--fm-input)', color: 'var(--fm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
                  <th className="py-2 px-2.5 font-bold">{isBn ? 'র‍্যাংক' : 'Rank'}</th>
                  <th className="py-2 px-2.5 font-bold">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
                  <th className="py-2 px-2.5 font-bold">{isBn ? 'পরীক্ষা' : 'Exam'}</th>
                  <th className="py-2 px-2.5 font-bold text-center">{isBn ? 'নম্বর' : 'Score'}</th>
                  <th className="py-2 px-2.5 font-bold text-center">%</th>
                  <th className="py-2 px-2.5 font-bold text-center">{isBn ? 'সময়' : 'Time'}</th>
                  <th className="py-2 px-2.5 font-bold">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {sortedMeritRows.map((row, idx) => {
                  const mm = Math.floor(row.durationSeconds / 60);
                  const ss = String(row.durationSeconds % 60).padStart(2, '0');
                  return (
                    <tr key={`print-${row.id}`} className="border-b last:border-b-0" style={{ borderColor: 'var(--fm-line)' }}>
                      <td className="py-2 px-2.5 font-mono-num font-extrabold">#{idx + 1}</td>
                      <td className="py-2 px-2.5">
                        <div className="font-bold">{row.studentName}</div>
                        <div className="text-[10px] font-mono-num" style={{ color: 'var(--fm-muted)' }}>{row.maskedEmail}</div>
                      </td>
                      <td className="py-2 px-2.5">
                        <div>{row.examTitle}</div>
                        <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>{row.subject}</div>
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono-num font-bold">
                        {row.score} / {row.maxScore}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono-num font-extrabold" style={{ color: 'var(--fm-green)' }}>
                        {row.percentage}%
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono-num">{mm}:{ss}</td>
                      <td className="py-2 px-2.5 text-[11px]">
                        {row.resultPublished ? (isBn ? 'Published' : 'Published') : (isBn ? 'Pending' : 'Pending')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}
    </>
  );
};
