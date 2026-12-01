import type { IncomingMessage, ServerResponse } from 'http';
import {
  type ChatRequestBody,
  CORS_HEADERS,
  processChatPayload,
  streamChatPayload,
} from '../../netlify/shared/gemini.js';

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
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, statusCode);
    jsonFn.call(res, data);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: VercelReq): Promise<ChatRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as ChatRequestBody;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as ChatRequestBody;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as ChatRequestBody) : {};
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

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    if (body.stream) {
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        res.setHeader(k, v);
      }
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.statusCode = 200;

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
    sendJson(res, result.status, result.data);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }
}
