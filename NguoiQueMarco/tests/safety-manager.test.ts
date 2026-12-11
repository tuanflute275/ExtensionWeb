import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafetyManager } from '../src/content/SafetyManager';
import { t } from '../src/shared/i18n';
import type { StopReason } from '../src/shared/types';
import { FakeDetector } from './helpers';

let det: FakeDetector;
let sm: SafetyManager;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  det = new FakeDetector();
  sm = new SafetyManager(det);
});
afterEach(() => {
  sm.disarm();
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});

describe('SafetyManager.preflight', () => {
  const s = { requireFocus: true };
  it('cho phép khi mọi điều kiện đạt', () => { expect(sm.preflight(s)).toBeNull(); });
  it('sai trang', () => { det.state.onSite = false; expect(sm.preflight(s)).toBe(t('err.notSite')); });
  it('chưa vào màn chơi', () => { det.canvas = false; expect(sm.preflight(s)).toBe(t('err.noCanvas')); });
  it('game chưa tải xong', () => { det.state.ready = false; expect(sm.preflight(s)).toBe(t('err.notReady')); });
  it('đang gõ trong ô nhập liệu', () => { det.state.typing = true; expect(sm.preflight(s)).toBe(t('err.typing')); });
  it('tab bị ẩn', () => { det.state.visible = false; expect(sm.preflight(s)).toBe(t('err.hidden')); });
  it('tab không focus: chặn khi bật yêu cầu focus, cho qua khi tắt', () => {
    det.state.focused = false;
    expect(sm.preflight(s)).toBe(t('err.unfocused'));
    expect(sm.preflight({ requireFocus: false })).toBeNull();
  });
});

describe('SafetyManager.arm — giám sát khi đang chạy', () => {
  it('mất focus → dừng với lý do blur', () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    window.dispatchEvent(new Event('blur'));
    expect(stop).toHaveBeenCalledWith('blur');
  });

  it('tab bị ẩn → dừng với lý do hidden', () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(stop).toHaveBeenCalledWith('hidden');
  });

  it('rời trang → dừng với lý do navigate', () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    window.dispatchEvent(new Event('pagehide'));
    expect(stop).toHaveBeenCalledWith('navigate');
  });

  it('game đóng (mất canvas) → dừng với lý do game-closed', async () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    await vi.advanceTimersByTimeAsync(1000);
    expect(stop).not.toHaveBeenCalled();
    det.canvas = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(stop).toHaveBeenCalledWith('game-closed');
  });

  it('chỉ kích hoạt một lần dù có nhiều nguy cơ liên tiếp', () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('pagehide'));
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('disarm gỡ toàn bộ listener và bộ đếm', async () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop);
    sm.disarm();
    window.dispatchEvent(new Event('blur'));
    det.canvas = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(stop).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('khi tắt yêu cầu focus thì mất focus không làm dừng', () => {
    const stop = vi.fn<(r: StopReason) => void>();
    sm.arm(stop, false);
    window.dispatchEvent(new Event('blur'));
    expect(stop).not.toHaveBeenCalled();
  });
});
