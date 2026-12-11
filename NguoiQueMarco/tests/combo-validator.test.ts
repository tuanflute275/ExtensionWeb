import { describe, expect, it } from 'vitest';
import { ComboManager } from '../src/shared/ComboManager';
import { exportCombos, hasErrors, lintCombo, parseCombo, parseImport } from '../src/shared/ComboValidator';
import { defaultStore, makeStep } from '../src/shared/defaults';
import { t } from '../src/shared/i18n';
import { KeyMappingManager } from '../src/shared/KeyMappingManager';
import { LIMITS } from '../src/shared/limits';
import type { Combo, ComboStep } from '../src/shared/types';
import { comboById } from './helpers';

const keyMap = defaultStore().keyMap;
const mk = (steps: ComboStep[]): Combo => ({ ...ComboManager.create('thử'), steps });
const msgs = (c: Combo) => lintCombo(c, keyMap).map((i) => i.message);

describe('parseCombo — kiểm tra dữ liệu combo bằng Zod', () => {
  const ok = () => JSON.parse(JSON.stringify(comboById('seed_basic')));

  it('chấp nhận combo hợp lệ', () => { expect(parseCombo(ok()).ok).toBe(true); });
  it('thêm giá trị mặc định cho trường thiếu', () => {
    const r = parseCombo({ name: 'A', steps: [] });
    expect(r.ok && r.value.repeat).toBe(1);
    expect(r.ok && r.value.category).toBe('custom');
    expect(r.ok && r.value.verified).toBe(false);
  });
  it('từ chối tên rỗng', () => { const c = ok(); c.name = '  '; expect(parseCombo(c).ok).toBe(false); });
  it('từ chối danh mục lạ', () => { const c = ok(); c.category = 'hack'; expect(parseCombo(c).ok).toBe(false); });
  it('từ chối loại thao tác lạ', () => { const c = ok(); c.steps[0].type = 'spam'; expect(parseCombo(c).ok).toBe(false); });
  it('từ chối thời gian giữ vượt giới hạn', () => { const c = ok(); c.steps[0].holdMs = LIMITS.MAX_HOLD_MS + 1; expect(parseCombo(c).ok).toBe(false); });
  it('từ chối thời gian giữ quá ngắn với thao tác nhấn', () => { const c = ok(); c.steps[0].type = 'tap'; c.steps[0].holdMs = 1; expect(parseCombo(c).ok).toBe(false); });
  it('từ chối thời gian chờ âm hoặc quá lớn', () => {
    const c = ok(); c.steps[0].waitMs = -1; expect(parseCombo(c).ok).toBe(false);
    const d = ok(); d.steps[0].waitMs = LIMITS.MAX_WAIT_MS + 1; expect(parseCombo(d).ok).toBe(false);
  });
  it('từ chối tham chiếu phím không hợp lệ', () => {
    for (const bad of ['jump', 'action:nope', 'code:Bogus', 'x:y', '']) {
      const c = ok(); c.steps[0].keys = [bad]; expect(parseCombo(c).ok, bad).toBe(false);
    }
  });
  it('số phím phải khớp loại thao tác', () => {
    const c = ok(); c.steps[0].type = 'chord'; c.steps[0].keys = ['action:jump']; expect(parseCombo(c).ok).toBe(false);
    const d = ok(); d.steps[0].type = 'tap'; d.steps[0].keys = ['action:jump', 'action:attack']; expect(parseCombo(d).ok).toBe(false);
    const e = ok(); e.steps[0].type = 'wait'; e.steps[0].keys = ['action:jump']; expect(parseCombo(e).ok).toBe(false);
  });
  it('từ chối số lần lặp ngoài khoảng', () => {
    const c = ok(); c.repeat = 0; expect(parseCombo(c).ok).toBe(false);
    const d = ok(); d.repeat = LIMITS.MAX_REPEAT + 1; expect(parseCombo(d).ok).toBe(false);
  });
  it('từ chối quá nhiều thao tác', () => {
    const c = ok(); c.steps = Array.from({ length: LIMITS.MAX_STEPS + 1 }, () => c.steps[0]); expect(parseCombo(c).ok).toBe(false);
  });
  it('từ chối dữ liệu không phải object', () => {
    for (const v of [null, 5, 'x', []]) expect(parseCombo(v).ok).toBe(false);
  });
});

