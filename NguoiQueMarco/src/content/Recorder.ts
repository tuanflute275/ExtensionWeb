import { actionRef, actionForCode, codeRef } from '../shared/keyref';
import { makeStep } from '../shared/defaults';
import { keyInfo } from '../shared/keys';
import { clamp, LIMITS } from '../shared/limits';
import type { ComboStep, KeyMap } from '../shared/types';
import { isTypingTarget } from './GameDetector';

export interface RecEvent { type: 'down' | 'up'; code: string; t: number }

/** Ngưỡng phân biệt "nhấn nhanh" và "giữ phím" khi chuyển bản ghi thành combo. */
const TAP_MAX_MS = 180;

/**
 * Chuyển chuỗi keydown/keyup thành các thao tác combo (hàm thuần).
 * - Phím nhấn-nhả không chồng lên phím khác → "Nhấn nhanh" hoặc "Giữ phím".
 * - Phím chồng lên nhau → giữ nguyên dạng "Nhấn phím" / "Nhả phím" để bảo toàn thứ tự.
 */
export function eventsToSteps(raw: RecEvent[], keyMap: KeyMap): ComboStep[] {
  const evs: RecEvent[] = [];
  const open = new Set<string>();
  for (const e of [...raw].sort((a, b) => a.t - b.t)) {
    if (!keyInfo(e.code)) continue;
    if (e.type === 'down') { if (open.has(e.code)) continue; open.add(e.code); evs.push(e); }
    else { if (!open.has(e.code)) continue; open.delete(e.code); evs.push(e); }
  }
  const lastT = evs.length ? evs[evs.length - 1].t : 0;
  for (const c of open) evs.push({ type: 'up', code: c, t: lastT + 60 });
  if (evs.length === 0) return [];

  const upOf = new Map<number, number>();
  evs.forEach((e, i) => {
    if (e.type !== 'down') return;
    for (let j = i + 1; j < evs.length; j++) if (evs[j].type === 'up' && evs[j].code === e.code) { upOf.set(i, j); break; }
  });
  const skip = new Set<number>();
  const simple = new Set<number>();
  for (const [i, j] of upOf) if (j === i + 1) { simple.add(i); skip.add(j); }

  const ref = (code: string) => { const a = actionForCode(code, keyMap); return a ? actionRef(a) : codeRef(code); };
  const steps: ComboStep[] = [];
  for (let i = 0; i < evs.length; i++) {
    if (skip.has(i)) continue;
    const e = evs[i];
    if (simple.has(i)) {
      const up = evs[i + 1];
      const next = evs[i + 2];
      const dur = clamp(Math.round(up.t - e.t), LIMITS.MIN_HOLD_MS, LIMITS.MAX_HOLD_MS);
      steps.push(makeStep(dur <= TAP_MAX_MS ? 'tap' : 'hold', [ref(e.code)], { holdMs: dur, waitMs: next ? clamp(Math.round(next.t - up.t), 0, LIMITS.MAX_WAIT_MS) : 0 }));
    } else {
      const next = evs[i + 1];
      steps.push(makeStep(e.type === 'down' ? 'keyDown' : 'keyUp', [ref(e.code)], { waitMs: next ? clamp(Math.round(next.t - e.t), 0, LIMITS.MAX_WAIT_MS) : 0 }));
    }
    if (steps.length >= LIMITS.MAX_STEPS) break;
  }
  return steps;
}

/** Ghi phím — chỉ chạy khi người dùng chủ động bật. Không ghi nội dung gõ vào ô nhập liệu. */
export class Recorder {
  private events: RecEvent[] = [];
  private t0 = 0;
  private exclude = new Set<string>();
  private limitTimer: ReturnType<typeof setTimeout> | null = null;
  active = false;
  onChange: () => void = () => undefined;
  onAutoStop: () => void = () => undefined;

  get count(): number { return this.events.length; }

  start(excludeCodes: Iterable<string> = []): void {
    this.events = [];
    this.exclude = new Set(excludeCodes);
    this.t0 = performance.now();
    this.active = true;
    window.addEventListener('keydown', this.onDown, true);
    window.addEventListener('keyup', this.onUp, true);
    this.limitTimer = setTimeout(() => this.onAutoStop(), LIMITS.MAX_RECORD_SECONDS * 1000);
    this.onChange();
  }

  stop(): RecEvent[] {
    window.removeEventListener('keydown', this.onDown, true);
    window.removeEventListener('keyup', this.onUp, true);
    if (this.limitTimer) clearTimeout(this.limitTimer);
    this.limitTimer = null;
    this.active = false;
    const out = this.events;
    this.events = [];
    this.onChange();
    return out;
  }

  private accept(e: KeyboardEvent): boolean {
    // Chỉ phím thật của người dùng, không ghi phím đang gõ trong ô nhập liệu hoặc phím tắt của extension.
    return e.isTrusted && !e.repeat && !isTypingTarget(e.target) && !this.exclude.has(e.code) && keyInfo(e.code) !== null && this.events.length < LIMITS.MAX_RECORD_EVENTS;
  }
  private onDown = (e: KeyboardEvent): void => {
    if (!this.accept(e)) return;
    this.events.push({ type: 'down', code: e.code, t: performance.now() - this.t0 });
    this.onChange();
  };
  private onUp = (e: KeyboardEvent): void => {
    if (!e.isTrusted || isTypingTarget(e.target) || this.exclude.has(e.code) || keyInfo(e.code) === null) return;
    this.events.push({ type: 'up', code: e.code, t: performance.now() - this.t0 });
  };
}
