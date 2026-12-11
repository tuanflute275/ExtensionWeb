import { ComboSchema, ImportFileSchema } from './schemas';
import { actionForCode, parseKeyRef, resolveKeyRef } from './keyref';
import { t } from './i18n';
import { formatCode } from './keys';
import { LIMITS } from './limits';
import { subComboProblem } from './chain';
import { MacroScheduler } from './MacroScheduler';
import { uid } from './defaults';
import type { Combo, KeyMap, Settings } from './types';

export interface Issue { level: 'error' | 'warning'; stepIndex?: number; message: string }

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** Kiểm tra dữ liệu thô của MỘT combo bằng Zod. Chuẩn hóa id/thời gian. */
export function parseCombo(input: unknown): ParseResult<Combo> {
  const r = ComboSchema.safeParse(input);
  if (!r.success) {
    return { ok: false, errors: r.error.issues.map((i) => `${i.path.join('.') || 'combo'}: ${i.message}`) };
  }
  const v = r.data as Combo;
  return { ok: true, value: { ...v, id: v.id || uid('c') } };
}

export interface ImportResult { combos: Combo[]; skipped: number; errors: string[] }

/** Nhập tệp JSON: kiểm tra kích thước, định dạng, từng combo. Combo hợp lệ luôn nhận ID mới. */
export function parseImport(text: string): ImportResult {
  if (text.length > LIMITS.MAX_IMPORT_BYTES) throw new Error(t('err.tooBig'));
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error(t('err.badJson')); }
  const f = ImportFileSchema.safeParse(data);
  if (!f.success) throw new Error(t('err.badFormat'));
  const combos: Combo[] = [];
  const errors: string[] = [];
  const idMap = new Map<string, string>(); // ID cũ → ID mới, để các combo liên hoàn vẫn nối đúng combo sau khi nhập
  f.data.combos.forEach((raw, i) => {
    const r = parseCombo(raw);
    if (!r.ok) { errors.push(`#${i + 1}: ${r.errors[0]}`); return; }
    const now = Date.now();
    const id = uid('c');
    idMap.set(r.value.id, id);
    combos.push({
      ...r.value,
      id,
      steps: r.value.steps.map((s) => ({ ...s, id: uid('s') })),
      sample: false,
      hotkey: '', // phím tắt do người dùng gán lại, tránh trùng với combo đang có
      verified: false, // combo nhập từ ngoài luôn phải được kiểm chứng lại
      createdAt: now,
      updatedAt: now,
    });
  });
  for (const c of combos) {
    c.steps = c.steps.map((s) => (s.type === 'combo' && s.comboId && idMap.has(s.comboId) ? { ...s, comboId: idMap.get(s.comboId) } : s));
  }
  return { combos, skipped: errors.length, errors };
}

export function exportCombos(combos: Combo[]): string {
  return JSON.stringify({ sfca: 2, combos }, null, 2);
}

