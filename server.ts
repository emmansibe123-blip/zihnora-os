import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  type AssistRequestBody,
  type ChatRequestBody,
  getHealthPayload,
  processAssistPayload,
  processChatPayload,
  streamChatPayload,
} from './netlify/shared/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function safeComparePasscode(provided: string, expected: string): boolean {
  const h1 = crypto.createHash('sha256').update(provided).digest();
  const h2 = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  const adminAuthAttempts = new Map<string, { count: number; resetAt: number }>();
  const ADMIN_AUTH_WINDOW_MS = 15 * 60 * 1000;
  const ADMIN_AUTH_MAX_FAILS = 10;

  function getClientIp(req: Request): string {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
      return fwd.split(',')[0].trim();
    }
    return req.socket?.remoteAddress || 'unknown';
  }

  function isSameOrigin(req: Request): boolean {
    const origin = req.headers.origin;
    if (!origin || typeof origin !== 'string') return false;
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const rawHost = (req.headers['x-forwarded-host'] ?? req.headers.host ?? '') as string;
      const host = rawHost.split(',')[0].trim().toLowerCase();
      return Boolean(host && originHost === host);
    } catch {
      return false;
    }
  }

  app.use('/api', (req, res, next) => {
    const isAdminRoute = req.path === '/admin/auth' || req.path.startsWith('/admin/');
    if (isAdminRoute) {
      if (isSameOrigin(req) && typeof req.headers.origin === 'string') {
        res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
        res.setHeader('Vary', 'Origin');
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const payload = getHealthPayload();
    res.json({
      ...payload,
      mode: IS_PROD ? 'production' : 'development',
    });
  });

  app.get('/api/admin/auth', (_req: Request, res: Response) => {
    const configured = Boolean(process.env.CREATOR_ADMIN_PASSCODE?.trim());
    res.json({ serverConfigured: configured });
  });

  app.post('/api/admin/auth', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const record = adminAuthAttempts.get(ip);
    if (record && record.resetAt > now && record.count >= ADMIN_AUTH_MAX_FAILS) {
      res.status(429).json({
        ok: false,
        serverConfigured: true,
        error: 'Too many failed attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as { passcode?: string };
    const provided = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const expected = process.env.CREATOR_ADMIN_PASSCODE?.trim() ?? '';

    if (!expected) {
      res.status(403).json({
        ok: false,
        serverConfigured: false,
        message: 'CREATOR_ADMIN_PASSCODE is not configured on server.',
      });
      return;
    }

    if (!provided || !safeComparePasscode(provided, expected)) {
      if (adminAuthAttempts.size > 500) {
        for (const [k, v] of adminAuthAttempts) {
          if (v.resetAt <= now) adminAuthAttempts.delete(k);
        }
      }
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      const nextReset = record && record.resetAt > now ? record.resetAt : now + ADMIN_AUTH_WINDOW_MS;
      adminAuthAttempts.set(ip, { count: nextCount, resetAt: nextReset });

      res.status(401).json({
        ok: false,
        serverConfigured: true,
        error: 'Invalid Creator passcode.',
      });
      return;
    }

    adminAuthAttempts.delete(ip);
    res.json({ ok: true, serverConfigured: true, role: 'admin' });
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as AssistRequestBody;
    const result = await processAssistPayload(body);
    res.status(result.status).json(result.data);
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    if (body.stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      const streamRes = await streamChatPayload(body, (text) => {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      });
      if (!streamRes.ok) {
        res.write(`data: ${JSON.stringify({ error: streamRes.error })}\n\n`);
      } else {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      }
      res.end();
      return;
    }
    const result = await processChatPayload(body);
    res.status(result.status).json(result.data);
  });

  const bnTtsCache = new Map<string, Buffer>();

  function escapeXml(str: string): string {
    return str
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  app.get('/api/tts/bn', async (req: Request, res: Response) => {
    const raw = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const text = raw.slice(0, 300);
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
    const maleVoices = ['bn-BD-PradeepNeural', 'bn-IN-BashkarNeural'];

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

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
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
