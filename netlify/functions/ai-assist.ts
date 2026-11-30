import {
  type AssistRequestBody,
  handleAssistRequest,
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
    const body = (await req.json()) as AssistRequestBody;
    return await handleAssistRequest(body ?? {});
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }
};
