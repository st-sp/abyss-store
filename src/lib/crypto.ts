// Client-side hybrid envelope encryption (RSA-OAEP 2048 + AES-256-GCM)
// Uses browser Web Crypto API so plaintext Roblox passwords are never written to Firestore.

export interface EncryptedPayload {
  algorithm: 'RSA-OAEP-2048+AES-256-GCM';
  ciphertext: string; // base64
  encryptedKey: string; // base64 RSA-wrapped AES key
  iv: string; // base64 12-byte GCM IV
}

export interface KeyPairBundle {
  publicKeyJwk: string; // JSON string
  privateKeyJwk: string; // JSON string (kept ONLY on executor/admin device, never stored plaintext in Firestore)
}

const LOCAL_PRIV_KEY = 'abyss_executor_priv_jwk';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function saveLocalPrivateKey(privateKeyJwk: string): void {
  localStorage.setItem(LOCAL_PRIV_KEY, privateKeyJwk);
}

export function getLocalPrivateKey(): string | null {
  try {
    return localStorage.getItem(LOCAL_PRIV_KEY);
  } catch {
    return null;
  }
}

export async function generateExecutorKeyPair(): Promise<KeyPairBundle> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const pub = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const priv = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  return {
    publicKeyJwk: JSON.stringify(pub),
    privateKeyJwk: JSON.stringify(priv),
  };
}

export async function encryptPasswordForExecutor(
  plaintextPassword: string,
  publicKeyJwkString: string
): Promise<EncryptedPayload> {
  const pubJwk = JSON.parse(publicKeyJwkString) as JsonWebKey;
  const rsaPublicKey = await crypto.subtle.importKey(
    'jwk',
    pubJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );

  // Fresh random AES-256-GCM key & 96-bit IV per order
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintextPassword);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey);
  const encryptedKey = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsaPublicKey, rawAesKey);

  return {
    algorithm: 'RSA-OAEP-2048+AES-256-GCM',
    ciphertext: arrayBufferToBase64(ciphertext),
    encryptedKey: arrayBufferToBase64(encryptedKey),
    iv: arrayBufferToBase64(iv.buffer),
  };
}

export async function decryptPasswordByExecutor(
  payload: EncryptedPayload,
  privateKeyJwkString: string
): Promise<string> {
  const privJwk = JSON.parse(privateKeyJwkString) as JsonWebKey;
  const rsaPrivateKey = await crypto.subtle.importKey(
    'jwk',
    privJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );

  const rawAesKey = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivateKey,
    base64ToArrayBuffer(payload.encryptedKey)
  );

  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawAesKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(base64ToArrayBuffer(payload.iv)) },
    aesKey,
    base64ToArrayBuffer(payload.ciphertext)
  );

  return new TextDecoder().decode(decrypted);
}

export function looksLikeRobloxCookie(value: string): boolean {
  const upper = value.toUpperCase();
  return (
    upper.includes('WARNING:-DO-NOT-SHARE-THIS') ||
    upper.includes('.ROBLOSECURITY') ||
    value.trim().length > 160
  );
}
