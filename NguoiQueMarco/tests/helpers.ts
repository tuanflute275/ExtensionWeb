import { vi } from 'vitest';
import type { DetectorLike, DetectResult } from '../src/content/GameDetector';
import type { KeyTransport } from '../src/content/InputController';
import { defaultStore } from '../src/shared/defaults';
import type { Combo, Settings } from '../src/shared/types';

export interface KeyEv { t: number; type: 'down' | 'up'; code: string; heldAfter: string[] }

/** Transport giả: ghi lại thời điểm và trạng thái phím đang giữ. */
export class FakeTransport implements KeyTransport {
  log: KeyEv[] = [];
  held = new Set<string>();
  failOn: string | null = null;
  down(code: string): void {
    if (this.failOn === code) throw new Error('boom');
    this.held.add(code);
    this.log.push({ t: Date.now(), type: 'down', code, heldAfter: [...this.held] });
  }
  up(code: string): void {
    this.held.delete(code);
    this.log.push({ t: Date.now(), type: 'up', code, heldAfter: [...this.held] });
  }
  seq(): string[] { return this.log.map((e) => `${e.type}:${e.code}`); }
  at(type: 'down' | 'up', code: string): KeyEv { return this.log.find((e) => e.type === type && e.code === code) as KeyEv; }
}

export class FakeDetector implements DetectorLike {
  state: DetectResult = { onSite: true, gameDetected: true, ready: true, focused: true, visible: true, typing: false };
  canvas = true;
  detect(): DetectResult { return { ...this.state, gameDetected: this.state.gameDetected && this.canvas }; }
  hasGameCanvas(): boolean { return this.canvas; }
}

export const store = () => defaultStore();
export const quietSettings = (over: Partial<Settings> = {}): Settings => ({ ...defaultStore().settings, jitterPct: 0, minKeyIntervalMs: 20, ...over });
export const comboById = (id: string): Combo => defaultStore().combos.find((c) => c.id === id) as Combo;

/** Cài chrome.storage giả trong bộ nhớ. */
export function installChrome() {
  const mem: Record<string, unknown> = {};
  type Listener = (c: Record<string, chrome.storage.StorageChange>, a: string) => void;
  const listeners: Listener[] = [];
  const chromeStub = {
    storage: {
      local: {
        get: vi.fn(async (key: string) => (key in mem ? { [key]: structuredClone(mem[key]) } : {})),
        set: vi.fn(async (obj: Record<string, unknown>) => {
          const ch: Record<string, chrome.storage.StorageChange> = {};
          for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: mem[k], newValue: v }; mem[k] = structuredClone(v); }
          listeners.forEach((l) => l(ch, 'local'));
        }),
      },
      onChanged: {
        addListener: (l: Listener) => listeners.push(l),
        removeListener: (l: Listener) => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); },
      },
    },
  };
  Object.assign(chromeStub, {
    runtime: {
      id: 'test-extension',
      onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
      sendMessage: vi.fn(async () => ({})),
    },
  });
  (globalThis as unknown as { chrome: unknown }).chrome = chromeStub;
  return { mem, chromeStub, listeners };
}
