import {
  decryptSecret,
  firestoreCreateWithCommit,
  firestoreGet,
  ID_REGEX,
  jsonResponse,
  readJsonBody,
  requireVerifiedAuth,
  resolveCallerRole,
  type CfEventContext,
} from '../../_lib/shared';

export async function onRequestPost(context: CfEventContext): Promise<Response> {
  const authResult = await requireVerifiedAuth(context.request);
  if ('error' in authResult) return authResult.error;
  const caller = authResult.user;

  const body = await readJsonBody(context.request);
  if (!body) return jsonResponse({ error: 'INVALID_BODY' }, 400);

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  if (!ID_REGEX.test(orderId)) {
    return jsonResponse({ error: 'INVALID_ORDER_ID' }, 400);
  }

  try {
    const [orderDoc, callerRole] = await Promise.all([
      firestoreGet(`orders/${orderId}`, caller.idToken),
      resolveCallerRole(caller),
    ]);

    if (!orderDoc?.fields) {
      return jsonResponse({ error: 'ORDER_NOT_FOUND' }, 404);
    }

    const status = orderDoc.fields.status?.stringValue || '';
    const assignedExecutorUid = orderDoc.fields.assignedExecutorUid?.stringValue || '';
    const credentialsDeleted = orderDoc.fields.credentialsDeleted?.booleanValue === true;

    if (
      credentialsDeleted ||
      status === 'completed' ||
      status === 'cancelled' ||
      status === 'rejected'
    ) {
      return jsonResponse({ error: 'CREDENTIALS_DELETED' }, 410);
    }

    const allowed =
      callerRole.isOwner ||
      (callerRole.viewCredentials && assignedExecutorUid === caller.uid);

    if (!allowed) {
      return jsonResponse({ error: 'CREDENTIALS_FORBIDDEN' }, 403);
    }

    const credDoc = await firestoreGet(`orders/${orderId}/credentials/roblox`, caller.idToken);
    if (!credDoc?.fields) {
      return jsonResponse({ error: 'CREDENTIALS_NOT_FOUND' }, 404);
    }

    const algo = credDoc.fields.algorithm?.stringValue || '';
    const ciphertext = credDoc.fields.ciphertext?.stringValue || '';
    const iv = credDoc.fields.iv?.stringValue || '';
    const authTag = credDoc.fields.authTag?.stringValue || '';
    const robloxUsername =
      credDoc.fields.robloxUsername?.stringValue ||
      orderDoc.fields.robloxUsername?.stringValue ||
      '';

    if (algo !== 'AES-256-GCM-SERVER' || !ciphertext || !iv || !authTag) {
      return jsonResponse({ error: 'UNSUPPORTED_CIPHERTEXT' }, 422);
    }

    const plainPassword = await decryptSecret(ciphertext, iv, authTag, context.env);
    if (plainPassword === null) {
      return jsonResponse({ error: 'ENCRYPTION_KEY_NOT_CONFIGURED' }, 503);
    }

    const logId = crypto.randomUUID().replace(/-/g, '');
    const auditRes = await firestoreCreateWithCommit(
      `credentialAccessLogs/${logId}`,
      {
        orderId: { stringValue: orderId },
        robloxUsername: { stringValue: robloxUsername.slice(0, 32) || 'unknown' },
        viewerUid: { stringValue: caller.uid },
        viewerName: { stringValue: caller.name.slice(0, 80) },
        viewerEmail: { stringValue: caller.email.slice(0, 160) },
        viewerRole: { stringValue: callerRole.role.slice(0, 40) },
      },
      'createdAt',
      caller.idToken
    );

    if (!auditRes.ok) {
      return jsonResponse({ error: 'AUDIT_LOG_FAILED' }, 500);
    }

    return jsonResponse({
      ok: true,
      robloxUsername,
      password: plainPassword,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'FIRESTORE_GET_403') {
      return jsonResponse({ error: 'CREDENTIALS_FORBIDDEN' }, 403);
    }
    return jsonResponse({ error: 'REVEAL_FAILED' }, 500);
  }
}
