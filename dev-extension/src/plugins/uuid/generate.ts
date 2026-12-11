import { nanoid } from 'nanoid';

export function generateUuidV4(): string {
  return crypto.randomUUID();
}

/**
 * UUID v7 (draft RFC 9562): 48-bit big-endian Unix ms timestamp, a 4-bit version (0x7),
 * 12 random bits, a 2-bit variant (0b10), and 62 more random bits. Time-ordered, so IDs
 * generated later sort later — the main reason teams reach for v7 over v4 for DB keys.
 */
export function generateUuidV7(): string {
  const timestamp = BigInt(Date.now());
  const randA = crypto.getRandomValues(new Uint8Array(2));
  const randB = crypto.getRandomValues(new Uint8Array(8));

  const bytes = new Uint8Array(16);
  bytes[0] = Number((timestamp >> 40n) & 0xffn);
  bytes[1] = Number((timestamp >> 32n) & 0xffn);
  bytes[2] = Number((timestamp >> 24n) & 0xffn);
  bytes[3] = Number((timestamp >> 16n) & 0xffn);
  bytes[4] = Number((timestamp >> 8n) & 0xffn);
  bytes[5] = Number(timestamp & 0xffn);
  bytes[6] = 0x70 | ((randA[0] ?? 0) & 0x0f);
  bytes[7] = randA[1] ?? 0;
  bytes[8] = 0x80 | ((randB[0] ?? 0) & 0x3f);
  bytes.set(randB.slice(1), 9);

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateNanoId(size = 21): string {
  return nanoid(size);
}

/** Extracts the embedded timestamp from a time-ordered UUID v7, or null if not a v7 id. */
export function decodeUuidV7Timestamp(uuid: string): Date | null {
  const hex = uuid.replace(/-/g, '');
  if (hex.length !== 32 || hex[12] !== '7') return null;
  const ms = parseInt(hex.slice(0, 12), 16);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

/** MongoDB ObjectId embeds a 4-byte (seconds-resolution) creation timestamp in its first 8 hex chars. */
export function decodeMongoIdTimestamp(objectId: string): Date | null {
  if (!/^[0-9a-f]{24}$/i.test(objectId)) return null;
  const seconds = parseInt(objectId.slice(0, 8), 16);
  return Number.isFinite(seconds) ? new Date(seconds * 1000) : null;
}
