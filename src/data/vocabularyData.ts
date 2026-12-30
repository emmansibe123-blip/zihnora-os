import { VOCABULARY_PART_1 } from './vocabularyPart1';
import { VOCABULARY_PART_2 } from './vocabularyPart2';
import { VOCABULARY_PART_3 } from './vocabularyPart3';
import { VOCABULARY_PART_4 } from './vocabularyPart4';
import type { VocabularyWord } from './vocabularyTypes';

export type {
  VocabularyCategory,
  VocabularyDifficulty,
  VocabularyPos,
  VocabularyWord,
} from './vocabularyTypes';

const RAW_COMBINED: VocabularyWord[] = [
  ...VOCABULARY_PART_1,
  ...VOCABULARY_PART_2,
  ...VOCABULARY_PART_3,
  ...VOCABULARY_PART_4,
];

// Deduplicate by lowercase word while keeping deterministic alphabetical sort
const seenWords = new Set<string>();
export const VOCABULARY_WORDS: VocabularyWord[] = RAW_COMBINED.filter((entry) => {
  const key = entry.word.toLowerCase();
  if (seenWords.has(key)) return false;
  seenWords.add(key);
  return true;
}).sort((a, b) => a.word.localeCompare(b.word));

export const ALPHABET_LETTERS: string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const VOCABULARY_BY_LETTER: Record<string, VocabularyWord[]> = (() => {
  const map: Record<string, VocabularyWord[]> = {};
  for (const l of ALPHABET_LETTERS) {
    map[l] = [];
  }
  for (const w of VOCABULARY_WORDS) {
    if (!map[w.letter]) map[w.letter] = [];
    map[w.letter].push(w);
  }
  return map;
})();

/**
 * Deterministic daily 10-word selection based on YYYY-MM-DD dateKey.
 */
export function getDailyTenWords(dateKey: string): VocabularyWord[] {
  if (VOCABULARY_WORDS.length === 0) return [];
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const picked: VocabularyWord[] = [];
  const used = new Set<number>();
  let cursor = hash % VOCABULARY_WORDS.length;
  const step = 37; // coprime stride across ~750 words for broad A-Z spread each day
  while (picked.length < Math.min(10, VOCABULARY_WORDS.length)) {
    if (!used.has(cursor)) {
      used.add(cursor);
      picked.push(VOCABULARY_WORDS[cursor]);
    }
    cursor = (cursor + step) % VOCABULARY_WORDS.length;
  }
  return picked;
}
