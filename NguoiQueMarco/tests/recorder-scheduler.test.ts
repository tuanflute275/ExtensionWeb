import { describe, expect, it } from 'vitest';
import { Recorder, eventsToSteps, type RecEvent } from '../src/content/Recorder';
import { defaultStore, makeStep } from '../src/shared/defaults';
import { LIMITS } from '../src/shared/limits';
import { MacroScheduler } from '../src/shared/MacroScheduler';
import { parseCombo } from '../src/shared/ComboValidator';
import type { Combo } from '../src/shared/types';
import { comboById, quietSettings } from './helpers';

const keyMap = defaultStore().keyMap;
const ev = (type: 'down' | 'up', code: string, t: number): RecEvent => ({ type, code, t });

describe('eventsToSteps — chuyển bản ghi thành combo', () => {
  it('phím nhấn-nhả riêng lẻ → nhấn nhanh / giữ, kèm thời gian chờ', () => {
    const s = eventsToSteps([ev('down', 'KeyJ', 0), ev('up', 'KeyJ', 70), ev('down', 'KeyL', 300), ev('up', 'KeyL', 1500)], keyMap);
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ type: 'tap', keys: ['action:attack'], holdMs: 70, waitMs: 230 });
    expect(s[1]).toMatchObject({ type: 'hold', keys: ['action:charge'], holdMs: 1200, waitMs: 0 });
  });

  it('phím chồng lên nhau (giữ S, nhấn U rồi nhả) → giữ S + nhấn nhanh U + nhả S', () => {
    const s = eventsToSteps([ev('down', 'KeyS', 0), ev('down', 'KeyU', 100), ev('up', 'KeyU', 160), ev('up', 'KeyS', 220)], keyMap);
    expect(s.map((x) => `${x.type}:${x.keys[0]}`)).toEqual(['keyDown:action:block', 'tap:action:skill1', 'keyUp:action:block']);
    expect(s[0].waitMs).toBe(100); // từ lúc nhấn S tới lúc nhấn U
    expect(s[1]).toMatchObject({ holdMs: 60, waitMs: 60 });
  });

  it('hai phím chồng chéo (A xuống, K xuống, A lên, K lên) giữ đúng thứ tự', () => {
    const s = eventsToSteps([ev('down', 'KeyA', 0), ev('down', 'KeyK', 50), ev('up', 'KeyA', 120), ev('up', 'KeyK', 200)], keyMap);
    expect(s.map((x) => `${x.type}:${x.keys[0]}`)).toEqual(['keyDown:action:left', 'keyDown:action:dash', 'keyUp:action:left', 'keyUp:action:dash']);
  });

  it('phím không thuộc hành động nào được lưu dạng phím cố định', () => {
    const s = eventsToSteps([ev('down', 'KeyZ', 0), ev('up', 'KeyZ', 60)], keyMap);
    expect(s[0].keys).toEqual(['code:KeyZ']);
  });

  it('bỏ qua phím không hỗ trợ, keyup mồ côi và keydown lặp', () => {
    const s = eventsToSteps([ev('up', 'KeyJ', 0), ev('down', 'KeyJ', 10), ev('down', 'KeyJ', 20), ev('up', 'KeyJ', 80), ev('down', 'MediaPlay', 90), ev('up', 'MediaPlay', 95)], keyMap);
    expect(s).toHaveLength(1);
  });

  it('phím chưa nhả khi dừng ghi được tự nhả (không để lại phím giữ vô hạn)', () => {
    const s = eventsToSteps([ev('down', 'KeyS', 0)], keyMap);
    expect(s).toHaveLength(1);
    expect(['tap', 'hold']).toContain(s[0].type);
    expect(s[0].holdMs).toBeLessThanOrEqual(LIMITS.MAX_HOLD_MS);
  });

  it('bản ghi rỗng → không có thao tác', () => { expect(eventsToSteps([], keyMap)).toEqual([]); });

  it('kết quả luôn là combo hợp lệ theo Zod', () => {
    const steps = eventsToSteps([ev('down', 'KeyD', 0), ev('down', 'KeyK', 30), ev('up', 'KeyK', 90), ev('up', 'KeyD', 400), ev('down', 'KeyJ', 450), ev('up', 'KeyJ', 520)], keyMap);
    const combo: Combo = { id: 'r', name: 'Bản ghi', description: '', category: 'custom', steps, repeat: 1, createdAt: 0, updatedAt: 0, verified: false, sample: false, hotkey: '' };
    expect(parseCombo(combo).ok).toBe(true);
  });
});

