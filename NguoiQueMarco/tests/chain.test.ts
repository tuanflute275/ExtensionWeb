import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComboEngine } from '../src/content/ComboEngine';
import { InputController } from '../src/content/InputController';
import { SafetyManager } from '../src/content/SafetyManager';
import { reaches } from '../src/shared/chain';
import { ComboManager } from '../src/shared/ComboManager';
import { exportCombos, hasErrors, lintCombo, parseCombo, parseImport } from '../src/shared/ComboValidator';
import { defaultStore, makeStep, uid } from '../src/shared/defaults';
import { describeStep } from '../src/shared/describe';
import { t } from '../src/shared/i18n';
import { MacroScheduler } from '../src/shared/MacroScheduler';
import type { Combo, ComboStep } from '../src/shared/types';
import { comboById, FakeDetector, FakeTransport, quietSettings, store } from './helpers';

const keyMap = store().keyMap;
const mk = (id: string, steps: ComboStep[], repeat = 1): Combo => ({
  id, name: id, description: '', category: 'custom', steps, repeat,
  createdAt: 0, updatedAt: 0, verified: false, sample: false, hotkey: '',
});
const sub = (id: string, waitMs = 0) => makeStep('combo', [], { comboId: id, waitMs });
const tap = (a: string, waitMs = 0) => makeStep('tap', [`action:${a}`], { holdMs: 40, waitMs });

describe('Chuỗi liên hoàn — mở rộng khi lập lịch', () => {
  const sch = new MacroScheduler(() => 0.5);
  const s = quietSettings();

  it('nối combo con vào đúng vị trí, giữ chỉ số thao tác ngoài cùng', () => {
    const a = mk('a', [tap('attack'), tap('jump')]);
    const chain = mk('chain', [sub('a', 100), tap('dash')]);
    const ops = sch.plan(chain, keyMap, s, [a, chain]);
    expect(ops.filter((o) => o.kind !== 'wait').map((o) => o.codes[0])).toEqual(['KeyJ', 'KeyW', 'KeyK']);
    expect(ops.map((o) => o.stepIndex)).toEqual([0, 0, 0, 1]); // 2 phím của combo con + khoảng chờ đều thuộc bước 0
  });

  it('combo con giữ số lần lặp riêng của nó', () => {
    const a = mk('a', [tap('attack')], 3);
    const chain = mk('chain', [sub('a')]);
    expect(sch.plan(chain, keyMap, s, [a, chain]).filter((o) => o.kind === 'tap')).toHaveLength(3);
  });

  it('chuỗi nối chuỗi (nhiều tầng) được mở rộng đủ', () => {
    const a = mk('a', [tap('attack')]);
    const b = mk('b', [sub('a'), tap('jump')]);
    const c = mk('c', [sub('b'), tap('dash')]);
    const ops = sch.plan(c, keyMap, s, [a, b, c]).filter((o) => o.kind === 'tap');
    expect(ops.map((o) => o.codes[0])).toEqual(['KeyJ', 'KeyW', 'KeyK']);
  });

  it('combo bị thiếu → lỗi rõ ràng', () => {
    expect(() => sch.plan(mk('c', [sub('khong-ton-tai')]), keyMap, s, [])).toThrow(t('err.subMissing'));
  });

  it('nối vòng tròn (A→B→A, hoặc tự gọi mình) → lỗi', () => {
    const a = mk('a', [sub('b')]);
    const b = mk('b', [sub('a')]);
    expect(() => sch.plan(a, keyMap, s, [a, b])).toThrow(t('err.cycle'));
    const self = mk('self', [sub('self')]);
    expect(() => sch.plan(self, keyMap, s, [self])).toThrow(t('err.cycle'));
  });

  it('chuỗi quá sâu bị chặn', () => {
    const lib: Combo[] = [mk('l0', [tap('attack')])];
    for (let i = 1; i <= 7; i++) lib.push(mk(`l${i}`, [sub(`l${i - 1}`)]));
    expect(() => sch.plan(lib[7], keyMap, s, lib)).toThrow();
  });

  it('chuỗi bùng nổ số thao tác bị chặn', () => {
    const a = mk('a', Array.from({ length: 100 }, () => tap('attack')), 99);
    const b = mk('b', [sub('a'), sub('a')]);
    expect(() => sch.plan(b, keyMap, s, [a, b])).toThrow(t('err.tooManyOps'));
  });

  it('bước combo bị tắt thì bỏ qua', () => {
    const a = mk('a', [tap('attack')]);
    const chain = mk('chain', [{ ...sub('a'), enabled: false }, tap('jump')]);
    expect(sch.plan(chain, keyMap, s, [a, chain]).map((o) => o.codes[0])).toEqual(['KeyW']);
  });

  it('ước tính thời gian tính cả combo con', () => {
    const a = mk('a', [makeStep('tap', ['action:attack'], { holdMs: 50, waitMs: 150 })], 2);
    const chain = mk('chain', [sub('a', 100)]);
    expect(sch.estimateMs(chain, keyMap, s, [a, chain])).toBe(2 * 200 + 100);
  });
});

