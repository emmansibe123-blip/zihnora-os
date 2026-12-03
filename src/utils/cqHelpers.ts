export const CQ_LABELS_BN_3 = ['ক', 'খ', 'গ'] as const;
export const CQ_LABELS_BN_4 = ['ক', 'খ', 'গ', 'ঘ'] as const;

export type CqPartLabel = 'ক' | 'খ' | 'গ' | 'ঘ';

export interface CqSolutionPart {
  label: CqPartLabel;
  content: string;
}

/**
 * Determines whether a subject uses 3-part Math CQ (ক, খ, গ)
 * instead of 4-part general CQ (ক, খ, গ, ঘ).
 */
export function isMathSubject(subject?: string): boolean {
  const s = String(subject || '').trim().toLowerCase();
  if (!s) return false;
  return (
    /\bmath(?:ematics|s)?\b/i.test(s) ||
    /higher\s*math|general\s*math|h\.?\s*math|g\.?\s*math/i.test(s) ||
    /গণিত|উচ্চতর\s*গণিত|সাধারণ\s*গণিত|ত্রিকোণমিতি|বীজগণিত|জ্যামিতি|ক্যালকুলাস/.test(s)
  );
}

export function getExpectedCqPartCount(subject?: string): 3 | 4 {
  return isMathSubject(subject) ? 3 : 4;
}

export function getCqPartLabels(subject?: string): ReadonlyArray<CqPartLabel> {
  return isMathSubject(subject) ? CQ_LABELS_BN_3 : CQ_LABELS_BN_4;
}

const CQ_PART_HEADER_RE =
  /^(?:[•●▪▸►➤❖\-*]+\s*)?(?:\*\*|__)?\s*[\(\[]?([কখগঘ])(?:[\)\]\.\।:]|\s+(?:এর\s*)?(?:উত্তর|সমাধান))(?:\s*(?:এর\s*)?(?:উত্তর|সমাধান|answer|solution))?\s*[:.\-—।)]*\s*(.*)$/i;

const CQ_ANS_SECTION_HEADER_RE =
  /^(?:[\(\[]?(?:\d+|[০-৯]+)[\)\]]?\s*(?:নং|নম্বর|no\.?)?\s*(?:সৃজনশীল\s*)?(?:প্রশ্নের|প্রশ্ন|question|cq)?\s*(?:এর\s*)?(?:উত্তর|সমাধান|answer|solution)|(?:উত্তরমালা|উত্তর|সমাধান|answers?|solutions?))\s*[:.\-—।]*$/i;

const PLACEHOLDER_SUBQ_RE =
  /^[\(\[]?[কখগঘabcd][\)\]\.\।:\-]?\s*(?:\.{2,}|…|\s*)$/i;

/**
 * Splits a multi-part CQ answer text into labeled parts (ক, খ, গ[, ঘ]).
 * Respects Math (max 3 parts: ক, খ, গ) vs other subjects (max 4 parts: ক, খ, গ, ঘ).
 * Returns null if the text has no explicit ক/খ/গ/ঘ part headers.
 */
