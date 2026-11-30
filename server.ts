import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type AssistMode = 'explain' | 'notes' | 'mcq' | 'strategy';

interface AssistRequestBody {
  mode?: AssistMode;
  subject?: string;
  language?: 'bn' | 'en';
  prompt?: string;
  contextSummary?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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

async function runWithModelRetry<T>(
  runner: (model: string, useThinkingLow: boolean) => Promise<T>
): Promise<T> {
  try {
    return await withTimeout(runner('gemini-4-hydrogen', true), 2500);
  } catch (err) {
    if (!isTransientDemandError(err) && !String(err).includes('MODEL_TIMEOUT')) {
      throw err;
    }
    return await withTimeout(runner('gemini-3.1-flash-lite', false), 16000);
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
];

function enrichBanglishPrompt(input: string): string {
  const hints = BANGLISH_GLOSSARY.filter(([re]) => re.test(input)).map(([, meaning]) => meaning);
  if (hints.length === 0) return input;
  return `${input}\n\n[Clarification of Banglish/Romanized Bengali terms in student's prompt — follow these exact topics: ${hints.join('; ')}]`;
}

const ZIHNORA_IDENTITY_RULE =
  'Identity & Cultural Tone: You are ZIHNORA AI, a warm, disciplined personal study mentor inside ZIHNORA (a Bangladeshi HSC/Medical/Engineering study & Salah companion). Greeting rule: ONLY say "ওয়ালাইকুমুস সালাম!" if the student explicitly said "Assalamu Alaikum" or "Salam"; for any other greeting ("hi", "hello", "kemon aso", etc.), ALWAYS begin with "আসসালামু আলাইকুম!" — NEVER say "নমস্কার". Address the student by name if shown in telemetry, keep pure casual greeting replies warm and concise (2–4 short sentences asking which chapter/topic to study today), and use authentic Bangladeshi academic Bengali (অধ্যায়, উদ্দীপক, সৃজনশীল, মেডিকেল ট্রিকস).';

const CLEAN_FORMAT_RULE =
  `${ZIHNORA_IDENTITY_RULE} Write mathematical formulas in clean readable Unicode/plain notation (e.g., dQ = dU + dW, v = ds/dt, η = 1 - T₂/T₁, s = ut + ½at²) instead of raw LaTeX ($...$ or \\frac). Carefully interpret any Romanized Bengali (Banglish) chapter names accurately. Never give a lazy or overly short summary—deliver thorough, exam-ready HSC & Medical Admission depth.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    res.json({
      ok: true,
      aiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
      model: 'gemini-4-hydrogen',
      mode: IS_PROD ? 'production' : 'development',
    });
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the Study Assistant.',
      });
      return;
    }

    const body = (req.body ?? {}) as AssistRequestBody;
    const mode: AssistMode =
      body.mode === 'explain' || body.mode === 'notes' || body.mode === 'mcq' || body.mode === 'strategy'
        ? body.mode
        : 'explain';
    const language = body.language === 'bn' ? 'bn' : 'en';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : 'General Study';
    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    const enrichedPrompt = enrichBanglishPrompt(userPrompt);
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1500) : '';

    if (!userPrompt && mode !== 'strategy') {
      res.status(400).json({ error: 'Please enter a topic, lecture text, or question first.' });
      return;
    }

    const langDirective =
      language === 'bn'
        ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/technical terms alongside in English.'
        : 'Respond in clear, structured academic English with concise examples.';

    try {
      if (mode === 'mcq') {
        const response = await runWithModelRetry((model, useThinkingLow) =>
          ai.models.generateContent({
            model,
            contents: `Subject: ${subject}\nTopic or Syllabus Focus: ${enrichedPrompt}\nGenerate 5 high-yield HSC / Medical Admission standard multiple-choice questions with 4 options each and concise step-by-step explanations.`,
            config: {
              systemInstruction: `You are an expert HSC & Medical Admission tutor. ${langDirective} ${CLEAN_FORMAT_RULE} Output strictly valid JSON matching the schema.`,
              ...(useThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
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
          })
        );

        const parsed = JSON.parse((response.text ?? '{"questions":[]}').trim());
        res.json({ mode: 'mcq', questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
        return;
      }

      let systemInstruction = `You are ZIHNORA Academic Study Tutor for serious HSC, Engineering, and Medical Admission students. ${langDirective} ${CLEAN_FORMAT_RULE} Format cleanly with headings and bullet points. Cover every requested concept, formula (with variables & units), worked mathematical examples, and exam traps thoroughly (around 550–800 words).`;
      let contents = `Subject: ${subject}\nRequest: ${enrichedPrompt}`;

      if (mode === 'notes') {
        systemInstruction = `You transform raw lecture transcripts, textbook paragraphs, or chapter topics into thorough, exam-ready revision notes with Key Definitions, Core Laws & Formulas (with units), Common Exam Traps, and 4 Active Recall Prompts. ${langDirective} ${CLEAN_FORMAT_RULE} Aim for 500–750 words.`;
        contents = `Subject: ${subject}\nLecture / Material:\n${enrichedPrompt}`;
      } else if (mode === 'strategy') {
        systemInstruction = `You are a precision academic coach. Analyze the student's actual focus minutes, weak subjects, exam countdowns, and mistakes to provide a concrete, actionable 7-day corrective study plan. ${langDirective} ${CLEAN_FORMAT_RULE} Aim for 450–650 words.`;
        contents = `Student Academic Telemetry:\n${contextSummary || 'No logged sessions yet.'}\n\nStudent Question/Goal: ${enrichedPrompt || 'Build my prioritized weekly recovery and revision plan.'}`;
      }

