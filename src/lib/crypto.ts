/**
 * Encriptação Ponta-a-Ponta (E2EE) para comprovativos no cliente.
 * Algoritmo: AES-GCM 256-bit com derivação de chave PBKDF2-SHA256 (210.000 iterações).
 * A chave secreta da casa NUNCA é enviada para o servidor/Firestore.
 */

const PBKDF2_ITERATIONS = 210_000;
const ENVELOPE_PREFIX = 'enc:v1:';
const SESSION_KEY_PREFIX = 'radar_vault_session_';
const LOCAL_KEY_PREFIX = 'radar_vault_local_';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encripta os bytes binários de um ficheiro diretamente em AES-GCM 256-bit.
 * Formato compacto: "enc:v1:<salt_b64>:<iv_b64>:<ciphertext_b64>"
 */
export async function encryptFileToEnvelope(file: File, passphrase: string): Promise<string> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 4) {
    throw new Error('A chave secreta do cofre deve ter pelo menos 4 caracteres.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(trimmed, salt);
  const plainBuffer = await file.arrayBuffer();

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plainBuffer
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  return `${ENVELOPE_PREFIX}${bytesToBase64(salt)}:${bytesToBase64(iv)}:${bytesToBase64(cipherBytes)}`;
}

/**
 * Desencripta um envelope "enc:v1:..." e devolve um Blob com o tipo MIME original.
 */
export async function decryptEnvelopeToBlob(
  envelope: string,
  contentType: string,
  passphrase: string
): Promise<Blob> {
  if (!envelope.startsWith(ENVELOPE_PREFIX)) {
    throw new Error('Formato de comprovativo encriptado inválido.');
  }

  const parts = envelope.slice(ENVELOPE_PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Envelope encriptado corrompido.');
  }

  const [saltB64, ivB64, cipherB64] = parts;
  const salt = base64ToBytes(saltB64);
  const iv = base64ToBytes(ivB64);
  const cipherBytes = base64ToBytes(cipherB64);

  const key = await deriveAesKey(passphrase.trim(), salt);

  try {
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );
    return new Blob([plainBuffer], { type: contentType || 'application/octet-stream' });
  } catch {
    throw new Error('Chave secreta do cofre incorreta.');
  }
}

export function isEncryptedEnvelope(value: string): boolean {
  return value.startsWith(ENVELOPE_PREFIX);
}

// --- Gestão local da Chave Secreta do Cofre (nunca sai do dispositivo) ---

export function getSavedVaultPassphrase(householdId: string): string | null {
  try {
    return (
      sessionStorage.getItem(`${SESSION_KEY_PREFIX}${householdId}`) ??
      localStorage.getItem(`${LOCAL_KEY_PREFIX}${householdId}`)
    );
  } catch {
    return null;
  }
}

export function isVaultRememberedOnDevice(householdId: string): boolean {
  try {
    return Boolean(localStorage.getItem(`${LOCAL_KEY_PREFIX}${householdId}`));
  } catch {
    return false;
  }
}

export function saveVaultPassphrase(
  householdId: string,
  passphrase: string,
  rememberOnDevice: boolean
): void {
  const cleaned = passphrase.trim();
  try {
    sessionStorage.setItem(`${SESSION_KEY_PREFIX}${householdId}`, cleaned);
    if (rememberOnDevice) {
      localStorage.setItem(`${LOCAL_KEY_PREFIX}${householdId}`, cleaned);
    } else {
      localStorage.removeItem(`${LOCAL_KEY_PREFIX}${householdId}`);
    }
  } catch {
    // Ignora restrições de storage privado
  }
}

export function clearAllVaultPassphrases(): void {
  try {
    for (const store of [sessionStorage, localStorage]) {
      const toRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && (key.startsWith(SESSION_KEY_PREFIX) || key.startsWith(LOCAL_KEY_PREFIX))) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => store.removeItem(k));
    }
  } catch {
    // Ignora
  }
}
