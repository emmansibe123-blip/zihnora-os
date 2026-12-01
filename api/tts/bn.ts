import type { IncomingMessage, ServerResponse } from 'http';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { CORS_HEADERS } from '../../netlify/shared/gemini.js';

type VercelReq = IncomingMessage & { method?: string; url?: string; query?: Record<string, string | string[]> };
type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (data: unknown) => void;
};

const bnTtsCache = new Map<string, Buffer>();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(req: VercelReq, res: VercelRes) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    res.setHeader(k, v);
  }
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  let rawText = '';
  if (typeof req.query?.text === 'string') {
    rawText = req.query.text;
  } else if (req.url) {
    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      rawText = parsedUrl.searchParams.get('text') ?? '';
    } catch {
      rawText = '';
    }
  }

  const text = rawText.trim().slice(0, 300);
  if (!text) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Missing text parameter.' }));
    return;
  }

  const cached = bnTtsCache.get(text);
  if (cached) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(cached);
    return;
  }

  const voices = ['bn-BD-PradeepNeural', 'bn-IN-BashkarNeural'];
  for (const voiceName of voices) {
    let tts: InstanceType<typeof MsEdgeTTS> | null = null;
    try {
      tts = new MsEdgeTTS({ enableLogger: false, connectionTimeoutMs: 6000, synthesisTimeoutMs: 10000 });
      await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(escapeXml(text), { rate: '-4%' });

      const chunks: Buffer[] = [];
      const buf = await new Promise<Buffer>((resolve, reject) => {
        audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        audioStream.on('end', () => resolve(Buffer.concat(chunks)));
        audioStream.on('error', reject);
      });

      if (buf.length > 0) {
        if (bnTtsCache.size >= 120) {
          const oldest = bnTtsCache.keys().next().value;
          if (oldest) bnTtsCache.delete(oldest);
        }
        bnTtsCache.set(text, buf);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.end(buf);
        return;
      }
    } catch {
      // Try next voice
    } finally {
      try {
        tts?.close();
      } catch {
        // Ignore close error
      }
    }
  }

  res.statusCode = 502;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: 'Failed to synthesize Bengali audio.' }));
}
