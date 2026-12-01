import crypto from 'crypto';
import { jsonResponse, optionsResponse } from '../shared/gemini';

function safeComparePasscode(provided: string, expected: string): boolean {
  const h1 = crypto.createHash('sha256').update(provided).digest();
  const h2 = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return optionsResponse();
  }

  if (req.method === 'GET') {
    const configured = Boolean(process.env.CREATOR_ADMIN_PASSCODE?.trim());
    return jsonResponse({ serverConfigured: configured });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = (await req.json()) as { passcode?: string };
    const provided = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    const expected = process.env.CREATOR_ADMIN_PASSCODE?.trim() ?? '';

    if (!expected) {
      return jsonResponse(
        {
          ok: false,
          serverConfigured: false,
          message: 'CREATOR_ADMIN_PASSCODE is not configured on server.',
        },
        403
      );
    }

    if (!provided || !safeComparePasscode(provided, expected)) {
      return jsonResponse({ ok: false, serverConfigured: true, error: 'Invalid Creator passcode.' }, 401);
    }

    return jsonResponse({ ok: true, serverConfigured: true, role: 'admin' });
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
  }
};
