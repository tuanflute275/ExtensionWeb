import SparkMD5 from 'spark-md5';

/** Synchronous MD5 digest (SparkMD5 has no async variant — MD5 is cheap enough not to need one). */
export function hashMd5(text: string): string {
  return SparkMD5.hash(text);
}

async function digestHex(algorithm: 'SHA-1' | 'SHA-256', text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest(algorithm, bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashSha1(text: string): Promise<string> {
  return digestHex('SHA-1', text);
}

export function hashSha256(text: string): Promise<string> {
  return digestHex('SHA-256', text);
}

export interface HashResults {
  md5: string;
  sha1: string;
  sha256: string;
}

/** Computes all three digests for the popup's live-preview panel in one call. */
export async function computeAllHashes(text: string): Promise<HashResults> {
  const [sha1, sha256] = await Promise.all([hashSha1(text), hashSha256(text)]);
  return { md5: hashMd5(text), sha1, sha256 };
}