describe('parseImport — nhập JSON', () => {
  const file = (combos: unknown[]) => JSON.stringify({ sfca: 2, combos });

  it('nhập combo hợp lệ: cấp ID mới, bỏ cờ mẫu/đã kiểm chứng', () => {
    const src = { ...comboById('seed_basic'), verified: true };
    const r = parseImport(exportCombos([src]));
    expect(r.combos).toHaveLength(1);
    expect(r.combos[0].id).not.toBe(src.id);
    expect(r.combos[0].steps[0].id).not.toBe(src.steps[0].id);
    expect(r.combos[0].verified).toBe(false);
    expect(r.combos[0].sample).toBe(false);
  });
  it('bỏ qua combo hỏng nhưng vẫn nhập combo tốt', () => {
    const r = parseImport(file([comboById('seed_basic'), { name: '', steps: [] }, 5]));
    expect(r.combos).toHaveLength(1);
    expect(r.skipped).toBe(2);
    expect(r.errors).toHaveLength(2);
  });
  it('từ chối JSON hỏng', () => { expect(() => parseImport('{không phải json')).toThrow(t('err.badJson')); });
  it('từ chối sai định dạng', () => {
    expect(() => parseImport('[]')).toThrow(t('err.badFormat'));
    expect(() => parseImport(JSON.stringify({ sfca: 1, combos: [] }))).toThrow(t('err.badFormat'));
    expect(() => parseImport(JSON.stringify({ sfca: 2 }))).toThrow(t('err.badFormat'));
  });
  it('từ chối tệp quá lớn', () => { expect(() => parseImport(' '.repeat(LIMITS.MAX_IMPORT_BYTES + 1))).toThrow(t('err.tooBig')); });
  it('từ chối quá nhiều combo', () => {
    expect(() => parseImport(file(Array.from({ length: LIMITS.MAX_COMBOS + 1 }, () => ({}))))).toThrow(t('err.badFormat'));
  });
  it('xuất rồi nhập lại giữ nguyên nội dung thao tác', () => {
    const src = comboById('seed_break_guard');
    const back = parseImport(exportCombos([src])).combos[0];
    expect(back.steps.map((s) => [s.type, s.keys, s.holdMs, s.waitMs])).toEqual(src.steps.map((s) => [s.type, s.keys, s.holdMs, s.waitMs]));
  });
});

describe('lintCombo — phân tích ngữ nghĩa', () => {
  it('combo mẫu không có lỗi chặn chạy', () => {
    const lib = defaultStore().combos;
    for (const c of lib) expect(hasErrors(lintCombo(c, keyMap, undefined, lib)), c.name).toBe(false);
  });
  it('tất cả thao tác bị tắt là lỗi', () => {
    expect(hasErrors(lintCombo(mk([makeStep('tap', ['action:attack'], { enabled: false })]), keyMap))).toBe(true);
  });
  it('thao tác không có phím là lỗi', () => {
    expect(hasErrors(lintCombo(mk([makeStep('tap', [])]), keyMap))).toBe(true);
  });
  it('phím tham chiếu không hợp lệ là lỗi', () => {
    expect(hasErrors(lintCombo(mk([makeStep('tap', ['action:ghost'])]), keyMap))).toBe(true);
  });
  it('combo dài hơn giới hạn thời gian là lỗi', () => {
    const steps = Array.from({ length: 80 }, () => makeStep('wait', [], { waitMs: 5000 }));
    expect(msgs(mk(steps))).toContain(t('err.tooLong', { s: LIMITS.MAX_RUN_SECONDS }));
  });
  it('nhả phím chưa từng giữ → cảnh báo', () => {
    expect(msgs(mk([makeStep('keyUp', ['action:block'])])).join('|')).toContain('nhả');
  });
  it('giữ phím mà không nhả → cảnh báo tự nhả', () => {
    expect(msgs(mk([makeStep('keyDown', ['action:block'])])).join('|')).toContain('tự nhả');
  });
  it('dùng kỹ năng mà chưa gồng → cảnh báo; gồng bằng GIỮ phím thì hết cảnh báo', () => {
    const noCharge = mk([makeStep('tap', ['action:skill1'])]);
    expect(msgs(noCharge).some((m) => m.includes('gồng'))).toBe(true);
    const charged = mk([makeStep('hold', ['action:charge'], { holdMs: 1500 }), makeStep('tap', ['action:skill1'])]);
    expect(msgs(charged).some((m) => m.includes('chưa có bước gồng'))).toBe(false);
  });
  it('gồng bằng nhấn nhanh → cảnh báo (phải giữ phím mới có khí)', () => {
    const c = mk([makeStep('tap', ['action:charge']), makeStep('tap', ['action:skill1'])]);
    const m = msgs(c);
    expect(m.some((x) => x.includes('giữ phím một lúc'))).toBe(true);
    expect(m.some((x) => x.includes('chưa có bước gồng'))).toBe(true); // nhấn nhanh không tính là đã gồng
  });
  it('nhấn nhanh L để phá combo rồi đánh: không bị cảnh báo gồng', () => {
    const m = msgs(comboById('seed_break_combo'));
    expect(m.some((x) => x.includes('Gồng') || x.includes('gồng'))).toBe(false);
  });
  it('lướt không kèm hướng → cảnh báo; lướt kèm hướng thì không', () => {
    expect(msgs(mk([makeStep('tap', ['action:dash'])])).some((m) => m.includes('Lướt cần kèm'))).toBe(true);
    expect(msgs(mk([makeStep('simultaneous', ['action:right', 'action:dash'])])).some((m) => m.includes('Lướt cần kèm'))).toBe(false);
  });
  it('Lucky giữ ngắn → cảnh báo; giữ đủ 3 giây thì không', () => {
    expect(msgs(mk([makeStep('tap', ['action:lucky'])])).some((m) => m.includes('Lucky'))).toBe(true);
    expect(msgs(mk([makeStep('hold', ['action:lucky'], { holdMs: 3100 })])).some((m) => m.includes('Lucky'))).toBe(false);
  });
  it('phím trùng trong tổ hợp → cảnh báo', () => {
    expect(msgs(mk([makeStep('chord', ['action:jump', 'action:jump'])])).some((m) => m.includes('lặp'))).toBe(true);
  });
  it('combo mẫu chưa kiểm chứng có cảnh báo; đánh dấu đã kiểm chứng thì hết', () => {
    const s = comboById('seed_basic');
    expect(msgs(s)).toContain(t('warn.sample'));
    expect(msgs({ ...s, verified: true })).not.toContain(t('warn.sample'));
  });
});

