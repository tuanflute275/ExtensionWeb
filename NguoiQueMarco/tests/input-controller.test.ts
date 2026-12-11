import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputController, PROBE_CODE, SyntheticTransport } from '../src/content/InputController';
import { FakeTransport } from './helpers';

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }); });
afterEach(() => { vi.useRealTimers(); });

const sig = () => new AbortController();

describe('InputController — nhấn / nhả / giữ', () => {
  it('keyDown và keyUp phân biệt rõ; keyDown lặp lại không gửi thêm', () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    ic.keyDown('KeyS'); ic.keyDown('KeyS');
    expect(tr.seq()).toEqual(['down:KeyS']);
    expect(ic.heldKeys).toEqual(['KeyS']);
    ic.keyUp('KeyS'); ic.keyUp('KeyS');
    expect(tr.seq()).toEqual(['down:KeyS', 'up:KeyS']);
    expect(ic.heldKeys).toEqual([]);
  });

  it('tapKey và holdKey nhả sau đúng thời gian', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    const p = ic.holdKey('KeyL', 800, sig().signal);
    await vi.advanceTimersByTimeAsync(799);
    expect(tr.held.has('KeyL')).toBe(true);
    await vi.advanceTimersByTimeAsync(2);
    expect(await p).toBe(true);
    expect(tr.held.has('KeyL')).toBe(false);
    const p2 = ic.tapKey('KeyJ', 40, sig().signal);
    await vi.advanceTimersByTimeAsync(50);
    expect(await p2).toBe(true);
  });

  it('holdKey bị hủy giữa chừng vẫn nhả phím và trả về false', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    const ctl = sig();
    const p = ic.holdKey('KeyL', 3000, ctl.signal);
    await vi.advanceTimersByTimeAsync(100);
    ctl.abort();
    expect(await p).toBe(false);
    expect(tr.held.size).toBe(0);
  });

  it('thời gian giữ không bao giờ vượt giới hạn tối đa', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr, 1000);
    const p = ic.holdKey('KeyL', 60000, sig().signal);
    await vi.advanceTimersByTimeAsync(1100);
    await p;
    expect(tr.at('up', 'KeyL').t - tr.at('down', 'KeyL').t).toBeLessThanOrEqual(1000);
  });
});

describe('InputController — tổ hợp / đồng thời', () => {
  it('pressCombination nhấn lần lượt, nhả theo thứ tự ngược', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    const p = ic.pressCombination(['KeyS', 'KeyU'], 100, sig().signal);
    await vi.advanceTimersByTimeAsync(300);
    await p;
    expect(tr.seq()).toEqual(['down:KeyS', 'down:KeyU', 'up:KeyU', 'up:KeyS']);
  });

  it('pressSimultaneous nhấn cùng một nhịp rồi nhả cùng nhịp', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    const p = ic.pressSimultaneous(['KeyA', 'KeyK'], 100, sig().signal);
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(tr.log[0].t).toBe(tr.log[1].t);
    expect(tr.seq().slice(0, 2)).toEqual(['down:KeyA', 'down:KeyK']);
    expect(tr.held.size).toBe(0);
  });

  it('tổ hợp bị hủy giữa chừng vẫn nhả mọi phím đã nhấn', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    const ctl = sig();
    const p = ic.pressCombination(['KeyS', 'KeyU', 'KeyI'], 100, ctl.signal);
    await vi.advanceTimersByTimeAsync(5);
    ctl.abort();
    await vi.advanceTimersByTimeAsync(50);
    await p;
    expect(tr.held.size).toBe(0);
  });
});

describe('InputController — nhả toàn bộ & tự nhả', () => {
  it('releaseAll nhả mọi phím và xóa mọi bộ đếm', () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr);
    ic.keyDown('KeyS'); ic.keyDown('KeyU'); ic.keyDown('KeyW');
    expect(vi.getTimerCount()).toBe(3);
    ic.releaseAll();
    expect(tr.held.size).toBe(0);
    expect(ic.heldKeys).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tự nhả sau giới hạn thời gian giữ', async () => {
    const tr = new FakeTransport();
    const ic = new InputController(tr, 500);
    ic.keyDown('KeyS');
    await vi.advanceTimersByTimeAsync(499);
    expect(tr.held.has('KeyS')).toBe(true);
    await vi.advanceTimersByTimeAsync(2);
    expect(tr.held.has('KeyS')).toBe(false);
  });

  it('transport lỗi khi nhấn: không để lại phím "ma" trong danh sách giữ', () => {
    const tr = new FakeTransport();
    tr.failOn = 'KeyS';
    const ic = new InputController(tr);
    expect(() => ic.keyDown('KeyS')).toThrow();
    expect(ic.heldKeys).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('SyntheticTransport và kiểm tra tương thích', () => {
  it('phát KeyboardEvent có code/key đúng và isTrusted = false', () => {
    const seen: KeyboardEvent[] = [];
    const h = (e: Event) => seen.push(e as KeyboardEvent);
    window.addEventListener('keydown', h);
    window.addEventListener('keyup', h);
    const ic = new InputController(new SyntheticTransport(() => document.body));
    ic.keyDown('KeyJ'); ic.keyUp('KeyJ');
    window.removeEventListener('keydown', h);
    window.removeEventListener('keyup', h);
    expect(seen.map((e) => `${e.type}:${e.code}:${e.key}`)).toEqual(['keydown:KeyJ:j', 'keyup:KeyJ:j']);
    expect(seen.every((e) => e.isTrusted === false)).toBe(true);
  });

  it('phím không hỗ trợ bị từ chối rõ ràng', () => {
    const ic = new InputController(new SyntheticTransport(() => document.body));
    expect(() => ic.keyDown('NoSuchKey')).toThrow();
    expect(ic.heldKeys).toEqual([]);
  });

  it('testInputCompatibility: gửi được + trang nhận được, ghi nhận isTrusted=false', () => {
    const ic = new InputController(new SyntheticTransport(() => document.body));
    const r = ic.testInputCompatibility();
    expect(r).toEqual({ sent: true, received: true, isTrusted: false });
    expect(ic.heldKeys).toEqual([]);
  });

  it('"gửi được" khác "được nhận": sự kiện bắn vào phần tử rời khỏi trang thì không tới window', () => {
    const detached = document.createElement('div');
    const ic = new InputController(new SyntheticTransport(() => detached));
    const r = ic.testInputCompatibility();
    expect(r.sent).toBe(true);
    expect(r.received).toBe(false);
  });

  it('testInputCompatibility báo lỗi khi transport hỏng', () => {
    const tr = new FakeTransport();
    tr.failOn = PROBE_CODE;
    const r = new InputController(tr).testInputCompatibility();
    expect(r.sent).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('không có trường nào khẳng định nhân vật đã hành động (không thể kiểm tra từ extension)', () => {
    const r = new InputController(new FakeTransport()).testInputCompatibility();
    expect(Object.keys(r)).not.toContain('characterActed');
  });
});
