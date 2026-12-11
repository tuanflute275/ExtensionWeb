import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComboEngine } from '../src/content/ComboEngine';
import { InputController } from '../src/content/InputController';
import { SafetyManager } from '../src/content/SafetyManager';
import { makeStep, uid } from '../src/shared/defaults';
import { t } from '../src/shared/i18n';
import { MacroScheduler } from '../src/shared/MacroScheduler';
import type { Combo, ComboStep } from '../src/shared/types';
import { comboById, FakeDetector, FakeTransport, quietSettings, store } from './helpers';

const keyMap = store().keyMap;
const mk = (steps: ComboStep[], repeat = 1): Combo => ({
  id: uid('c'), name: 'thử', description: '', category: 'custom', steps, repeat,
  createdAt: 0, updatedAt: 0, verified: false, sample: false, hotkey: '',
});

let tr: FakeTransport;
let det: FakeDetector;
let input: InputController;
let engine: ComboEngine;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  tr = new FakeTransport();
  det = new FakeDetector();
  input = new InputController(tr);
  engine = new ComboEngine(input, new MacroScheduler(() => 0.5), new SafetyManager(det));
});
afterEach(() => { vi.useRealTimers(); });

const run = (c: Combo, s = quietSettings()) => engine.play(c, keyMap, s);
const adv = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('ComboEngine — thực hiện tuần tự', () => {
  it('chạy các thao tác theo đúng thứ tự', async () => {
    const p = run(mk([makeStep('tap', ['action:dash']), makeStep('tap', ['action:attack']), makeStep('tap', ['action:jump'])]));
    await adv(2000);
    const r = await p;
    expect(tr.seq()).toEqual(['down:KeyK', 'up:KeyK', 'down:KeyJ', 'up:KeyJ', 'down:KeyW', 'up:KeyW']);
    expect(r.outcome).toBe('completed');
    expect(engine.progress.state).toBe('completed');
  });

  it('giữ rồi nhả đúng thời gian', async () => {
    const p = run(mk([makeStep('hold', ['action:block'], { holdMs: 500, waitMs: 0 })]));
    await adv(400);
    expect(tr.held.has('KeyS')).toBe(true);
    await adv(200);
    expect(tr.held.has('KeyS')).toBe(false);
    expect(tr.at('up', 'KeyS').t - tr.at('down', 'KeyS').t).toBe(500);
    await p;
  });

  it('thời gian chờ theo từng bước, không phải một delay cố định', async () => {
    const p = run(mk([
      makeStep('tap', ['action:attack'], { holdMs: 50, waitMs: 100 }),
      makeStep('tap', ['action:attack'], { holdMs: 50, waitMs: 400 }),
      makeStep('tap', ['action:jump'], { holdMs: 50, waitMs: 0 }),
    ]));
    await adv(3000);
    await p;
    const downs = tr.log.filter((e) => e.type === 'down').map((e) => e.t);
    expect(downs[1] - downs[0]).toBe(150);
    expect(downs[2] - downs[1]).toBe(450);
  });

  it('bước tắt (enabled=false) được bỏ qua', async () => {
    const p = run(mk([makeStep('tap', ['action:attack']), makeStep('tap', ['action:jump'], { enabled: false })]));
    await adv(1000);
    await p;
    expect(tr.seq()).toEqual(['down:KeyJ', 'up:KeyJ']);
  });

  it('lặp combo N lần', async () => {
    const p = run(mk([makeStep('tap', ['action:attack'], { waitMs: 50 })], 3));
    await adv(5000);
    const r = await p;
    expect(r.iterations).toBe(3);
    expect(tr.log.filter((e) => e.type === 'down')).toHaveLength(3);
  });
});

