import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageManager } from '../src/shared/StorageManager';
import { installChrome } from './helpers';

declare global { interface Window { __sfcaDispose?: () => void } }

const flush = () => new Promise((r) => setTimeout(r, 20));
let env: ReturnType<typeof installChrome>;

beforeEach(() => {
  env = installChrome();
  document.body.innerHTML = '<canvas width="800" height="400"></canvas>';
  delete window.__sfcaDispose;
  document.getElementById('sfca-floating')?.remove();
});
afterEach(() => {
  try { window.__sfcaDispose?.(); } catch { /* bỏ qua */ }
  vi.resetModules();
});

describe('Nạp content script', () => {
  it('nạp lần đầu: đăng ký bản dọn dẹp và hiện đúng một bảng nổi', async () => {
    await import('../src/content/index');
    await flush();
    expect(typeof window.__sfcaDispose).toBe('function');
    expect(document.querySelectorAll('#sfca-floating')).toHaveLength(1);
  });

  it('nạp lần hai THAY THẾ bản trước (không thoát sớm, không nhân đôi bảng nổi/listener)', async () => {
    await import('../src/content/index');
    await flush();
    const firstDispose = window.__sfcaDispose!;
    const disposeSpy = vi.fn(firstDispose);
    window.__sfcaDispose = disposeSpy;
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    vi.resetModules();
    await import('../src/content/index'); // giống bản mới được chèn sau khi tải lại tiện ích
    await flush();

    expect(disposeSpy).toHaveBeenCalledTimes(1); // bản cũ bị gỡ
    expect(window.__sfcaDispose).not.toBe(disposeSpy); // bản mới đã đăng ký chính nó
    expect(removeSpy.mock.calls.some((c) => c[0] === 'keydown')).toBe(true); // listener phím của bản cũ được gỡ
    expect(document.querySelectorAll('#sfca-floating')).toHaveLength(1); // chỉ còn một bảng nổi
  });

  it('bản cũ đã mất kết nối (dispose ném lỗi) không làm bản mới thất bại', async () => {
    window.__sfcaDispose = () => { throw new Error('Extension context invalidated.'); };
    await import('../src/content/index');
    await flush();
    expect(document.querySelectorAll('#sfca-floating')).toHaveLength(1);
    expect(env.mem['sfca_store']).toBeDefined();
  });
});

describe('Tiện ích bị tải lại giữa chừng', () => {
  it('"Extension context invalidated" chỉ là cảnh báo thân thiện, không phải lỗi đỏ', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    env.chromeStub.storage.local.get.mockRejectedValueOnce(new Error('Extension context invalidated.'));
    const d = await new StorageManager().load();
    expect(d.combos.length).toBeGreaterThan(0); // vẫn trả về dữ liệu mặc định, không sập
    expect(err).not.toHaveBeenCalled();
    expect(warn.mock.calls.flat().join(' ')).toContain('tải lại trang game');
  });

  it('lỗi storage khác vẫn được báo là lỗi', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    env.chromeStub.storage.local.get.mockRejectedValueOnce(new Error('hỏng thật'));
    await new StorageManager().load();
    expect(err).toHaveBeenCalled();
  });
});
