import { isGeminiConfigured, jsonResponse, optionsResponse } from '../shared/gemini';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return optionsResponse();
  }
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  return jsonResponse({
    ok: true,
    aiConfigured: isGeminiConfigured(),
    model: 'gemini-4-hydrogen',
    mode: 'netlify-serverless',
  });
};
