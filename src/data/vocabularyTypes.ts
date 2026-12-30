export type VocabularyPos = 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase';

export type VocabularyDifficulty = 'basic' | 'intermediate' | 'advanced';

export type VocabularyCategory =
  | 'HSC'
  | 'University'
  | 'Medical'
  | 'IELTS'
  | 'Daily'
  | 'Advanced';

export interface VocabularyWord {
  id: string;
  word: string;
  letter: string;
  ipa: string;
  pos: VocabularyPos;
  bnMeaning: string;
  enDefinition: string;
  synonyms: string[];
  antonyms: string[];
  exampleEn: string;
  exampleBn: string;
  difficulty: VocabularyDifficulty;
  categories: VocabularyCategory[];
}

export function defineWord(
  word: string,
  ipa: string,
  pos: VocabularyPos,
  bnMeaning: string,
  enDefinition: string,
  synonyms: string[],
  antonyms: string[],
  exampleEn: string,
  exampleBn: string,
  difficulty: VocabularyDifficulty,
  categories: VocabularyCategory[]
): VocabularyWord {
  const clean = word.trim();
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    id: `vocab-${slug}`,
    word: clean,
    letter: clean.charAt(0).toUpperCase(),
    ipa,
    pos,
    bnMeaning,
    enDefinition,
    synonyms,
    antonyms,
    exampleEn,
    exampleBn,
    difficulty,
    categories,
  };
}