describe('ComboEngine — nhấn tổ hợp / đồng thời', () => {
  it('tổ hợp: nhấn lần lượt, nhả theo thứ tự ngược', async () => {
    const p = run(mk([makeStep('chord', ['action:block', 'action:skill1'], { holdMs: 80, waitMs: 0 })]));
    await adv(1000);
    await p;
    expect(tr.seq()).toEqual(['down:KeyS', 'down:KeyU', 'up:KeyU', 'up:KeyS']);
    expect(tr.at('down', 'KeyU').heldAfter).toContain('KeyS');
  });

  it('đồng thời: tất cả phím xuống cùng một nhịp', async () => {
    const p = run(mk([makeStep('simultaneous', ['action:left', 'action:attack'], { holdMs: 80, waitMs: 0 })]));
    await adv(1000);
    await p;
    expect(tr.seq().slice(0, 2).sort()).toEqual(['down:KeyA', 'down:KeyJ']);
    expect(tr.at('down', 'KeyJ').t).toBe(tr.at('down', 'KeyA').t);
  });

  it('tổ hợp lướt: hướng + lướt nhấn đồng thời rồi mới đánh', async () => {
    const p = run(comboById('seed_dash_atk'));
    await adv(2000);
    await p;
    expect(tr.at('down', 'KeyD').t).toBe(tr.at('down', 'KeyK').t);
    expect(tr.seq()).toContain('down:KeyJ');
  });

  it('combo phá phòng thủ: giữ S, nhấn U khi vẫn giữ S, nhả U rồi nhả S', async () => {
    const p = run(comboById('seed_break_guard'));
    await adv(5000);
    const r = await p;
    expect(r.outcome).toBe('completed');
    expect(tr.seq()).toEqual(['down:KeyL', 'up:KeyL', 'down:KeyS', 'down:KeyU', 'up:KeyU', 'up:KeyS']);
    expect(tr.at('down', 'KeyU').heldAfter).toEqual(expect.arrayContaining(['KeyS', 'KeyU']));
    expect(tr.at('up', 'KeyU').heldAfter).toEqual(['KeyS']);
    expect(tr.held.size).toBe(0);
  });

  it('combo phá combo: nhấn NHANH L rồi đánh trả ngay (không giữ gồng)', async () => {
    const p = run(comboById('seed_break_combo'));
    await adv(3000);
    const r = await p;
    expect(r.outcome).toBe('completed');
    expect(tr.seq().slice(0, 2)).toEqual(['down:KeyL', 'up:KeyL']);
    expect(tr.at('up', 'KeyL').t - tr.at('down', 'KeyL').t).toBeLessThan(200); // chạm nhanh, không phải giữ gồng
    expect(tr.log.filter((e) => e.type === 'down' && e.code === 'KeyJ')).toHaveLength(4);
    expect(tr.held.size).toBe(0);
  });

  it('liên hoàn chiêu (F3): gồng đủ MỘT lần rồi J J → U → I nối nhanh, tổng khí U+I = 3 vạch', async () => {
    const p = run(comboById('seed_skill_chain'));
    await adv(8000);
    const r = await p;
    expect(r.outcome).toBe('completed');
    expect(tr.seq().filter((x) => x.startsWith('down'))).toEqual(['down:KeyL', 'down:KeyJ', 'down:KeyJ', 'down:KeyU', 'down:KeyI']);
    expect(tr.log.filter((e) => e.code === 'KeyL' && e.type === 'down')).toHaveLength(1); // chỉ gồng một lần
    expect(tr.at('up', 'KeyL').t - tr.at('down', 'KeyL').t).toBeGreaterThanOrEqual(3000); // gồng đủ 3 vạch (giá trị tạm)
    const uDown = tr.at('down', 'KeyU').t;
    const iDown = tr.at('down', 'KeyI').t;
    expect(iDown - uDown).toBeLessThan(400); // chiêu nối nhanh, không chờ dài
    expect(tr.held.size).toBe(0);
  });

  it('Gồng được GIỮ đủ thời gian đã đặt, không phải chạm', async () => {
    const p = run(comboById('seed_skill'));
    await adv(5000);
    await p;
    expect(tr.at('up', 'KeyL').t - tr.at('down', 'KeyL').t).toBeGreaterThanOrEqual(1000);
  });
});

