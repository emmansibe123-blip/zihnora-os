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

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI | null {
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

export type AssistMode = 'explain' | 'notes' | 'mcq' | 'strategy';

export interface AssistRequestBody {
  mode?: AssistMode;
  subject?: string;
  language?: 'bn' | 'en';
  prompt?: string;
  contextSummary?: string;
}

export interface ChatRequestBody {
  language?: 'bn' | 'en';
  subject?: string;
  message?: string;
  history?: Array<{ role?: string; text?: string }>;
  contextSummary?: string;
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
        // Keep raw message if not JSON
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
    // Keep primary attempt under 2.8s so fallback completes comfortably inside Netlify's 10s limit
    return await withTimeout(runner('gemini-4-hydrogen', true), 2800);
  } catch (err) {
    if (!isTransientDemandError(err) && !String(err).includes('MODEL_TIMEOUT')) {
      throw err;
    }
    return await withTimeout(runner('gemini-3.1-flash-lite', false), 6500);
  }
}

export async function handleAssistRequest(body: AssistRequestBody): Promise<Response> {
  const ai = getGeminiClient();
  if (!ai) {
    return jsonResponse(
      {
        error:
          'GEMINI_API_KEY is not configured on Netlify. Add GEMINI_API_KEY in Netlify Site configuration > Environment variables and redeploy.',
      },
      503
    );
  }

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
    return jsonResponse({ error: 'Please enter a topic, lecture text, or question first.' }, 400);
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
          contents: `Subject: ${subject}\nTopic or Syllabus Focus: ${userPrompt}\nGenerate 5 concise HSC / Medical Admission standard multiple-choice questions with 4 options each and 1-sentence explanations.`,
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
      return jsonResponse({
        mode: 'mcq',
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      });
    }

    let systemInstruction = `You are ZIHNORA Academic Study Tutor for serious HSC, Engineering, and Medical Admission students. ${langDirective} Format cleanly with short headings and bullet points. Keep answers accurate, concise, and practical (under 280 words).`;
    let contents = `Subject: ${subject}\nRequest: ${userPrompt}`;

    if (mode === 'notes') {
      systemInstruction = `You transform raw lecture transcripts, textbook paragraphs, or chapter topics into crisp revision notes with Key Definitions, Core Formulas/Facts, and 3 Quick Active Recall Prompts. ${langDirective} Keep under 280 words.`;
      contents = `Subject: ${subject}\nLecture / Material:\n${userPrompt}`;
    } else if (mode === 'strategy') {
      systemInstruction = `You are a precision academic coach. Analyze the student's actual focus minutes, weak subjects, exam countdowns, and mistakes to provide a concrete 7-day corrective study plan. ${langDirective} Keep under 260 words.`;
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

    return jsonResponse({
      mode,
      text: response.text ?? '',
    });
  } catch (err: unknown) {
    const { status, message } = extractReadableError(err);
    return jsonResponse({ error: message }, status);
  }
}

export async function handleChatRequest(body: ChatRequestBody): Promise<Response> {
  const ai = getGeminiClient();
  if (!ai) {
    return jsonResponse(
      {
        error:
          'GEMINI_API_KEY is not configured on Netlify. Add GEMINI_API_KEY in Netlify Site configuration > Environment variables and redeploy.',
      },
      503
    );
  }

  const language = body.language === 'bn' ? 'bn' : 'en';
  const subject =
    typeof body.subject === 'string' && body.subject.trim()
      ? body.subject.trim().slice(0, 80)
      : 'General HSC / Medical Study';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';
  const contextSummary =
    typeof body.contextSummary === 'string' ? body.contextSummary.trim().slice(0, 1200) : '';

  if (!message) {
    return jsonResponse({ error: 'Please write a question or message first.' }, 400);
  }

  const langDirective =
    language === 'bn'
      ? 'Respond primarily in clear, natural standard Bengali (বাংলা), keeping essential scientific/medical terms alongside in English so Bangladeshi HSC/Medical students master both.'
      : 'Respond in clear, encouraging academic English with step-by-step explanations.';

  const systemInstruction = `You are ZIHNORA AI Study Tutor, an interactive personal tutor for Bangladeshi HSC, Engineering, and Medical Admission students. Subject focus: ${subject}. ${langDirective} Use short headings or bullet points when explaining concepts, formulas, or MCQs. Keep replies focused, accurate, and interactive (under 260 words).${contextSummary ? `\nStudent telemetry:\n${contextSummary}` : ''}`;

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
    return jsonResponse({ reply: response.text ?? '' });
  } catch (err: unknown) {
    const { status, message: errMessage } = extractReadableError(err);
    return jsonResponse({ error: errMessage }, status);
  }
}
