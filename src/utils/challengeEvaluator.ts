import {
  DAILY_REFLECTIONS,
  ENGLISH_CHALLENGES,
  MATH_CHALLENGES,
} from '../data/challengeBanks';
import {
  EASY_MEDIUM_ENGLISH_CHALLENGES,
  EASY_MEDIUM_IQ_CHALLENGES,
  EASY_MEDIUM_MATH_CHALLENGES,
} from '../data/easyMediumChallenges';
import { IQ_CHALLENGES } from '../data/iqChallenges';
import type {
  ChallengeCategory,
  ChallengeDifficulty,
  DailyReflection,
  EnglishChallenge,
  EvaluationResult,
  IQChallenge,
  MathChallenge,
} from '../types';

export function getReflectionOfDay(offset = 0): DailyReflection {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  const idx = (dayOfYear + offset + DAILY_REFLECTIONS.length) % DAILY_REFLECTIONS.length;
  return DAILY_REFLECTIONS[idx];
}

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
}

export function normalizeMathText(input: string): string {
  return toAsciiDigits(input)
    .trim()
    .toLowerCase()
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁴/g, '^4')
    .replace(/√\s*\(([^)]+)\)/g, 'sqrt($1)')
    .replace(/√([0-9a-z]+)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/∞/g, 'infinity')
    .replace(/±/g, '+-')
    .replace(/\s+/g, '')
    .replace(/^[a-z]\s*=\s*/i, '');
}

