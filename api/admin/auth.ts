import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { CORS_HEADERS } from '../../netlify/shared/gemini.js';

type VercelReq = IncomingMessage & { method?: string; body?: unknown };
type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (data: unknown) => void;
};

function sendJson(res: VercelRes, statusCode: number, data: unknown) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    res.setHeader(k, v);
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode);
    res.json(data);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

async function readBody(req: VercelReq): Promise<{ passcode?: string }> {
  if (req.body && typeof req.body === 'object') return req.body as { passcode?: string };
  if (typeof req.body === 'string' && req.body.trim()) return JSON.parse(req.body);
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function safeComparePasscode(provided: string, expected: string): boolean {
  const h1 = crypto.createHash('sha256').update(provided).digest();
  const h2 = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'OPTIONS') {
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      res.setHeader(k, v);
    }
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    const configured = Boolean(process.env.CREATOR_ADMIN_PASSCODE?.trim());
    sendJson(res, 200, { serverConfigured: configured });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readBody(req);
    const provided = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const expected = process.env.CREATOR_ADMIN_PASSCODE?.trim() ?? '';

    if (!expected) {
      sendJson(res, 200, {
        ok: false,
        serverConfigured: false,
        message: 'CREATOR_ADMIN_PASSCODE is not configured on server.',
      });
      return;
    }

    if (!provided || !safeComparePasscode(provided, expected)) {
      sendJson(res, 401, { ok: false, serverConfigured: true, error: 'Invalid Creator passcode.' });
      return;
    }

    sendJson(res, 200, { ok: true, serverConfigured: true, role: 'admin' });
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid request body.' });
  }
}
