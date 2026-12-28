import { jsonResponse, type CfEventContext } from '../_lib/shared';

export async function onRequestGet(context: CfEventContext): Promise<Response> {
  const configured = Boolean((context.env.CREDENTIALS_ENCRYPTION_KEY || '').trim());
  return jsonResponse({
    ok: true,
    encryptionConfigured: configured,
  });
}
