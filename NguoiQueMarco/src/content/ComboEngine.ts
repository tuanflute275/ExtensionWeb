import { t } from '../shared/i18n';
import { log } from '../shared/logger';
import { MacroScheduler, sleep } from '../shared/MacroScheduler';
import type { Op } from '../shared/MacroScheduler';
import type { Combo, KeyMap, Progress, RunResult, Settings, StopReason } from '../shared/types';
import type { InputController } from './InputController';
import type { SafetyManager } from './SafetyManager';

const INITIAL: Progress = {
  state: 'ready', comboId: null, comboName: null, stepIndex: 0, stepTotal: 0, iteration: 0, iterationsTotal: 0,
  startedAt: null, estimatedMs: 0, currentType: null, currentCodes: [], lastError: null, lastStopReason: null,
};

/**
 * Thực hiện tuần tự các thao tác đã lên lịch. Mọi lối thoát (xong, dừng, lỗi, an toàn) đều đi qua
 * khối `finally` để nhả toàn bộ phím và dọn bộ đếm.
 */
export class ComboEngine {
  private ctl: AbortController | null = null;
  private gate: Promise<void> | null = null;
  private openGate: (() => void) | null = null;
  private stopReason: StopReason | null = null;
  progress: Progress = { ...INITIAL };
  private listeners = new Set<(p: Progress) => void>();

  constructor(
    private input: InputController,
    private scheduler: MacroScheduler,
    private safety: SafetyManager,
  ) {}

  onProgress(cb: (p: Progress) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(patch: Partial<Progress>): void {
    this.progress = { ...this.progress, ...patch };
    this.listeners.forEach((l) => l(this.progress));
  }

  /** Đang chiếm quyền chạy (kể cả khi tạm dừng hoặc đang dừng). */
  get busy(): boolean {
    const s = this.progress.state;
    return s === 'running' || s === 'paused' || s === 'stopping';
  }

  /** Chạy một combo. Ném lỗi (tiếng Việt) nếu không thể bắt đầu; ngược lại trả về kết quả. */
  async play(combo: Combo, keyMap: KeyMap, settings: Settings, library: Combo[] = []): Promise<RunResult> {
    if (this.busy) throw new Error(t('err.busy')); // không chạy nhiều combo cùng lúc
    const blocked = this.safety.preflight(settings);
    if (blocked) { this.emit({ state: 'error', lastError: blocked }); throw new Error(blocked); }
    if (!combo.steps.some((s) => s.enabled)) throw new Error(t('err.noSteps'));

    let plan: Op[];
    try { plan = this.scheduler.plan(combo, keyMap, settings, library); } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.emit({ state: 'error', lastError: msg });
      throw e;
    }

    const total = this.scheduler.iterations(combo, settings);
    const ctl = new AbortController();
    this.ctl = ctl;
    this.stopReason = null;
    const t0 = performance.now();
    const deadline = this.scheduler.deadline(settings, t0);
    let done = 0;
    let outcome: RunResult['outcome'] = 'completed';
    let error: string | undefined;

    this.emit({
      ...INITIAL, state: 'running', comboId: combo.id, comboName: combo.name,
      stepTotal: combo.steps.length, iterationsTotal: total, startedAt: Date.now(),
      estimatedMs: this.scheduler.estimateMs(combo, keyMap, settings, library) * (total || 1),
    });
    this.safety.arm((r) => this.stop(r), settings.requireFocus);
    log.info(`Chạy "${combo.name}" ×${total || '∞'}`);

    try {
      for (let i = 0; total === 0 || i < total; i++) {
        const iterPlan = i === 0 ? plan : this.scheduler.plan(combo, keyMap, settings, library);
        this.emit({ iteration: i + 1 });
        for (const op of iterPlan) {
          if (ctl.signal.aborted) throw new Aborted();
          if (performance.now() > deadline) { this.stopReason = 'timeout'; throw new Aborted(); }
          if (this.gate) { await this.gate; if (ctl.signal.aborted) throw new Aborted(); }
          this.emit({ stepIndex: op.stepIndex, currentType: op.kind, currentCodes: op.codes });
          if (!(await this.execute(op, ctl.signal))) throw new Aborted();
          if (!(await sleep(op.waitMs, ctl.signal))) throw new Aborted();
        }
        this.input.releaseAll(); // phím giữ bằng bước "Nhấn phím" không được kéo sang lượt sau
        done++;
        if ((total === 0 || i + 1 < total) && !(await sleep(settings.loopGapMs, ctl.signal))) throw new Aborted();
      }
    } catch (e) {
      if (e instanceof Aborted) {
        outcome = 'stopped';
      } else {
        outcome = 'error';
        error = e instanceof Error ? e.message : String(e);
        this.stopReason = 'error';
        log.error(`Lỗi khi chạy: ${error}`);
      }
    } finally {
      this.safety.disarm();
      this.input.releaseAll(); // đảm bảo không còn phím nào bị giữ
      this.ctl = null;
      this.gate = null;
      this.openGate = null;
    }

    const ms = Math.round(performance.now() - t0);
    if (outcome === 'completed') this.emit({ state: 'completed', currentType: null, currentCodes: [], lastError: null });
    else if (outcome === 'error') this.emit({ state: 'error', currentType: null, currentCodes: [], lastError: error ?? null, lastStopReason: 'error' });
    else {
      const reason = this.stopReason as StopReason | null; // được gán từ stop() / SafetyManager bất đồng bộ
      const quiet = reason === null || reason === 'user' || reason === 'hotkey';
      this.emit({ state: 'ready', currentType: null, currentCodes: [], lastStopReason: reason, lastError: quiet ? null : t(`stop.${reason}`) });
    }
    log.info(`Kết thúc (${outcome}${this.stopReason ? `, ${this.stopReason}` : ''}), ${done} lượt, ${ms}ms`);
    return { outcome, iterations: done, ms, error, reason: this.stopReason ?? undefined };
  }

  private execute(op: Op, signal: AbortSignal): Promise<boolean> | boolean {
    switch (op.kind) {
      case 'keyDown': op.codes.forEach((c) => this.input.keyDown(c)); return true;
      case 'keyUp': op.codes.forEach((c) => this.input.keyUp(c)); return true;
      case 'tap': return this.input.tapKey(op.codes[0], op.holdMs, signal);
      case 'hold': return this.input.holdKey(op.codes[0], op.holdMs, signal);
      case 'chord': return this.input.pressCombination(op.codes, op.holdMs, signal);
      case 'simultaneous': return this.input.pressSimultaneous(op.codes, op.holdMs, signal);
      case 'wait': return true;
      case 'combo': return true; // đã được MacroScheduler mở rộng thành các thao tác con, không bao giờ tới đây
    }
  }

  pause(): void {
    if (this.progress.state !== 'running' || this.gate) return;
    this.gate = new Promise<void>((r) => { this.openGate = r; });
    this.input.releaseAll();
    this.emit({ state: 'paused' });
  }

  resume(): void {
    if (this.progress.state !== 'paused') return;
    this.openGate?.();
    this.gate = null;
    this.openGate = null;
    this.emit({ state: 'running' });
  }

  /** Dừng khẩn cấp: nhả phím đồng bộ trước, rồi hủy vòng chạy. Gọi nhiều lần vẫn an toàn. */
  stop(reason: StopReason = 'user'): void {
    this.input.releaseAll();
    if (!this.ctl || this.ctl.signal.aborted) return;
    this.stopReason = reason;
    this.emit({ state: 'stopping' });
    this.ctl.abort();
    this.openGate?.();
  }
}

class Aborted extends Error {}