export function splitCqSolutionParts(
  answerText: string,
  expectedParts: 3 | 4
): CqSolutionPart[] | null {
  const clean = String(answerText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return null;

  const allowedLabels: ReadonlyArray<CqPartLabel> =
    expectedParts === 3 ? CQ_LABELS_BN_3 : CQ_LABELS_BN_4;
  const lines = clean.split('\n');

  const partMap = new Map<CqPartLabel, string[]>();
  let currentLabel: CqPartLabel | null = null;
  let preambleLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const cleanHdr = trimmed.replace(/^[\s#>*_`]+|[*_`]+$/g, '').trim();

    if (cleanHdr && CQ_ANS_SECTION_HEADER_RE.test(cleanHdr)) {
      continue;
    }

    const match = trimmed.match(CQ_PART_HEADER_RE);
    if (match) {
      const label = match[1] as CqPartLabel;
      currentLabel = label;
      if (!partMap.has(label)) {
        partMap.set(label, []);
      }
      const rest = (match[2] || '')
        .replace(/^(?:এর\s*)?(?:সমাধান|উত্তর|answer|solution)\s*[:.\-—।]*\s*/i, '')
        .replace(/\*\*$/g, '')
        .trim();
      if (rest) {
        partMap.get(label)!.push(rest);
      }
      continue;
    }

    if (currentLabel) {
      partMap.get(currentLabel)!.push(rawLine.trimEnd());
    } else if (trimmed) {
      preambleLines.push(trimmed);
    }
  }

  if (partMap.size === 0) {
    return null;
  }

  const result: CqSolutionPart[] = [];
  for (const label of allowedLabels) {
    const arr = partMap.get(label);
    if (arr) {
      const content = arr.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      if (content) {
        result.push({ label, content });
      }
    }
  }

  // If the first matched label somehow was empty after preamble, attach preamble if useful
  if (result.length === 0 && preambleLines.length > 0) {
    return null;
  }

  return result.length > 0 ? result : null;
}

/**
 * Defensive normalizer for already-saved or newly parsed CQ items.
 * - Filters out placeholder lines like "ঘ) ..." on Math subjects.
 * - Recovers sub-questions accidentally swallowed into `answer` before "১ নং প্রশ্নের উত্তর" / "সমাধান:".
 * - Enforces 3 sub-questions (ক, খ, গ) for Math and 4 (ক, খ, গ, ঘ) for other subjects.
 */
export function normalizeCqItemForDisplay(
  rawSubQuestions: string[] | undefined,
  rawAnswer: string,
  subject?: string
): {
  subQuestions: string[];
  cleanedAnswer: string;
  solutionParts: CqSolutionPart[] | null;
  expectedParts: 3 | 4;
} {
  const expectedParts = getExpectedCqPartCount(subject);
  const allowedLabels = getCqPartLabels(subject);

  let subs = (rawSubQuestions || [])
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !PLACEHOLDER_SUBQ_RE.test(s));

  let ans = String(rawAnswer || '').replace(/\r\n/g, '\n').trim();

  // Recover sub-questions if an older saved pack placed sub-questions + answer header inside `answer`
  const ansLines = ans.split('\n');
  const ansSectionIdx = ansLines.findIndex((l) => {
    const t = l.trim().replace(/^[\s#>*_`]+|[*_`]+$/g, '').trim();
    return Boolean(t) && CQ_ANS_SECTION_HEADER_RE.test(t);
  });

  if (ansSectionIdx > 0) {
    const preBlock = ansLines.slice(0, ansSectionIdx);
    const recoveredSubs = preBlock
      .map((l) => l.trim().replace(/^[•●▪▸►➤❖\-*\s]+/, '').trim())
      .filter((l) => /^[\(\[]?[কখগঘabcd][\)\]\.\।:\-]\s+.+/i.test(l));

    if (recoveredSubs.length >= 2 && subs.length < recoveredSubs.length) {
      subs = recoveredSubs;
    }
    ans = ansLines.slice(ansSectionIdx + 1).join('\n').trim();
  }

  // Filter / slice subQuestions to match expected parts for Math (ক, খ, গ) vs Others (ক, খ, গ, ঘ)
  if (expectedParts === 3) {
    subs = subs
      .filter((sq) => !/^[\(\[]?ঘ[\)\]\.\।:\-]/i.test(sq.trim()))
      .slice(0, 3);
  } else {
    subs = subs.slice(0, 4);
  }

  // Ensure sub-questions look clean if they exist without markers
  subs = subs.map((sq, i) => {
    const clean = sq.replace(/^[•●▪▸►➤❖\-*\s]+/, '').trim();
    if (/^[\(\[]?[কখগঘabcd][\)\]\.\।:\-]/i.test(clean)) return clean;
    const lbl = allowedLabels[i] || allowedLabels[allowedLabels.length - 1];
    return `${lbl}) ${clean}`;
  });

  const solutionParts = splitCqSolutionParts(ans, expectedParts);

  return {
    subQuestions: subs,
    cleanedAnswer: ans,
    solutionParts,
    expectedParts,
  };
}

/**
 * Serializes a student's per-part CQ exam answer map into a readable text block for Firestore.
 */
export function serializeStudentCqAnswers(
  partMap: Record<string, string> | undefined,
  subject?: string
): string {
  if (!partMap) return '';
  const labels = getCqPartLabels(subject);
  const chunks: string[] = [];
  for (const lbl of labels) {
    const txt = String(partMap[lbl] || '').trim();
    if (txt) {
      chunks.push(`${lbl}. ${txt}`);
    }
  }
  return chunks.join('\n\n').slice(0, 11500);
}

/**
 * Compresses a student's handwritten notebook photo into a sharp, legible JPEG Data URL
 * sized safely (< ~90 KB) for Firestore exam submission storage.
 */
export async function compressHandwrittenAnswerImage(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const renderAt = (maxSide: number, quality: number): string => {
          let width = img.width;
          let height = img.height;
          if (width > maxSide || height > maxSide) {
            const ratio = Math.min(maxSide / width, maxSide / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        try {
          let out = renderAt(1080, 0.65);
          if (out.length > 105_000) {
            out = renderAt(880, 0.52);
          }
          if (out.length > 135_000) {
            out = renderAt(740, 0.42);
          }
          resolve(out);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

