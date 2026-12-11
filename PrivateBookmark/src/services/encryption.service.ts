import type { EncryptedBlob } from '@/database/schemas';
import { b64ToBytes, base32ToBytes, bytesToB64, bytesToBase32 } from '@/utils/encoding';

export const CRYPTO_VERSION = 1;
export const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const RECOVERY_BYTES = 20; // 160 bits -> 32 base32 chars

const enc = new TextEncoder();
const dec = new TextDecoder();

export class DecryptionError extends Error {
  constructor() {
    super('Decryption failed');
  }
}

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(n));
  crypto.getRandomValues(out);
  return out;
}

export const newSalt = (): string => bytesToB64(randomBytes(SALT_BYTES));

/** KEK from the master password: PBKDF2-HMAC-SHA256 with a random per-vault salt. */
export async function deriveKekFromPassword(
  password: string,
  saltB64: string,
  iterations: number,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(saltB64), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Recovery keys carry 160 bits of entropy, so HKDF is enough (no stretching needed). */
export async function deriveKekFromRecoveryKey(recoveryKey: string, saltB64: string): Promise<CryptoKey> {
  const raw = base32ToBytes(recoveryKey);
  if (raw.length !== RECOVERY_BYTES) throw new DecryptionError();
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  raw.fill(0);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: b64ToBytes(saltB64), info: enc.encode('pbm-recovery-v1') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function generateRecoveryKey(): string {
  const raw = randomBytes(RECOVERY_BYTES);
  const s = bytesToBase32(raw);
  raw.fill(0);
  return (s.match(/.{1,4}/g) ?? []).join('-');
}

/** Fresh random data-encryption key. Extractable only so it can be wrapped once. */
export function generateRawDek(): Uint8Array<ArrayBuffer> {
  return randomBytes(32);
}

export async function importDek(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptBytes(key: CryptoKey, data: Uint8Array<ArrayBuffer>, aad: string): Promise<EncryptedBlob> {
  const iv = randomBytes(IV_BYTES);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, data);
  return { v: CRYPTO_VERSION, iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
}

async function decryptBytes(key: CryptoKey, blob: EncryptedBlob, aad: string): Promise<Uint8Array<ArrayBuffer>> {
  if (blob.v !== CRYPTO_VERSION) throw new Error(`Unsupported crypto version ${blob.v}`);
  try {
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(blob.iv), additionalData: enc.encode(aad) },
      key,
      b64ToBytes(blob.ct),
    );
    return new Uint8Array(pt);
  } catch {
    throw new DecryptionError(); // wrong key or tampered data
  }
}

export const DEK_AAD = 'vault:dek';
export const RECOVERY_AAD = 'vault:dek-recovery';

export const wrapDek = (kek: CryptoKey, rawDek: Uint8Array<ArrayBuffer>, aad: string) =>
  encryptBytes(kek, rawDek, aad);

export const unwrapDek = (kek: CryptoKey, blob: EncryptedBlob, aad: string) => decryptBytes(kek, blob, aad);

/** Records are bound to "<store>:<id>" via AAD so ciphertexts cannot be swapped between records. */
export async function encryptJson(key: CryptoKey, value: unknown, aad: string): Promise<EncryptedBlob> {
  return encryptBytes(key, enc.encode(JSON.stringify(value)), aad);
}

export async function decryptJson<T>(key: CryptoKey, blob: EncryptedBlob, aad: string): Promise<T> {
  const bytes = await decryptBytes(key, blob, aad);
  try {
    return JSON.parse(dec.decode(bytes)) as T;
  } finally {
    bytes.fill(0);
  }
}