describe('KeyMappingManager — trùng phím', () => {
  it('mặc định không có phím chính nào trùng', () => { expect(KeyMappingManager.conflicts(keyMap)).toEqual([]); });
  it('phát hiện hai hành động dùng chung phím chính', () => {
    const m = KeyMappingManager.setPrimary(keyMap, 'jump', 'KeyJ');
    const c = KeyMappingManager.conflicts(m);
    expect(c).toHaveLength(1);
    expect(c[0].code).toBe('KeyJ');
    expect(c[0].actions.sort()).toEqual(['attack', 'jump']);
  });
  it('phím phụ không bao giờ trùng phím chính của chính nó', () => {
    const m = KeyMappingManager.setPrimary(keyMap, 'dash', 'Space'); // Space đang là phím phụ
    expect(m.dash.alt).not.toContain('Space');
    expect(KeyMappingManager.addAlt(m, 'dash', 'Space').dash.alt).not.toContain('Space');
  });
  it('khôi phục mặc định không làm thay đổi bản gốc', () => {
    const m = KeyMappingManager.setPrimary(keyMap, 'jump', 'KeyZ');
    expect(m.jump.primary).toBe('KeyZ');
    expect(keyMap.jump.primary).toBe('KeyW');
    expect(KeyMappingManager.reset().jump.primary).toBe('KeyW');
  });
  it('phím tắt trùng phím game, phím tắt khác hoặc phím trình duyệt bị từ chối', () => {
    const d = defaultStore();
    const first = d.combos.find((c) => c.id === 'fire_f1') as Combo; // F1
    const other = d.combos.find((c) => c.id === 'fire_f2') as Combo; // F2
    const own = { kind: 'combo', id: first.id } as const;
    expect(KeyMappingManager.hotkeyProblem('KeyJ', own, d.settings, d.combos, keyMap)).toBe('game');
    expect(KeyMappingManager.hotkeyProblem('ArrowUp', own, d.settings, d.combos, keyMap)).toBe('game'); // phím phụ cũng tính
    expect(KeyMappingManager.hotkeyProblem(other.hotkey, own, d.settings, d.combos, keyMap)).toBe('dup'); // trùng combo khác
    expect(KeyMappingManager.hotkeyProblem(d.settings.hotkeys.pause, own, d.settings, d.combos, keyMap)).toBe('dup'); // trùng Tạm dừng
    expect(KeyMappingManager.hotkeyProblem('F5', own, d.settings, d.combos, keyMap)).toBe('reserved');
    expect(KeyMappingManager.hotkeyProblem('F12', own, d.settings, d.combos, keyMap)).toBe('reserved');
    expect(KeyMappingManager.hotkeyProblem('Ctrl+KeyJ', own, d.settings, d.combos, keyMap)).toBeNull();
    expect(KeyMappingManager.hotkeyProblem('', own, d.settings, d.combos, keyMap)).toBeNull();
  });
  it('giữ nguyên phím tắt hiện tại của chính combo đó không bị coi là trùng', () => {
    const d = defaultStore();
    const c = d.combos[0];
    expect(KeyMappingManager.hotkeyProblem(c.hotkey, { kind: 'combo', id: c.id }, d.settings, d.combos, keyMap)).toBeNull();
  });
});

