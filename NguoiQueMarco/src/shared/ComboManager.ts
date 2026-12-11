import { HOTKEY_POOL, makeStep, uid } from './defaults';
import { clamp, LIMITS } from './limits';
import type { Combo, ComboCategory, ComboStep, Settings, StepType } from './types';

/** Thao tác thuần trên combo. Việc lưu trữ do nơi gọi đảm nhiệm (StorageManager). */
export const ComboManager = {
  create(name = 'Combo mới', category: ComboCategory = 'custom'): Combo {
    const now = Date.now();
    return { id: uid('c'), name, description: '', category, steps: [makeStep('tap', ['action:attack'])], repeat: 1, createdAt: now, updatedAt: now, verified: false, sample: false, hotkey: '' };
  },

  /** Phím tắt đầu tiên trong danh sách tự gán chưa bị combo/phím điều khiển nào dùng; rỗng nếu hết. */
  freeHotkey(combos: Combo[], settings: Pick<Settings, 'hotkeys'>): string {
    const used = new Set<string>([settings.hotkeys.stop, settings.hotkeys.pause, ...combos.map((c) => c.hotkey)]);
    return HOTKEY_POOL.find((h) => !used.has(h)) ?? '';
  },

  duplicate(c: Combo): Combo {
    const now = Date.now();
    return { ...c, id: uid('c'), name: `${c.name} (bản sao)`, sample: false, verified: false, hotkey: '', createdAt: now, updatedAt: now, steps: c.steps.map((s) => ({ ...s, keys: [...s.keys], id: uid('s') })) };
  },

  /** Combo liên hoàn: nối sẵn tối đa 2 combo đầu tiên trong thư viện (người dùng đổi lại được). */
  createChain(name: string, library: Combo[]): Combo {
    const now = Date.now();
    const subs = library.filter((c) => c.category !== 'chain').slice(0, 2);
    const steps = subs.length ? subs.map((c) => makeStep('combo', [], { comboId: c.id })) : [makeStep('wait', [])];
    return { id: uid('c'), name, description: '', category: 'chain', steps, repeat: 1, createdAt: now, updatedAt: now, verified: false, sample: false, hotkey: '' };
  },

  addStep(c: Combo, type: StepType = 'tap', library: Combo[] = []): Combo {
    if (c.steps.length >= LIMITS.MAX_STEPS) return c;
    const noKeys = type === 'wait' || type === 'combo';
    const comboId = type === 'combo' ? library.find((x) => x.id !== c.id)?.id : undefined;
    return { ...c, steps: [...c.steps, makeStep(type, noKeys ? [] : ['action:attack'], comboId ? { comboId } : {})] };
  },

  removeStep(c: Combo, stepId: string): Combo {
    return { ...c, steps: c.steps.filter((s) => s.id !== stepId) };
  },

  updateStep(c: Combo, stepId: string, patch: Partial<ComboStep>): Combo {
    return { ...c, steps: c.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)) };
  },

  moveStep(c: Combo, from: number, to: number): Combo {
    if (from === to || from < 0 || to < 0 || from >= c.steps.length || to >= c.steps.length) return c;
    const steps = c.steps.slice();
    const [m] = steps.splice(from, 1);
    steps.splice(to, 0, m);
    return { ...c, steps };
  },

  /** Ép dữ liệu vào khoảng an toàn trước khi lưu. */
  normalize(c: Combo): Combo {
    const steps = c.steps.slice(0, LIMITS.MAX_STEPS).map((s) => ({
      ...s,
      holdMs: clamp(Math.round(s.holdMs), s.type === 'keyDown' || s.type === 'keyUp' || s.type === 'wait' || s.type === 'combo' ? 0 : LIMITS.MIN_HOLD_MS, LIMITS.MAX_HOLD_MS),
      waitMs: clamp(Math.round(s.waitMs), 0, LIMITS.MAX_WAIT_MS),
    }));
    return { ...c, name: c.name.trim() || 'Combo', repeat: clamp(Math.round(c.repeat), 1, LIMITS.MAX_REPEAT), steps, updatedAt: Date.now() };
  },
};
