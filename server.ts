import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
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
    const driveFileId = driveMatch?.[1] || '';
    if (driveFileId) {
      targetUrlStr = `https://drive.usercontent.google.com/download?id=${driveFileId}&export=download&confirm=t`;
    }

    try {
      let currentUrl = await validateExternalPdfTarget(targetUrlStr);
      let upstream: globalThis.Response | null = null;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60_000);

      try {
        for (let hop = 0; hop < 6; hop += 1) {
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

          const ctHop = (resp.headers.get('content-type') || '').toLowerCase();
          if (driveFileId && ctHop.includes('text/html') && hop < 4) {
            const htmlText = await resp.text().catch(() => '');
            const confirmMatch = htmlText.match(/name="confirm"\s+value="([^"]+)"/i);
            const uuidMatch = htmlText.match(/name="uuid"\s+value="([^"]+)"/i);
            if (confirmMatch?.[1] || uuidMatch?.[1]) {
              const confirmVal = encodeURIComponent(confirmMatch?.[1] || 't');
              const uuidPart = uuidMatch?.[1] ? `&uuid=${encodeURIComponent(uuidMatch[1])}` : '';
              currentUrl = await validateExternalPdfTarget(
                `https://drive.usercontent.google.com/download?id=${driveFileId}&export=download&confirm=${confirmVal}${uuidPart}`
              );
              continue;
            }
            res.status(422).json({ error: 'HTML_RESPONSE_NOT_PDF' });
            return;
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
      if (contentLen > 150 * 1024 * 1024) {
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

  // ============================================================
  // REAL-TIME LIVE STREAM SIGNALING & PRESENCE RELAY (Zero Firestore Quota)
  // ============================================================
  interface LivePeerRecord {
    uid: string;
    displayName: string;
    avatarUrl: string;
    onStage: boolean;
    mode: 'camera' | 'audio' | 'screen';
    micEnabled: boolean;
    camEnabled: boolean;
    sessionEpoch: number;
    joinedAt: number;
    lastSeenAt: number;
    res: Response | null;
    graceTimer: ReturnType<typeof setTimeout> | null;
  }

  interface BufferedLiveSignal {
    event: Record<string, unknown>;
    expiresAt: number;
  }

  interface LiveRoomRelay {
    peers: Map<string, LivePeerRecord>;
    pendingSignals: Map<string, BufferedLiveSignal[]>;
    ended: boolean;
    endedAt: number;
    endedPostId?: string;
    guestsMutedByHost: boolean;
    hostUid?: string;
    updatedAt: number;
  }

  const MAX_LIVE_ROOMS = 80;
  const MAX_PEERS_PER_ROOM = 100;
  const LIVE_STALE_PEER_MS = 90_000;
  const LIVE_STAGE_DISCONNECT_GRACE_MS = 18_000;
  const LIVE_VIEWER_DISCONNECT_GRACE_MS = 8_000;
  const LIVE_ID_REGEX = /^[a-zA-Z0-9_-]{3,120}$/;
  const liveRooms = new Map<string, LiveRoomRelay>();

  function sanitizeAvatarUrl(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim().slice(0, 1200);
    if (!trimmed) return '';
    if (trimmed.startsWith('/')) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
    } catch {
      return '';
    }
    return '';
  }

  function clearPeerGraceTimer(peer: LivePeerRecord | undefined) {
    if (peer?.graceTimer) {
      clearTimeout(peer.graceTimer);
      peer.graceTimer = null;
    }
  }

  function getOrCreateLiveRoom(liveId: string): LiveRoomRelay {
    let room = liveRooms.get(liveId);
    if (!room) {
      if (liveRooms.size >= MAX_LIVE_ROOMS) {
        const now = Date.now();
        for (const [id, r] of liveRooms) {
          if (r.peers.size === 0 || now - r.updatedAt > 15 * 60_000) {
            for (const p of r.peers.values()) clearPeerGraceTimer(p);
            liveRooms.delete(id);
          }
        }
      }
      room = {
        peers: new Map(),
        pendingSignals: new Map(),
        ended: false,
        endedAt: 0,
        guestsMutedByHost: false,
        updatedAt: Date.now(),
      };
      liveRooms.set(liveId, room);
    }
    return room;
  }

  function bufferPendingSignal(room: LiveRoomRelay, toUid: string, event: Record<string, unknown>) {
    const now = Date.now();
    const list = (room.pendingSignals.get(toUid) || []).filter((item) => item.expiresAt > now);
    list.push({ event, expiresAt: now + 20_000 });
    if (list.length > 60) {
      list.splice(0, list.length - 60);
    }
    room.pendingSignals.set(toUid, list);
  }

  function flushPendingSignals(room: LiveRoomRelay, uid: string, res: Response) {
    const list = room.pendingSignals.get(uid);
    if (!list || list.length === 0) return;
    room.pendingSignals.delete(uid);
    const now = Date.now();
    for (const item of list) {
      if (item.expiresAt > now) {
        writeSseEvent(res, 'signal', item.event);
      }
    }
  }

  function pruneStalePeers(room: LiveRoomRelay) {
    const now = Date.now();
    for (const [uid, peer] of room.peers) {
      if (!peer.res && now - peer.lastSeenAt > LIVE_STALE_PEER_MS) {
        clearPeerGraceTimer(peer);
        room.peers.delete(uid);
      }
    }
  }

  function buildRoomSnapshot(room: LiveRoomRelay) {
    pruneStalePeers(room);
    const viewers = [] as Array<{ uid: string; displayName: string; avatarUrl: string; lastHeartbeatAt: number }>;
    const participants = [] as Array<{
      uid: string;
      displayName: string;
      avatarUrl: string;
      mode: 'camera' | 'audio' | 'screen';
      micEnabled: boolean;
      camEnabled: boolean;
      sessionEpoch: number;
      joinedAt: number;
      lastHeartbeatAt: number;
    }>;

    for (const p of room.peers.values()) {
      viewers.push({
        uid: p.uid,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        lastHeartbeatAt: p.lastSeenAt,
      });
      if (p.onStage) {
        participants.push({
          uid: p.uid,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
          mode: p.mode,
          micEnabled: p.micEnabled,
          camEnabled: p.camEnabled,
          sessionEpoch: p.sessionEpoch,
          joinedAt: p.joinedAt,
          lastHeartbeatAt: p.lastSeenAt,
        });
      }
    }
    participants.sort((a, b) => a.joinedAt - b.joinedAt);
    return {
      viewers,
      participants,
      ended: room.ended,
      endedPostId: room.endedPostId || null,
      guestsMutedByHost: room.guestsMutedByHost,
      ts: Date.now(),
    };
  }

  function writeSseEvent(res: Response, event: string, data: unknown) {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // Closed stream ignored
    }
  }

  function broadcastRoomState(liveId: string, room: LiveRoomRelay) {
    const snap = buildRoomSnapshot(room);
    for (const peer of room.peers.values()) {
      if (peer.res) {
        writeSseEvent(peer.res, 'room_state', { liveId, ...snap });
      }
    }
  }

  let cachedDynamicIce: { expiresAt: number; servers: Array<{ urls: string | string[]; username?: string; credential?: string }>; turnConfigured: boolean } | null = null;

  app.get('/api/live/ice-servers', async (_req: Request, res: Response) => {
    if (cachedDynamicIce && cachedDynamicIce.expiresAt > Date.now()) {
      res.json({
        iceServers: cachedDynamicIce.servers,
        turnConfigured: cachedDynamicIce.turnConfigured,
        relayAvailable: true,
      });
      return;
    }

    const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ];
    let turnConfigured = false;

    const turnUrlsRaw = (process.env.TURN_URLS || process.env.TURN_URL || '').trim();
    const turnUsername = (process.env.TURN_USERNAME || '').trim();
    const turnCredential = (process.env.TURN_CREDENTIAL || '').trim();
    if (turnUrlsRaw) {
      const urls = turnUrlsRaw
        .split(',')
        .map((u) => u.trim())
        .filter((u) => /^turns?:/i.test(u));
      if (urls.length > 0) {
        iceServers.push({
          urls: urls.length === 1 ? urls[0] : urls,
          ...(turnUsername ? { username: turnUsername } : {}),
          ...(turnCredential ? { credential: turnCredential } : {}),
        });
        turnConfigured = true;
      }
    }

    // Optional Metered TURN REST integration (no secrets hardcoded)
    const meteredDomain = (process.env.METERED_TURN_DOMAIN || '').trim();
    const meteredKey = (process.env.METERED_TURN_API_KEY || '').trim();
    if (!turnConfigured && meteredDomain && meteredKey) {
      try {
        const resp = await fetch(
          `https://${encodeURIComponent(meteredDomain)}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredKey)}`
        );
        if (resp.ok) {
          const list = (await resp.json()) as Array<{ urls: string | string[]; username?: string; credential?: string }>;
          if (Array.isArray(list)) {
            for (const entry of list) {
              if (entry && entry.urls) {
                iceServers.push(entry);
                turnConfigured = true;
              }
            }
          }
        }
      } catch {
        // Ignore transient Metered fetch failure
      }
    }

    // Optional Cloudflare Calls TURN credential minting (no secrets hardcoded)
    const cfKeyId = (process.env.CLOUDFLARE_TURN_KEY_ID || '').trim();
    const cfToken = (process.env.CLOUDFLARE_TURN_API_TOKEN || '').trim();
    if (!turnConfigured && cfKeyId && cfToken) {
      try {
        const resp = await fetch(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(cfKeyId)}/credentials/generate-ice-servers`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cfToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ttl: 3600 }),
          }
        );
        if (resp.ok) {
          const body = (await resp.json()) as {
            iceServers?: Array<{ urls: string | string[]; username?: string; credential?: string }>;
          };
          if (Array.isArray(body.iceServers)) {
            for (const entry of body.iceServers) {
              if (entry && entry.urls) {
                iceServers.push(entry);
                turnConfigured = true;
              }
            }
          }
        }
      } catch {
        // Ignore transient Cloudflare TURN failure
      }
    }

    cachedDynamicIce = {
      expiresAt: Date.now() + 15 * 60_000,
      servers: iceServers,
      turnConfigured,
    };
    res.json({ iceServers, turnConfigured, relayAvailable: true });
  });

  app.get('/api/live/events', (req: Request, res: Response) => {
    const liveId = typeof req.query.liveId === 'string' ? req.query.liveId.trim() : '';
    const uid = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
    const nameRaw = typeof req.query.name === 'string' ? req.query.name.trim() : 'Scholar';
    const avatarSafe = sanitizeAvatarUrl(req.query.avatar);

    if (!LIVE_ID_REGEX.test(liveId) || !LIVE_ID_REGEX.test(uid)) {
      res.status(400).json({ error: 'INVALID_LIVE_OR_UID' });
      return;
    }

    const room = getOrCreateLiveRoom(liveId);
    pruneStalePeers(room);
    if (!room.peers.has(uid) && room.peers.size >= MAX_PEERS_PER_ROOM) {
      res.status(429).json({ error: 'ROOM_FULL' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    try {
      res.write(': connected\n\n');
    } catch {
      return;
    }

    const now = Date.now();
    const existing = room.peers.get(uid);
    clearPeerGraceTimer(existing);
    if (existing?.res && existing.res !== res) {
      try {
        existing.res.end();
      } catch {
        // ignore old SSE end error
      }
    }

    const peer: LivePeerRecord = {
      uid,
      displayName: (nameRaw || existing?.displayName || 'Scholar').slice(0, 80),
      avatarUrl: avatarSafe || existing?.avatarUrl || '',
      onStage: existing?.onStage || false,
      mode: existing?.mode || 'camera',
      micEnabled: existing ? existing.micEnabled : true,
      camEnabled: existing ? existing.camEnabled : true,
      sessionEpoch: existing?.sessionEpoch || 1,
      joinedAt: existing?.joinedAt || now,
      lastSeenAt: now,
      res,
      graceTimer: null,
    };
    room.peers.set(uid, peer);
    room.updatedAt = now;

    // Broadcast updated snapshot immediately to everyone including newly connected peer
    broadcastRoomState(liveId, room);
    // Flush any WebRTC offer/answer/candidate signals buffered while this peer was connecting
    flushPendingSignals(room, uid, res);

    const keepAlive = setInterval(() => {
      const current = room.peers.get(uid);
      if (!current || current.res !== res) {
        clearInterval(keepAlive);
        return;
      }
      current.lastSeenAt = Date.now();
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
      }
    }, 15_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const current = room.peers.get(uid);
      if (current && current.res === res) {
        current.res = null;
        current.lastSeenAt = Date.now();
        clearPeerGraceTimer(current);
        const graceMs = current.onStage
          ? LIVE_STAGE_DISCONNECT_GRACE_MS
          : LIVE_VIEWER_DISCONNECT_GRACE_MS;
        current.graceTimer = setTimeout(() => {
          const latest = room.peers.get(uid);
          if (latest && latest === current && !latest.res) {
            room.peers.delete(uid);
            room.updatedAt = Date.now();
            broadcastRoomState(liveId, room);
            if (room.peers.size === 0 && room.ended) {
              liveRooms.delete(liveId);
            }
          }
        }, graceMs);
      }
    });
  });

  app.post('/api/live/presence', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
    if (!LIVE_ID_REGEX.test(liveId) || !LIVE_ID_REGEX.test(uid)) {
      res.status(400).json({ error: 'INVALID_LIVE_OR_UID' });
      return;
    }

    const room = getOrCreateLiveRoom(liveId);
    const now = Date.now();
    const existing = room.peers.get(uid);
    const modeRaw = body.mode;
    const mode: 'camera' | 'audio' | 'screen' =
      modeRaw === 'audio' || modeRaw === 'screen' ? modeRaw : 'camera';

    const onStage = typeof body.onStage === 'boolean' ? body.onStage : existing?.onStage || false;
    const nextPeer: LivePeerRecord = {
      uid,
      displayName: (typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim()
        : existing?.displayName || 'Scholar'
      ).slice(0, 80),
      avatarUrl: sanitizeAvatarUrl(body.avatarUrl) || existing?.avatarUrl || '',
      onStage,
      mode,
      micEnabled: typeof body.micEnabled === 'boolean' ? body.micEnabled : existing?.micEnabled ?? true,
      camEnabled: typeof body.camEnabled === 'boolean' ? body.camEnabled : existing?.camEnabled ?? true,
      sessionEpoch:
        typeof body.sessionEpoch === 'number' && Number.isFinite(body.sessionEpoch)
          ? Math.max(1, Math.round(body.sessionEpoch))
          : existing?.sessionEpoch || now,
      joinedAt:
        typeof body.joinedAt === 'number' && Number.isFinite(body.joinedAt) && body.joinedAt > 0
          ? Math.round(body.joinedAt)
          : existing?.joinedAt || now,
      lastSeenAt: now,
      res: existing?.res || null,
      graceTimer: existing?.graceTimer || null,
    };
    room.peers.set(uid, nextPeer);
    room.updatedAt = now;
    broadcastRoomState(liveId, room);
    res.json({ ok: true, ...buildRoomSnapshot(room) });
  });

  app.post('/api/live/signal', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    const fromUid = typeof body.fromUid === 'string' ? body.fromUid.trim() : '';
    const toUid = typeof body.toUid === 'string' ? body.toUid.trim() : '';
    const kind = body.kind;
    const payload = typeof body.payload === 'string' ? body.payload : '';
    const sessionEpoch =
      typeof body.sessionEpoch === 'number' && Number.isFinite(body.sessionEpoch)
        ? Math.max(1, Math.round(body.sessionEpoch))
        : Date.now();

    if (
      !LIVE_ID_REGEX.test(liveId) ||
      !LIVE_ID_REGEX.test(fromUid) ||
      (toUid && !LIVE_ID_REGEX.test(toUid)) ||
      (kind !== 'offer' &&
        kind !== 'answer' &&
        kind !== 'candidate' &&
        kind !== 'kick' &&
        kind !== 'mute_control') ||
      payload.length > 36_000
    ) {
      res.status(400).json({ error: 'INVALID_SIGNAL' });
      return;
    }

    const room = liveRooms.get(liveId);
    if (!room) {
      res.json({ ok: false, delivered: 0 });
      return;
    }

    const sigEvent = {
      id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      liveId,
      fromUid,
      toUid: toUid || '*',
      sessionEpoch,
      kind,
      payload,
      createdAt: Date.now(),
    };

    let delivered = 0;
    if (kind === 'kick' && toUid) {
      const target = room.peers.get(toUid);
      if (target) {
        target.onStage = false;
        if (target.res) {
          writeSseEvent(target.res, 'signal', sigEvent);
          delivered += 1;
        }
      }
      broadcastRoomState(liveId, room);
      res.json({ ok: true, delivered });
      return;
    }

    if (kind === 'mute_control') {
      let muted = true;
      let hostUid = fromUid;
      try {
        const parsed = JSON.parse(payload) as { muted?: boolean; hostUid?: string };
        muted = parsed.muted !== false;
        if (typeof parsed.hostUid === 'string' && LIVE_ID_REGEX.test(parsed.hostUid)) {
          hostUid = parsed.hostUid;
        }
      } catch {
        // default muted = true
      }
      room.hostUid = hostUid;

      if (toUid) {
        const target = room.peers.get(toUid);
        if (target) {
          if (muted) target.micEnabled = false;
          if (target.res) {
            writeSseEvent(target.res, 'signal', sigEvent);
            delivered += 1;
          }
        }
      } else {
        room.guestsMutedByHost = muted;
        for (const peer of room.peers.values()) {
          if (peer.uid === fromUid || peer.uid === hostUid) continue;
          if (muted) peer.micEnabled = false;
          if (peer.res) {
            writeSseEvent(peer.res, 'signal', sigEvent);
            delivered += 1;
          }
        }
      }
      room.updatedAt = Date.now();
      broadcastRoomState(liveId, room);
      res.json({ ok: true, delivered, guestsMutedByHost: room.guestsMutedByHost });
      return;
    }

    if (toUid) {
      const target = room.peers.get(toUid);
      if (target?.res) {
        writeSseEvent(target.res, 'signal', sigEvent);
        delivered = 1;
      } else {
        // Buffer targeted signal briefly so mobile SSE reconnects never lose offers/answers/candidates
        bufferPendingSignal(room, toUid, sigEvent);
        delivered = 0;
      }
    } else {
      for (const peer of room.peers.values()) {
        if (peer.uid !== fromUid && peer.res) {
          writeSseEvent(peer.res, 'signal', sigEvent);
          delivered += 1;
        }
      }
    }
    res.json({ ok: true, delivered, buffered: Boolean(toUid && delivered === 0) });
  });

  app.post('/api/live/leave', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
    const stageOnly = Boolean(body.stageOnly);

    if (!LIVE_ID_REGEX.test(liveId) || !LIVE_ID_REGEX.test(uid)) {
      res.status(400).json({ error: 'INVALID_LIVE_OR_UID' });
      return;
    }

    const room = liveRooms.get(liveId);
    if (room) {
      const peer = room.peers.get(uid);
      if (peer) {
        if (stageOnly) {
          peer.onStage = false;
        } else {
          clearPeerGraceTimer(peer);
          room.peers.delete(uid);
        }
        room.updatedAt = Date.now();
        broadcastRoomState(liveId, room);
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/live/end', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    const endedPostId = typeof body.endedPostId === 'string' ? body.endedPostId.trim().slice(0, 120) : '';
    if (!LIVE_ID_REGEX.test(liveId)) {
      res.status(400).json({ error: 'INVALID_LIVE_ID' });
      return;
    }
    const room = getOrCreateLiveRoom(liveId);
    room.ended = true;
    room.endedAt = Date.now();
    if (endedPostId) room.endedPostId = endedPostId;
    for (const peer of room.peers.values()) {
      peer.onStage = false;
      if (peer.res) {
        writeSseEvent(peer.res, 'live_ended', { liveId, endedPostId: room.endedPostId || null });
      }
    }
    broadcastRoomState(liveId, room);
    res.json({ ok: true });
  });

  // ============================================================
  // REAL-TIME 1-ON-1 AUDIO/VIDEO CALL RING RELAY (Zero Firestore Quota)
  // ============================================================
  interface CallUserStream {
    uid: string;
    res: Response;
    connectedAt: number;
  }
  interface PendingCallEvent {
    event: 'call_invite' | 'call_response' | 'call_hangup';
    roomId: string;
    data: unknown;
    expiresAt: number;
  }
  const callStreams = new Map<string, CallUserStream>();
  const pendingCallEvents = new Map<string, PendingCallEvent[]>();

  function queueCallEvent(
    toUid: string,
    event: PendingCallEvent['event'],
    roomId: string,
    data: unknown,
    ttlMs: number
  ) {
    const now = Date.now();
    const list = (pendingCallEvents.get(toUid) || []).filter((item) => item.expiresAt > now);
    list.push({ event, roomId, data, expiresAt: now + ttlMs });
    if (list.length > 12) list.splice(0, list.length - 12);
    pendingCallEvents.set(toUid, list);
  }

  function deliverOrQueueCallEvent(
    toUid: string,
    event: PendingCallEvent['event'],
    roomId: string,
    data: unknown,
    ttlMs: number
  ): { delivered: boolean; queued: boolean } {
    const target = callStreams.get(toUid);
    if (target) {
      writeSseEvent(target.res, event, data);
      return { delivered: true, queued: false };
    }
    queueCallEvent(toUid, event, roomId, data, ttlMs);
    return { delivered: false, queued: true };
  }

  app.get('/api/call/events', (req: Request, res: Response) => {
    const uid = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
    if (!LIVE_ID_REGEX.test(uid)) {
      res.status(400).json({ error: 'INVALID_UID' });
      return;
    }

    const prev = callStreams.get(uid);
    if (prev && prev.res !== res) {
      try {
        prev.res.end();
      } catch {
        // ignore previous stream close errors
      }
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    try {
      res.write(': call-connected\n\n');
    } catch {
      return;
    }

    const entry: CallUserStream = { uid, res, connectedAt: Date.now() };
    callStreams.set(uid, entry);

    // Flush any pending invites/responses/hangups queued during brief mobile SSE reconnects
    const queued = pendingCallEvents.get(uid);
    if (queued && queued.length > 0) {
      pendingCallEvents.delete(uid);
      const now = Date.now();
      for (const item of queued) {
        if (item.expiresAt > now) {
          writeSseEvent(res, item.event, item.data);
        }
      }
    }

    const ping = setInterval(() => {
      if (callStreams.get(uid)?.res !== res) {
        clearInterval(ping);
        return;
      }
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(ping);
      }
    }, 15_000);

    req.on('close', () => {
      clearInterval(ping);
      if (callStreams.get(uid)?.res === res) {
        callStreams.delete(uid);
      }
    });
  });

  app.post('/api/call/invite', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const fromUid = typeof body.fromUid === 'string' ? body.fromUid.trim() : '';
    const toUid = typeof body.toUid === 'string' ? body.toUid.trim() : '';
    const mode = body.mode === 'audio' ? 'audio' : 'video';
    const fromName = (typeof body.fromName === 'string' && body.fromName.trim()
      ? body.fromName.trim()
      : 'ZIHNORA Scholar'
    ).slice(0, 80);
    const fromAvatar = sanitizeAvatarUrl(body.fromAvatar);

    if (
      !LIVE_ID_REGEX.test(roomId) ||
      !LIVE_ID_REGEX.test(fromUid) ||
      !LIVE_ID_REGEX.test(toUid) ||
      fromUid === toUid
    ) {
      res.status(400).json({ error: 'INVALID_CALL_INVITE' });
      return;
    }

    const payload = {
      roomId,
      fromUid,
      fromName,
      fromAvatar,
      toUid,
      mode,
      ts: Date.now(),
    };
    const result = deliverOrQueueCallEvent(toUid, 'call_invite', roomId, payload, 40_000);
    res.json({ ok: true, reachable: result.delivered, queued: result.queued });
  });

  app.post('/api/call/respond', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const fromUid = typeof body.fromUid === 'string' ? body.fromUid.trim() : '';
    const toUid = typeof body.toUid === 'string' ? body.toUid.trim() : '';
    const status =
      body.status === 'accepted' || body.status === 'declined' || body.status === 'busy'
        ? body.status
        : 'declined';

    if (!LIVE_ID_REGEX.test(roomId) || !LIVE_ID_REGEX.test(fromUid) || !LIVE_ID_REGEX.test(toUid)) {
      res.status(400).json({ error: 'INVALID_CALL_RESPONSE' });
      return;
    }

    const payload = {
      roomId,
      fromUid,
      toUid,
      status,
      ts: Date.now(),
    };
    const result = deliverOrQueueCallEvent(toUid, 'call_response', roomId, payload, 20_000);
    res.json({ ok: true, delivered: result.delivered, queued: result.queued });
  });

  app.post('/api/call/hangup', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const fromUid = typeof body.fromUid === 'string' ? body.fromUid.trim() : '';
    const toUid = typeof body.toUid === 'string' ? body.toUid.trim() : '';

    if (!LIVE_ID_REGEX.test(roomId) || !LIVE_ID_REGEX.test(fromUid) || !LIVE_ID_REGEX.test(toUid)) {
      res.status(400).json({ error: 'INVALID_CALL_HANGUP' });
      return;
    }

    // Cancel any queued unreceived call_invite for this room so callee doesn't get a stale ring
    const queuedForTarget = pendingCallEvents.get(toUid);
    if (queuedForTarget) {
      const remaining = queuedForTarget.filter(
        (item) => !(item.event === 'call_invite' && item.roomId === roomId)
      );
      if (remaining.length > 0) {
        pendingCallEvents.set(toUid, remaining);
      } else {
        pendingCallEvents.delete(toUid);
      }
    }

    const payload = {
      roomId,
      fromUid,
      toUid,
      ts: Date.now(),
    };
    const result = deliverOrQueueCallEvent(toUid, 'call_hangup', roomId, payload, 15_000);
    res.json({ ok: true, delivered: result.delivered, queued: result.queued });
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

  // ============================================================
  // BUILT-IN CROSS-NETWORK WEBSOCKET MEDIA RELAY (/ws/media-relay)
  // Fallback when direct P2P WebRTC is blocked by symmetric NAT / mobile CGNAT
  // ============================================================
  const httpServer = http.createServer(app);
  const wssRelay = new WebSocketServer({ noServer: true, maxPayload: 768_000 });
  const relayRooms = new Map<string, Map<string, WebSocket & { isAlive?: boolean }>>();

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost';
      const url = new URL(req.url || '/', `http://${host}`);
      if (url.pathname !== '/ws/media-relay') {
        return; // Allow Vite HMR or unrelated upgrades to pass through
      }
      const room = (url.searchParams.get('room') || '').trim();
      const uid = (url.searchParams.get('uid') || '').trim();
      if (!LIVE_ID_REGEX.test(room) || !LIVE_ID_REGEX.test(uid)) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }
      wssRelay.handleUpgrade(req, socket, head, (ws) => {
        wssRelay.emit('connection', ws, room, uid);
      });
    } catch {
      socket.destroy();
    }
  });

  wssRelay.on('connection', (ws: WebSocket & { isAlive?: boolean }, room: string, uid: string) => {
    let peers = relayRooms.get(room);
    if (!peers) {
      peers = new Map();
      relayRooms.set(room, peers);
    }
    if (!peers.has(uid) && peers.size >= MAX_PEERS_PER_ROOM) {
      ws.close(1008, 'ROOM_FULL');
      return;
    }
    const prev = peers.get(uid);
    if (prev && prev !== ws) {
      try {
        prev.close();
      } catch {
        // ignore previous socket close
      }
    }
    ws.isAlive = true;
    peers.set(uid, ws);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data, isBinary) => {
      if (!isBinary) return;
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
      if (buf.length < 4 || buf.length > 512_000) return;
      const currentRoom = relayRooms.get(room);
      if (!currentRoom) return;
      for (const [peerUid, peerWs] of currentRoom) {
        if (peerUid !== uid && peerWs.readyState === WebSocket.OPEN) {
          try {
            peerWs.send(buf, { binary: true });
          } catch {
            // ignore transient send errors
          }
        }
      }
    });

    ws.on('close', () => {
      const currentRoom = relayRooms.get(room);
      if (currentRoom?.get(uid) === ws) {
        currentRoom.delete(uid);
        if (currentRoom.size === 0) {
          relayRooms.delete(room);
        }
      }
    });
  });

  const relayPingTimer = setInterval(() => {
    for (const [roomId, peers] of relayRooms) {
      for (const [uid, ws] of peers) {
        if (ws.isAlive === false) {
          peers.delete(uid);
          try {
            ws.terminate();
          } catch {
            // ignore
          }
          continue;
        }
        ws.isAlive = false;
        try {
          ws.ping();
        } catch {
          peers.delete(uid);
        }
      }
      if (peers.size === 0) {
        relayRooms.delete(roomId);
      }
    }
  }, 25_000);
  relayPingTimer.unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZIHNORA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
