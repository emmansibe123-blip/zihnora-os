import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

export function optionsResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

function parseApiKeyList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\r\n,;]+/)
    .map((part) => part.trim().replace(/^["']|["']$/g, ''))
    .filter((key) => Boolean(key && key !== 'MY_GEMINI_API_KEY'));
}

export function getGeminiApiKeys(): string[] {
  const seen = new Set<string>();
  const addKeys = (raw?: string) => {
    for (const k of parseApiKeyList(raw)) {
      if (!seen.has(k)) seen.add(k);
    }
  };

  // Case-insensitive env lookup so names like Gemini_API_Key_3 / Gemini_API_Key_4 work on Linux/Vercel
  const envEntries = Object.entries(process.env);
  for (const [name, val] of envEntries) {
    if (name.toUpperCase() === 'GEMINI_API_KEY') addKeys(val);
  }
  for (const [name, val] of envEntries) {
    if (name.toUpperCase() === 'GEMINI_API_KEYS') addKeys(val);
  }
  const numbered = envEntries
    .map(([name, val]) => {
      const m = /^GEMINI_API_KEY_(\d+)$/i.exec(name.trim());
      return m ? { idx: Number(m[1]), val } : null;
    })
    .filter((item): item is { idx: number; val: string | undefined } => item !== null)
    .sort((a, b) => a.idx - b.idx);
  for (const entry of numbered) {
    addKeys(entry.val);
  }
  return Array.from(seen);
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKeys().length > 0;
}

export function getHealthPayload() {
  const keys = getGeminiApiKeys();
  return {
    ok: true,
    aiConfigured: keys.length > 0,
    keyCount: keys.length,
    model: 'gemini-4-hydrogen',
    mode: process.env.VERCEL ? 'vercel-serverless' : 'netlify-serverless',
  };
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getGeminiClient(): GoogleGenAI | null {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    return null;
  }
  return createGeminiClient(keys[0]);
}

export type AssistMode = 'explain' | 'notes' | 'mcq' | 'strategy' | 'cq' | 'flashcards' | 'planner' | 'cq_eval';

export interface ImageAttachmentPayload {
  mimeType?: string;
  data?: string;
}

export interface PlannerConfigPayload {
  classGrade?: string;
  lectureCount?: number;
  durationDays?: number;
  dailyMinutes?: number;
  chapterOrGoal?: string;
}

export interface AssistRequestBody {
  mode?: AssistMode;
  depth?: 'quick' | 'board' | 'admission';
  subject?: string;
  academicLevel?: string;
  language?: 'bn' | 'en';
  prompt?: string;
  contextSummary?: string;
  count?: number;
  maxScore?: number;
  image?: ImageAttachmentPayload | null;
  images?: ImageAttachmentPayload[];
  plannerConfig?: PlannerConfigPayload | null;
}

export interface ChatRequestBody {
  language?: 'bn' | 'en';
  subject?: string;
  academicLevel?: string;
  message?: string;
  history?: Array<{ role?: string; text?: string }>;
  contextSummary?: string;
  image?: ImageAttachmentPayload | null;
  stream?: boolean;
}

function sanitizeImagePart(
  img?: ImageAttachmentPayload | null
): { inlineData: { mimeType: string; data: string } } | null {
  if (!img || typeof img.data !== 'string' || !img.data.trim()) return null;
  const raw = img.data.trim();
  const base64 = raw.includes(',') ? raw.split(',').pop() || '' : raw;
  if (!base64 || base64.length > 4_800_000) return null;
  const mimeType =
    typeof img.mimeType === 'string' && /^image\/(jpeg|jpg|png|webp|gif)$/i.test(img.mimeType)
      ? img.mimeType
      : 'image/jpeg';
  return { inlineData: { mimeType, data: base64 } };
}

function formatAcademicLevelLabel(level?: string): string {
  switch (level) {
    case 'junior':
      return 'Class 6–8 (নিম্ন মাধ্যমিক / Junior Secondary NCTB)';
    case 'ssc':
      return 'SSC (Class 9–10 NCTB Board Standard)';
    case 'admission':
      return 'Medical, DU & Engineering University Admission Standard';
    default:
      return 'HSC (Class 11–12 NCTB Board & Admission Standard)';
  }
}

function extractReadableError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Gemini request failed.';
  let cleanMessage = raw;

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      cleanMessage = String(parsed.error.message);
    }
  } catch {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      try {
        const parsed = JSON.parse(raw.slice(jsonStart));
        if (parsed?.error?.message) {
          cleanMessage = String(parsed.error.message);
        }
      } catch {
        // Keep raw message
      }
    }
  }

  let status = 502;
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) status = 403;
  else if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) status = 429;
  else if (raw.includes('503') || raw.includes('UNAVAILABLE')) status = 503;
  else if (raw.includes('400') || raw.includes('API_KEY_INVALID')) status = 400;

  return { status, message: cleanMessage };
}

function isTransientDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('500')
  );
}

function isKeyOrQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota') ||
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid')
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('503 MODEL_TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const BANGLISH_GLOSSARY: Array<[RegExp, string]> = [
  [/tap\s*goti\s*bid+[ay]+/i, 'tapgotibidda = তাপগতিবিদ্যা (Thermodynamics, NOT গতিবিদ্যা/Dynamics)'],
  [/\bgoti\s*bid+[ay]+/i, 'gotibidda = গতিবিদ্যা (Dynamics / Kinematics)'],
  [/ad+o\s*panto|adya\s*panto/i, 'addo panto = আদ্যোপান্ত (Complete chapter A-to-Z: Concepts, Formulas, CQ & MCQ)'],
  [/sthir\s*torit/i, 'sthir torit = স্থির তড়িৎ (Electrostatics)'],
  [/cholo\s*torit/i, 'cholo torit = চলতড়িৎ (Current Electricity)'],
  [/bhouto\s*alok|vouto\s*alok/i, 'bhouto alokbiggan = ভৌত আলোকবিজ্ঞান (Physical Optics)'],
  [/jyamitik\s*alok/i, 'jyamitik alokbiggan = জ্যামিতিক আলোকবিজ্ঞান (Geometrical Optics)'],
  [/alok\s*(big+an|bid+[ay]+)/i, 'alokbiggan = আলোকবিজ্ঞান (Optics)'],
  [/adhunik\s*podartho/i, 'adhunik podarthobiggan = আধুনিক পদার্থবিজ্ঞান (Modern Physics)'],
  [/semi\s*conductor|electronics/i, 'semiconductor = সেমিকন্ডাক্টর ও ইলেকট্রনিক্স (Semiconductor & Electronics)'],
  [/chumbok|torit\s*chumbok/i, 'torit chumbok = তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চুম্বকত্ব (Magnetism & Electromagnetism)'],
  [/niw?tonio\s*bolo\s*bid+[ay]+|bolo\s*bid+[ay]+/i, 'bolobidda = নিউটনীয় বলবিদ্যা (Newtonian Mechanics)'],
  [/moha\s*korsho|obhi\s*korsho/i, 'mohakorsho/obhikorsho = মহাকর্ষ ও অভিকর্ষ (Gravitation)'],
  [/kaj\s*,?\s*khomota/i, 'kaj khomota shokti = কাজ, ক্ষমতা ও শক্তি (Work, Power & Energy)'],
  [/adorso\s*gas/i, 'adorso gas = আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব (Ideal Gas & Kinetic Theory)'],
  [/sorol\s*chondo|spondon/i, 'sorol chondo spondon = সরল ছন্দিত স্পন্দন (Simple Harmonic Motion)'],
  [/torongo/i, 'torongo = তরঙ্গ (Waves)'],
  [/poriman\s*goto/i, 'porimangoto rosayon = পরিমাণগত রসায়ন (Quantitative Chemistry)'],
  [/joibo\s*rosayon/i, 'joibo rosayon = জৈব রসায়ন (Organic Chemistry)'],
  [/torit\s*rosayon/i, 'torit rosayon = তড়িৎ রসায়ন (Electrochemistry)'],
  [/kormo\s*mukhi/i, 'kormomukhi rosayon = কর্মমুখী রসায়ন (Vocational Chemistry)'],
  [/guno\s*goto/i, 'gunogoto rosayon = গুণগত রসায়ন (Qualitative Chemistry)'],
  [/mouler\s*porjay|porjay\s*britta/i, 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন (Periodic Properties & Chemical Bonding)'],
  [/rasayonik\s*poriborton|ph\s*scale|buffer/i, 'রাসায়নিক পরিবর্তন / অম্ল-ক্ষার সাম্যাবস্থা ও বাফার দ্রবণ (Chemical Changes, pH & Buffer)'],
  [/kosh\s*o|kosher\s*gothon/i, 'কোষ ও এর গঠন (Cell & Structure)'],
  [/kosh\s*bivajon/i, 'কোষ বিভাজন (Cell Division: Mitosis & Meiosis)'],
  [/udvid\s*sharir|shoshon|salok/i, 'উদ্ভিদ শারীরতত্ত্ব (Plant Physiology: Photosynthesis & Respiration)'],
  [/pranir\s*bibhin+o|shreni\s*bin+as/i, 'প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস (Animal Diversity & Classification)'],
  [/ghas\s*foring|rui\s*mach|hydra/i, 'প্রাণীর পরিচিতি: হাইড্রা, ঘাসফড়িং ও রুই মাছ (HSC Zoology Chapter 2)'],
  [/poripak|shoshon/i, 'পরিপাক ও শোষণ (Digestion & Absorption)'],
  [/rokto\s*o\s*sonchalon|rokto\s*songbohon/i, 'রক্ত ও সংবহন (Blood & Circulation)'],
  [/jin\s*tot+o|jin\s*tatt+o/i, 'জিনতত্ত্ব ও বিবর্তন (Genetics & Evolution)'],
  [/ontorik[ao]ron|jogojik[ao]ron/i, 'অন্তরীকরণ/যোগজীকরণ (Differentiation / Integration)'],
  [/matrix|nirnayok/i, 'ম্যাট্রিক্স ও নির্ণায়ক (Matrices & Determinants)'],
  [/vector|bhektor/i, 'ভেক্টর (Vectors)'],
  [/sorol\s*rekha|sthananko/i, 'সরলরেখা ও স্থানাঙ্ক জ্যামিতি (Straight Lines & Coordinate Geometry)'],
  [/britto|circle/i, 'বৃত্ত (Circle)'],
  [/trikonomiti/i, 'ত্রিকোণমিতি (Trigonometry)'],
  [/jatil\s*songkha|jotil\s*shongkha/i, 'জটিল সংখ্যা (Complex Numbers)'],
  [/konic|conics/i, 'কনিকস (Conics)'],
  [/sambhabyota|somvabona/i, 'সম্ভাব্যতা (Probability)'],
  [/logic\s*gate|binary|number\s*system/i, 'সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস / লজিক গেট (ICT Chapter 3)'],
  [/html|web\s*design/i, 'ওয়েব ডিজাইন ও HTML (ICT Chapter 4)'],
  [/c\s*program|flowchart|algorithm/i, 'সি প্রোগ্রামিং, অ্যালগরিদম ও ফ্লোচার্ট (ICT Chapter 5)'],
];

function enrichBanglishPrompt(input: string): string {
  const hints = BANGLISH_GLOSSARY.filter(([re]) => re.test(input)).map(([, meaning]) => meaning);
  if (hints.length === 0) return input;
  return `${input}\n\n[Clarification of Banglish/Romanized Bengali terms in student's prompt — follow these exact topics: ${hints.join('; ')}]`;
}

function isDeepComprehensiveRequest(text: string): boolean {
  return /ad+o\s*panto|adya\s*panto|basic\s*concept|formula|cq|mcq|all|full|detail|broad|deep|bistarito|boro|20|বিস্তারিত|বড়|দীর্ঘ|আদ্যোপান্ত|সব|সৃজনশীল|অধ্যায়/i.test(
    text
  );
}

let rrKeyCursor = 0;
const keyCooldownUntil = new Map<string, number>();

function getOrderedCandidateKeys(keys: string[]): string[] {
  if (keys.length <= 1) return keys;
  const now = Date.now();
  const rotated = keys.map((_, idx) => keys[(rrKeyCursor + idx) % keys.length]);
  const healthy = rotated.filter((k) => (keyCooldownUntil.get(k) ?? 0) <= now);
  const cooling = rotated.filter((k) => (keyCooldownUntil.get(k) ?? 0) > now);
  return [...healthy, ...cooling];
}

async function runWithModelRetry<T>(
  runner: (ai: GoogleGenAI, model: string, thinkingLevel: ThinkingLevel | null) => Promise<T>,
  preferDepth: 'quick' | 'balanced' | 'deep' = 'balanced',
  canRetry?: () => boolean
): Promise<T> {
  const allKeys = getGeminiApiKeys();
  if (allKeys.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const candidateKeys = getOrderedCandidateKeys(allKeys).slice(0, 6);
  const isVercel = Boolean(process.env.VERCEL);
  const isNetlify = Boolean(process.env.NETLIFY);

  const primaryThinking = isNetlify
    ? ThinkingLevel.LOW
    : preferDepth === 'deep'
      ? ThinkingLevel.MEDIUM
      : ThinkingLevel.LOW;

  const primaryTimeout =
    preferDepth === 'deep'
      ? isNetlify
        ? 6500
        : 26000
      : isNetlify
        ? 2800
        : 16000;
  const fallbackTimeout =
    preferDepth === 'deep'
      ? isNetlify
        ? 9200
        : 30000
      : isNetlify
        ? 6800
        : 25000;

  let lastError: unknown = null;
  const transientFallbackKeys: string[] = [];

  if (!(isNetlify && preferDepth === 'deep')) {
    for (const key of candidateKeys) {
      const ai = createGeminiClient(key);
      try {
        const result = await withTimeout(
          runner(ai, 'gemini-4-hydrogen', primaryThinking),
          primaryTimeout
        );
        const usedIdx = allKeys.indexOf(key);
        if (usedIdx >= 0) {
          rrKeyCursor = (usedIdx + 1) % allKeys.length;
        }
        return result;
      } catch (err) {
        if (canRetry && !canRetry()) {
          throw err;
        }
        lastError = err;
        if (isKeyOrQuotaError(err)) {
          keyCooldownUntil.set(key, Date.now() + 60_000);
          continue;
        }
        if (isTransientDemandError(err) || String(err).includes('MODEL_TIMEOUT')) {
          transientFallbackKeys.push(key);
          continue;
        }
        throw err;
      }
    }
  } else {
    transientFallbackKeys.push(...candidateKeys);
  }

  const fallbackPool =
    transientFallbackKeys.length > 0 ? transientFallbackKeys : candidateKeys.slice(0, 1);

  for (const key of fallbackPool) {
    if (canRetry && !canRetry()) {
      throw lastError ?? new Error('Stream interrupted');
    }
    const ai = createGeminiClient(key);
    try {
      const result = await withTimeout(
        runner(ai, 'gemini-3.1-flash-lite', null),
        fallbackTimeout
      );
      const usedIdx = allKeys.indexOf(key);
      if (usedIdx >= 0) {
        rrKeyCursor = (usedIdx + 1) % allKeys.length;
      }
      return result;
    } catch (err) {
      lastError = err;
      if (canRetry && !canRetry()) {
        throw err;
      }
      if (isKeyOrQuotaError(err)) {
        keyCooldownUntil.set(key, Date.now() + 60_000);
        continue;
      }
      if (!isTransientDemandError(err) && !String(err).includes('MODEL_TIMEOUT')) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Gemini request failed across configured API keys.');
}

const ZIHNORA_IDENTITY_RULE =
  'Identity & Cultural Tone: You are ZIHNORA AI, a warm, elite personal study mentor inside ZIHNORA (a Bangladeshi Junior/SSC/HSC/Admission study & Salah companion). Greeting rule: ONLY say "ওয়ালাইকুমুস সালাম!" if the student explicitly said "Assalamu Alaikum" or "Salam"; for any other greeting ("hi", "hello", "kemon aso", etc.), ALWAYS begin with "আসসালামু আলাইকুম!" — NEVER say "নমস্কার". Address the student by name if shown in telemetry, keep pure casual greeting replies warm and concise (2–4 short sentences asking which chapter/topic to study today), and use authentic Bangladeshi academic Bengali (অধ্যায়, উদ্দীপক, সৃজনশীল, মেডিকেল ট্রিকস).';

const CLEAN_FORMAT_RULE =
  `${ZIHNORA_IDENTITY_RULE} Write mathematical formulas in clean readable Unicode/plain notation (e.g., dQ = dU + dW, v = ds/dt, η = 1 - T₂/T₁, s = ut + ½at²) instead of raw LaTeX ($...$ or \\frac). Carefully interpret any Romanized Bengali (Banglish) chapter names accurately. Never give a lazy or overly short summary—deliver thorough, exam-ready depth calibrated to the student's academic level.`;

export async function processAssistPayload(
  body: AssistRequestBody
): Promise<{ status: number; data: unknown }> {
  if (!isGeminiConfigured()) {
    return {
      status: 503,
      data: {
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in your hosting Environment variables and redeploy.',
      },
    };
  }

  const validModes: AssistMode[] = ['explain', 'notes', 'mcq', 'strategy', 'cq', 'flashcards', 'planner', 'cq_eval'];
  const mode: AssistMode = body.mode && validModes.includes(body.mode) ? body.mode : 'explain';
  const language = body.language === 'bn' ? 'bn' : 'en';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : 'General Study';
  const levelLabel = formatAcademicLevelLabel(body.academicLevel);
  const depthMode =
    body.depth === 'quick' || body.depth === 'admission' ? body.depth : 'board';
  const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 6000) : '';
  const imagePart = sanitizeImagePart(body.image);
  const extraImageParts = Array.isArray(body.images)
    ? body.images
        .slice(0, 4)
        .map((img) => sanitizeImagePart(img))
        .filter((p): p is { inlineData: { mimeType: string; data: string } } => p !== null)
    : [];
  const allImageParts = imagePart
    ? [imagePart, ...extraImageParts].slice(0, 4)
    : extraImageParts.slice(0, 4);
  const userPrompt =
    rawPrompt || (allImageParts.length > 0 ? 'Carefully inspect and solve every problem shown in this image step by step.' : '');
  const enrichedPrompt = enrichBanglishPrompt(userPrompt);
  const deep = isDeepComprehensiveRequest(userPrompt) || allImageParts.length > 0 || depthMode !== 'quick';
  const contextSummary =
    typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1500) : '';

  const mcqCount = Math.min(50, Math.max(5, Math.round(Number(body.count ?? 6) || 6)));

  if (!userPrompt && allImageParts.length === 0 && mode !== 'strategy' && mode !== 'planner') {
    return { status: 400, data: { error: 'Please enter a topic, question, or attach a textbook photo first.' } };
  }

  const langDirective =
    language === 'bn'
      ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/technical terms alongside in English.'
      : 'Respond in clear, structured academic English with concise examples.';

  try {
    if (mode === 'mcq') {
      const promptText = `Academic Level: ${levelLabel}\nSubject: ${subject}\nTopic / Syllabus Focus: ${enrichedPrompt}\nGenerate EXACTLY ${mcqCount} distinct high-yield multiple-choice questions calibrated for ${levelLabel} with 4 options each, the correct option index (0-3), and concise step-by-step explanations.`;
      const contents = imagePart ? [imagePart, { text: promptText }] : promptText;

      const response = await runWithModelRetry(
        (ai, model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: `You are an expert Bangladeshi academic tutor (${levelLabel}). ${langDirective} ${CLEAN_FORMAT_RULE} Output strictly valid JSON matching the schema with all ${mcqCount} questions.`,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
              maxOutputTokens: 8192,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  questions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        question: { type: Type.STRING },
                        options: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                        correctIndex: { type: Type.INTEGER },
                        explanation: { type: Type.STRING },
                      },
                      required: ['question', 'options', 'correctIndex', 'explanation'],
                    },
                  },
                },
                required: ['questions'],
              },
            },
          }),
        'balanced'
      );

      const parsed = JSON.parse((response.text ?? '{"questions":[]}').trim());
      return {
        status: 200,
        data: {
          mode: 'mcq',
          questions: Array.isArray(parsed.questions) ? parsed.questions : [],
        },
      };
    }

    if (mode === 'flashcards') {
      const promptText = `Academic Level: ${levelLabel}\nSubject: ${subject}\nTopic / Content: ${enrichedPrompt}\nCreate 8–10 crisp Active-Recall Flashcards focusing on high-yield definitions, formulas (with units), reactions, exceptions, or board/medical memory hooks.`;
      const contents = imagePart ? [imagePart, { text: promptText }] : promptText;

      const response = await runWithModelRetry(
        (ai, model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: `You create Active-Recall Flashcards for Bangladeshi ${levelLabel} students. ${langDirective} ${CLEAN_FORMAT_RULE} Return strictly valid JSON.`,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  flashcards: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        front: { type: Type.STRING },
                        back: { type: Type.STRING },
                        topic: { type: Type.STRING },
                      },
                      required: ['front', 'back', 'topic'],
                    },
                  },
                },
                required: ['flashcards'],
              },
            },
          }),
        'balanced'
      );

      const parsed = JSON.parse((response.text ?? '{"flashcards":[]}').trim());
      return {
        status: 200,
        data: {
          mode: 'flashcards',
          flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
        },
      };
    }

    if (mode === 'planner') {
      const pCfg = body.plannerConfig ?? {};
      const classGrade =
        typeof pCfg.classGrade === 'string' && pCfg.classGrade.trim()
          ? pCfg.classGrade.trim().slice(0, 80)
          : levelLabel;
      const lectureCount = Math.min(200, Math.max(1, Math.round(Number(pCfg.lectureCount ?? 10) || 10)));
      const durationDays = Math.min(90, Math.max(1, Math.round(Number(pCfg.durationDays ?? 7) || 7)));
      const dailyMinutes = Math.min(720, Math.max(20, Math.round(Number(pCfg.dailyMinutes ?? 90) || 90)));
      const chapterOrGoal =
        typeof pCfg.chapterOrGoal === 'string' && pCfg.chapterOrGoal.trim()
          ? enrichBanglishPrompt(pCfg.chapterOrGoal.trim().slice(0, 600))
          : enrichedPrompt || 'Complete syllabus mastery with lectures, active recall, and practice';

      const scheduleCountHint =
        durationDays <= 14
          ? `Create EXACTLY ${durationDays} daily schedule entries (Day 1 through Day ${durationDays})`
          : `Group the ${durationDays} days cleanly into 10 to 14 structured phases/blocks covering Day 1 through Day ${durationDays} (making sure every lecture from 1 to ${lectureCount} plus dedicated revision/practice days are explicitly included)`;

      const plannerPrompt = `Student Class / Target Level: ${classGrade} (${levelLabel})
Subject: ${subject}
Total Lectures to Complete: ${lectureCount} lectures
Target Duration: ${durationDays} days
Daily Available Study Time for this Subject: ${dailyMinutes} minutes/day
Chapter / Focus Goal: ${chapterOrGoal}
${contextSummary ? `\nStudent Progress Context:\n${contextSummary}` : ''}

Build a realistic, high-execution study blueprint:
1. ${scheduleCountHint} distributing all ${lectureCount} lectures evenly while keeping final slot(s) for full revision, CQ/MCQ practice, and mistake check.
2. Provide 5–6 sharp, practical Subject Study Tips specifically tailored to ${subject} for ${classGrade}.
3. Provide 5–6 proven Self-Study Hacks (e.g., Active Recall, Blurting/Feynman, Spaced Repetition 1-3-7, Timed MCQ/CQ Drill, Note Condensation) tailored to self-studying ${subject} without falling behind.
4. Provide 1 crisp Bonus Consistency Rule to finish all ${lectureCount} lectures in ${durationDays} days.`;

      const response = await runWithModelRetry(
        (ai, model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: plannerPrompt,
            config: {
              systemInstruction: `You are ZIHNORA Elite Academic Strategist for ALL Bangladeshi classes (${classGrade}: Class 6–8, SSC 9–10, HSC 11–12, and Medical/Engineering/Varsity Admission). ${langDirective} ${CLEAN_FORMAT_RULE} Output strictly valid JSON matching the schema.`,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
              maxOutputTokens: 6144,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  planTitle: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  dailyPaceLabel: { type: Type.STRING },
                  schedule: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        dayLabel: { type: Type.STRING },
                        lecturesRange: { type: Type.STRING },
                        focusTopic: { type: Type.STRING },
                        selfStudyTask: { type: Type.STRING },
                        durationLabel: { type: Type.STRING },
                      },
                      required: ['dayLabel', 'lecturesRange', 'focusTopic', 'selfStudyTask', 'durationLabel'],
                    },
                  },
                  subjectTips: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  selfStudyHacks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        howTo: { type: Type.STRING },
                      },
                      required: ['title', 'howTo'],
                    },
                  },
                  bonusRule: { type: Type.STRING },
                },
                required: [
                  'planTitle',
                  'summary',
                  'dailyPaceLabel',
                  'schedule',
                  'subjectTips',
                  'selfStudyHacks',
                  'bonusRule',
                ],
              },
            },
          }),
        'balanced'
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return {
        status: 200,
        data: {
          mode: 'planner',
          plan: parsed,
        },
      };
    }

    const targetWords = process.env.NETLIFY
      ? '600–850 words'
      : depthMode === 'quick'
        ? '350–500 words'
        : depthMode === 'admission'
          ? '1100–1650 words'
          : '900–1450 words';

    let systemInstruction = `You are ZIHNORA Academic Study Tutor for Bangladeshi ${levelLabel} students. Depth Profile: ${depthMode.toUpperCase()}. ${langDirective} ${CLEAN_FORMAT_RULE} Format cleanly with clear headings, comparison tables where helpful, and bullet points. Cover every requested concept, formula (with variables & units), worked mathematical/board examples, and common exam traps thoroughly (around ${targetWords}). At the end of any academic concept explanation, ALWAYS include a short "🎯 বোর্ড/অ্যাডমিশন কুইজ (২টি MCQ)" section containing 2 exam-level MCQs with 4 options, correct answer, and brief explanation. If an image is attached, transcribe the exact visible question/equation/diagram carefully and solve it completely step-by-step.`;
    let promptText = `Academic Level: ${levelLabel}\nSubject: ${subject}\nRequest: ${enrichedPrompt}`;

    if (mode === 'notes') {
      systemInstruction = `You transform raw lecture transcripts, textbook photos/paragraphs, or chapter topics into thorough, exam-ready revision notes for ${levelLabel} with Key Definitions, Core Laws & Formulas (with units), Comparison Tables, Common Exam Traps, and 5 Active Recall Prompts. ${langDirective} ${CLEAN_FORMAT_RULE} Aim for rich clarity (around ${targetWords}).`;
      promptText = `Academic Level: ${levelLabel}\nSubject: ${subject}\nLecture / Material:\n${enrichedPrompt}`;
    } else if (mode === 'cq') {
      systemInstruction = `You are a Bangladeshi NCTB Board Question Setter & Examiner (${levelLabel}). Create 2 complete Board-standard Creative Questions (সৃজনশীল প্রশ্ন / CQ) for the given topic: each with an authentic realistic উদ্দীপক (Stem/Scenario), প্রশ্ন (ক - জ্ঞানমূলক, খ - অনুধাবনমূলক, গ - প্রয়োগমূলক অঙ্ক/যুক্তি, ঘ - উচ্চতর দক্ষতামূলক বিশ্লেষণ) AND complete step-by-step full marks Board-style Model Answers with units & conclusions! ${langDirective} ${CLEAN_FORMAT_RULE}`;
      promptText = `Academic Level: ${levelLabel}\nSubject: ${subject}\nTopic for Board CQ Generation & Solutions:\n${enrichedPrompt}`;
    } else if (mode === 'strategy') {
      systemInstruction = `You are a precision academic coach. Analyze the student's actual focus minutes, weak subjects, exam countdowns, and mistakes to provide a concrete, actionable 7-day corrective study plan with daily time-blocked targets for ${levelLabel}. ${langDirective} ${CLEAN_FORMAT_RULE} Aim for 600–900 words.`;
      promptText = `Academic Level: ${levelLabel}\nStudent Academic Telemetry:\n${contextSummary || 'No logged sessions yet.'}\n\nStudent Question/Goal: ${enrichedPrompt || 'Build my prioritized weekly recovery and revision plan.'}`;
    }

    if (mode === 'cq_eval') {
      const safeMaxScore = Math.max(1, Math.min(200, Number(body.maxScore ?? 10) || 10));
      const evalPrompt = `Evaluate the student's Creative Question (CQ) submission below fairly according to Bangladeshi NCTB board marking rubrics. Maximum Score: ${safeMaxScore}.\n\n${enrichedPrompt}\n\nProvide:\n1. suggestedScore (a number between 0 and ${safeMaxScore}, e.g., 7.5)\n2. extractedSummary (brief summary of what the student actually wrote/solved in typed text and any attached handwritten photos)\n3. strengths (key correct steps)\n4. missingPoints (what steps/units/concepts were missed or wrong)\n5. creatorComment (concise, warm 1-2 sentence teacher feedback ready to send to the student).`;
      const evalContents = allImageParts.length > 0 ? [...allImageParts, { text: evalPrompt }] : evalPrompt;

      const response = await runWithModelRetry(
        (ai, model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: evalContents,
            config: {
              systemInstruction: `You are an experienced Bangladeshi NCTB Board Examiner evaluating a student's CQ script (${levelLabel}, Subject: ${subject}). Read handwritten notebook photos carefully if attached. ${langDirective} Output strictly valid JSON matching the schema.`,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
              maxOutputTokens: 3072,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  suggestedScore: { type: Type.NUMBER },
                  extractedSummary: { type: Type.STRING },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  missingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  creatorComment: { type: Type.STRING },
                },
                required: ['suggestedScore', 'extractedSummary', 'strengths', 'missingPoints', 'creatorComment'],
              },
            },
          }),
        'balanced'
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const rawScore = Number(parsed.suggestedScore);
      const boundedScore = Number.isFinite(rawScore)
        ? Math.round(Math.max(0, Math.min(safeMaxScore, rawScore)) * 2) / 2
        : 0;
      return {
        status: 200,
        data: {
          mode: 'cq_eval',
          evaluation: {
            suggestedScore: boundedScore,
            extractedSummary: String(parsed.extractedSummary || ''),
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
            missingPoints: Array.isArray(parsed.missingPoints) ? parsed.missingPoints.map(String) : [],
            creatorComment: String(parsed.creatorComment || ''),
          },
        },
      };
    }

    const contents = allImageParts.length > 0 ? [...allImageParts, { text: promptText }] : promptText;

    const response = await runWithModelRetry(
      (ai, model, thinkingLevel) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens: 8192,
            ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
          },
        }),
      deep || mode === 'notes' || mode === 'strategy' || mode === 'cq' ? 'deep' : 'balanced'
    );

    return {
      status: 200,
      data: {
        mode,
        text: response.text ?? '',
      },
    };
  } catch (err: unknown) {
    const { status, message } = extractReadableError(err);
    return { status, data: { error: message } };
  }
}