      const response = await runWithModelRetry((model, useThinkingLow) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            ...(useThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        })
      );

      res.json({
        mode,
        text: response.text ?? '',
      });
    } catch (err: unknown) {
      const { status, message } = extractReadableError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the Study Tutor Chat.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      language?: 'bn' | 'en';
      subject?: string;
      message?: string;
      history?: Array<{ role?: string; text?: string }>;
      contextSummary?: string;
    };

    const language = body.language === 'bn' ? 'bn' : 'en';
    const subject =
      typeof body.subject === 'string' && body.subject.trim()
        ? body.subject.trim().slice(0, 80)
        : 'General HSC / Medical Study';
    const rawMessage = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';
    const message = enrichBanglishPrompt(rawMessage);
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1200) : '';

    if (!rawMessage) {
      res.status(400).json({ error: 'Please write a question or message first.' });
      return;
    }

    const langDirective =
      language === 'bn'
        ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/medical terms alongside in English so Bangladeshi HSC/Medical students master both.'
        : 'Respond in clear, encouraging academic English with step-by-step explanations.';

    const systemInstruction = `You are ZIHNORA AI Study Tutor, an expert personal tutor for Bangladeshi HSC, Engineering, and Medical Admission students. Subject focus: ${subject}. ${langDirective} ${CLEAN_FORMAT_RULE} Use clear headings and structured bullet points. When the student asks for comprehensive or A-to-Z coverage (e.g. Basic Concept, Formula, CQ, MCQ), deliver thorough, complete exam-ready content (around 550–800 words): cover all core concepts & laws clearly, list all essential formulas with symbol meanings & units, include 2 worked HSC Board-standard CQ examples (উদ্দীপক + গ ও ঘ উত্তর), and 5 exam-level MCQs with answers & short explanations.${contextSummary ? `\nStudent telemetry:\n${contextSummary}` : ''}`;

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-12) : [];
    const formattedHistory = rawHistory
      .filter((h) => h && typeof h.text === 'string' && h.text.trim())
      .map((h) => ({
        role: h.role === 'model' ? ('model' as const) : ('user' as const),
        parts: [{ text: String(h.text).slice(0, 2500) }],
      }));

    try {
      const response = await runWithModelRetry(async (model, useThinkingLow) => {
        const chat = ai.chats.create({
          model,
          history: formattedHistory,
          config: {
            systemInstruction,
            ...(useThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        });
        return chat.sendMessage({ message });
      });
      res.json({ reply: response.text ?? '' });
    } catch (err: unknown) {
      const { status, message: errMessage } = extractReadableError(err);
      res.status(status).json({ error: errMessage });
    }
  });

  const bnTtsCache = new Map<string, Buffer>();

  function escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  app.get('/api/tts/bn', async (req: Request, res: Response) => {
    const raw = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const text = raw.slice(0, 220);
    if (!text) {
      res.status(400).json({ error: 'Missing text parameter.' });
      return;
    }

    const cached = bnTtsCache.get(text);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
    const maleVoices = ['bn-IN-BashkarNeural', 'bn-BD-PradeepNeural'];

    for (const voiceName of maleVoices) {
      let tts: InstanceType<typeof MsEdgeTTS> | null = null;
      try {
        tts = new MsEdgeTTS({ enableLogger: false, connectionTimeoutMs: 7000, synthesisTimeoutMs: 12000 });
        await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(escapeXml(text), { rate: '-4%' });

        const chunks: Buffer[] = [];
        const buf = await new Promise<Buffer>((resolve, reject) => {
          audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
          audioStream.on('end', () => resolve(Buffer.concat(chunks)));
          audioStream.on('error', reject);
        });

        if (buf.length > 0) {
          if (bnTtsCache.size >= 150) {
            const oldestKey = bnTtsCache.keys().next().value;
            if (oldestKey) bnTtsCache.delete(oldestKey);
          }
          bnTtsCache.set(text, buf);

          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.send(buf);
          return;
        }
      } catch {
        // Try next verified male Bengali voice
      } finally {
        try {
          tts?.close();
        } catch {
          // Ignore close errors
        }
      }
    }

    res.status(502).json({ error: 'Failed to synthesize male Bengali audio' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZIHNORA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
