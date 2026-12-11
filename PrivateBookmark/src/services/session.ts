/**
 * In-memory session. The data-encryption key lives only here, as a
 * non-extractable CryptoKey, and is never written to any storage.
 * Closing the popup / tab destroys this module state, which locks the vault.
 */
let dek: CryptoKey | null = null;
let startedAt = 0;
const listeners = new Set<() => void>();

const channel: BroadcastChannel | null =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pbm-session') : null;

channel?.addEventListener('message', (e: MessageEvent) => {
  if (e.data === 'lock') clearLocal();
});

function clearLocal(): void {
  const wasUnlocked = dek !== null;
  dek = null;
  startedAt = 0;
  if (wasUnlocked) listeners.forEach((l) => l());
}

export function setKey(key: CryptoKey): void {
  dek = key;
  startedAt = Date.now();
}

export function getKey(): CryptoKey {
  if (!dek) throw new Error('Kho dữ liệu đang bị khóa');
  return dek;
}

export const isUnlocked = (): boolean => dek !== null;
export const sessionStartedAt = (): number => startedAt;

/** Locks this context and every other open popup / dashboard tab. */
export function lockEverywhere(): void {
  clearLocal();
  channel?.postMessage('lock');
}

export function onLocked(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
