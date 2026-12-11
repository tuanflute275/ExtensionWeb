import { ComboManager } from '../shared/ComboManager';
import { defaultStore, makeStep } from '../shared/defaults';
import { applyFighter, fighterById } from '../shared/fighters';
import { t } from '../shared/i18n';
import { matchesHotkey, hotkeyBase } from '../shared/keys';
import { log } from '../shared/logger';
import { MacroScheduler } from '../shared/MacroScheduler';
import { StorageManager } from '../shared/StorageManager';
import type { Combo, GameStatus, RunResult, StoreData, ToContent } from '../shared/types';
import { ComboEngine } from './ComboEngine';
import { FloatingControl } from './FloatingControl';
import { GameDetector, isTypingTarget } from './GameDetector';
import { InputController, SyntheticTransport } from './InputController';
import { eventsToSteps, Recorder } from './Recorder';
import { SafetyManager } from './SafetyManager';

declare global { interface Window { __sfcaDispose?: () => void } }

/**
 * Nối các module lại với nhau. Mỗi lần nạp sẽ THAY THẾ bản nạp trước: gỡ listener, bảng nổi, bộ đếm của bản cũ.
 * (Cờ "đã nạp" kiểu cũ làm bản mới thoát sớm, để lại bản cũ đã mất kết nối khi tải lại tiện ích.)
 */
