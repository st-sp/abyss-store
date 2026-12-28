import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response as ExpressResponse } from 'express';

// Load Firebase public config (projectId & databaseId only — no secrets)
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
  firestoreDatabaseId: string;
};

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const ADMIN_EMAIL = 'bloxfflorde@gmail.com';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

// Server-only AES-256-GCM encryption key — NEVER exposed to the browser
const rawEnvKey = (process.env.CREDENTIALS_ENCRYPTION_KEY || '').trim();
const ENCRYPTION_KEY: Buffer = rawEnvKey
  ? crypto.createHash('sha256').update(rawEnvKey, 'utf8').digest()
  : crypto.randomBytes(32);

if (!rawEnvKey) {
  console.warn(
    '[Abyss Store] CREDENTIALS_ENCRYPTION_KEY is not set in environment; using an ephemeral in-memory key for this server session. Set CREDENTIALS_ENCRYPTION_KEY in Secrets before production use.'
  );
}

interface JwkKey {
  kid: string;
  n: string;
  e: string;
  kty: string;
  alg?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  idToken: string;
}

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDoc {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

let cachedJwks: { keys: Record<string, crypto.KeyObject>; expiresAt: number } = {
  keys: {},
  expiresAt: 0,
};

async function getFirebasePublicKeys(): Promise<Record<string, crypto.KeyObject>> {
  const now = Date.now();
  if (now < cachedJwks.expiresAt && Object.keys(cachedJwks.keys).length > 0) {
    return cachedJwks.keys;
  }

  const res = await fetch(JWKS_URL);
  if (!res.ok) {
    throw new Error('Failed to load Firebase signing keys');
  }

  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;

  const data = (await res.json()) as { keys?: JwkKey[] };
  const map: Record<string, crypto.KeyObject> = {};
  for (const jwk of data.keys || []) {
    if (jwk.kid && jwk.kty === 'RSA' && jwk.n && jwk.e) {
      map[jwk.kid] = crypto.createPublicKey({
        key: { kty: 'RSA', n: jwk.n, e: jwk.e },
        format: 'jwk',
      });
    }
  }

  cachedJwks = { keys: map, expiresAt: now + ttlMs };
  return map;
}

function decodeBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      user_id?: string;
      email?: string;
      name?: string;
      email_verified?: boolean;
      exp?: number;
      iat?: number;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const keys = await getFirebasePublicKeys();
    const publicKey = keys[header.kid];
    if (!publicKey) return null;

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = decodeBase64Url(sigB64);
    const sigOk = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
    if (!sigOk) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;
    if (payload.aud !== PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) return null;

    const uid = payload.sub || payload.user_id || '';
    if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return null;

    return {
      uid,
      email: String(payload.email || ''),
      name: String(payload.name || payload.email?.split('@')[0] || 'User').slice(0, 80),
      emailVerified: Boolean(payload.email_verified),
      idToken,
    };
  } catch {
    return null;
  }
}

const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const ROBLOX_REGEX = /^[a-zA-Z0-9_]{3,32}$/;

function looksLikeRobloxCookie(input: string): boolean {
  const s = input.toLowerCase();
  return (
    s.includes('roblosecurity') ||
    s.includes('_|warning:-do-not-share-this') ||
    s.length > 160
  );
}

