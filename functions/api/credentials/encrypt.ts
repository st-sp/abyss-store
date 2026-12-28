import {
  encryptSecret,
  firestoreCreateWithCommit,
  firestoreGet,
  ID_REGEX,
  jsonResponse,
  looksLikeRobloxCookie,
  readJsonBody,
  requireVerifiedAuth,
  ROBLOX_REGEX,
  type CfEventContext,
} from '../../_lib/shared';

export async function onRequestPost(context: CfEventContext): Promise<Response> {
  const authResult = await requireVerifiedAuth(context.request);
  if ('error' in authResult) return authResult.error;
  const caller = authResult.user;

  const body = await readJsonBody(context.request);
  if (!body) return jsonResponse({ error: 'INVALID_BODY' }, 400);

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const robloxUsername =
    typeof body.robloxUsername === 'string' ? body.robloxUsername.trim() : '';
  const robloxPassword =
    typeof body.robloxPassword === 'string' ? body.robloxPassword : '';

  if (!ID_REGEX.test(orderId)) {
    return jsonResponse({ error: 'INVALID_ORDER_ID' }, 400);
  }
  if (!ROBLOX_REGEX.test(robloxUsername)) {
    return jsonResponse({ error: 'INVALID_ROBLOX_USERNAME' }, 400);
  }
  if (robloxPassword.length < 6 || robloxPassword.length > 128) {
    return jsonResponse({ error: 'INVALID_PASSWORD_LENGTH' }, 400);
  }
  if (looksLikeRobloxCookie(robloxPassword)) {
    return jsonResponse({ error: 'COOKIES_FORBIDDEN' }, 400);
  }

  try {
    const orderDoc = await firestoreGet(`orders/${orderId}`, caller.idToken);
    if (!orderDoc?.fields) {
      return jsonResponse({ error: 'ORDER_NOT_FOUND' }, 404);
    }
    const ownerUid = orderDoc.fields.userId?.stringValue || '';
    if (ownerUid !== caller.uid) {
      return jsonResponse({ error: 'FORBIDDEN' }, 403);
    }
    const category = orderDoc.fields.category?.stringValue || '';
    const status = orderDoc.fields.status?.stringValue || '';
    const credentialsDeleted = orderDoc.fields.credentialsDeleted?.booleanValue === true;
    if (category !== 'services') {
      return jsonResponse({ error: 'CREDENTIALS_NOT_ALLOWED' }, 400);
    }
    if (
      credentialsDeleted ||
      status === 'completed' ||
      status === 'cancelled' ||
      status === 'rejected'
    ) {
      return jsonResponse({ error: 'ORDER_CLOSED' }, 409);
    }

    const encrypted = await encryptSecret(robloxPassword, context.env);
    if (!encrypted) {
      return jsonResponse({ error: 'ENCRYPTION_KEY_NOT_CONFIGURED' }, 503);
    }

    const commitRes = await firestoreCreateWithCommit(
      `orders/${orderId}/credentials/roblox`,
      {
        orderId: { stringValue: orderId },
        userId: { stringValue: caller.uid },
        robloxUsername: { stringValue: robloxUsername },
        algorithm: { stringValue: 'AES-256-GCM-SERVER' },
        ciphertext: { stringValue: encrypted.ciphertext },
        iv: { stringValue: encrypted.iv },
        authTag: { stringValue: encrypted.authTag },
      },
      'createdAt',
      caller.idToken
    );

    if (!commitRes.ok) {
      return jsonResponse({ error: 'STORE_FAILED' }, commitRes.status === 403 ? 403 : 500);
    }

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'ENCRYPT_FAILED' }, 500);
  }
}
