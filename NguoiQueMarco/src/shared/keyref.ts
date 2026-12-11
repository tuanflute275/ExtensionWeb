import { ACTION_IDS } from './defaults';
import { isSupportedCode } from './keys';
import type { ActionId, KeyMap, KeyRef } from './types';

export const actionRef = (a: ActionId): KeyRef => `action:${a}`;
export const codeRef = (c: string): KeyRef => `code:${c}`;

export type ParsedRef = { kind: 'action'; action: ActionId } | { kind: 'code'; code: string };

export function parseKeyRef(ref: KeyRef): ParsedRef | null {
  const i = ref.indexOf(':');
  if (i < 0) return null;
  const kind = ref.slice(0, i);
  const val = ref.slice(i + 1);
  if (kind === 'action' && (ACTION_IDS as string[]).includes(val)) return { kind: 'action', action: val as ActionId };
  if (kind === 'code' && isSupportedCode(val)) return { kind: 'code', code: val };
  return null;
}

/** Luôn dùng phím chính (primary). Phím phụ không bao giờ được gửi. */
export function resolveKeyRef(ref: KeyRef, map: KeyMap): string | null {
  const p = parseKeyRef(ref);
  if (!p) return null;
  return p.kind === 'code' ? p.code : map[p.action]?.primary || null;
}

/** Nếu một mã phím trùng phím chính của hành động nào đó thì trả về hành động đó. */
export function actionForCode(code: string, map: KeyMap): ActionId | null {
  return (ACTION_IDS.find((a) => map[a].primary === code) as ActionId | undefined) ?? null;
}
