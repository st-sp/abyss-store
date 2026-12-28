import type { User } from 'firebase/auth';

export interface EncryptResult {
  ok: boolean;
  error?: string;
}

export interface RevealResult {
  ok: boolean;
  robloxUsername?: string;
  password?: string;
  error?: string;
}

export async function encryptCredentialsOnServer(
  user: User,
  payload: { orderId: string; robloxUsername: string; robloxPassword: string }
): Promise<EncryptResult> {
  const token = await user.getIdToken();
  const res = await fetch('/api/credentials/encrypt', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'ENCRYPT_FAILED' };
  }
  return { ok: true };
}

export async function revealCredentialsOnServer(
  user: User,
  orderId: string
): Promise<RevealResult> {
  const token = await user.getIdToken();
  const res = await fetch('/api/credentials/reveal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ orderId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    robloxUsername?: string;
    password?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'REVEAL_FAILED' };
  }
  return {
    ok: true,
    robloxUsername: data.robloxUsername,
    password: data.password,
  };
}

export async function purgeCredentialsOnServer(
  user: User,
  orderId: string
): Promise<{ ok: boolean }> {
  const token = await user.getIdToken();
  const res = await fetch('/api/credentials/purge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ orderId }),
  });
  return { ok: res.ok };
}