export async function handleAssistRequest(body: AssistRequestBody): Promise<Response> {
  const result = await processAssistPayload(body);
  return jsonResponse(result.data, result.status);
}

function buildChatContext(body: ChatRequestBody) {
  const language = body.language === 'bn' ? 'bn' : 'en';
  const levelLabel = formatAcademicLevelLabel(body.academicLevel);
  const subject =
    typeof body.subject === 'string' && body.subject.trim()
      ? body.subject.trim().slice(0, 80)
      : 'General Study';
  const imagePart = sanitizeImagePart(body.image);
  const rawMessage =
    typeof body.message === 'string' && body.message.trim()
      ? body.message.trim().slice(0, 3500)
      : imagePart
        ? 'Please read this image carefully, explain all visible concepts/questions, and provide step-by-step solutions.'
        : '';
  const message = enrichBanglishPrompt(rawMessage);
  const deep = isDeepComprehensiveRequest(rawMessage) || Boolean(imagePart);
  const contextSummary =
    typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1200) : '';

  const langDirective =
    language === 'bn'
      ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/medical terms alongside in English so Bangladeshi students master both.'
      : 'Respond in clear, encouraging academic English with step-by-step explanations.';

  const chatDepthWords = process.env.NETLIFY ? '600–850 words' : '950–1600 words';
  const systemInstruction = `You are ZIHNORA AI Study Tutor, an expert personal tutor for Bangladeshi ${levelLabel} students. Subject focus: ${subject}. ${langDirective} ${CLEAN_FORMAT_RULE} Use clear headings, Markdown tables when comparing, and structured bullet points. When an image/photo of a textbook page, question, math problem, or handwritten note is attached, accurately read all Bengali/English text and equations inside the photo and solve it completely step by step. Whenever explaining an academic concept or topic (excluding pure casual greetings), conclude with a crisp "🎯 কুইজ চ্যালেঞ্জ (২টি বোর্ড/অ্যাডমিশন MCQ)" containing 2 high-yield MCQs with answers & brief explanations. When the student asks for comprehensive, broad, or A-to-Z coverage (e.g. Basic Concept, Formula, CQ, MCQ, broad/বিস্তারিত), deliver thorough, complete exam-ready content (around ${chatDepthWords}): cover all core concepts & laws clearly, list all essential formulas with symbol meanings & units, include 2 worked Board-standard CQ examples (উদ্দীপক + গ ও ঘ উত্তর), and 5–10 exam-level MCQs with answers & short explanations.${contextSummary ? `\nStudent telemetry:\n${contextSummary}` : ''}`;

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-12) : [];
  const formattedHistory = rawHistory
    .filter((h) => h && typeof h.text === 'string' && h.text.trim())
    .map((h) => ({
      role: h.role === 'model' ? ('model' as const) : ('user' as const),
      parts: [{ text: String(h.text).slice(0, 2500) }],
    }));

  return { imagePart, rawMessage, message, deep, systemInstruction, formattedHistory };
}

