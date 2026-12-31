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
import { AccessToken, RoomServiceClient, TrackType } from 'livekit-server-sdk';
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

let FIREBASE_PROJECT_ID = 'bionic-daylight-ndrm3';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (rawCfg.projectId) FIREBASE_PROJECT_ID = rawCfg.projectId;
  }
} catch {
  // fallback to default project id
}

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
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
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
  // REAL-TIME LIVE STREAM, SFU TOKENS, WAITING ROOM & SIGNAL RELAY
  // ============================================================
  type LiveRoomType = 'coaching' | 'group' | 'solo_qa';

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

  interface LiveWaitingRequest {
    uid: string;
    displayName: string;
    avatarUrl: string;
    kind: 'join' | 'speaker_request';
    note: string;
    requestedAt: number;
  }

  interface BufferedLiveSignal {
    event: Record<string, unknown>;
    expiresAt: number;
  }

  interface LiveRoomRelay {
    peers: Map<string, LivePeerRecord>;
    pendingSignals: Map<string, BufferedLiveSignal[]>;
    waitingRoom: Map<string, LiveWaitingRequest>;
    approvedUids: Set<string>;
    rejectedUids: Set<string>;
    forcedMutedUids: Set<string>;
    forcedCamOffUids: Set<string>;
    roomType: LiveRoomType;
    visibility: 'public' | 'private';
    approvalRequired: boolean;
    inviteCodeHash: string | null;
    coachInfo: string;
    maxParticipants: number;
    spotlightUid: string | null;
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
  const liveRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const FALLBACK_TICKET_SECRET =
    (process.env.LIVE_ROOM_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

  function hashInviteCode(code: string): string {
    return crypto.createHash('sha256').update(code.trim()).digest('hex');
  }

  function verifyInviteCodeHash(provided: string, expectedHash: string | null): boolean {
    if (!expectedHash) return true;
    const providedHash = hashInviteCode(provided);
    return crypto.timingSafeEqual(Buffer.from(providedHash, 'hex'), Buffer.from(expectedHash, 'hex'));
  }

  function checkLiveRateLimit(key: string, maxPerMin: number): boolean {
    const now = Date.now();
    if (liveRateBuckets.size > 1500) {
      for (const [k, v] of liveRateBuckets) {
        if (v.resetAt <= now) liveRateBuckets.delete(k);
      }
    }
    const existing = liveRateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      liveRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (existing.count >= maxPerMin) return false;
    existing.count += 1;
    return true;
  }

  let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

  async function getFirebasePublicCerts(): Promise<Record<string, string>> {
    const now = Date.now();
    if (cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > now) {
      return cachedFirebaseCerts.certs;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (!resp.ok) {
      throw new Error('Failed to load Firebase public certificates');
    }
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const match = cc.match(/max-age=(\d+)/i);
    const maxAgeMs = match ? Math.max(60, Number(match[1])) * 1000 : 3600_000;
    cachedFirebaseCerts = { certs, expiresAt: now + maxAgeMs };
    return certs;
  }

  async function verifyFirebaseBearerToken(
    req: Request
  ): Promise<{ uid: string; email?: string; name?: string } | null> {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    try {
      const [hdrB64, payloadB64, sigB64] = parts;
      const header = JSON.parse(Buffer.from(hdrB64, 'base64url').toString('utf8')) as {
        alg?: string;
        kid?: string;
      };
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        aud?: string;
        iss?: string;
        exp?: number;
        iat?: number;
        sub?: string;
        user_id?: string;
        email?: string;
        name?: string;
      };
      if (header.alg !== 'RS256' || !header.kid) return null;
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        payload.aud !== FIREBASE_PROJECT_ID ||
        payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
        !payload.exp ||
        payload.exp <= nowSec ||
        !payload.iat ||
        payload.iat > nowSec + 300
      ) {
        return null;
      }
      const uid = (payload.sub || payload.user_id || '').trim();
      if (!LIVE_ID_REGEX.test(uid)) return null;

      let certs = await getFirebasePublicCerts();
      let cert = certs[header.kid];
      if (!cert) {
        cachedFirebaseCerts = null;
        certs = await getFirebasePublicCerts();
        cert = certs[header.kid];
      }
      if (!cert) return null;

      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${hdrB64}.${payloadB64}`);
      verifier.end();
      const valid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
      if (!valid) return null;

      return { uid, email: payload.email, name: payload.name };
    } catch {
      return null;
    }
  }

  function getLiveKitConfig() {
    const enabledFlag = (process.env.ENABLE_LIVEKIT_SFU || '').trim().toLowerCase() === 'true';
    const url = (process.env.LIVEKIT_URL || '').trim();
    const apiKey = (process.env.LIVEKIT_API_KEY || '').trim();
    const apiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();
    const hasCredentials = Boolean(url && apiKey && apiSecret);
    return {
      configured: Boolean(enabledFlag && hasCredentials),
      hasCredentials,
      url,
      apiKey,
      apiSecret,
    };
  }

  function getLiveKitRoomService(): RoomServiceClient | null {
    const cfg = getLiveKitConfig();
    if (!cfg.configured) return null;
    const httpUrl = cfg.url.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://');
    return new RoomServiceClient(httpUrl, cfg.apiKey, cfg.apiSecret);
  }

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
        waitingRoom: new Map(),
        approvedUids: new Set(),
        rejectedUids: new Set(),
        forcedMutedUids: new Set(),
        forcedCamOffUids: new Set(),
        roomType: 'group',
        visibility: 'public',
        approvalRequired: false,
        inviteCodeHash: null,
        coachInfo: '',
        maxParticipants: 20,
        spotlightUid: null,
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
    const waitingRequests = Array.from(room.waitingRoom.values()).sort(
      (a, b) => a.requestedAt - b.requestedAt
    );

    return {
      viewers,
      participants,
      waitingRequests,
      approvedUids: Array.from(room.approvedUids),
      forcedMutedUids: Array.from(room.forcedMutedUids),
      forcedCamOffUids: Array.from(room.forcedCamOffUids),
      spotlightUid: room.spotlightUid,
      roomConfig: {
        roomType: room.roomType,
        visibility: room.visibility,
        approvalRequired: room.approvalRequired,
        hasPasscode: Boolean(room.inviteCodeHash),
        coachInfo: room.coachInfo,
        maxParticipants: room.maxParticipants,
        hostUid: room.hostUid || null,
        spotlightUid: room.spotlightUid,
      },
      liveKitConfigured: getLiveKitConfig().configured,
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

  const signalRoomSockets = new Map<string, Map<string, WebSocket & { isAlive?: boolean }>>();
  const callInboxSockets = new Map<string, WebSocket & { isAlive?: boolean }>();

  function sendWsJson(ws: WebSocket | undefined, payload: unknown): boolean {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function deliverLiveSignalEvent(
    room: LiveRoomRelay,
    liveId: string,
    fromUid: string,
    toUid: string,
    sigEvent: Record<string, unknown>
  ): number {
    let delivered = 0;
    const roomSockets = signalRoomSockets.get(liveId);
    if (toUid) {
      const targetSse = room.peers.get(toUid);
      const sentWs = sendWsJson(roomSockets?.get(toUid), { type: 'signal', data: sigEvent });
      if (targetSse?.res) {
        writeSseEvent(targetSse.res, 'signal', sigEvent);
        delivered += 1;
      } else if (sentWs) {
        delivered += 1;
      }
      if (delivered === 0) {
        bufferPendingSignal(room, toUid, sigEvent);
      }
    } else {
      for (const peer of room.peers.values()) {
        if (peer.uid === fromUid) continue;
        let sent = false;
        if (peer.res) {
          writeSseEvent(peer.res, 'signal', sigEvent);
          sent = true;
        }
        if (sendWsJson(roomSockets?.get(peer.uid), { type: 'signal', data: sigEvent })) {
          sent = true;
        }
        if (sent) delivered += 1;
      }
      if (roomSockets) {
        for (const [sockUid, ws] of roomSockets) {
          if (sockUid !== fromUid && !room.peers.has(sockUid)) {
            if (sendWsJson(ws, { type: 'signal', data: sigEvent })) delivered += 1;
          }
        }
      }
    }
    return delivered;
  }

  function broadcastRoomState(liveId: string, room: LiveRoomRelay) {
    const snap = buildRoomSnapshot(room);
    const fullSnap = { liveId, ...snap };
    for (const peer of room.peers.values()) {
      if (peer.res) {
        writeSseEvent(peer.res, 'room_state', fullSnap);
      }
    }
    const roomSockets = signalRoomSockets.get(liveId);
    if (roomSockets) {
      for (const ws of roomSockets.values()) {
        sendWsJson(ws, { type: 'room_state', data: fullSnap });
      }
    }
  }

  app.get('/api/live/engine-status', (_req: Request, res: Response) => {
    const cfg = getLiveKitConfig();
    res.json({
      primaryEngine: cfg.configured ? 'livekit' : 'webrtc_relay',
      liveKitConfigured: cfg.configured,
      liveKitCredentialsPresent: cfg.hasCredentials,
      liveKitUrl: cfg.configured ? cfg.url : null,
      relayAvailable: true,
      wsSignalingAvailable: true,
    });
  });

  app.post('/api/live/room/configure', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    if (!checkLiveRateLimit(`cfg:${authUser.uid}`, 40)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    if (!LIVE_ID_REGEX.test(liveId)) {
      res.status(400).json({ error: 'INVALID_LIVE_ID' });
      return;
    }

    const room = getOrCreateLiveRoom(liveId);
    if (room.hostUid && room.hostUid !== authUser.uid) {
      res.status(403).json({ error: 'HOST_ONLY' });
      return;
    }

    room.hostUid = authUser.uid;
    room.approvedUids.add(authUser.uid);

    if (body.roomType === 'coaching' || body.roomType === 'group' || body.roomType === 'solo_qa') {
      room.roomType = body.roomType;
    }
    if (body.visibility === 'public' || body.visibility === 'private') {
      room.visibility = body.visibility;
    }
    if (typeof body.approvalRequired === 'boolean') {
      room.approvalRequired = body.approvalRequired;
    }
    if (typeof body.coachInfo === 'string') {
      room.coachInfo = body.coachInfo.trim().slice(0, 240);
    }
    if (typeof body.maxParticipants === 'number' && Number.isFinite(body.maxParticipants)) {
      const clamped = Math.min(50, Math.max(2, Math.round(body.maxParticipants)));
      room.maxParticipants = room.roomType === 'coaching' ? 2 : clamped;
    } else if (room.roomType === 'coaching') {
      room.maxParticipants = 2;
    }
    if (typeof body.inviteCode === 'string') {
      const trimmedCode = body.inviteCode.trim().slice(0, 64);
      room.inviteCodeHash = trimmedCode ? hashInviteCode(trimmedCode) : null;
    }

    room.updatedAt = Date.now();
    broadcastRoomState(liveId, room);
    res.json({ ok: true, ...buildRoomSnapshot(room) });
  });

  app.post('/api/live/join-request', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    if (!checkLiveRateLimit(`join:${authUser.uid}`, 30)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    if (!LIVE_ID_REGEX.test(liveId)) {
      res.status(400).json({ error: 'INVALID_LIVE_ID' });
      return;
    }

    const room = getOrCreateLiveRoom(liveId);
    if (room.ended) {
      res.status(410).json({ error: 'ROOM_ENDED' });
      return;
    }

    const kind: 'join' | 'speaker_request' =
      body.kind === 'speaker_request' ? 'speaker_request' : 'join';
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    const displayName =
      (typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim()
        : authUser.name || 'Scholar'
      ).slice(0, 80);
    const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';

    const isHost = Boolean(room.hostUid && room.hostUid === authUser.uid);
    if (!isHost && room.visibility === 'private' && room.inviteCodeHash) {
      if (!room.approvedUids.has(authUser.uid) && !verifyInviteCodeHash(inviteCode, room.inviteCodeHash)) {
        res.status(403).json({ error: 'INVALID_INVITE_CODE' });
        return;
      }
    }

    if (isHost || (kind === 'join' && room.approvedUids.has(authUser.uid))) {
      room.approvedUids.add(authUser.uid);
      res.json({ ok: true, status: 'approved', ...buildRoomSnapshot(room) });
      return;
    }

    if (room.rejectedUids.has(authUser.uid)) {
      res.status(403).json({ ok: false, status: 'rejected', error: 'REQUEST_DECLINED' });
      return;
    }

    const needsHostApproval =
      kind === 'speaker_request' || room.approvalRequired || (room.roomType === 'coaching' && !inviteCode);

    if (!needsHostApproval) {
      if (room.approvedUids.size >= room.maxParticipants) {
        res.status(429).json({ ok: false, status: 'full', error: 'ROOM_CAPACITY_REACHED' });
        return;
      }
      room.approvedUids.add(authUser.uid);
      room.updatedAt = Date.now();
      broadcastRoomState(liveId, room);
      res.json({ ok: true, status: 'approved', ...buildRoomSnapshot(room) });
      return;
    }

    room.waitingRoom.set(authUser.uid, {
      uid: authUser.uid,
      displayName,
      avatarUrl,
      kind,
      note,
      requestedAt: Date.now(),
    });
    room.updatedAt = Date.now();

    if (room.hostUid) {
      const hostPeer = room.peers.get(room.hostUid);
      const sigEvent = {
        id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        liveId,
        fromUid: authUser.uid,
        toUid: room.hostUid,
        sessionEpoch: Date.now(),
        kind: 'join_request',
        payload: JSON.stringify({ uid: authUser.uid, displayName, avatarUrl, kind, note }),
        createdAt: Date.now(),
      };
      if (hostPeer?.res) {
        writeSseEvent(hostPeer.res, 'signal', sigEvent);
      } else {
        bufferPendingSignal(room, room.hostUid, sigEvent);
      }
    }

    broadcastRoomState(liveId, room);
    res.json({ ok: true, status: 'waiting', ...buildRoomSnapshot(room) });
  });

  app.post('/api/live/moderate', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    if (!checkLiveRateLimit(`mod:${authUser.uid}`, 60)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';

    if (!LIVE_ID_REGEX.test(liveId)) {
      res.status(400).json({ error: 'INVALID_LIVE_ID' });
      return;
    }
    const room = getOrCreateLiveRoom(liveId);
    if (room.hostUid && room.hostUid !== authUser.uid) {
      res.status(403).json({ error: 'HOST_ONLY' });
      return;
    }
    room.hostUid = authUser.uid;
    room.approvedUids.add(authUser.uid);

    const lkService = getLiveKitRoomService();
    const emitTo = (uid: string, kind: string, payloadObj: Record<string, unknown>) => {
      const sig = {
        id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        liveId,
        fromUid: authUser.uid,
        toUid: uid,
        sessionEpoch: Date.now(),
        kind,
        payload: JSON.stringify(payloadObj),
        createdAt: Date.now(),
      };
      deliverLiveSignalEvent(room, liveId, authUser.uid, uid, sig);
    };

    if (action === 'approve' && LIVE_ID_REGEX.test(targetUid)) {
      room.waitingRoom.delete(targetUid);
      room.rejectedUids.delete(targetUid);
      room.approvedUids.add(targetUid);
      emitTo(targetUid, 'join_decision', { approved: true });
    } else if (action === 'reject' && LIVE_ID_REGEX.test(targetUid)) {
      room.waitingRoom.delete(targetUid);
      room.approvedUids.delete(targetUid);
      room.rejectedUids.add(targetUid);
      const p = room.peers.get(targetUid);
      if (p) p.onStage = false;
      emitTo(targetUid, 'join_decision', { approved: false });
    } else if (action === 'mute_one' && LIVE_ID_REGEX.test(targetUid)) {
      room.forcedMutedUids.add(targetUid);
      const p = room.peers.get(targetUid);
      if (p) p.micEnabled = false;
      emitTo(targetUid, 'mute_control', { muted: true, hostUid: authUser.uid });
      if (lkService) {
        lkService
          .getParticipant(liveId, targetUid)
          .then((participant) => {
            const audioTracks = participant.tracks.filter((t) => t.type === TrackType.AUDIO);
            return Promise.all(
              audioTracks.map((t) => lkService.mutePublishedTrack(liveId, targetUid, t.sid, true))
            );
          })
          .catch(() => {});
      }
    } else if (action === 'unmute_one' && LIVE_ID_REGEX.test(targetUid)) {
      room.forcedMutedUids.delete(targetUid);
      emitTo(targetUid, 'mute_control', { muted: false, hostUid: authUser.uid });
      if (lkService) {
        lkService
          .getParticipant(liveId, targetUid)
          .then((participant) => {
            const audioTracks = participant.tracks.filter((t) => t.type === TrackType.AUDIO);
            return Promise.all(
              audioTracks.map((t) => lkService.mutePublishedTrack(liveId, targetUid, t.sid, false))
            );
          })
          .catch(() => {});
      }
    } else if (action === 'mute_all') {
      room.guestsMutedByHost = true;
      for (const peer of room.peers.values()) {
        if (peer.uid === authUser.uid) continue;
        peer.micEnabled = false;
        room.forcedMutedUids.add(peer.uid);
        emitTo(peer.uid, 'mute_control', { muted: true, hostUid: authUser.uid });
      }
      if (lkService) {
        lkService
          .listParticipants(liveId)
          .then((list) =>
            Promise.all(
              list
                .filter((p) => p.identity !== authUser.uid)
                .flatMap((p) =>
                  p.tracks
                    .filter((t) => t.type === TrackType.AUDIO)
                    .map((t) => lkService.mutePublishedTrack(liveId, p.identity, t.sid, true))
                )
            )
          )
          .catch(() => {});
      }
    } else if (action === 'unmute_all') {
      room.guestsMutedByHost = false;
      room.forcedMutedUids.clear();
      for (const peer of room.peers.values()) {
        if (peer.uid === authUser.uid) continue;
        emitTo(peer.uid, 'mute_control', { muted: false, hostUid: authUser.uid });
      }
      if (lkService) {
        lkService
          .listParticipants(liveId)
          .then((list) =>
            Promise.all(
              list
                .filter((p) => p.identity !== authUser.uid)
                .flatMap((p) =>
                  p.tracks
                    .filter((t) => t.type === TrackType.AUDIO)
                    .map((t) => lkService.mutePublishedTrack(liveId, p.identity, t.sid, false))
                )
            )
          )
          .catch(() => {});
      }
    } else if (action === 'cam_off' && LIVE_ID_REGEX.test(targetUid)) {
      room.forcedCamOffUids.add(targetUid);
      const p = room.peers.get(targetUid);
      if (p) p.camEnabled = false;
      emitTo(targetUid, 'cam_control', { camAllowed: false, hostUid: authUser.uid });
      if (lkService) {
        lkService
          .getParticipant(liveId, targetUid)
          .then((participant) => {
            const vidTracks = participant.tracks.filter((t) => t.type === TrackType.VIDEO);
            return Promise.all(
              vidTracks.map((t) => lkService.mutePublishedTrack(liveId, targetUid, t.sid, true))
            );
          })
          .catch(() => {});
      }
    } else if (action === 'cam_allow' && LIVE_ID_REGEX.test(targetUid)) {
      room.forcedCamOffUids.delete(targetUid);
      emitTo(targetUid, 'cam_control', { camAllowed: true, hostUid: authUser.uid });
    } else if (action === 'kick' && LIVE_ID_REGEX.test(targetUid)) {
      room.approvedUids.delete(targetUid);
      room.waitingRoom.delete(targetUid);
      room.rejectedUids.add(targetUid);
      const p = room.peers.get(targetUid);
      if (p) {
        p.onStage = false;
      }
      emitTo(targetUid, 'kick', { reason: 'host_removed' });
      if (lkService) {
        lkService.removeParticipant(liveId, targetUid).catch(() => {});
      }
    } else if (action === 'end_guest_turn' && LIVE_ID_REGEX.test(targetUid)) {
      room.approvedUids.delete(targetUid);
      room.waitingRoom.delete(targetUid);
      const p = room.peers.get(targetUid);
      if (p) p.onStage = false;
      emitTo(targetUid, 'end_guest_session', { reason: 'host_ended_guest_turn' });
      if (lkService) {
        lkService
          .updateParticipant(liveId, targetUid, undefined, {
            canPublish: false,
            canSubscribe: true,
            canPublishData: true,
          })
          .catch(() => {});
      }
    } else if (action === 'spotlight') {
      room.spotlightUid = LIVE_ID_REGEX.test(targetUid) ? targetUid : null;
    } else if (action === 'end_room') {
      room.ended = true;
      room.endedAt = Date.now();
      for (const peer of room.peers.values()) {
        peer.onStage = false;
        if (peer.res) {
          writeSseEvent(peer.res, 'live_ended', { liveId, endedPostId: room.endedPostId || null });
        }
      }
      if (lkService) {
        lkService.deleteRoom(liveId).catch(() => {});
      }
    } else {
      res.status(400).json({ error: 'INVALID_MODERATION_ACTION' });
      return;
    }

    room.updatedAt = Date.now();
    broadcastRoomState(liveId, room);
    res.json({ ok: true, ...buildRoomSnapshot(room) });
  });

  app.post('/api/live/token', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    if (!checkLiveRateLimit(`tok:${authUser.uid}`, 30)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const liveId = typeof body.liveId === 'string' ? body.liveId.trim() : '';
    if (!LIVE_ID_REGEX.test(liveId)) {
      res.status(400).json({ error: 'INVALID_LIVE_ID' });
      return;
    }

    const room = getOrCreateLiveRoom(liveId);
    if (room.ended) {
      res.status(410).json({ error: 'ROOM_ENDED' });
      return;
    }

    const requestedRole = body.role === 'viewer' ? 'viewer' : 'publisher';
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    const displayName =
      (typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim()
        : authUser.name || 'Scholar'
      ).slice(0, 80);

    const isHost = Boolean(room.hostUid && room.hostUid === authUser.uid);
    if (room.rejectedUids.has(authUser.uid) && !isHost) {
      res.status(403).json({ error: 'REMOVED_FROM_ROOM' });
      return;
    }

    if (!isHost && room.visibility === 'private') {
      const codeValid = room.inviteCodeHash ? verifyInviteCodeHash(inviteCode, room.inviteCodeHash) : false;
      if (!room.approvedUids.has(authUser.uid) && !codeValid) {
        res.status(403).json({ error: 'PRIVATE_ROOM_INVITE_REQUIRED' });
        return;
      }
      if (codeValid && !room.approvalRequired) {
        room.approvedUids.add(authUser.uid);
      }
    }

    let effectiveRole: 'publisher' | 'viewer' = requestedRole;
    if (!isHost && requestedRole === 'publisher') {
      if (room.roomType === 'solo_qa') {
        if (!room.approvedUids.has(authUser.uid)) {
          effectiveRole = 'viewer';
        }
      } else if (room.approvalRequired && !room.approvedUids.has(authUser.uid)) {
        res.status(403).json({ error: 'HOST_APPROVAL_REQUIRED' });
        return;
      } else {
        if (room.approvedUids.size >= room.maxParticipants && !room.approvedUids.has(authUser.uid)) {
          res.status(429).json({ error: 'ROOM_CAPACITY_REACHED' });
          return;
        }
        room.approvedUids.add(authUser.uid);
      }
    } else if (isHost) {
      room.approvedUids.add(authUser.uid);
    }

    const lk = getLiveKitConfig();
    if (lk.configured) {
      const at = new AccessToken(lk.apiKey, lk.apiSecret, {
        identity: authUser.uid,
        name: displayName,
        ttl: '2h',
      });
      at.addGrant({
        roomJoin: true,
        room: liveId,
        canPublish: effectiveRole === 'publisher',
        canSubscribe: true,
        canPublishData: true,
        roomAdmin: isHost,
      });
      const jwt = await at.toJwt();
      res.json({
        ok: true,
        engine: 'livekit',
        url: lk.url,
        token: jwt,
        role: effectiveRole,
        uid: authUser.uid,
        ...buildRoomSnapshot(room),
      });
      return;
    }

    const ticketPayload = Buffer.from(
      JSON.stringify({
        liveId,
        uid: authUser.uid,
        role: effectiveRole,
        exp: Date.now() + 2 * 3600_000,
      })
    ).toString('base64url');
    const ticketSig = crypto
      .createHmac('sha256', FALLBACK_TICKET_SECRET)
      .update(ticketPayload)
      .digest('base64url');

    res.json({
      ok: true,
      engine: 'webrtc_relay',
      url: null,
      token: `fb_${ticketPayload}.${ticketSig}`,
      role: effectiveRole,
      uid: authUser.uid,
      ...buildRoomSnapshot(room),
    });
  });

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
        kind !== 'mute_control' &&
        kind !== 'cam_control' &&
        kind !== 'end_guest_session' &&
        kind !== 'join_request' &&
        kind !== 'join_decision') ||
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

    if (kind === 'cam_control' && toUid) {
      let camAllowed = true;
      try {
        const parsed = JSON.parse(payload) as { camAllowed?: boolean };
        camAllowed = parsed.camAllowed !== false;
      } catch {
        camAllowed = false;
      }
      if (!camAllowed) {
        room.forcedCamOffUids.add(toUid);
        const target = room.peers.get(toUid);
        if (target) target.camEnabled = false;
      } else {
        room.forcedCamOffUids.delete(toUid);
      }
      const target = room.peers.get(toUid);
      if (target?.res) {
        writeSseEvent(target.res, 'signal', sigEvent);
        delivered = 1;
      } else {
        bufferPendingSignal(room, toUid, sigEvent);
      }
      room.updatedAt = Date.now();
      broadcastRoomState(liveId, room);
      res.json({ ok: true, delivered });
      return;
    }

    delivered = deliverLiveSignalEvent(room, liveId, fromUid, toUid, sigEvent);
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
    const sigRoomMap = signalRoomSockets.get(liveId);
    if (sigRoomMap) {
      for (const wsClient of sigRoomMap.values()) {
        sendWsJson(wsClient, {
          type: 'live_ended',
          data: { liveId, endedPostId: room.endedPostId || null },
        });
      }
    }
    broadcastRoomState(liveId, room);
    const lkService = getLiveKitRoomService();
    if (lkService) {
      lkService.deleteRoom(liveId).catch(() => {});
    }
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
    const targetWs = callInboxSockets.get(toUid);
    let delivered = false;
    if (target) {
      writeSseEvent(target.res, event, data);
      delivered = true;
    }
    if (sendWsJson(targetWs, { type: event, data })) {
      delivered = true;
    }
    if (delivered) {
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
  // STRICTLY FOR BINARY AUDIO/VIDEO MEDIA RELAY WHEN P2P ICE IS BLOCKED
  // + DEDICATED WEBSOCKET RTC SIGNALING CHANNEL (/ws/rtc-signal)
  // FOR LOW-LATENCY JSON WEBRTC & CALL SIGNALING EVENTS
  // ============================================================
  const httpServer = http.createServer(app);
  const wssRelay = new WebSocketServer({ noServer: true, maxPayload: 768_000 });
  const wssSignal = new WebSocketServer({ noServer: true, maxPayload: 128_000 });
  const relayRooms = new Map<string, Map<string, WebSocket & { isAlive?: boolean }>>();

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost';
      const url = new URL(req.url || '/', `http://${host}`);

      if (url.pathname === '/ws/rtc-signal') {
        const userInbox = (url.searchParams.get('userInbox') || '').trim();
        if (userInbox) {
          if (!LIVE_ID_REGEX.test(userInbox)) {
            socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
            socket.destroy();
            return;
          }
          wssSignal.handleUpgrade(req, socket, head, (ws) => {
            wssSignal.emit('connection', ws, { scope: 'inbox', uid: userInbox, room: '' });
          });
          return;
        }

        const room = (url.searchParams.get('room') || '').trim();
        const uid = (url.searchParams.get('uid') || '').trim();
        if (!LIVE_ID_REGEX.test(room) || !LIVE_ID_REGEX.test(uid)) {
          socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
          socket.destroy();
          return;
        }
        const liveRoom = liveRooms.get(room);
        if (
          liveRoom &&
          liveRoom.visibility === 'private' &&
          liveRoom.inviteCodeHash &&
          liveRoom.hostUid !== uid &&
          !liveRoom.approvedUids.has(uid)
        ) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
        wssSignal.handleUpgrade(req, socket, head, (ws) => {
          wssSignal.emit('connection', ws, { scope: 'room', uid, room });
        });
        return;
      }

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
      const liveRoom = liveRooms.get(room);
      if (
        liveRoom &&
        liveRoom.visibility === 'private' &&
        liveRoom.inviteCodeHash &&
        liveRoom.hostUid !== uid &&
        !liveRoom.approvedUids.has(uid)
      ) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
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

  wssSignal.on(
    'connection',
    (ws: WebSocket & { isAlive?: boolean }, info: { scope: 'inbox' | 'room'; uid: string; room: string }) => {
      ws.isAlive = true;
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      if (info.scope === 'inbox') {
        const prev = callInboxSockets.get(info.uid);
        if (prev && prev !== ws) {
          try {
            prev.close();
          } catch {
            // ignore
          }
        }
        callInboxSockets.set(info.uid, ws);

        // Flush any queued call ring/response/hangup events
        const queued = pendingCallEvents.get(info.uid);
        if (queued && queued.length > 0) {
          pendingCallEvents.delete(info.uid);
          const now = Date.now();
          for (const item of queued) {
            if (item.expiresAt > now) {
              sendWsJson(ws, { type: item.event, data: item.data });
            }
          }
        }

        ws.on('message', (data, isBinary) => {
          if (isBinary) return;
          try {
            const msg = JSON.parse(data.toString('utf8')) as { type?: string };
            if (msg.type === 'ping') {
              sendWsJson(ws, { type: 'pong', ts: Date.now() });
            }
          } catch {
            // ignore malformed inbox ws frame
          }
        });

        ws.on('close', () => {
          if (callInboxSockets.get(info.uid) === ws) {
            callInboxSockets.delete(info.uid);
          }
        });
        return;
      }

      const { room: liveId, uid } = info;
      let sockets = signalRoomSockets.get(liveId);
      if (!sockets) {
        sockets = new Map();
        signalRoomSockets.set(liveId, sockets);
      }
      if (!sockets.has(uid) && sockets.size >= MAX_PEERS_PER_ROOM) {
        ws.close(1008, 'ROOM_FULL');
        return;
      }
      const prev = sockets.get(uid);
      if (prev && prev !== ws) {
        try {
          prev.close();
        } catch {
          // ignore
        }
      }
      sockets.set(uid, ws);

      const roomObj = getOrCreateLiveRoom(liveId);
      sendWsJson(ws, { type: 'room_state', data: { liveId, ...buildRoomSnapshot(roomObj) } });

      // Flush buffered pending signals directly over WebSocket too
      const buffered = roomObj.pendingSignals.get(uid);
      if (buffered && buffered.length > 0) {
        roomObj.pendingSignals.delete(uid);
        const now = Date.now();
        for (const item of buffered) {
          if (item.expiresAt > now) {
            sendWsJson(ws, { type: 'signal', data: item.event });
          }
        }
      }

      ws.on('message', (data, isBinary) => {
        if (isBinary) return;
        if (!checkLiveRateLimit(`wssig:${liveId}:${uid}`, 480)) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(data.toString('utf8')) as Record<string, unknown>;
        } catch {
          return;
        }
        if (msg.type === 'ping') {
          sendWsJson(ws, { type: 'pong', ts: Date.now() });
          return;
        }
        if (msg.type !== 'signal') return;

        const toUid = typeof msg.toUid === 'string' ? msg.toUid.trim() : '';
        const kind = msg.kind;
        const payload = typeof msg.payload === 'string' ? msg.payload : '';
        const sessionEpoch =
          typeof msg.sessionEpoch === 'number' && Number.isFinite(msg.sessionEpoch)
            ? Math.max(1, Math.round(msg.sessionEpoch))
            : Date.now();

        if (
          (toUid && !LIVE_ID_REGEX.test(toUid)) ||
          (kind !== 'offer' &&
            kind !== 'answer' &&
            kind !== 'candidate' &&
            kind !== 'kick' &&
            kind !== 'mute_control') ||
          payload.length > 36_000
        ) {
          return;
        }

        const currentRoom = getOrCreateLiveRoom(liveId);
        const sigId =
          typeof msg.id === 'string' && msg.id.length >= 4 && msg.id.length <= 80
            ? msg.id
            : `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        const sigEvent = {
          id: sigId,
          liveId,
          fromUid: uid,
          toUid,
          sessionEpoch,
          kind,
          payload,
          createdAt: Date.now(),
        };

        deliverLiveSignalEvent(currentRoom, liveId, uid, toUid, sigEvent);
      });

      ws.on('close', () => {
        const roomMap = signalRoomSockets.get(liveId);
        if (roomMap?.get(uid) === ws) {
          roomMap.delete(uid);
          if (roomMap.size === 0) {
            signalRoomSockets.delete(liveId);
          }
        }
      });
    }
  );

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
    for (const [roomId, sockets] of signalRoomSockets) {
      for (const [uid, ws] of sockets) {
        if (ws.isAlive === false) {
          sockets.delete(uid);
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
          sockets.delete(uid);
        }
      }
      if (sockets.size === 0) {
        signalRoomSockets.delete(roomId);
      }
    }
    for (const [uid, ws] of callInboxSockets) {
      if (ws.isAlive === false) {
        callInboxSockets.delete(uid);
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
        callInboxSockets.delete(uid);
      }
    }
  }, 25_000);
  relayPingTimer.unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZIHNORA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
