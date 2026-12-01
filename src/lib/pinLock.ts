/**
 * Bloqueio rápido por PIN de 4 dígitos (por dispositivo e utilizador).
 * O PIN nunca é guardado em texto limpo — apenas o hash PBKDF2-SHA256 com salt aleatório.
 */

const PIN_STORAGE_PREFIX = 'radar_pin_v1_';
const PIN_PBKDF2_ITERATIONS = 150_000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000; // 30s após 5 tentativas falhadas
export const AUTO_LOCK_IDLE_MS = 3 * 60 * 1000; // 3 minutos em segundo plano

interface StoredPinRecord {
  salt: string;
  hash: string;
  failedAttempts: number;
  lockedUntil: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

function readRecord(uid: string): StoredPinRecord | null {
  try {
    const raw = localStorage.getItem(`${PIN_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredPinRecord;
  } catch {
    return null;
  }
}

function writeRecord(uid: string, record: StoredPinRecord): void {
  localStorage.setItem(`${PIN_STORAGE_PREFIX}${uid}`, JSON.stringify(record));
}

export function hasPinConfigured(uid: string): boolean {
  return readRecord(uid) !== null;
}

export async function setPinForUser(uid: string, pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error('O PIN deve ter exatamente 4 dígitos.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPin(pin, salt);
  writeRecord(uid, {
    salt: bytesToBase64(salt),
    hash,
    failedAttempts: 0,
    lockedUntil: 0,
  });
}

export function removePinForUser(uid: string): void {
  try {
    localStorage.removeItem(`${PIN_STORAGE_PREFIX}${uid}`);
  } catch {
    // Ignora
  }
}

export function getPinLockoutRemainingMs(uid: string): number {
  const rec = readRecord(uid);
  if (!rec) return 0;
  return Math.max(0, rec.lockedUntil - Date.now());
}

export async function verifyPinForUser(
  uid: string,
  pin: string
): Promise<{ ok: boolean; remainingLockMs: number; attemptsLeft: number }> {
  const rec = readRecord(uid);
  if (!rec) return { ok: true, remainingLockMs: 0, attemptsLeft: MAX_FAILED_ATTEMPTS };

  const now = Date.now();
  if (rec.lockedUntil > now) {
    return { ok: false, remainingLockMs: rec.lockedUntil - now, attemptsLeft: 0 };
  }

  const candidateHash = await hashPin(pin, base64ToBytes(rec.salt));
  if (candidateHash === rec.hash) {
    writeRecord(uid, { ...rec, failedAttempts: 0, lockedUntil: 0 });
    return { ok: true, remainingLockMs: 0, attemptsLeft: MAX_FAILED_ATTEMPTS };
  }

  const nextAttempts = rec.failedAttempts + 1;
  const lockedUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
  writeRecord(uid, {
    ...rec,
    failedAttempts: lockedUntil ? 0 : nextAttempts,
    lockedUntil,
  });

  return {
    ok: false,
    remainingLockMs: lockedUntil ? LOCKOUT_MS : 0,
    attemptsLeft: Math.max(0, MAX_FAILED_ATTEMPTS - nextAttempts),
  };
}
