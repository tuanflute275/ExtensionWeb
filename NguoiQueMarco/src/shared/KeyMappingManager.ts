import { ACTION_IDS, cloneKeyMap, DEFAULT_KEYMAP } from './defaults';
import { hotkeyBase } from './keys';
import type { ActionId, Combo, KeyMap, Settings } from './types';

export type HotkeyOwner = { kind: 'stop' } | { kind: 'pause' } | { kind: 'combo'; id: string };
/** Phím trình duyệt dùng (tải lại, toàn màn hình, công cụ dev). */
const RESERVED_HOTKEYS = new Set(['F5', 'F11', 'F12']);

export interface KeyConflict { code: string; actions: ActionId[] }

export const KeyMappingManager = {
  setPrimary(map: KeyMap, action: ActionId, code: string): KeyMap {
    const m = cloneKeyMap(map);
    m[action].primary = code;
    m[action].alt = m[action].alt.filter((c) => c !== code); // phím phụ không được trùng phím chính
    return m;
  },

  addAlt(map: KeyMap, action: ActionId, code: string): KeyMap {
    const m = cloneKeyMap(map);
    if (code !== m[action].primary && !m[action].alt.includes(code) && m[action].alt.length < 4) m[action].alt.push(code);
    return m;
  },

  removeAlt(map: KeyMap, action: ActionId, code: string): KeyMap {
    const m = cloneKeyMap(map);
    m[action].alt = m[action].alt.filter((c) => c !== code);
    return m;
  },

  reset(): KeyMap {
    return cloneKeyMap(DEFAULT_KEYMAP);
  },

  /** Các phím CHÍNH dùng chung cho nhiều hành động. */
  conflicts(map: KeyMap): KeyConflict[] {
    const by = new Map<string, ActionId[]>();
    for (const a of ACTION_IDS) by.set(map[a].primary, [...(by.get(map[a].primary) ?? []), a]);
    return [...by.entries()].filter(([, v]) => v.length > 1).map(([code, actions]) => ({ code, actions }));
  },

  /** Mọi mã phím game đang dùng (chính + phụ). */
  gameCodes(map: KeyMap): Set<string> {
    const s = new Set<string>();
    for (const a of ACTION_IDS) { s.add(map[a].primary); map[a].alt.forEach((c) => s.add(c)); }
    return s;
  },

  /** Lỗi nếu phím tắt trùng phím tắt khác / phím game / phím của trình duyệt; ngược lại null. */
  hotkeyProblem(hotkey: string, owner: HotkeyOwner, settings: Settings, combos: Combo[], map: KeyMap): 'dup' | 'game' | 'reserved' | null {
    if (!hotkey) return null;
    const taken = [
      ...(owner.kind === 'stop' ? [] : [settings.hotkeys.stop]),
      ...(owner.kind === 'pause' ? [] : [settings.hotkeys.pause]),
      ...combos.filter((c) => !(owner.kind === 'combo' && owner.id === c.id)).map((c) => c.hotkey),
    ];
    if (taken.includes(hotkey)) return 'dup';
    if (RESERVED_HOTKEYS.has(hotkey)) return 'reserved';
    if (!hotkey.includes('+') && KeyMappingManager.gameCodes(map).has(hotkeyBase(hotkey))) return 'game';
    return null;
  },
};
