import { DEFAULT_SETTINGS } from '@/types';
import type { Settings } from '@/types';

/**
 * Non-sensitive configuration only (theme, auto-lock minutes, ...).
 * Uses chrome.storage.local, with a localStorage fallback so the UI can be
 * opened outside the extension (tests, `vite preview`).
 */
interface KV {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

function createKV(): KV {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const area = chrome.storage.local;
    return {
      get: async (k) => (await area.get(k))[k],
      set: (k, v) => area.set({ [k]: v }),
      remove: (k) => area.remove(k),
    };
  }
  return {
    get: async (k) => {
      try {
        const v = localStorage.getItem(`pbm:${k}`);
        return v === null ? undefined : JSON.parse(v);
      } catch {
        return undefined;
      }
    },
    set: async (k, v) => localStorage.setItem(`pbm:${k}`, JSON.stringify(v)),
    remove: async (k) => localStorage.removeItem(`pbm:${k}`),
  };
}

const kv = createKV();

export async function loadSettings(): Promise<Settings> {
  const stored = (await kv.get('settings')) as Partial<Settings> | undefined;
  const s = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  s.autoLockMinutes = Math.min(240, Math.max(1, Math.round(Number(s.autoLockMinutes) || 5)));
  if (s.theme !== 'light' && s.theme !== 'dark') s.theme = 'dark';
  if (s.openBehavior !== 'current-tab' && s.openBehavior !== 'new-tab') s.openBehavior = 'new-tab';
  s.showFavicons = Boolean(s.showFavicons);
  return s;
}

export async function saveSettings(s: Settings): Promise<void> {
  await kv.set('settings', s);
}

/** Brute-force throttle for the unlock screen. Contains no secrets. */
interface Throttle {
  failures: number;
  lockedUntil: number;
}

export async function getThrottle(): Promise<Throttle> {
  const t = (await kv.get('throttle')) as Throttle | undefined;
  return t ?? { failures: 0, lockedUntil: 0 };
}

export async function recordFailure(): Promise<Throttle> {
  const t = await getThrottle();
  t.failures += 1;
  if (t.failures >= 5) {
    const delaySec = Math.min(15 * 60, 5 * 2 ** (t.failures - 5));
    t.lockedUntil = Date.now() + delaySec * 1000;
  }
  await kv.set('throttle', t);
  return t;
}

export async function resetThrottle(): Promise<void> {
  await kv.remove('throttle');
}

export async function clearAllLocalConfig(): Promise<void> {
  await kv.remove('settings');
  await kv.remove('throttle');
}