function main(): void {
  try { window.__sfcaDispose?.(); } catch { /* bản cũ đã mất kết nối với tiện ích */ }
  const alive = (): boolean => { try { return !!chrome.runtime?.id; } catch { return false; } };

  const storage = new StorageManager();
  const detector = new GameDetector();
  const input = new InputController(new SyntheticTransport(() => detector.keyTarget()));
  const safety = new SafetyManager(detector);
  const engine = new ComboEngine(input, new MacroScheduler(), safety);
  const recorder = new Recorder();
  let store: StoreData = defaultStore();
  let notice: { text: string; error: boolean } | null = null;
  /** Bấm phím tắt khi đang chạy: nhớ lượt bấm mới nhất (tối đa 1) để chạy ngay khi xong — bấm liên tục không bị mất nhịp. */
  let queued: string | null = null;

  const setNotice = (text: string | null, error = false): void => {
    notice = text ? { text, error } : null;
    renderFloating();
  };

  const status = (): GameStatus => ({
    connected: true,
    ...detector.detect(),
    progress: engine.progress,
    recording: recorder.active,
    recordedEvents: recorder.count,
  });

  const floating = new FloatingControl({
    onStart: () => void play(),
    onPause: () => engine.pause(),
    onResume: () => engine.resume(),
    onStop: () => stopAll('user'),
    onSelect: (id) => void storage.update((d) => { d.settings.selectedComboId = id; }),
    onFighter: (id) => void storage.update((d) => { d.settings.fighter = id; d.settings.selectedComboId = fighterById(id).combos[0]; d.combos = applyFighter(d.combos, id); }),
    onRecordToggle: () => (recorder.active ? void finishRecording() : void startRecording()),
    onLayout: (l) => void storage.update((d) => { d.settings.floating = l; }),
  });

  function report(): void {
    try {
      void chrome.runtime.sendMessage({ type: 'report', progress: engine.progress, recording: recorder.active }).catch(() => undefined);
    } catch { /* service worker chưa sẵn sàng */ }
  }

  function renderFloating(): void {
    const p = engine.progress;
    floating.render(status(), notice?.text ?? p.lastError, !!(notice?.error || p.lastError));
  }
  engine.onProgress(() => { renderFloating(); report(); });
  recorder.onChange = () => { renderFloating(); report(); };

  function refreshUi(): void {
    floating.setFighter(store.settings.fighter);
    floating.setCombos(store.combos, store.settings.selectedComboId);
    floating.applyLayout(store.settings.floating);
    if (store.settings.floatingControl && detector.isGameHost()) floating.mount(); else floating.hide();
    renderFloating();
  }

  async function reload(): Promise<void> {
    store = await storage.load();
    refreshUi();
  }

  function stopAll(reason: 'user' | 'hotkey'): void {
    queued = null; // dừng khẩn cấp xóa luôn lượt đang chờ
    engine.stop(reason);
    if (recorder.active) void finishRecording();
  }

  async function waitFocus(): Promise<void> {
    // Popup vừa bắt đầu lệnh và sắp trao focus cho tab này: chờ tối đa 4 giây.
    const until = Date.now() + 4000;
    while (!document.hasFocus() && Date.now() < until) await new Promise((r) => setTimeout(r, 50));
  }

  async function runCombo(combo: Combo): Promise<{ ok: boolean; error?: string }> {
    if (recorder.active) return { ok: false, error: t('rec.recording', { n: recorder.count }) };
    setNotice(null);
    try {
      const res: RunResult = await engine.play(combo, store.keyMap, store.settings, store.combos);
      await storage.update((d) => {
        d.stats.totalRuns += 1;
        if (res.outcome === 'completed') d.stats.completed += 1;
        else if (res.outcome === 'stopped') d.stats.stopped += 1;
        else d.stats.errors += 1;
        d.stats.totalMs += res.ms;
        d.stats.lastComboId = combo.id;
        d.stats.lastRunAt = Date.now();
      });
      const next = queued;
      queued = null;
      if (next && res.outcome === 'completed') void play(next); // chạy tiếp lượt đã bấm trong lúc đang chạy
      return { ok: true };
    } catch (e) {
      queued = null;
      const error = e instanceof Error ? e.message : String(e);
      log.warn(`Không chạy được: ${error}`);
      setNotice(error, true);
      return { ok: false, error };
    }
  }

  async function play(comboId?: string, wait = false): Promise<{ ok: boolean; error?: string }> {
    await reload();
    if (wait) await waitFocus();
    const id = comboId ?? store.settings.selectedComboId;
    if (!id) return { ok: false, error: t('err.noCombo') };
    const combo = store.combos.find((c) => c.id === id);
    if (!combo) return { ok: false, error: t('err.comboNotFound') };
    return runCombo(combo);
  }

  async function playTest(wait: boolean): Promise<{ ok: boolean; error?: string }> {
    await reload();
    if (wait) await waitFocus();
    // Combo thử tạm thời, không lưu: nhấn nhảy một lần để người dùng quan sát nhân vật.
    const now = Date.now();
    const combo: Combo = {
      id: 'test_jump', name: t('act.jump'), description: '', category: 'custom', repeat: 1, createdAt: now, updatedAt: now, verified: false, sample: false, hotkey: '',
      steps: [makeStep('tap', ['action:jump'], { holdMs: 100, waitMs: 0 })],
    };
    return runCombo(combo);
  }

  async function startRecording(wait = false): Promise<{ ok: boolean; error?: string }> {
    await reload();
    if (wait) await waitFocus();
    if (engine.busy) return { ok: false, error: t('err.busy') };
    const hk = store.settings.hotkeys;
    recorder.onAutoStop = () => { void finishRecording(t('rec.limit')); };
    // Không ghi các phím tắt của extension (chỉ loại phím đơn, để không làm mất phím game như 7 khi dùng Alt+7).
    const own = [hk.stop, hk.pause, ...store.combos.map((c) => c.hotkey)].filter((h) => h && !h.includes('+'));
    recorder.start(own.map(hotkeyBase));
    setNotice(t('rec.start'));
    return { ok: true };
  }

  async function finishRecording(prefix?: string): Promise<{ ok: boolean; name?: string; steps?: number }> {
    if (!recorder.active) return { ok: false };
    const steps = eventsToSteps(recorder.stop(), store.keyMap);
    if (steps.length === 0) { setNotice(t('rec.empty'), true); return { ok: true, steps: 0 }; }
    const name = t('rec.name', { time: new Date().toLocaleString('vi-VN') });
    const combo = ComboManager.normalize({ ...ComboManager.create(name, 'custom'), steps });
    await storage.update((d) => { d.combos.push(combo); d.settings.selectedComboId = combo.id; });
    setNotice(`${prefix ? `${prefix} ` : ''}${t('rec.saved', { name, n: steps.length })}`);
    return { ok: true, name, steps: steps.length };
  }

  // Phím tắt: chỉ nhận phím bấm THẬT (isTrusted) nên sự kiện do extension tạo ra không kích hoạt được.
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!e.isTrusted || e.repeat || isTypingTarget(e.target)) return;
    if (!alive()) { setNotice(t('err.reload'), true); return; } // tiện ích đã được tải lại: không chặn phím của game
    const s = store.settings;
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (matchesHotkey(e, s.hotkeys.stop)) {
      // Esc chỉ bị chặn khi extension đang làm việc, để không phá thao tác Esc của game lúc rảnh.
      if (engine.busy || recorder.active) { eat(); stopAll('hotkey'); }
      return;
    }
    if (matchesHotkey(e, s.hotkeys.pause)) {
      if (engine.progress.state === 'running') { eat(); engine.pause(); }
      else if (engine.progress.state === 'paused') { eat(); engine.resume(); }
      return;
    }
    // Mỗi combo có phím tắt riêng: bấm là chạy ngay, không cần chọn rồi bấm Bắt đầu.
    const hit = store.combos.find((c) => c.hotkey && matchesHotkey(e, c.hotkey));
    if (hit) {
      eat();
      if (recorder.active) return;
      if (engine.busy) {
        if (engine.progress.state === 'running') queued = hit.id; // đang chạy: xếp hàng 1 lượt kế tiếp
      } else {
        void storage.update((d) => { d.settings.selectedComboId = hit.id; });
        void play(hit.id);
      }
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  const onMessage = (msg: ToContent, _sender: chrome.runtime.MessageSender, reply: (response?: unknown) => void): boolean => {
    switch (msg.type) {
      case 'ping': reply({ ok: true }); return false;
      case 'status': reply(status()); return false;
      case 'logs': reply(log.entries()); return false;
      case 'stop': stopAll('user'); reply({ ok: true }); return false;
      case 'pause': engine.pause(); reply({ ok: true }); return false;
      case 'resume': engine.resume(); reply({ ok: true }); return false;
      case 'test-input': reply(input.testInputCompatibility()); return false;
      case 'record-stop': void finishRecording().then(reply); return true;
      case 'play':
      case 'play-test':
      case 'record-start': {
        const started = msg.type === 'play' ? play(msg.comboId, msg.waitFocus)
          : msg.type === 'play-test' ? playTest(!!msg.waitFocus)
          : startRecording(!!msg.waitFocus);
        // Trả lời ngay khi đã bắt đầu (hoặc bị từ chối), không giữ popup tới khi chạy xong.
        const early = new Promise<{ ok: boolean }>((r) => setTimeout(() => r({ ok: true }), 300));
        void Promise.race([started, early]).then(reply);
        return true;
      }
    }
    return false;
  };
  chrome.runtime.onMessage.addListener(onMessage);

  const onPageHide = (): void => { engine.stop('navigate'); if (recorder.active) recorder.stop(); };
  window.addEventListener('pagehide', onPageHide);
  const offStorage = storage.onChange(() => { void storage.load().then((d) => { store = d; if (!engine.busy) refreshUi(); }); });
  void reload().then(() => { log.info(t('log.ready')); report(); });

  window.__sfcaDispose = () => {
    const safe = (fn: () => void): void => { try { fn(); } catch { /* tiện ích đã mất kết nối */ } };
    safe(() => engine.stop('navigate'));
    safe(() => { if (recorder.active) recorder.stop(); });
    safe(() => window.removeEventListener('keydown', onKeyDown, true));
    safe(() => window.removeEventListener('pagehide', onPageHide));
    safe(() => chrome.runtime.onMessage.removeListener(onMessage));
    safe(offStorage);
    safe(() => floating.hide());
    safe(() => document.getElementById('sfca-floating')?.remove());
  };
}

main();