describe('Recorder — chỉ ghi khi người dùng bật', () => {
  it('không ghi gì khi chưa bật; bật rồi bỏ qua sự kiện không phải phím thật', () => {
    const r = new Recorder();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }));
    expect(r.count).toBe(0);
    r.start();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); // isTrusted = false → bỏ qua
    expect(r.count).toBe(0);
    expect(r.stop()).toEqual([]);
    expect(r.active).toBe(false);
  });
});

describe('MacroScheduler', () => {
  const sch = new MacroScheduler(() => 0.5);
  const base = quietSettings();
  const c = (...steps: Combo['steps']): Combo => ({ ...comboById('seed_basic'), steps });

  it('bỏ qua bước tắt và giữ nguyên thời gian riêng của từng bước', () => {
    const ops = sch.plan(c(makeStep('tap', ['action:attack'], { holdMs: 50, waitMs: 120 }), makeStep('tap', ['action:jump'], { enabled: false }), makeStep('hold', ['action:charge'], { holdMs: 900, waitMs: 40 })), keyMap, base);
    expect(ops).toHaveLength(2);
    expect(ops[0]).toMatchObject({ holdMs: 50, waitMs: 120, codes: ['KeyJ'] });
    expect(ops[1]).toMatchObject({ holdMs: 900, waitMs: 40, codes: ['KeyL'] });
  });

  it('tốc độ chia thời gian chờ nhưng không đổi thời gian giữ', () => {
    const ops = sch.plan(c(makeStep('tap', ['action:attack'], { holdMs: 60, waitMs: 200 })), keyMap, { ...base, speed: 2 });
    expect(ops[0].holdMs).toBe(60);
    expect(ops[0].waitMs).toBe(100);
  });

  it('giới hạn tốc độ: khoảng cách giữa hai lần nhấn không dưới mức tối thiểu', () => {
    const ops = sch.plan(c(makeStep('tap', ['action:attack'], { holdMs: 25, waitMs: 0 })), keyMap, { ...base, speed: 3, minKeyIntervalMs: 60 });
    expect(ops[0].holdMs + ops[0].waitMs).toBeGreaterThanOrEqual(60);
    const abs = sch.plan(c(makeStep('tap', ['action:attack'], { holdMs: 25, waitMs: 0 })), keyMap, { ...base, minKeyIntervalMs: 1 });
    expect(abs[0].holdMs + abs[0].waitMs).toBeGreaterThanOrEqual(LIMITS.ABS_MIN_KEY_INTERVAL_MS);
  });

  it('dao động ngẫu nhiên nằm trong biên cho phép', () => {
    for (const r of [0, 1]) {
      const s = new MacroScheduler(() => r);
      const o = s.plan(c(makeStep('tap', ['action:attack'], { holdMs: 100, waitMs: 100 })), keyMap, { ...base, jitterPct: 10 })[0];
      expect(o.holdMs).toBeGreaterThanOrEqual(90);
      expect(o.holdMs).toBeLessThanOrEqual(110);
    }
  });

  it('thời gian giữ luôn bị chặn trong [MIN, MAX]', () => {
    const o = sch.plan(c(makeStep('hold', ['action:charge'], { holdMs: 3500 })), keyMap, { ...base, holdScale: 2 })[0];
    expect(o.holdMs).toBe(LIMITS.MAX_HOLD_MS);
  });

  it('phím chưa gán gây lỗi rõ ràng', () => {
    expect(() => sch.plan(c(makeStep('tap', ['action:ghost'])), keyMap, base)).toThrow();
  });

  it('số lượt: theo combo.repeat, hoặc 0 (vô hạn có trần) khi bật tự lặp', () => {
    expect(sch.iterations({ ...comboById('seed_basic'), repeat: 4 }, base)).toBe(4);
    expect(sch.iterations(comboById('seed_basic'), { ...base, autoLoop: true })).toBe(0);
    expect(sch.deadline({ ...base, autoLoop: true, maxLoopSeconds: 9999 }, 0)).toBe(LIMITS.MAX_RUN_SECONDS * 1000);
  });

  it('ước tính thời gian bằng tổng giữ + chờ', () => {
    const est = sch.estimateMs(c(makeStep('tap', ['action:attack'], { holdMs: 50, waitMs: 150 }), makeStep('wait', [], { waitMs: 300 })), keyMap, base);
    expect(est).toBe(500);
  });
});
