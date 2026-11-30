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
    return await withTimeout(runner('gemini-4-hydrogen', true), 3000);
  } catch (err) {
    if (!isTransientDemandError(err) && !String(err).includes('MODEL_TIMEOUT')) {
      throw err;
    }
    return await withTimeout(runner('gemini-3.1-flash-lite', false), 8000);
  }
}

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
            contents: `Subject: ${subject}\nTopic or Syllabus Focus: ${userPrompt}\nGenerate 5 high-yield HSC / Medical Admission standard multiple-choice questions with 4 options each and concise step-by-step explanations.`,
            config: {
              systemInstruction: `You are an expert HSC & Medical Admission tutor. ${langDirective} Output strictly valid JSON matching the schema.`,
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

      let systemInstruction = `You are ZIHNORA Academic Study Tutor for serious HSC, Engineering, and Medical Admission students. ${langDirective} Format cleanly with short headings and bullet points. Keep answers accurate, concise, and practical (under 450 words).`;
      let contents = `Subject: ${subject}\nRequest: ${userPrompt}`;

      if (mode === 'notes') {
        systemInstruction = `You transform raw lecture transcripts, textbook paragraphs, or chapter topics into crisp revision notes with Key Definitions, Core Formulas/Facts, and 3 Quick Active Recall Prompts. ${langDirective} Keep under 450 words.`;
        contents = `Subject: ${subject}\nLecture / Material:\n${userPrompt}`;
      } else if (mode === 'strategy') {
        systemInstruction = `You are a precision academic coach. Analyze the student's actual focus minutes, weak subjects, exam countdowns, and mistakes to provide a concrete 7-day corrective study plan. ${langDirective} Keep under 400 words.`;
        contents = `Student Academic Telemetry:\n${contextSummary || 'No logged sessions yet.'}\n\nStudent Question/Goal: ${userPrompt || 'Build my prioritized weekly recovery and revision plan.'}`;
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
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1200) : '';

    if (!message) {
      res.status(400).json({ error: 'Please write a question or message first.' });
      return;
    }

    const langDirective =
      language === 'bn'
        ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/medical terms alongside in English so Bangladeshi HSC/Medical students master both.'
        : 'Respond in clear, encouraging academic English with step-by-step explanations.';

    const systemInstruction = `You are ZIHNORA AI Study Tutor, an interactive personal tutor for Bangladeshi HSC, Engineering, and Medical Admission students. Subject focus: ${subject}. ${langDirective} Use short headings or bullet points when explaining concepts, formulas, or MCQs. Keep replies focused, accurate, and interactive (under 400 words).${contextSummary ? `\nStudent telemetry:\n${contextSummary}` : ''}`;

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
