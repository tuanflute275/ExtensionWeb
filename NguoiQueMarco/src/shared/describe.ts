import { actionLabel, stepTypeLabel, t } from './i18n';
import { formatCode } from './keys';
import { parseKeyRef } from './keyref';
import type { Combo, ComboStep, KeyMap, KeyRef, StepType } from './types';

/** Tên phím dễ đọc: "Nhảy [W]" cho hành động, "[X]" cho phím cố định. */
export function keyRefLabel(ref: KeyRef, map: KeyMap): string {
  const p = parseKeyRef(ref);
  if (!p) return '?';
  return p.kind === 'action' ? `${actionLabel(p.action)} [${formatCode(map[p.action].primary)}]` : `[${formatCode(p.code)}]`;
}

/** Mô tả một thao tác bằng câu tiếng Việt (dùng cho phần xem trước). */
export function describeStep(step: ComboStep, map: KeyMap, library: Combo[] = []): string {
  if (step.type === 'combo') {
    const name = library.find((c) => c.id === step.comboId)?.name ?? '?';
    return t('desc.combo', { name }) + (step.waitMs > 0 ? t('desc.thenWait', { wait: step.waitMs }) : '') + (step.enabled ? '' : ` ${t('desc.disabled')}`);
  }
  const keys = step.keys.map((k) => keyRefLabel(k, map)).join(' + ');
  const base = t(`desc.${step.type}`, { keys, hold: step.holdMs, wait: step.waitMs });
  const tail = step.type !== 'wait' && step.waitMs > 0 ? t('desc.thenWait', { wait: step.waitMs }) : '';
  return base + tail + (step.enabled ? '' : ` ${t('desc.disabled')}`);
}

/** Thao tác đang chạy, dùng cho bảng nổi. */
export function describeLive(type: StepType | null, codes: string[]): string {
  if (!type) return '—';
  const keys = codes.map(formatCode).join(' + ');
  return keys ? `${stepTypeLabel(type)}: ${keys}` : stepTypeLabel(type);
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  return s < 60 ? `${s.toFixed(1)} giây` : `${Math.floor(s / 60)} phút ${Math.round(s % 60)} giây`;
}