export function evaluateNumericExpression(expr: string): number | null {
  const normalized = normalizeMathText(expr)
    .replace(/(\d)(pi|sqrt|sin|cos|tan|ln|log|e\b)/g, '$1*$2')
    .replace(/\)\(/g, ')*(')
    .replace(/(\d)\(/g, '$1*(');

  if (!normalized || /[^0-9a-z.+\-*/^(),]/.test(normalized)) {
    return null;
  }

  let pos = 0;
  const peek = () => normalized[pos] ?? '';
  const consume = (expected?: string) => {
    const ch = normalized[pos] ?? '';
    if (expected && ch !== expected) throw new Error('Unexpected character');
    pos++;
    return ch;
  };

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) throw new Error('Division by zero');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume('^');
      const exponent = parsePower();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume('+');
      return parseUnary();
    }
    if (peek() === '-') {
      consume('-');
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume('(');
      const val = parseExpression();
      if (peek() !== ')') throw new Error('Unclosed parenthesis');
      consume(')');
      return val;
    }

    if (/[0-9.]/.test(peek())) {
      const start = pos;
      while (/[0-9.]/.test(peek())) pos++;
      const num = Number(normalized.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error('NaN');
      return num;
    }

    if (/[a-z]/.test(peek())) {
      const start = pos;
      while (/[a-z]/.test(peek())) pos++;
      const ident = normalized.slice(start, pos);
      if (ident === 'pi') return Math.PI;
      if (ident === 'e') return Math.E;
      if (peek() === '(') {
        consume('(');
        const arg = parseExpression();
        if (peek() !== ')') throw new Error('Unclosed function');
        consume(')');
        if (ident === 'sqrt') return arg >= 0 ? Math.sqrt(arg) : NaN;
        if (ident === 'ln') return arg > 0 ? Math.log(arg) : NaN;
        if (ident === 'log') return arg > 0 ? Math.log10(arg) : NaN;
        if (ident === 'sin') return Math.sin(arg);
        if (ident === 'cos') return Math.cos(arg);
        if (ident === 'tan') return Math.tan(arg);
        if (ident === 'abs') return Math.abs(arg);
      }
      throw new Error('Unknown identifier');
    }

    throw new Error('Syntax error');
  }

  try {
    const result = parseExpression();
    if (pos !== normalized.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

const BANGLISH_UNIT_ALIASES: Array<[RegExp, string]> = [
  [/\b(minit|minite|minits|minute|minutes|mins)\b/g, 'min'],
  [/\b(ghonta|ghanta|ghontas|hours|hour|hrs|hr)\b/g, 'hours'],
  [/\b(bochor|bochhor|bachor|bachhor|years|year|yrs|yr)\b/g, 'years'],
  [/\b(din|diner|days|day)\b/g, 'day'],
  [/\b(kilomitar|kilometer|kilometre|kimi|kms)\b/g, 'km'],
  [/\b(digri|degree|degrees|deg)\b/g, 'deg'],
  [/\b(sekend|seceond|seconds|second|secs|sec)\b/g, 'sec'],
];

const BANGLISH_WORD_TO_NUM: Record<string, string> = {
  shunno: '0',
  ek: '1',
  dui: '2',
  tin: '3',
  teen: '3',
  char: '4',
  pach: '5',
  panch: '5',
  choy: '6',
  choi: '6',
  sat: '7',
  shat: '7',
  at: '8',
  aat: '8',
  noy: '9',
  noi: '9',
  dosh: '10',
  dos: '10',
  egaro: '11',
  baro: '12',
  tero: '13',
  chouddo: '14',
  ponero: '15',
  sholo: '16',
  solo: '16',
  shotero: '17',
  sotero: '17',
  atharo: '18',
  unish: '19',
  bish: '20',
  bis: '20',
  ekush: '21',
  baish: '22',
  teish: '23',
  chobbish: '24',
  pochish: '25',
  tirish: '30',
  chollish: '40',
  ponchash: '50',
  shat_60: '60',
  shattor: '70',
  ashi: '80',
  nobboi: '90',
  eksho: '100',
};

const BANGLA_CONSONANTS: Record<string, string> = {
  'ক': 'k',
  'খ': 'kh',
  'গ': 'g',
  'ঘ': 'gh',
  'ঙ': 'ng',
  'চ': 'ch',
  'ছ': 'chh',
  'জ': 'j',
  'ঝ': 'jh',
  'ঞ': 'n',
  'ট': 't',
  'ঠ': 'th',
  'ড': 'd',
  'ঢ': 'dh',
  'ণ': 'n',
  'ত': 't',
  'থ': 'th',
  'দ': 'd',
  'ধ': 'dh',
  'ন': 'n',
  'প': 'p',
  'ফ': 'f',
  'ব': 'b',
  'ভ': 'bh',
  'ম': 'm',
  'য': 'j',
  'র': 'r',
  'ল': 'l',
  'শ': 'sh',
  'ষ': 'sh',
  'স': 's',
  'হ': 'h',
  'ড়': 'r',
  'ঢ়': 'rh',
  'য়': 'y',
  'ৎ': 't',
  'ং': 'ng',
  'ঃ': 'h',
  'ঁ': '',
};

const BANGLA_INDEP_VOWELS: Record<string, string> = {
  'অ': 'o',
  'আ': 'a',
  'ই': 'i',
  'ঈ': 'i',
  'উ': 'u',
  'ঊ': 'u',
  'ঋ': 'ri',
  'এ': 'e',
  'ঐ': 'oi',
  'ও': 'o',
  'ঔ': 'ou',
};

const BANGLA_KAR_VOWELS: Record<string, string> = {
  'া': 'a',
  'ি': 'i',
  'ী': 'i',
  'ু': 'u',
  'ূ': 'u',
  'ৃ': 'ri',
  'ে': 'e',
  'ৈ': 'oi',
  'ো': 'o',
  'ৌ': 'ou',
  '্': '',
};

export function transliterateBanglaToBanglish(input: string): string {
  const chars = Array.from(toAsciiDigits(input));
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    // Handle common Bengali conjuncts first: ক্ষ -> kkh, জ্ঞ -> gg
    if (ch === 'ক' && chars[i + 1] === '্' && chars[i + 2] === 'ষ') {
      out += 'kkh';
      i += 2;
      if (chars[i + 1] === '্' && chars[i + 2] === 'য') {
        i += 2;
      }
      if (chars[i + 1] && chars[i + 1] in BANGLA_KAR_VOWELS) {
        out += BANGLA_KAR_VOWELS[chars[i + 1]];
        i++;
      } else if (
        chars[i + 1] &&
        (chars[i + 1] in BANGLA_CONSONANTS || chars[i + 1] in BANGLA_INDEP_VOWELS)
      ) {
        out += 'o';
      }
      continue;
    }
    if (ch === 'জ' && chars[i + 1] === '্' && chars[i + 2] === 'ঞ') {
      out += 'gg';
      i += 2;
      if (chars[i + 1] && chars[i + 1] in BANGLA_KAR_VOWELS) {
        out += BANGLA_KAR_VOWELS[chars[i + 1]];
        i++;
      }
      continue;
    }

    if (ch in BANGLA_INDEP_VOWELS) {
      out += BANGLA_INDEP_VOWELS[ch];
    } else if (ch in BANGLA_CONSONANTS) {
      const next = chars[i + 1];
      out += BANGLA_CONSONANTS[ch];
      if (next === '্') {
        // Handle ya-phala (্ + য): skip 'j' sound; after initial consonant add 'e' if no vowel follows
        if (chars[i + 2] === 'য') {
          i += 2;
          const afterYa = chars[i + 1];
          if (afterYa && afterYa in BANGLA_KAR_VOWELS) {
            out += BANGLA_KAR_VOWELS[afterYa];
            i++;
          } else if (i === 2) {
            out += 'e';
          } else if (
            afterYa &&
            (afterYa in BANGLA_CONSONANTS || afterYa in BANGLA_INDEP_VOWELS)
          ) {
            out += 'o';
          }
        } else {
          i++;
        }
      } else if (next && next in BANGLA_KAR_VOWELS) {
        out += BANGLA_KAR_VOWELS[next];
        i++;
      } else if (
        ch !== 'ং' &&
        ch !== 'ঃ' &&
        ch !== 'ঁ' &&
        ch !== 'ৎ' &&
        next &&
        (next in BANGLA_CONSONANTS || next in BANGLA_INDEP_VOWELS)
      ) {
        out += 'o';
      }
    } else if (ch in BANGLA_KAR_VOWELS) {
      out += BANGLA_KAR_VOWELS[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

export function normalizeBanglishPhonetic(input: string): string {
  const transliterated = transliterateBanglaToBanglish(input)
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"“”()—–\-।'’`]/g, ' ');

  const normalizedUnits = BANGLISH_UNIT_ALIASES.reduce(
    (acc, [re, rep]) => acc.replace(re, rep),
    transliterated
  );

  return normalizedUnits
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'v')
    .replace(/sh/g, 's')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/chh/g, 'ch')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/ngk/g, 'nk')
    .replace(/ngg/g, 'ng')
    .replace(/([bcdfgjklmnpqrstvwxz])ye/g, '$1e')
    .replace(/([bcdfgjklmnpqrstvwxz])ya/g, '$1a')
    .replace(/([bcdfgjklmnpqrstvwxz])y\b/g, '$1o')
    .replace(/ee|ea/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ou/g, 'o')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const BANGLISH_SYNONYM_GROUPS: string[][] = [
  ['thursday', 'brihospotibar', 'brihaspatibar', 'brispotibar', 'brihospoti bar', 'বৃহস্পতিবার'],
  ['sunday', 'robibar', 'robbar', 'rabibar', 'রবিবার'],
  ['monday', 'sombar', 'shombar', 'সোমবার'],
  ['tuesday', 'mongolbar', 'mongalbar', 'মঙ্গলবার'],
  ['wednesday', 'budhbar', 'budbar', 'বুধবার'],
  ['friday', 'shukrobar', 'sukrobar', 'শুক্রবার'],
  ['saturday', 'shonibar', 'sonibar', 'শনিবার'],
  ['north', 'uttor', 'uttar', 'উত্তর'],
  ['south', 'dokkhin', 'dakkhin', 'dokhin', 'দক্ষিণ'],
  ['east', 'purbo', 'purba', 'পূর্ব'],
  ['west', 'poschim', 'pashchim', 'poshim', 'পশ্চিম'],
  ['grandfather', 'paternal grandfather', 'dada', 'dadabhai', 'nana', 'দাদা'],
  ['himself', 'tariq', 'tarik', 'tarek', 'me', 'self', 'nijei', 'nije', 'se nijei', 'তারেক', 'নিজেই'],
  ['composer', 'musician', 'shurokar', 'surokar', 'surkar', 'sangeetkar', 'সুরকার'],
  ['2nd', 'second', 'ditiyo', 'dwitiyo', 'dui nombor', '২য়'],
  ['8th', 'day 8', 'osthom', 'oshtom', '8 din', 'at din'],
  ['47th', 'day 47', '47 din'],
];

function matchesBanglishOrSynonym(userInput: string, accepted: string): boolean {
  const userPhonetic = normalizeBanglishPhonetic(userInput);
  const acceptedPhonetic = normalizeBanglishPhonetic(accepted);
  if (!userPhonetic || !acceptedPhonetic) return false;
  if (userPhonetic === acceptedPhonetic) return true;

  // Compact space-insensitive check (e.g. "brihospoti bar" vs "brihospotibar")
  if (userPhonetic.replace(/\s+/g, '') === acceptedPhonetic.replace(/\s+/g, '')) {
    return true;
  }

  for (const group of BANGLISH_SYNONYM_GROUPS) {
    const groupPhonetics = group.map((g) => normalizeBanglishPhonetic(g));
    const userMatches = groupPhonetics.some(
      (gp) => gp === userPhonetic || gp.replace(/\s+/g, '') === userPhonetic.replace(/\s+/g, '')
    );
    const acceptedMatches = groupPhonetics.some(
      (gp) => gp === acceptedPhonetic || gp.replace(/\s+/g, '') === acceptedPhonetic.replace(/\s+/g, '')
    );
    if (userMatches && acceptedMatches) return true;
  }
  return false;
}

function replaceBanglishNumberWords(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((tok) => BANGLISH_WORD_TO_NUM[tok] ?? tok)
    .join(' ');
}

export function evaluateMathAnswer(userAnswer: string, challenge: MathChallenge): EvaluationResult {
  const trimmed = userAnswer.trim();
  if (!trimmed) {
    return { correct: false, feedback: 'Please enter an answer before submitting.' };
  }

  const banglishNumericExpanded = replaceBanglishNumberWords(trimmed);
  const normalized = normalizeMathText(banglishNumericExpanded);
  if (!normalized) {
    return { correct: false, feedback: 'Answer cannot be empty.' };
  }

  for (const accepted of challenge.acceptedAnswers) {
    if (
      normalized === normalizeMathText(accepted) ||
      matchesBanglishOrSynonym(trimmed, accepted)
    ) {
      return { correct: true, feedback: 'Correct! Focus gate verified.' };
    }
  }

  const numericValue = evaluateNumericExpression(banglishNumericExpanded);
  if (numericValue !== null) {
    const tolerance = challenge.numericTolerance ?? 0.001;
    if (
      typeof challenge.numericAnswer === 'number' &&
      Math.abs(numericValue - challenge.numericAnswer) <= tolerance
    ) {
      return { correct: true, feedback: 'Correct! Equivalent numerical value accepted.' };
    }
    for (const accepted of challenge.acceptedAnswers) {
      const acceptedNum = evaluateNumericExpression(accepted);
      if (acceptedNum !== null && Math.abs(numericValue - acceptedNum) <= tolerance) {
        return { correct: true, feedback: 'Correct! Equivalent expression accepted.' };
      }
    }
  }

  if (trimmed.includes(',') && challenge.acceptedAnswers.some((a) => a.includes(','))) {
    const userParts = banglishNumericExpanded.split(',').map((p) => normalizeMathText(p)).sort();
    for (const accepted of challenge.acceptedAnswers) {
      if (!accepted.includes(',')) continue;
      const acceptedParts = accepted.split(',').map((p) => normalizeMathText(p)).sort();
      if (
        userParts.length === acceptedParts.length &&
        userParts.every((part, idx) => {
          if (part === acceptedParts[idx]) return true;
          const a = evaluateNumericExpression(part);
          const b = evaluateNumericExpression(acceptedParts[idx]);
          return a !== null && b !== null && Math.abs(a - b) <= 0.001;
        })
      ) {
        return { correct: true, feedback: 'Correct! All roots verified.' };
      }
    }
  }

  return {
    correct: false,
    feedback: 'Incorrect mathematical answer. Re-check signs, coefficients, or formula.',
  };
}

export function normalizeEnglishText(input: string): string {
  const withUnits = BANGLISH_UNIT_ALIASES.reduce(
    (acc, [re, rep]) => acc.replace(re, rep),
    toAsciiDigits(input).trim().toLowerCase()
  );
  return withUnits
    .replace(/['’`]/g, "'")
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bshan't\b/g, 'shall not')
    .replace(/\bdon't\b/g, 'do not')
    .replace(/\bdoesn't\b/g, 'does not')
    .replace(/\bdidn't\b/g, 'did not')
    .replace(/\bisn't\b/g, 'is not')
    .replace(/\baren't\b/g, 'are not')
    .replace(/\bwasn't\b/g, 'was not')
    .replace(/\bweren't\b/g, 'were not')
    .replace(/\bhasn't\b/g, 'has not')
    .replace(/\bhaven't\b/g, 'have not')
    .replace(/\bhadn't\b/g, 'had not')
    .replace(/\bwouldn't\b/g, 'would not')
    .replace(/\bcouldn't\b/g, 'could not')
    .replace(/\bshouldn't\b/g, 'should not')
    .replace(/\bit's\b/g, 'it is')
    .replace(/\bthat's\b/g, 'that is')
    .replace(/\bhe's\b/g, 'he is')
    .replace(/\bshe's\b/g, 'she is')
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\bthey're\b/g, 'they are')
    .replace(/\bwe're\b/g, 'we are')
    .replace(/\byou're\b/g, 'you are')
    .replace(/[.,!?;:"“”()—–\-।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateEnglishAnswer(
  userAnswer: string,
  challenge: EnglishChallenge
): EvaluationResult {
  const trimmed = userAnswer.trim();
  if (!trimmed) {
    return {
      correct: false,
      feedback: 'Please type your English, Bengali, or Banglish answer before submitting.',
    };
  }

  const normalized = normalizeEnglishText(trimmed);
  if (!normalized) {
    return { correct: false, feedback: 'Answer cannot be empty.' };
  }

  for (const accepted of challenge.acceptedAnswers) {
    if (
      normalized === normalizeEnglishText(accepted) ||
      matchesBanglishOrSynonym(trimmed, accepted)
    ) {
      return { correct: true, feedback: 'Correct! Answer verified.' };
    }
  }

  if (challenge.keywordGroups && challenge.keywordGroups.length > 0) {
    const words = normalized.split(' ').filter(Boolean);
    const minWords = challenge.minWords ?? 3;
    if (words.length < minWords) {
      return {
        correct: false,
        feedback: `Your response is too brief. Write a complete expression (at least ${minWords} words).`,
      };
    }

    const userPhonetic = normalizeBanglishPhonetic(trimmed);
    let matchedGroups = 0;
    for (const group of challenge.keywordGroups) {
      if (
        group.some((kw) => {
          const normKw = normalizeEnglishText(kw);
          const phonKw = normalizeBanglishPhonetic(kw);
          return (
            normalized.includes(normKw) ||
            (phonKw.length >= 2 && userPhonetic.includes(phonKw))
          );
        })
      ) {
        matchedGroups++;
      }
    }

    const requiredRatio = challenge.keywordGroups.length <= 2 ? 1 : 0.72;
    if (
      matchedGroups / challenge.keywordGroups.length >= requiredRatio &&
      matchedGroups >= Math.min(2, challenge.keywordGroups.length)
    ) {
      return {
        correct: true,
        feedback: 'Accepted! Your phrasing captures the required meaning and structure.',
      };
    }
  }

  const userPhoneticWords = normalizeBanglishPhonetic(trimmed).split(' ').filter(Boolean);
  for (const accepted of challenge.acceptedAnswers) {
    const acceptedWords = normalizeEnglishText(accepted).split(' ').filter(Boolean);
    const userWords = normalized.split(' ').filter(Boolean);
    if (acceptedWords.length >= 5 && userWords.length >= acceptedWords.length - 1) {
      const acceptedSet = new Set(acceptedWords);
      const overlap = userWords.filter((w) => acceptedSet.has(w)).length;
      const precision = overlap / userWords.length;
      const recall = overlap / acceptedWords.length;
      if (precision >= 0.88 && recall >= 0.88) {
        return {
          correct: true,
          feedback: 'Accepted! Minor stylistic variation recognized.',
        };
      }
    }
    const acceptedPhoneticWords = normalizeBanglishPhonetic(accepted).split(' ').filter(Boolean);
    if (
      acceptedPhoneticWords.length >= 4 &&
      userPhoneticWords.length >= acceptedPhoneticWords.length - 1
    ) {
      const acceptedPhonSet = new Set(acceptedPhoneticWords);
      const overlap = userPhoneticWords.filter((w) => acceptedPhonSet.has(w)).length;
      const precision = overlap / userPhoneticWords.length;
      const recall = overlap / acceptedPhoneticWords.length;
      if (precision >= 0.78 && recall >= 0.78) {
        return {
          correct: true,
          feedback: 'Accepted! Banglish / phonetic answer verified.',
        };
      }
    }
  }

  return {
    correct: false,
    feedback: 'Not quite accurate. Check grammar, tense, preposition, or core translation meaning.',
  };
}

export function evaluateIQAnswer(userAnswer: string, challenge: IQChallenge): EvaluationResult {
  const trimmed = userAnswer.trim();
  if (!trimmed) {
    return { correct: false, feedback: 'Please enter your logical answer before submitting.' };
  }

  const banglishNumericExpanded = replaceBanglishNumberWords(trimmed);
  const normalizedText = normalizeEnglishText(banglishNumericExpanded);
  for (const accepted of challenge.acceptedAnswers) {
    if (
      normalizedText === normalizeEnglishText(accepted) ||
      matchesBanglishOrSynonym(trimmed, accepted)
    ) {
      return { correct: true, feedback: 'Brilliant! Logical IQ solution verified.' };
    }
  }

  if (typeof challenge.numericAnswer === 'number') {
    const asciiTrimmed = toAsciiDigits(banglishNumericExpanded);
    const numericMatch = evaluateNumericExpression(asciiTrimmed);
    if (
      numericMatch !== null &&
      Math.abs(numericMatch - challenge.numericAnswer) <= (challenge.numericTolerance ?? 0.001)
    ) {
      return { correct: true, feedback: 'Brilliant! Numerical IQ answer verified.' };
    }
    const strippedNum = Number(asciiTrimmed.replace(/[^0-9.-]/g, ''));
    if (
      asciiTrimmed.replace(/[^0-9.-]/g, '') !== '' &&
      Number.isFinite(strippedNum) &&
      Math.abs(strippedNum - challenge.numericAnswer) <= (challenge.numericTolerance ?? 0.001)
    ) {
      return { correct: true, feedback: 'Brilliant! Logical IQ answer verified.' };
    }
  }

  return {
    correct: false,
    feedback: 'Not quite! Trace the sequence, symmetry, or logical deduction one more time.',
  };
}

export type PickedChallenge =
  | { kind: 'Mathematics'; item: MathChallenge }
  | { kind: 'English'; item: EnglishChallenge }
  | { kind: 'IQ'; item: IQChallenge };

export const ALL_MATH_CHALLENGES: MathChallenge[] = [
  ...EASY_MEDIUM_MATH_CHALLENGES,
  ...MATH_CHALLENGES,
];

export const ALL_ENGLISH_CHALLENGES: EnglishChallenge[] = [
  ...EASY_MEDIUM_ENGLISH_CHALLENGES,
  ...ENGLISH_CHALLENGES,
];

export const ALL_IQ_CHALLENGES: IQChallenge[] = [
  ...EASY_MEDIUM_IQ_CHALLENGES,
  ...IQ_CHALLENGES,
];

export function getChallengePoolStats() {
  return {
    math: ALL_MATH_CHALLENGES.length,
    english: ALL_ENGLISH_CHALLENGES.length,
    iq: ALL_IQ_CHALLENGES.length,
    total:
      ALL_MATH_CHALLENGES.length + ALL_ENGLISH_CHALLENGES.length + ALL_IQ_CHALLENGES.length,
  };
}

export function pickChallenge(
  category: ChallengeCategory,
  difficulty: ChallengeDifficulty
): PickedChallenge {
  const chosenCategory: 'Mathematics' | 'English' | 'IQ' =
    category === 'Random'
      ? (['Mathematics', 'English', 'IQ'] as const)[Math.floor(Math.random() * 3)]
      : category;

  if (chosenCategory === 'Mathematics') {
    const filtered = ALL_MATH_CHALLENGES.filter((c) => c.difficulty === difficulty);
    const pool = filtered.length > 0 ? filtered : ALL_MATH_CHALLENGES;
    return { kind: 'Mathematics', item: pool[Math.floor(Math.random() * pool.length)] };
  }

  if (chosenCategory === 'IQ') {
    const filtered = ALL_IQ_CHALLENGES.filter((c) => c.difficulty === difficulty);
    const pool = filtered.length > 0 ? filtered : ALL_IQ_CHALLENGES;
    return { kind: 'IQ', item: pool[Math.floor(Math.random() * pool.length)] };
  }

  const filtered = ALL_ENGLISH_CHALLENGES.filter((c) => c.difficulty === difficulty);
  const pool = filtered.length > 0 ? filtered : ALL_ENGLISH_CHALLENGES;
  return { kind: 'English', item: pool[Math.floor(Math.random() * pool.length)] };
}

export function getChallengeById(
  kind: 'Mathematics' | 'English' | 'IQ',
  id: string
): PickedChallenge | null {
  if (kind === 'Mathematics') {
    const found = ALL_MATH_CHALLENGES.find((c) => c.id === id);
    return found ? { kind: 'Mathematics', item: found } : null;
  }
  if (kind === 'IQ') {
    const found = ALL_IQ_CHALLENGES.find((c) => c.id === id);
    return found ? { kind: 'IQ', item: found } : null;
  }
  const found = ALL_ENGLISH_CHALLENGES.find((c) => c.id === id);
  return found ? { kind: 'English', item: found } : null;
}
