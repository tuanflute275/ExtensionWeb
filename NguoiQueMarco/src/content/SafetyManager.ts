import { t } from '../shared/i18n';
import { log } from '../shared/logger';
import type { Settings, StopReason } from '../shared/types';
import type { DetectorLike } from './GameDetector';

const WATCH_MS = 250;

/**
 * Cổng an toàn cho mọi lần chạy: kiểm tra trước khi chạy (preflight),
 * giám sát khi đang chạy (mất focus / ẩn tab / game đóng / rời trang) và gọi dừng khẩn cấp.
 */
export class SafetyManager {
  private onStop: ((r: StopReason) => void) | null = null;
  private armed = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private detector: DetectorLike) {}

  /** Trả về thông báo lỗi (tiếng Việt) nếu KHÔNG được gửi phím lúc này, ngược lại null. */
  preflight(s: Pick<Settings, 'requireFocus'>): string | null {
    const d = this.detector.detect();
    if (!d.onSite) return t('err.notSite');
    if (!d.gameDetected) return t('err.noCanvas');
    if (!d.ready) return t('err.notReady');
    if (d.typing) return t('err.typing');
    if (!d.visible) return t('err.hidden');
    if (s.requireFocus && !d.focused) return t('err.unfocused');
    return null;
  }

  /** Bắt đầu giám sát. `stop` được gọi một lần khi gặp nguy cơ. */
  arm(stop: (r: StopReason) => void, requireFocus = true): void {
    this.disarm();
    this.onStop = stop;
    this.armed = true;
    if (requireFocus) window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVis);
    window.addEventListener('pagehide', this.onHide);
    this.timer = setInterval(() => {
      if (!this.detector.hasGameCanvas()) this.trip('game-closed');
    }, WATCH_MS);
  }

  disarm(): void {
    if (!this.armed) return;
    this.armed = false;
    this.onStop = null;
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVis);
    window.removeEventListener('pagehide', this.onHide);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private trip(r: StopReason): void {
    log.warn(`Dừng an toàn: ${r}`);
    const cb = this.onStop;
    this.disarm(); // chỉ kích hoạt một lần
    cb?.(r);
  }
  private onBlur = (): void => this.trip('blur');
  private onVis = (): void => { if (document.visibilityState !== 'visible') this.trip('hidden'); };
  private onHide = (): void => this.trip('navigate');
}