function encryptSecret(plaintext: string): { ciphertext: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

function decryptSecret(ciphertextB64: string, ivB64: string, authTagB64: string): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    ENCRYPTION_KEY,
    Buffer.from(ivB64, 'base64')
  );
  decipher.setAuthTag(Buffer.from(authTagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertextB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

async function firestoreGet(docPath: string, idToken: string): Promise<FirestoreDoc | null> {
  const res = await fetch(`${FIRESTORE_BASE}/${docPath}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`FIRESTORE_GET_${res.status}`);
  }
  return (await res.json()) as FirestoreDoc;
}

async function firestoreCreateWithCommit(
  docPath: string,
  fields: Record<string, FirestoreFieldValue>,
  serverTimestampField: string,
  idToken: string
): Promise<Response> {
  const fullName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${docPath}`;
  return fetch(`${FIRESTORE_BASE}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: fullName,
            fields,
          },
          updateTransforms: [
            {
              fieldPath: serverTimestampField,
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    }),
  });
}

async function firestoreDelete(docPath: string, idToken: string): Promise<Response> {
  return fetch(`${FIRESTORE_BASE}/${docPath}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
}

async function resolveCallerRole(
  caller: VerifiedUser
): Promise<{ role: string; isOwner: boolean; viewCredentials: boolean }> {
  if (caller.emailVerified && caller.email === ADMIN_EMAIL) {
    return { role: 'owner', isOwner: true, viewCredentials: true };
  }
  try {
    const roleDoc = await firestoreGet(`roles/${caller.uid}`, caller.idToken);
    const role = roleDoc?.fields?.role?.stringValue || 'customer';
    if (role === 'owner' || role === 'admin') {
      return { role: 'owner', isOwner: true, viewCredentials: true };
    }
    if (role === 'manager' || role === 'executor' || role === 'customer') {
      // Built-in non-owner roles have viewCredentials OFF by default
      return { role, isOwner: false, viewCredentials: false };
    }
    const defDoc = await firestoreGet(`roleDefinitions/${role}`, caller.idToken);
    const canView =
      defDoc?.fields?.permissions?.mapValue?.fields?.viewCredentials?.booleanValue === true;
    return { role, isOwner: false, viewCredentials: canView };
  } catch {
    return { role: 'customer', isOwner: false, viewCredentials: false };
  }
}

interface AuthedRequest extends Request {
  caller?: VerifiedUser;
}

async function requireVerifiedAuth(
  req: AuthedRequest,
  res: ExpressResponse,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'AUTH_REQUIRED' });
    return;
  }
  const verified = await verifyFirebaseIdToken(match[1].trim());
  if (!verified || !verified.emailVerified) {
    res.status(401).json({ error: 'VERIFIED_AUTH_REQUIRED' });
    return;
  }
  req.caller = verified;
  next();
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Security headers for API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    encryptionConfigured: Boolean(rawEnvKey),
  });
});

// 1. Encrypt & store Roblox credentials strictly on server (key never reaches browser)
app.post('/api/credentials/encrypt', requireVerifiedAuth, async (req: AuthedRequest, res) => {
  const caller = req.caller!;
  const body = (req.body || {}) as {
    orderId?: unknown;
    robloxUsername?: unknown;
    robloxPassword?: unknown;
  };
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const robloxUsername =
    typeof body.robloxUsername === 'string' ? body.robloxUsername.trim() : '';
  const robloxPassword =
    typeof body.robloxPassword === 'string' ? body.robloxPassword : '';

  if (!ID_REGEX.test(orderId)) {
    res.status(400).json({ error: 'INVALID_ORDER_ID' });
    return;
  }
  if (!ROBLOX_REGEX.test(robloxUsername)) {
    res.status(400).json({ error: 'INVALID_ROBLOX_USERNAME' });
    return;
  }
  if (robloxPassword.length < 6 || robloxPassword.length > 128) {
    res.status(400).json({ error: 'INVALID_PASSWORD_LENGTH' });
    return;
  }
  if (looksLikeRobloxCookie(robloxPassword)) {
    res.status(400).json({ error: 'COOKIES_FORBIDDEN' });
    return;
  }

  try {
    // Verify order ownership & status via caller's token (enforced by firestore.rules)
    const orderDoc = await firestoreGet(`orders/${orderId}`, caller.idToken);
    if (!orderDoc?.fields) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND' });
      return;
    }
    const ownerUid = orderDoc.fields.userId?.stringValue || '';
    if (ownerUid !== caller.uid) {
      res.status(403).json({ error: 'FORBIDDEN' });
      return;
    }
    const category = orderDoc.fields.category?.stringValue || '';
    const status = orderDoc.fields.status?.stringValue || '';
    const credentialsDeleted = orderDoc.fields.credentialsDeleted?.booleanValue === true;
    if (category !== 'services') {
      res.status(400).json({ error: 'CREDENTIALS_NOT_ALLOWED' });
      return;
    }
    if (
      credentialsDeleted ||
      status === 'completed' ||
      status === 'cancelled' ||
      status === 'rejected'
    ) {
      res.status(409).json({ error: 'ORDER_CLOSED' });
      return;
    }

    const { ciphertext, iv, authTag } = encryptSecret(robloxPassword);
    const commitRes = await firestoreCreateWithCommit(
      `orders/${orderId}/credentials/roblox`,
      {
        orderId: { stringValue: orderId },
        userId: { stringValue: caller.uid },
        robloxUsername: { stringValue: robloxUsername },
        algorithm: { stringValue: 'AES-256-GCM-SERVER' },
        ciphertext: { stringValue: ciphertext },
        iv: { stringValue: iv },
        authTag: { stringValue: authTag },
      },
      'createdAt',
      caller.idToken
    );

    if (!commitRes.ok) {
      res.status(commitRes.status === 403 ? 403 : 500).json({ error: 'STORE_FAILED' });
      return;
    }

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'ENCRYPT_FAILED' });
  }
});

