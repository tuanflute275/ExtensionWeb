import { MAX_CHAIN_DEPTH, MAX_EXPANDED_OPS } from './chain';
import { t } from './i18n';
import { resolveKeyRef } from './keyref';
import { clamp, LIMITS } from './limits';
import type { Combo, KeyMap, Settings, StepType } from './types';

export interface Op {
  /** Chỉ số thao tác ở combo NGOÀI CÙNG (kể cả khi op đến từ combo được nối). */
  stepIndex: number;
  kind: StepType;
  codes: string[];
  holdMs: number;
  /** Chờ sau thao tác, trước thao tác kế tiếp. */
  waitMs: number;
}

/** Chờ có thể hủy. Trả về true nếu chờ đủ, false nếu bị hủy. */
export function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    const onAbort = () => { clearTimeout(timer); resolve(false); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(true); }, Math.max(0, ms));
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

const HOLDS: StepType[] = ['tap', 'hold', 'chord', 'simultaneous'];

/**
 * Biến combo + cài đặt thành dòng thời gian cụ thể.
 * Thời gian lấy theo TỪNG thao tác (không dùng một delay chung); tốc độ/dao động/giới hạn tốc độ áp lên trên.
 * Bước "Chạy combo khác" được mở rộng thành các thao tác của combo đó (kèm số lần lặp riêng của nó).
 */
export class MacroScheduler {
  constructor(private rand: () => number = Math.random) {}

  private jitter(v: number, pct: number): number {
    return pct <= 0 ? v : v * (1 + ((this.rand() * 2 - 1) * pct) / 100);
  }

  plan(combo: Combo, keyMap: KeyMap, s: Settings, library: Combo[] = [], stack: string[] = []): Op[] {
    const speed = clamp(s.speed, 0.25, 3);
    const minInterval = Math.max(LIMITS.ABS_MIN_KEY_INTERVAL_MS, s.minKeyIntervalMs);
    const ops: Op[] = [];
    combo.steps.forEach((step, stepIndex) => {
      if (!step.enabled) return;

      if (step.type === 'combo') {
        const sub = library.find((c) => c.id === step.comboId);
        if (!sub) throw new Error(t('err.subMissing'));
        if (sub.id === combo.id || stack.includes(sub.id)) throw new Error(t('err.cycle'));
        if (stack.length >= MAX_CHAIN_DEPTH) throw new Error(t('err.depth', { n: MAX_CHAIN_DEPTH }));
        const reps = clamp(Math.round(sub.repeat), 1, LIMITS.MAX_REPEAT);
        for (let r = 0; r < reps; r++) {
          for (const o of this.plan(sub, keyMap, s, library, [...stack, combo.id])) ops.push({ ...o, stepIndex });
          if (ops.length > MAX_EXPANDED_OPS) throw new Error(t('err.tooManyOps'));
        }
        const gap = clamp(this.jitter(step.waitMs / speed, s.jitterPct), 0, LIMITS.MAX_WAIT_MS);
        if (gap > 0) ops.push({ stepIndex, kind: 'wait', codes: [], holdMs: 0, waitMs: Math.round(gap) });
        return;
      }

      const codes: string[] = [];
      for (const ref of step.keys) {
        const c = resolveKeyRef(ref, keyMap);
        if (!c) throw new Error(t('err.unmapped', { n: stepIndex + 1, key: ref.split(':')[1] ?? ref }));
        codes.push(c);
      }
      if (step.type === 'wait') {
        const w = clamp(this.jitter(step.waitMs / speed, s.jitterPct), 0, LIMITS.MAX_WAIT_MS);
        ops.push({ stepIndex, kind: 'wait', codes, holdMs: 0, waitMs: Math.round(w) });
        return;
      }
      const hasHold = HOLDS.includes(step.type);
      const hold = hasHold ? clamp(this.jitter(step.holdMs * s.holdScale, s.jitterPct), LIMITS.MIN_HOLD_MS, LIMITS.MAX_HOLD_MS) : 0;
      const raw = this.jitter(step.waitMs / speed, s.jitterPct) + s.extraDelayMs;
      // Giới hạn tốc độ: từ lúc bắt đầu thao tác này tới thao tác sau không được ngắn hơn minInterval.
      const wait = clamp(Math.max(raw, minInterval - hold), 0, LIMITS.MAX_WAIT_MS);
      ops.push({ stepIndex, kind: step.type, codes, holdMs: Math.round(hold), waitMs: Math.round(wait) });
    });
    return ops;
  }

  /** Số lượt: 0 nghĩa là chạy tới khi dừng (vẫn bị chặn bởi thời hạn). */
  iterations(combo: Combo, s: Settings): number {
    return s.autoLoop ? 0 : clamp(Math.round(combo.repeat), 1, LIMITS.MAX_REPEAT);
  }

  deadline(s: Settings, start: number): number {
    const secs = s.autoLoop ? clamp(s.maxLoopSeconds, 1, LIMITS.MAX_RUN_SECONDS) : LIMITS.MAX_RUN_SECONDS;
    return start + secs * 1000;
  }

  /** Thời gian dự kiến của một lượt (không dao động), tính bằng ms. */
  estimateMs(combo: Combo, keyMap: KeyMap, s: Settings, library: Combo[] = []): number {
    const ops = new MacroScheduler(() => 0.5).plan(combo, keyMap, { ...s, jitterPct: 0 }, library);
    const chordGap = (n: number) => (n > 1 ? (n - 1) * LIMITS.CHORD_GAP_MS * 2 : 0);
    return ops.reduce((sum, o) => sum + o.holdMs + o.waitMs + (o.kind === 'chord' ? chordGap(o.codes.length) : 0), 0);
  }
}
