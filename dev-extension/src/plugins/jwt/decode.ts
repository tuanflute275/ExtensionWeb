/**
 * Decodes a base64url-encoded string into a UTF-8 string.
 *
 * JWT segments use the base64url alphabet (RFC 4648 §5): '-' instead of '+', '_' instead of
 * '/', and no '=' padding. To decode with the platform's base64 primitive we first translate
 * back to the standard alphabet and restore padding to a multiple of 4, then run `atob()`
 * (which only ever produces a "binary string" of code points 0-255) through a `Uint8Array` +
 * `TextDecoder` so multi-byte UTF-8 payloads (accented names, emoji, CJK claims, etc.) decode
 * correctly instead of getting mangled the way `escape()`/`unescape()`-based approaches do.
 */
export function base64UrlDecode(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const paddingNeeded = (4 - (base64.length % 4)) % 4;
  const padded = base64 + '='.repeat(paddingNeeded);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export interface DecodedJwt {
  header: unknown;
  payload: unknown;
}

/**
 * Splits a compact JWT (`header.payload.signature`) and JSON-decodes the header and payload
 * segments. Returns null if either segment is missing, or if base64url-decoding or
 * JSON.parse-ing either one throws. Never verifies the signature — that requires the
 * issuer's key and is out of scope for a client-side viewer.
 */
export function decodeJwt(token: string): DecodedJwt | null {
  try {
    const parts = token.split('.');
    const rawHeader = parts[0];
    const rawPayload = parts[1];
    if (rawHeader === undefined || rawPayload === undefined) return null;

    const header: unknown = JSON.parse(base64UrlDecode(rawHeader));
    const payload: unknown = JSON.parse(base64UrlDecode(rawPayload));
    return { header, payload };
  } catch {
    return null;
  }
}