/** Phân tích ngữ nghĩa: lỗi chặn chạy (error) và cảnh báo (warning). */
export function lintCombo(combo: Combo, keyMap: KeyMap, settings?: Settings, library: Combo[] = []): Issue[] {
  const issues: Issue[] = [];
  const active = combo.steps.map((s, i) => ({ s, i })).filter((x) => x.s.enabled);
  if (active.length === 0) issues.push({ level: 'error', message: t('err.noSteps') });

  const held = new Set<string>();
  let charged = false;
  for (const { s, i } of active) {
    const n = i + 1;
    if (s.type === 'combo') {
      const problem = subComboProblem(s, combo, library);
      if (problem) issues.push({ level: 'error', stepIndex: i, message: `${t('step.combo')} (thao tác ${n}): ${problem}` });
      continue;
    }
    if (s.type !== 'wait' && s.keys.length === 0) { issues.push({ level: 'error', stepIndex: i, message: t('err.noKeys', { n }) }); continue; }
    const codes: string[] = [];
    for (const ref of s.keys) {
      const c = parseKeyRef(ref) ? resolveKeyRef(ref, keyMap) : null;
      if (!c) { issues.push({ level: 'error', stepIndex: i, message: t('err.unmapped', { n, key: ref.split(':')[1] ?? ref }) }); continue; }
      codes.push(c);
    }
    if (new Set(codes).size !== codes.length) issues.push({ level: 'warning', stepIndex: i, message: t('warn.dupKeys', { n }) });
    if (s.holdMs > LIMITS.MAX_HOLD_MS) issues.push({ level: 'warning', stepIndex: i, message: t('warn.holdClamped', { n, max: LIMITS.MAX_HOLD_MS }) });

    const isCharge = (c: string) => actionForCode(c, keyMap) === 'charge';
    const isSkill = (c: string) => { const a = actionForCode(c, keyMap); return a === 'skill1' || a === 'skill2' || a === 'ultimate'; };

    if (codes.some(isCharge)) {
      // Gồng phải GIỮ phím một lúc mới có khí; nhấn nhanh không đủ.
      // Nhấn nhanh L khi bị đánh là PHÁ COMBO (hợp lệ); chỉ cảnh báo nếu phía sau còn dùng kỹ năng cần khí.
      const skillLater = active.some((x) => x.i > i && x.s.keys.some((r) => { const c = resolveKeyRef(r, keyMap); return c !== null && isSkill(c); }));
      if (s.type === 'tap' && skillLater) issues.push({ level: 'warning', stepIndex: i, message: t('warn.chargeTap', { n }) });
      else if (s.type === 'hold' || s.type === 'keyDown' || s.type === 'chord' || s.type === 'simultaneous') charged = true;
    }
    const isDir = (c: string) => { const a = actionForCode(c, keyMap); return a === 'left' || a === 'right' || a === 'jump' || a === 'block'; };
    const isDash = (c: string) => actionForCode(c, keyMap) === 'dash';
    if (codes.some(isDash) && !codes.some(isDir)) issues.push({ level: 'warning', stepIndex: i, message: t('warn.dashNoDir', { n }) });
    if (codes.some((c) => actionForCode(c, keyMap) === 'lucky') && (s.type === 'tap' || s.holdMs < 3000)) {
      issues.push({ level: 'warning', stepIndex: i, message: t('warn.luckyHold', { n }) });
    }
    if (codes.some(isSkill) && !charged) issues.push({ level: 'warning', stepIndex: i, message: t('warn.skillNoCharge', { n }) });

    if (s.type === 'keyDown') codes.forEach((c) => held.add(c));
    if (s.type === 'keyUp') {
      for (const c of codes) {
        if (!held.has(c)) issues.push({ level: 'warning', stepIndex: i, message: t('warn.keyUpNoDown', { n, key: formatCode(c) }) });
        held.delete(c);
      }
    }
  }
  for (const c of held) issues.push({ level: 'warning', message: t('warn.keyDownNoUp', { n: '*', key: formatCode(c) }) });

  if (!issues.some((x) => x.level === 'error')) {
    try {
      const total = new MacroScheduler().estimateMs(combo, keyMap, settings ?? ({ speed: 1, extraDelayMs: 0, holdScale: 1, jitterPct: 0, minKeyIntervalMs: 30 } as Settings), library);
      if (total > LIMITS.MAX_RUN_SECONDS * 1000) issues.push({ level: 'error', message: t('err.tooLong', { s: LIMITS.MAX_RUN_SECONDS }) });
    } catch (e) {
      issues.push({ level: 'error', message: e instanceof Error ? e.message : String(e) }); // vd. combo con có phím chưa gán
    }
  }
  if (combo.sample && !combo.verified) issues.push({ level: 'warning', message: t('warn.sample') });
  return issues;
}

export const hasErrors = (issues: Issue[]): boolean => issues.some((i) => i.level === 'error');