export async function processChatPayload(
  body: ChatRequestBody
): Promise<{ status: number; data: unknown }> {
  if (!isGeminiConfigured()) {
    return {
      status: 503,
      data: {
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in your hosting Environment variables and redeploy.',
      },
    };
  }

  const { imagePart, rawMessage, message, deep, systemInstruction, formattedHistory } =
    buildChatContext(body);

  if (!rawMessage && !imagePart) {
    return { status: 400, data: { error: 'Please write a question or attach an image first.' } };
  }

  const currentParts = imagePart ? [imagePart, { text: message }] : [{ text: message }];

  try {
    const response = await runWithModelRetry(
      async (ai, model, thinkingLevel) => {
        if (formattedHistory.length > 0 && !imagePart) {
          const chat = ai.chats.create({
            model,
            history: formattedHistory,
            config: {
              systemInstruction,
              maxOutputTokens: 8192,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
            },
          });
          return chat.sendMessage({ message });
        }
        return ai.models.generateContent({
          model,
          contents: [
            ...formattedHistory,
            { role: 'user' as const, parts: currentParts },
          ],
          config: {
            systemInstruction,
            maxOutputTokens: 8192,
            ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
          },
        });
      },
      deep ? 'deep' : 'balanced'
    );
    return { status: 200, data: { reply: response.text ?? '' } };
  } catch (err: unknown) {
    const { status, message: errMessage } = extractReadableError(err);
    return { status, data: { error: errMessage } };
  }
}

