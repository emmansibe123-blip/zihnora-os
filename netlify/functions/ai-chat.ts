import {
  type ChatRequestBody,
  handleChatRequest,
  jsonResponse,
  optionsResponse,
} from '../shared/gemini';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return optionsResponse();
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const body = (await req.json()) as ChatRequestBody;
    return await handleChatRequest(body ?? {});
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }
};
