export interface KeyInfo { key: string; keyCode: number; location: number }

const NAMED: Record<string, KeyInfo> = {
  Space: { key: ' ', keyCode: 32, location: 0 },
  Enter: { key: 'Enter', keyCode: 13, location: 0 },
  Tab: { key: 'Tab', keyCode: 9, location: 0 },
  Escape: { key: 'Escape', keyCode: 27, location: 0 },
  Backspace: { key: 'Backspace', keyCode: 8, location: 0 },
  ArrowLeft: { key: 'ArrowLeft', keyCode: 37, location: 0 },
  ArrowUp: { key: 'ArrowUp', keyCode: 38, location: 0 },
  ArrowRight: { key: 'ArrowRight', keyCode: 39, location: 0 },
  ArrowDown: { key: 'ArrowDown', keyCode: 40, location: 0 },
  ShiftLeft: { key: 'Shift', keyCode: 16, location: 1 },
  ShiftRight: { key: 'Shift', keyCode: 16, location: 2 },
  ControlLeft: { key: 'Control', keyCode: 17, location: 1 },
  ControlRight: { key: 'Control', keyCode: 17, location: 2 },
  AltLeft: { key: 'Alt', keyCode: 18, location: 1 },
  AltRight: { key: 'Alt', keyCode: 18, location: 2 },
  Comma: { key: ',', keyCode: 188, location: 0 },
  Period: { key: '.', keyCode: 190, location: 0 },
  Slash: { key: '/', keyCode: 191, location: 0 },
  Semicolon: { key: ';', keyCode: 186, location: 0 },
  Quote: { key: '\'', keyCode: 222, location: 0 },
  /** Phím không được game gán — dùng làm phím thăm dò khi kiểm tra tương thích. */
  IntlBackslash: { key: '\\', keyCode: 226, location: 0 },
};

/** KeyboardEvent.code -> thông tin phím cũ. Trả về null nếu chưa hỗ trợ. */
export function keyInfo(code: string): KeyInfo | null {
  if (Object.hasOwn(NAMED, code)) return NAMED[code];
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return { key: m[1].toLowerCase(), keyCode: m[1].charCodeAt(0), location: 0 };
  m = /^Digit([0-9])$/.exec(code);
  if (m) return { key: m[1], keyCode: 48 + Number(m[1]), location: 0 };
  m = /^F([0-9]{1,2})$/.exec(code);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return { key: code, keyCode: 111 + Number(m[1]), location: 0 };
  m = /^Numpad([0-9])$/.exec(code);
  if (m) return { key: m[1], keyCode: 96 + Number(m[1]), location: 3 };
  if (code === 'NumpadEnter') return { key: 'Enter', keyCode: 13, location: 3 };
  return null;
}

export const isSupportedCode = (code: string): boolean => keyInfo(code) !== null;

export function formatCode(code: string): string {
  if (!code) return '—';
  const m = /^Key([A-Z])$/.exec(code) ?? /^Digit([0-9])$/.exec(code);
  if (m) return m[1];
  const map: Record<string, string> = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space',
    ShiftLeft: 'Shift trái', ShiftRight: 'Shift phải', ControlLeft: 'Ctrl trái', ControlRight: 'Ctrl phải',
    AltLeft: 'Alt trái', AltRight: 'Alt phải', Escape: 'Esc', Enter: 'Enter',
  };
  return map[code] ?? code;
}

const MOD_CODES = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight']);
export const isModifierCode = (c: string): boolean => MOD_CODES.has(c);

/** Phím tắt dạng "Ctrl+Shift+KeyX" (cùng cú pháp với game). */
export function eventToHotkey(e: KeyboardEvent): string | null {
  if (isModifierCode(e.code)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  parts.push(e.code);
  return parts.join('+');
}

export function matchesHotkey(e: KeyboardEvent, hotkey: string): boolean {
  if (!hotkey) return false;
  const parts = hotkey.split('+');
  const base = parts[parts.length - 1];
  const mods = new Set(parts.slice(0, -1));
  return e.code === base && e.ctrlKey === mods.has('Ctrl') && e.altKey === mods.has('Alt') && e.shiftKey === mods.has('Shift') && !e.metaKey;
}

export function formatHotkey(h: string): string {
  if (!h) return 'Chưa gán';
  const parts = h.split('+');
  return parts.map((p, i) => (i === parts.length - 1 ? formatCode(p) : p)).join('+');
}

/** Phần "phím gốc" của một phím tắt. */
export const hotkeyBase = (h: string): string => h.split('+').pop() ?? '';