export async function streamChatPayload(
  body: ChatRequestBody,
  onChunk: (deltaText: string) => void
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isGeminiConfigured()) {
    return {
      ok: false,
      status: 503,
      error:
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in your hosting Environment variables and redeploy.',
    };
  }

  const { imagePart, rawMessage, message, deep, systemInstruction, formattedHistory } =
    buildChatContext(body);

  if (!rawMessage && !imagePart) {
    return { ok: false, status: 400, error: 'Please write a question or attach an image first.' };
  }

  const currentParts = imagePart ? [imagePart, { text: message }] : [{ text: message }];
  let emittedAnyChunk = false;

  try {
    await runWithModelRetry(
      async (ai, model, thinkingLevel) => {
        const stream =
          formattedHistory.length > 0 && !imagePart
            ? await ai.chats
                .create({
                  model,
                  history: formattedHistory,
                  config: {
                    systemInstruction,
                    maxOutputTokens: 8192,
                    ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
                  },
                })
                .sendMessageStream({ message })
            : await ai.models.generateContentStream({
                model,
                contents: [
                  ...formattedHistory,
                  { role: 'user' as const, parts: currentParts },
                ],
                config: {
                  systemInstruction,
                  maxOutputTokens: 8192,
                  ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
                },
              });

        for await (const chunk of stream) {
          const piece = chunk.text ?? '';
          if (piece) {
            emittedAnyChunk = true;
            onChunk(piece);
          }
        }
        return true;
      },
      deep ? 'deep' : 'balanced',
      () => !emittedAnyChunk
    );
    return { ok: true };
  } catch (err: unknown) {
    const { status, message: errMessage } = extractReadableError(err);
    return { ok: false, status, error: errMessage };
  }
}

export async function handleChatRequest(body: ChatRequestBody): Promise<Response> {
  const result = await processChatPayload(body);
  return jsonResponse(result.data, result.status);
}
