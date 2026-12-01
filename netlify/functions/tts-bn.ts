import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { CORS_HEADERS, jsonResponse, optionsResponse } from '../shared/gemini';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return optionsResponse();

  const url = new URL(req.url);
  const text = (url.searchParams.get('text') ?? '').trim().slice(0, 300);
  if (!text) {
    return jsonResponse({ error: 'Missing text parameter.' }, 400);
  }

  const voices = ['bn-BD-PradeepNeural', 'bn-IN-BashkarNeural'];
  for (const voiceName of voices) {
    let tts: InstanceType<typeof MsEdgeTTS> | null = null;
    try {
      tts = new MsEdgeTTS({ enableLogger: false, connectionTimeoutMs: 5500, synthesisTimeoutMs: 8500 });
      await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(escapeXml(text), { rate: '-4%' });

      const chunks: Buffer[] = [];
      const buf = await new Promise<Buffer>((resolve, reject) => {
        audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        audioStream.on('end', () => resolve(Buffer.concat(chunks)));
        audioStream.on('error', reject);
      });

      if (buf.length > 0) {
        return new Response(new Uint8Array(buf), {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400',
            ...CORS_HEADERS,
          },
        });
      }
    } catch {
      // Try next voice
    } finally {
      try {
        tts?.close();
      } catch {
        // Ignore
      }
    }
  }

  return jsonResponse({ error: 'Failed to synthesize Bengali audio.' }, 502);
};
