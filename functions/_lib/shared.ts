import firebaseConfig from '../../firebase-applet-config.json';

export interface CloudflareEnv {
  CREDENTIALS_ENCRYPTION_KEY?: string;
}

export interface CfEventContext {
  request: Request;
  env: CloudflareEnv;
}

export const PROJECT_ID = firebaseConfig.projectId;
export const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
export const ADMIN_EMAIL = 'bloxfflorde@gmail.com';
export const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const ROBLOX_REGEX = /^[a-zA-Z0-9_]{3,32}$/;
const MAX_JSON_BYTES = 64 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface VerifiedUser {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  idToken: string;
}

export interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

export interface FirestoreDoc {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

interface JwkKey {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
}

let cachedJwks: { keys: Record<string, CryptoKey>; expiresAt: number } = {
  keys: {},
  expiresAt: 0,
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': 'no-store, max-age=0',
      Pragma: 'no-cache',
    },
  });
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const contentLen = Number(request.headers.get('content-length') || '0');
    if (contentLen > MAX_JSON_BYTES) return null;
    const raw = await request.text();
    if (encoder.encode(raw).byteLength > MAX_JSON_BYTES) return null;
    if (!raw.trim()) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodeBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return base64ToBytes(padded + '='.repeat(padLen));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function getFirebasePublicKeys(): Promise<Record<string, CryptoKey>> {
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
  const map: Record<string, CryptoKey> = {};
  for (const jwk of data.keys || []) {
    if (jwk.kid && jwk.kty === 'RSA' && jwk.n && jwk.e) {
      map[jwk.kid] = await crypto.subtle.importKey(
        'jwk',
        { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
    }
  }

  cachedJwks = { keys: map, expiresAt: now + ttlMs };
  return map;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;

    const header = JSON.parse(decoder.decode(decodeBase64Url(headerB64))) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decoder.decode(decodeBase64Url(payloadB64))) as {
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

    const signingInput = encoder.encode(`${headerB64}.${payloadB64}`);
    const signature = decodeBase64Url(sigB64);
    const sigOk = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      toArrayBuffer(signature),
      toArrayBuffer(signingInput)
    );
    if (!sigOk) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;
    if (payload.aud !== PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) return null;

    const uid = payload.sub || payload.user_id || '';
    if (!uid || !ID_REGEX.test(uid)) return null;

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

export async function requireVerifiedAuth(
  request: Request
): Promise<{ user: VerifiedUser } | { error: Response }> {
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { error: jsonResponse({ error: 'AUTH_REQUIRED' }, 401) };
  }
  const verified = await verifyFirebaseIdToken(match[1].trim());
  if (!verified || !verified.emailVerified) {
    return { error: jsonResponse({ error: 'VERIFIED_AUTH_REQUIRED' }, 401) };
  }
  return { user: verified };
}

export function looksLikeRobloxCookie(input: string): boolean {
  const s = input.toLowerCase();
  return (
    s.includes('roblosecurity') ||
    s.includes('_|warning:-do-not-share-this') ||
    s.length > 160
  );
}

async function importAesKey(env: CloudflareEnv): Promise<CryptoKey | null> {
  const rawEnvKey = (env.CREDENTIALS_ENCRYPTION_KEY || '').trim();
  if (!rawEnvKey) return null;
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(rawEnvKey));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
}

// Produces byte-for-byte compatible AES-256-GCM payloads with Node server.ts
export async function encryptSecret(
  plaintext: string,
  env: CloudflareEnv
): Promise<{ ciphertext: string; iv: string; authTag: string } | null> {
  const key = await importAesKey(env);
  if (!key) return null;

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const combinedBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), tagLength: 128 },
    key,
    toArrayBuffer(encoder.encode(plaintext))
  );
  const combined = new Uint8Array(combinedBuf);
  const ciphertext = combined.slice(0, combined.length - 16);
  const authTag = combined.slice(combined.length - 16);
  return {
    ciphertext: bytesToBase64(ciphertext),
    iv: bytesToBase64(iv),
    authTag: bytesToBase64(authTag),
  };
}

export async function decryptSecret(
  ciphertextB64: string,
  ivB64: string,
  authTagB64: string,
  env: CloudflareEnv
): Promise<string | null> {
  const key = await importAesKey(env);
  if (!key) return null;

  const iv = base64ToBytes(ivB64);
  const ct = base64ToBytes(ciphertextB64);
  const tag = base64ToBytes(authTagB64);
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct, 0);
  combined.set(tag, ct.length);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), tagLength: 128 },
    key,
    toArrayBuffer(combined)
  );
  return decoder.decode(decrypted);
}

export async function firestoreGet(
  docPath: string,
  idToken: string
): Promise<FirestoreDoc | null> {
  const res = await fetch(`${FIRESTORE_BASE}/${docPath}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`FIRESTORE_GET_${res.status}`);
  }
  return (await res.json()) as FirestoreDoc;
}

export async function firestoreCreateWithCommit(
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

export async function firestoreDelete(docPath: string, idToken: string): Promise<Response> {
  return fetch(`${FIRESTORE_BASE}/${docPath}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
}

export async function resolveCallerRole(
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
