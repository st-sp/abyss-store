import {
  DATABASE_ID,
  FIRESTORE_BASE,
  firestoreDelete,
  ID_REGEX,
  jsonResponse,
  PROJECT_ID,
  readJsonBody,
  requireVerifiedAuth,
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
    const delRes = await firestoreDelete(`orders/${orderId}/credentials/roblox`, caller.idToken);
    if (!delRes.ok && delRes.status !== 404) {
      return jsonResponse({ error: 'PURGE_FAILED' }, delRes.status === 403 ? 403 : 500);
    }

    const fullOrderName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/orders/${orderId}`;
    await fetch(`${FIRESTORE_BASE}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${caller.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: fullOrderName,
              fields: {
                credentialsDeleted: { booleanValue: true },
              },
            },
            updateMask: { fieldPaths: ['credentialsDeleted'] },
            updateTransforms: [
              {
                fieldPath: 'updatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
        ],
      }),
    }).catch(() => {});

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'PURGE_FAILED' }, 500);
  }
}
