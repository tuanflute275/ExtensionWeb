/** Strips whitespace some sources wrap base64 payloads in (line-wrapped MIME, copy/paste artifacts). */
function cleanBase64(value: string): string {
  return value.replace(/\s+/g, '');
}

function byteAt(bytes: Uint8Array, index: number): number {
  return bytes[index] ?? 0;
}

function asciiAt(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += String.fromCharCode(byteAt(bytes, start + i));
  return out;
}

/** Sniffs the decoded bytes' magic numbers to recognize the four image formats worth previewing. */
function detectImageMimeType(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 4 &&
    byteAt(bytes, 0) === 0x89 &&
    byteAt(bytes, 1) === 0x50 &&
    byteAt(bytes, 2) === 0x4e &&
    byteAt(bytes, 3) === 0x47
  ) {
    return 'image/png';
  }
  if (bytes.length >= 2 && byteAt(bytes, 0) === 0xff && byteAt(bytes, 1) === 0xd8) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 4 &&
    byteAt(bytes, 0) === 0x47 &&
    byteAt(bytes, 1) === 0x49 &&
    byteAt(bytes, 2) === 0x46 &&
    byteAt(bytes, 3) === 0x38
  ) {
    return 'image/gif';
  }
  if (bytes.length >= 12 && asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export interface DecodedImage {
  mimeType: string;
  dataUrl: string;
}

export interface DecodeResult {
  ok: boolean;
  text: string;
  error: string | null;
  image: DecodedImage | null;
}

/**
 * UTF-8-safe Base64 decode: `atob` only ever produces a "binary string" (one byte per char code),
 * so we rebuild the raw bytes ourselves and hand them to `TextDecoder` rather than relying on the
 * deprecated escape/unescape trick, which mangles anything outside the Latin-1 range.
 */
export function decodeBase64(rawInput: string): DecodeResult {
  const cleaned = cleanBase64(rawInput);
  if (!cleaned) return { ok: false, text: '', error: null, image: null };

  try {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

    const mimeType = detectImageMimeType(bytes);
    const image = mimeType ? { mimeType, dataUrl: `data:${mimeType};base64,${cleaned}` } : null;
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);

    return { ok: true, text, error: null, image };
  } catch {
    return { ok: false, text: '', error: 'Invalid Base64', image: null };
  }
}

/** UTF-8-safe Base64 encode: encode to raw UTF-8 bytes first, then map each byte to a char for `btoa`. */
export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Cheap syntactic pre-check used only to pick the popup's default tab — not a guarantee `atob` will succeed. */
export function looksLikeBase64(value: string): boolean {
  const cleaned = cleanBase64(value);
  return cleaned.length >= 8 && cleaned.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned);
}