// 2. Reveal credentials ONLY for Owner OR assigned executor with explicit viewCredentials permission, logging every reveal
app.post('/api/credentials/reveal', requireVerifiedAuth, async (req: AuthedRequest, res) => {
  const caller = req.caller!;
  const body = (req.body || {}) as { orderId?: unknown };
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';

  if (!ID_REGEX.test(orderId)) {
    res.status(400).json({ error: 'INVALID_ORDER_ID' });
    return;
  }

  try {
    const [orderDoc, callerRole] = await Promise.all([
      firestoreGet(`orders/${orderId}`, caller.idToken),
      resolveCallerRole(caller),
    ]);

    if (!orderDoc?.fields) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND' });
      return;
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
      res.status(410).json({ error: 'CREDENTIALS_DELETED' });
      return;
    }

    // Strict check: Owner OR (viewCredentials == true AND assigned to this exact order)
    const allowed =
      callerRole.isOwner ||
      (callerRole.viewCredentials && assignedExecutorUid === caller.uid);

    if (!allowed) {
      res.status(403).json({ error: 'CREDENTIALS_FORBIDDEN' });
      return;
    }

    const credDoc = await firestoreGet(`orders/${orderId}/credentials/roblox`, caller.idToken);
    if (!credDoc?.fields) {
      res.status(404).json({ error: 'CREDENTIALS_NOT_FOUND' });
      return;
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
      res.status(422).json({ error: 'UNSUPPORTED_CIPHERTEXT' });
      return;
    }

    const plainPassword = decryptSecret(ciphertext, iv, authTag);

    // Record immutable audit log BEFORE returning plaintext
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
      res.status(500).json({ error: 'AUDIT_LOG_FAILED' });
      return;
    }

    res.json({
      ok: true,
      robloxUsername,
      password: plainPassword,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'FIRESTORE_GET_403') {
      res.status(403).json({ error: 'CREDENTIALS_FORBIDDEN' });
      return;
    }
    res.status(500).json({ error: 'REVEAL_FAILED' });
  }
});

// 3. Purge stored credentials (called automatically on complete/cancel/reject)
app.post('/api/credentials/purge', requireVerifiedAuth, async (req: AuthedRequest, res) => {
  const caller = req.caller!;
  const body = (req.body || {}) as { orderId?: unknown };
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';

  if (!ID_REGEX.test(orderId)) {
    res.status(400).json({ error: 'INVALID_ORDER_ID' });
    return;
  }

  try {
    const delRes = await firestoreDelete(`orders/${orderId}/credentials/roblox`, caller.idToken);
    if (!delRes.ok && delRes.status !== 404) {
      res.status(delRes.status === 403 ? 403 : 500).json({ error: 'PURGE_FAILED' });
      return;
    }

    // Best-effort mark credentialsDeleted=true using server REQUEST_TIME (required by firestore.rules)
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

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'PURGE_FAILED' });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexHtml)) {
      throw new Error('dist/index.html not found. Run "npm run build" before "npm start".');
    }
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.all('/api/*', (_req, res) => {
      res.status(404).json({ error: 'NOT_FOUND' });
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Abyss Store] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Abyss Store] Failed to start server:', err);
  process.exit(1);
});
