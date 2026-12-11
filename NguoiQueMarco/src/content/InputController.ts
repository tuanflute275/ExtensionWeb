import { t } from '../shared/i18n';
import { keyInfo } from '../shared/keys';
import { LIMITS } from '../shared/limits';
import { log } from '../shared/logger';
import { sleep } from '../shared/MacroScheduler';
import type { InputTestResult } from '../shared/types';

export interface KeyTransport {
  down(code: string): void;
  up(code: string): void;
}

/**
 * Phát KeyboardEvent trong trang. Các sự kiện này có isTrusted = false.
 * Phân tích mã nguồn game cho thấy game đọc `event.code` trên window và không kiểm tra isTrusted,
 * nhưng việc nhân vật thực sự phản ứng chỉ xác nhận được bằng cách thử trong game.
 */
export class SyntheticTransport implements KeyTransport {
  constructor(private target: () => EventTarget = () => document.activeElement ?? document.body) {}

  private fire(type: 'keydown' | 'keyup', code: string): void {
    const info = keyInfo(code);
    if (!info) throw new Error(t('err.unsupportedKey', { key: code }));
    const init: KeyboardEventInit & { keyCode?: number; which?: number } = {
      key: info.key, code, location: info.location,
      keyCode: info.keyCode, which: info.keyCode,
      bubbles: true, cancelable: true, composed: true, repeat: false,
    };
    this.target().dispatchEvent(new KeyboardEvent(type, init));
  }
  down(code: string): void { this.fire('keydown', code); }
  up(code: string): void { this.fire('keyup', code); }
}

/** Phím thăm dò: game không gán phím này nên gửi thử không gây hành động. */
export const PROBE_CODE = 'IntlBackslash';

/**
 * Điều khiển bàn phím: nhấn, nhả, giữ, tổ hợp, đồng thời.
 * Luôn theo dõi phím đang giữ + hẹn giờ tự nhả để không bao giờ kẹt phím.
 */
export class InputController {
  private held = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(private transport: KeyTransport, private maxHoldMs: number = LIMITS.MAX_HOLD_MS) {}

  get heldKeys(): string[] { return [...this.held.keys()]; }

  /** Nhấn xuống (không tự nhả ngay). Tự nhả sau tối đa maxHoldMs. */
  keyDown(code: string): void {
    if (this.held.has(code)) return;
    const timer = setTimeout(() => {
      log.warn(`Tự nhả ${code} sau ${this.maxHoldMs}ms (giới hạn an toàn)`);
      this.keyUp(code);
    }, this.maxHoldMs);
    this.held.set(code, timer);
    try {
      this.transport.down(code);
    } catch (e) {
      clearTimeout(timer);
      this.held.delete(code);
      throw e;
    }
  }

  keyUp(code: string): void {
    const timer = this.held.get(code);
    if (timer === undefined) return;
    clearTimeout(timer);
    this.held.delete(code);
    try { this.transport.up(code); } catch (e) { log.warn(`Nhả ${code} lỗi: ${String(e)}`); }
  }

  /** Giữ rồi nhả. Trả về false nếu bị hủy giữa chừng (phím vẫn được nhả). */
  async holdKey(code: string, ms: number, signal: AbortSignal): Promise<boolean> {
    this.keyDown(code);
    try {
      return await sleep(Math.min(ms, this.maxHoldMs), signal);
    } finally {
      this.keyUp(code);
    }
  }

  /** Nhấn nhanh: giống holdKey nhưng với thời gian giữ ngắn. */
  tapKey(code: string, ms: number, signal: AbortSignal): Promise<boolean> {
    return this.holdKey(code, ms, signal);
  }

  /** Tổ hợp: nhấn lần lượt, giữ, rồi nhả theo thứ tự ngược lại (vd. giữ S rồi nhấn U). */
  async pressCombination(codes: string[], holdMs: number, signal: AbortSignal): Promise<boolean> {
    const pressed: string[] = [];
    try {
      for (let i = 0; i < codes.length; i++) {
        this.keyDown(codes[i]);
        pressed.push(codes[i]);
        if (i < codes.length - 1 && !(await sleep(LIMITS.CHORD_GAP_MS, signal))) return false;
      }
      return await sleep(Math.min(holdMs, this.maxHoldMs), signal);
    } finally {
      for (const c of pressed.reverse()) this.keyUp(c);
    }
  }

  /** Nhấn đồng thời: tất cả xuống cùng một nhịp, giữ, rồi nhả cùng nhịp. */
  async pressSimultaneous(codes: string[], holdMs: number, signal: AbortSignal): Promise<boolean> {
    const pressed: string[] = [];
    try {
      for (const c of codes) { this.keyDown(c); pressed.push(c); }
      return await sleep(Math.min(holdMs, this.maxHoldMs), signal);
    } finally {
      for (const c of pressed) this.keyUp(c);
    }
  }

  /** Nhả toàn bộ phím đang giữ và xóa mọi bộ đếm. Đồng bộ nên dùng được cho dừng khẩn cấp. */
  releaseAll(): void {
    for (const code of [...this.held.keys()]) this.keyUp(code);
  }

  /**
   * Kiểm tra 2 trong 3 điều kiện: (1) gửi được sự kiện, (2) trang nhận được sự kiện.
   * Điều kiện (3) — nhân vật thực sự hành động — KHÔNG thể kiểm tra từ extension.
   */
  testInputCompatibility(listenOn: EventTarget = window): InputTestResult {
    let received = false;
    let trusted: boolean | null = null;
    const h = (e: Event) => {
      const k = e as KeyboardEvent;
      if (k.code === PROBE_CODE) { received = true; trusted = k.isTrusted; }
    };
    listenOn.addEventListener('keydown', h, true);
    const out: InputTestResult = { sent: false, received: false, isTrusted: null };
    try {
      this.keyDown(PROBE_CODE);
      this.keyUp(PROBE_CODE);
      out.sent = true;
    } catch (e) {
      out.error = e instanceof Error ? e.message : String(e);
    } finally {
      listenOn.removeEventListener('keydown', h, true);
      this.keyUp(PROBE_CODE);
    }
    out.received = received;
    out.isTrusted = trusted;
    return out;
  }
}