describe('ComboEngine — tạm dừng, tiếp tục, dừng', () => {
  const longCombo = () => mk([
    makeStep('tap', ['action:attack'], { waitMs: 300 }),
    makeStep('tap', ['action:attack'], { waitMs: 300 }),
    makeStep('tap', ['action:attack'], { waitMs: 0 }),
  ]);

  it('tạm dừng không phát thêm phím, tiếp tục thì chạy tiếp', async () => {
    const p = run(longCombo());
    await adv(100);
    engine.pause();
    expect(engine.progress.state).toBe('paused');
    const before = tr.log.length;
    await adv(5000);
    expect(tr.log.length).toBe(before);
    engine.resume();
    expect(engine.progress.state).toBe('running');
    await adv(3000);
    expect((await p).outcome).toBe('completed');
    expect(tr.log.filter((e) => e.type === 'down')).toHaveLength(3);
  });

  it('tạm dừng lúc đang giữ phím thì nhả phím ngay', async () => {
    const p = run(mk([makeStep('hold', ['action:block'], { holdMs: 2000, waitMs: 0 })]));
    await adv(300);
    expect(tr.held.has('KeyS')).toBe(true);
    engine.pause();
    expect(tr.held.size).toBe(0);
    engine.stop('user');
    await adv(10);
    await p;
  });

  it('dừng giữa chừng: về sẵn sàng, không còn phím giữ, không còn bộ đếm', async () => {
    const p = run(longCombo());
    await adv(350);
    engine.stop('user');
    expect(engine.progress.state).toBe('stopping');
    await adv(10);
    const r = await p;
    expect(r.outcome).toBe('stopped');
    expect(engine.progress.state).toBe('ready');
    expect(tr.held.size).toBe(0);
    expect(input.heldKeys).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('dừng khẩn cấp khi đang giữ phím: nhả ngay (đồng bộ)', async () => {
    const p = run(mk([makeStep('keyDown', ['action:block'], { waitMs: 3000 })]));
    await adv(200);
    expect(tr.held.has('KeyS')).toBe(true);
    engine.stop('hotkey');
    expect(tr.held.size).toBe(0);
    await adv(10);
    expect((await p).reason).toBe('hotkey');
  });

  it('không cho chạy nhiều combo cùng lúc', async () => {
    const p = run(longCombo());
    await adv(50);
    await expect(run(longCombo())).rejects.toThrow(t('err.busy'));
    engine.stop('user');
    await adv(10);
    await p;
  });

  it('chạy lại được sau khi hoàn thành', async () => {
    const c = mk([makeStep('tap', ['action:attack'], { waitMs: 0 })]);
    const p1 = run(c); await adv(500); await p1;
    const p2 = run(c); await adv(500);
    expect((await p2).outcome).toBe('completed');
  });
});

describe('ComboEngine — an toàn', () => {
  it('tab mất focus: dừng và nhả phím', async () => {
    const p = run(mk([makeStep('hold', ['action:block'], { holdMs: 3000, waitMs: 0 })]));
    await adv(200);
    window.dispatchEvent(new Event('blur'));
    await adv(10);
    const r = await p;
    expect(r.outcome).toBe('stopped');
    expect(r.reason).toBe('blur');
    expect(tr.held.size).toBe(0);
    expect(engine.progress.lastStopReason).toBe('blur');
  });

  it('game đóng giữa chừng (mất canvas): tự dừng', async () => {
    const p = run(mk([makeStep('wait', [], { waitMs: 5000 }), makeStep('tap', ['action:attack'])]));
    await adv(300);
    det.canvas = false;
    await adv(600);
    const r = await p;
    expect(r.reason).toBe('game-closed');
    expect(tr.log).toHaveLength(0);
  });

  it('game chưa tải xong: từ chối chạy, không gửi phím nào', async () => {
    det.state.ready = false;
    await expect(run(comboById('seed_basic'))).rejects.toThrow(t('err.notReady'));
    expect(tr.log).toHaveLength(0);
    expect(engine.progress.state).toBe('error');
  });

  it('chưa vào màn chơi / tab chưa focus / đang gõ chữ đều bị từ chối', async () => {
    det.canvas = false;
    await expect(run(comboById('seed_basic'))).rejects.toThrow(t('err.noCanvas'));
    det.canvas = true; det.state.focused = false;
    await expect(run(comboById('seed_basic'))).rejects.toThrow(t('err.unfocused'));
    det.state.focused = true; det.state.typing = true;
    await expect(run(comboById('seed_basic'))).rejects.toThrow(t('err.typing'));
    expect(tr.log).toHaveLength(0);
  });

  it('phím giữ bằng bước "Nhấn phím" tự nhả sau giới hạn thời gian giữ', async () => {
    const p = run(mk([makeStep('keyDown', ['action:block'], { waitMs: 5000 })]));
    await adv(3400);
    expect(tr.held.has('KeyS')).toBe(true);
    await adv(200);
    expect(tr.held.has('KeyS')).toBe(false);
    engine.stop('user');
    await adv(10);
    await p;
  });

  it('phím giữ không bị kéo sang lượt lặp kế tiếp', async () => {
    const p = run(mk([makeStep('keyDown', ['action:block'], { waitMs: 20 })], 2));
    await adv(3000);
    await p;
    const downs = tr.log.filter((e) => e.type === 'down');
    const ups = tr.log.filter((e) => e.type === 'up');
    expect(downs).toHaveLength(2);
    expect(ups).toHaveLength(2);
    expect(ups[0].t).toBeLessThanOrEqual(downs[1].t);
  });

  it('combo rỗng / phím không hợp lệ bị từ chối trước khi gửi phím', async () => {
    await expect(run(mk([makeStep('tap', ['code:KeyX'], { enabled: false })]))).rejects.toThrow(t('err.noSteps'));
    await expect(run(mk([makeStep('tap', ['bad:ref'])]))).rejects.toThrow();
    expect(tr.log).toHaveLength(0);
  });

  it('lỗi gửi phím giữa chừng: trạng thái lỗi và vẫn nhả phím', async () => {
    tr.failOn = 'KeyU';
    const p = run(comboById('seed_break_guard'));
    await adv(5000);
    const r = await p;
    expect(r.outcome).toBe('error');
    expect(engine.progress.state).toBe('error');
    expect(tr.held.size).toBe(0);
  });

  it('tự lặp có giới hạn thời gian, không chạy vô hạn', async () => {
    const c = mk([makeStep('tap', ['action:attack'], { waitMs: 100 })]);
    const p = run(c, quietSettings({ autoLoop: true, maxLoopSeconds: 2, loopGapMs: 0 }));
    await adv(2500);
    const r = await p;
    expect(r.reason).toBe('timeout');
    expect(r.iterations).toBeGreaterThan(5);
    expect(tr.held.size).toBe(0);
  });
});
