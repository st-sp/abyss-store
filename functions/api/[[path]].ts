import { jsonResponse } from '../_lib/shared';

export async function onRequest(): Promise<Response> {
  return jsonResponse({ error: 'NOT_FOUND' }, 404);
}
