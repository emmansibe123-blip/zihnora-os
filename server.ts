import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { Readable } from 'stream';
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

  function isPrivateOrBlockedIp(ip: string): boolean {
    if (!net.isIP(ip)) return true;
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd')
    ) {
      return true;
    }
    const ipv4Match = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;
    const parts = ipv4Match.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return net.isIPv6(normalized) ? false : true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  async function validateExternalPdfTarget(rawUrl: string): Promise<URL> {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Only HTTP/HTTPS PDF URLs are allowed.');
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Blocked local hostname.');
    }
    if (net.isIP(host)) {
      if (isPrivateOrBlockedIp(host)) throw new Error('Blocked private IP.');
    } else {
      const resolved = await dns.lookup(host, { all: true });
      if (!resolved.length || resolved.some((r) => isPrivateOrBlockedIp(r.address))) {
        throw new Error('Blocked private DNS target.');
      }
    }
    return parsed;
  }

  app.get('/api/proxy/pdf', async (req: Request, res: Response) => {
    const rawParam = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawParam || rawParam.length > 2000) {
      res.status(400).json({ error: 'INVALID_URL' });
      return;
    }

    let targetUrlStr = rawParam;
    const driveMatch = rawParam.match(
      /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([^/?&#]+)/i
    );
    if (driveMatch?.[1]) {
      targetUrlStr = `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
    }

    try {
      let currentUrl = await validateExternalPdfTarget(targetUrlStr);
      let upstream: globalThis.Response | null = null;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 35_000);

      try {
        for (let hop = 0; hop < 5; hop += 1) {
          const resp = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Accept: 'application/pdf,application/octet-stream,*/*;q=0.8',
            },
          });

          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get('location');
            if (!loc) {
              upstream = resp;
              break;
            }
            const nextUrl = new URL(loc, currentUrl);
            currentUrl = await validateExternalPdfTarget(nextUrl.toString());
            continue;
          }

          upstream = resp;
          break;
        }
      } finally {
        clearTimeout(timeoutId);
      }

      if (!upstream || !upstream.ok || !upstream.body) {
        res.status(422).json({ error: 'UPSTREAM_UNAVAILABLE', status: upstream?.status || 502 });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const contentLen = Number(upstream.headers.get('content-length') || '0');
      if (contentLen > 60 * 1024 * 1024) {
        res.status(413).json({ error: 'PDF_TOO_LARGE' });
        return;
      }

      if (contentType.includes('text/html')) {
        res.status(422).json({ error: 'HTML_RESPONSE_NOT_PDF' });
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="document.pdf"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (contentLen > 0) {
        res.setHeader('Content-Length', String(contentLen));
      }

      const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        res.status(422).json({
          error: 'PROXY_FETCH_FAILED',
          message: err instanceof Error ? err.message : 'Unable to fetch PDF.',
        });
      }
    }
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