describe('Phím tắt riêng cho từng combo (chỉ hàng phím F)', () => {
  const byId = (id: string) => defaultStore().combos.find((c) => c.id === id) as Combo;

  it('ba nút chính F1/F2/F3 thuộc combo của nhân vật đang chọn (mặc định Ember)', () => {
    expect(byId('fire_f1').hotkey).toBe('F1');
    expect(byId('fire_f2').hotkey).toBe('F2');
    expect(byId('fire_f3').hotkey).toBe('F3');
    expect(byId('fire_f3').category).toBe('skill');
  });

  it('chỉ dùng phím F: không có tổ hợp Alt/Ctrl; không trùng nhau, không trùng Dừng/Tạm dừng, không dùng F5/F11/F12', () => {
    const d = defaultStore();
    const keys = d.combos.map((c) => c.hotkey).filter(Boolean);
    expect(keys.length).toBeGreaterThanOrEqual(8);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) {
      expect(k).toMatch(/^F\d{1,2}$/);
      expect([d.settings.hotkeys.stop, d.settings.hotkeys.pause, 'F5', 'F11', 'F12']).not.toContain(k);
    }
  });

  it('F1–F3 nằm cạnh nhau và đủ để chơi: ba combo chạy được không lỗi', () => {
    const lib = defaultStore().combos;
    for (const id of ['fire_f1', 'fire_f2', 'fire_f3']) {
      expect(hasErrors(lintCombo(byId(id), keyMap, undefined, lib)), id).toBe(false);
    }
  });

  it('freeHotkey chỉ trả về phím F còn trống, hết thì trả về rỗng (không tràn sang Alt)', () => {
    const d = defaultStore();
    expect(ComboManager.freeHotkey(d.combos, d.settings)).toBe(''); // F1..F10 của combo mẫu đã dùng hết
    const cleared = d.combos.map((c) => (c.hotkey === 'F10' ? { ...c, hotkey: '' } : c));
    expect(ComboManager.freeHotkey(cleared, d.settings)).toBe('F10');
    expect(ComboManager.freeHotkey([], d.settings)).toBe('F1');
  });

  it('combo mới tạo và nhân bản không chiếm phím tắt của combo gốc', () => {
    expect(ComboManager.create().hotkey).toBe('');
    expect(ComboManager.duplicate(comboById('seed_basic')).hotkey).toBe('');
  });

  it('combo nhập từ JSON không mang phím tắt (tránh trùng)', () => {
    const src = { ...comboById('seed_basic'), hotkey: 'F1' };
    expect(parseImport(exportCombos([src])).combos[0].hotkey).toBe('');
  });
});

describe('ComboManager', () => {
  it('moveStep đổi thứ tự và chặn chỉ số sai', () => {
    const c = mk([makeStep('tap', ['action:jump']), makeStep('tap', ['action:attack']), makeStep('tap', ['action:dash'])]);
    const m = ComboManager.moveStep(c, 0, 2);
    expect(m.steps.map((s) => s.keys[0])).toEqual(['action:attack', 'action:dash', 'action:jump']);
    expect(ComboManager.moveStep(c, 0, 9)).toBe(c);
  });
  it('normalize ép thời gian vào khoảng an toàn', () => {
    const c = mk([makeStep('hold', ['action:charge'], { holdMs: 999999, waitMs: -50 })]);
    const n = ComboManager.normalize({ ...c, repeat: 500, name: '   ' });
    expect(n.steps[0].holdMs).toBe(LIMITS.MAX_HOLD_MS);
    expect(n.steps[0].waitMs).toBe(0);
    expect(n.repeat).toBe(LIMITS.MAX_REPEAT);
    expect(n.name).toBe('Combo');
  });
  it('nhân bản tạo ID mới, bỏ cờ mẫu và đã kiểm chứng', () => {
    const d = ComboManager.duplicate({ ...comboById('seed_basic'), verified: true });
    expect(d.id).not.toBe('seed_basic');
    expect(d.sample).toBe(false);
    expect(d.verified).toBe(false);
  });
});