describe('Chuỗi liên hoàn — kiểm tra dữ liệu', () => {
  it('reaches phát hiện đường nối', () => {
    const a = mk('a', [sub('b')]);
    const b = mk('b', [sub('c')]);
    const c = mk('c', [tap('attack')]);
    expect(reaches('a', 'c', [a, b, c])).toBe(true);
    expect(reaches('c', 'a', [a, b, c])).toBe(false);
  });

  it('Zod: bước combo phải có comboId và không có phím', () => {
    const base = JSON.parse(JSON.stringify(comboById('seed_chain_all')));
    expect(parseCombo(base).ok).toBe(true);
    const noId = JSON.parse(JSON.stringify(base)); delete noId.steps[0].comboId;
    expect(parseCombo(noId).ok).toBe(false);
    const withKeys = JSON.parse(JSON.stringify(base)); withKeys.steps[0].keys = ['action:jump'];
    expect(parseCombo(withKeys).ok).toBe(false);
  });

  it('lint: thiếu combo hoặc nối vòng là lỗi chặn chạy; chuỗi hợp lệ thì không', () => {
    const lib = defaultStore().combos;
    expect(hasErrors(lintCombo(comboById('seed_chain_all'), keyMap, undefined, lib))).toBe(false);
    expect(hasErrors(lintCombo(comboById('seed_chain_all'), keyMap, undefined, []))).toBe(true); // thiếu combo con
    const a = mk('a', [sub('b')]);
    const b = mk('b', [sub('a')]);
    expect(lintCombo(a, keyMap, undefined, [a, b]).some((i) => i.level === 'error' && i.message.includes(t('err.cycle')))).toBe(true);
  });

  it('lint: combo con có phím chưa gán cũng được báo lỗi ở chuỗi', () => {
    const bad = mk('bad', [makeStep('tap', ['action:ghost'])]);
    const chain = mk('chain', [sub('bad')]);
    expect(hasErrors(lintCombo(chain, keyMap, undefined, [bad, chain]))).toBe(true);
  });

  it('nhập/xuất: chuỗi vẫn nối đúng combo sau khi ID đổi', () => {
    const a = mk('old-a', [tap('attack')]);
    const chain = mk('old-chain', [sub('old-a')]);
    const r = parseImport(exportCombos([a, chain]));
    expect(r.combos).toHaveLength(2);
    expect(r.combos[1].steps[0].comboId).toBe(r.combos[0].id);
    expect(r.combos[0].id).not.toBe('old-a');
  });

  it('mô tả bước combo hiển thị tên combo được nối', () => {
    const lib = defaultStore().combos;
    const step = comboById('seed_chain_all').steps[0];
    expect(describeStep(step, keyMap, lib)).toContain('Lướt rồi đánh');
  });

  it('createChain nối sẵn combo thường (không nối chuỗi vào chuỗi mặc định)', () => {
    const c = ComboManager.createChain('X', defaultStore().combos);
    expect(c.category).toBe('chain');
    expect(c.steps.every((s) => s.type === 'combo' && !!s.comboId)).toBe(true);
    expect(c.steps.length).toBe(2);
  });

  it('addStep kiểu combo gán sẵn combo khác (không phải chính nó)', () => {
    const lib = defaultStore().combos;
    const host = lib[0];
    const added = ComboManager.addStep(host, 'combo', lib);
    const last = added.steps[added.steps.length - 1];
    expect(last.type).toBe('combo');
    expect(last.comboId).toBeTruthy();
    expect(last.comboId).not.toBe(host.id);
  });
});

describe('Chuỗi liên hoàn — chạy thật bằng engine', () => {
  let tr: FakeTransport;
  let det: FakeDetector;
  let engine: ComboEngine;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
    tr = new FakeTransport();
    det = new FakeDetector();
    engine = new ComboEngine(new InputController(tr), new MacroScheduler(() => 0.5), new SafetyManager(det));
  });
  afterEach(() => { vi.useRealTimers(); });
  const adv = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it('một nút chạy liên tiếp nhiều combo theo thứ tự', async () => {
    const a = mk(uid('a'), [tap('attack', 50)]);
    const b = mk(uid('b'), [tap('jump', 50)]);
    const chain = mk('chain', [sub(a.id, 100), sub(b.id, 0), tap('dash')]);
    const p = engine.play(chain, keyMap, quietSettings(), [a, b, chain]);
    await adv(3000);
    const r = await p;
    expect(r.outcome).toBe('completed');
    expect(tr.seq().filter((x) => x.startsWith('down'))).toEqual(['down:KeyJ', 'down:KeyW', 'down:KeyK']);
  });

  it('combo liên hoàn mẫu chạy đủ ba combo và nhả hết phím', async () => {
    const lib = defaultStore().combos;
    const p = engine.play(comboById('seed_chain_all'), keyMap, quietSettings(), lib);
    await adv(10000);
    const r = await p;
    expect(r.outcome).toBe('completed');
    const downs = tr.log.filter((e) => e.type === 'down').map((e) => e.code);
    expect(downs.slice(0, 2).sort()).toEqual(['KeyD', 'KeyK']); // lướt: hướng + K
    expect(downs.filter((c) => c === 'KeyJ').length).toBeGreaterThanOrEqual(1 + 4 + 3); // 1 (lướt rồi đánh) + 4 (chuỗi 4) + 3 (trên không)
    expect(tr.held.size).toBe(0);
  });

  it('dừng khẩn cấp giữa chuỗi: dừng ngay, không chạy combo kế tiếp', async () => {
    const a = mk('a', [tap('attack', 500)]);
    const b = mk('b', [tap('jump')]);
    const chain = mk('chain', [sub('a'), sub('b')]);
    const p = engine.play(chain, keyMap, quietSettings(), [a, b, chain]);
    await adv(200);
    engine.stop('hotkey');
    await adv(10);
    const r = await p;
    expect(r.outcome).toBe('stopped');
    expect(tr.log.some((e) => e.code === 'KeyW')).toBe(false);
    expect(tr.held.size).toBe(0);
  });

  it('chuỗi hỏng (thiếu combo con) bị từ chối trước khi gửi bất kỳ phím nào', async () => {
    const chain = mk('chain', [tap('attack'), sub('mat-tich')]);
    await expect(engine.play(chain, keyMap, quietSettings(), [chain])).rejects.toThrow(t('err.subMissing'));
    expect(tr.log).toHaveLength(0);
  });
});
