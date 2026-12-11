import { describeLive, formatDuration } from '../shared/describe';
import { formatHotkey } from '../shared/keys';
import { stateLabel, t } from '../shared/i18n';
import { FIGHTERS } from '../shared/fighters';
import type { Combo, FighterId, GameStatus, Progress, Settings } from '../shared/types';

export interface FloatingHandlers {
  onStart(): void;
  onPause(): void;
  onResume(): void;
  onStop(): void;
  onSelect(comboId: string): void;
  onFighter(id: FighterId): void;
  onRecordToggle(): void;
  onLayout(layout: Settings['floating']): void;
}

const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.box{position:fixed;bottom:12px;left:12px;z-index:2147483647;font:12px/1.35 "Segoe UI",system-ui,sans-serif;color:#e5e7eb;
 background:rgba(11,14,23,.95);border:1px solid #22d3ee66;border-radius:12px;width:236px;box-shadow:0 8px 28px #000b;user-select:none}
.box.min{width:auto}
.hd{display:flex;align-items:center;gap:6px;padding:7px 8px;cursor:move;font-weight:700;letter-spacing:.05em;color:#22d3ee}
.hd .t{flex:1;white-space:nowrap}
.dot{width:9px;height:9px;border-radius:50%;background:#64748b;flex:none}
.dot.ok{background:#22c55e}.dot.run{background:#22c55e;animation:p 1s infinite}.dot.pause{background:#fbbf24}.dot.err{background:#f43f5e}
@keyframes p{50%{opacity:.35}}
.ib{cursor:pointer;color:#94a3b8;border:0;background:none;font-size:15px;padding:0 3px}
.ib:hover{color:#fff}
.body{padding:0 8px 8px}
.min .body{display:none}
select{width:100%;background:#131826;color:#e5e7eb;border:1px solid #232b40;border-radius:6px;padding:5px;margin-bottom:6px}
.row{display:flex;gap:6px;margin-bottom:6px}
button.b{flex:1;border:0;border-radius:6px;padding:7px 0;font-weight:700;cursor:pointer;color:#0b0e17;font-size:12px}
button.b:disabled{opacity:.35;cursor:not-allowed}
.start{background:#22d3ee}.pause{background:#fbbf24}.rec{background:#334155;color:#e5e7eb!important}.rec.on{background:#f43f5e;color:#fff!important}
button.estop{width:100%;background:#f43f5e;color:#fff;border:0;border-radius:8px;padding:10px 0;font-weight:900;letter-spacing:.06em;cursor:pointer;font-size:13px;box-shadow:0 0 0 2px #f43f5e55}
button.estop:hover{filter:brightness(1.12)}
.bar{height:6px;border-radius:4px;background:#1e293b;overflow:hidden;margin:2px 0 6px}
.bar i{display:block;height:100%;width:0;background:#22d3ee;transition:width .15s}
.kv{display:flex;justify-content:space-between;color:#94a3b8;font-size:11px;gap:8px}
.kv b{color:#e5e7eb;font-weight:600;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.msg{margin-top:5px;color:#94a3b8;min-height:15px;font-size:11px;word-break:break-word}
.msg.err{color:#fb7185}
`;

/** Bảng điều khiển nổi trong Shadow DOM để CSS của game không ảnh hưởng (và ngược lại). */
export class FloatingControl {
  private host: HTMLDivElement;
  private root: ShadowRoot;
  private box!: HTMLElement;
  private q = <T extends HTMLElement>(s: string): T => this.box.querySelector(s) as T;
  private tick: ReturnType<typeof setInterval> | null = null;
  private progress: Progress | null = null;
  private layout: Settings['floating'] = { x: null, y: null, collapsed: false };

  constructor(private h: FloatingHandlers) {
    this.host = document.createElement('div');
    this.host.id = 'sfca-floating';
    this.root = this.host.attachShadow({ mode: 'closed' });
    this.build();
  }

  private build(): void {
    const style = document.createElement('style');
    style.textContent = CSS;
    this.box = document.createElement('div');
    this.box.className = 'box';
    this.box.innerHTML = `
      <div class="hd"><span class="dot"></span><span class="t">${t('fl.title')}</span><button class="ib tg" title="${t('fl.collapse')}">–</button></div>
      <div class="body">
        <div class="kv"><span id="conn"></span><b id="state"></b></div>
        <select class="fs" title="Nhân vật"></select>
        <select class="cs"></select>
        <div class="row">
          <button class="b start">${t('ctl.start')}</button>
          <button class="b pause">${t('ctl.pause')}</button>
        </div>
        <div class="bar"><i></i></div>
        <div class="kv"><span>${t('fl.current')}</span><b id="cur">—</b></div>
        <div class="kv"><span>${t('fl.elapsed')}</span><b id="el">—</b></div>
        <div class="kv" style="margin-bottom:6px"><span id="stepinfo"></span><b id="iter"></b></div>
        <button class="b rec" style="width:100%;margin-bottom:6px">${t('ctl.record')}</button>
        <button class="estop">${t('ctl.emergency')}</button>
        <div class="msg"></div>
      </div>`;
    this.root.append(style, this.box);
    const fs = this.q<HTMLSelectElement>('.fs');
    for (const f of FIGHTERS) {
      const o = document.createElement('option');
      o.value = f.id; o.textContent = `${f.name} · ${f.element}`;
      fs.appendChild(o);
    }
    fs.addEventListener('change', () => { this.h.onFighter(fs.value as FighterId); fs.blur(); });
    this.q('.start').addEventListener('click', () => this.h.onStart());
    this.q('.pause').addEventListener('click', () => this.h.onPause());
    this.q('.estop').addEventListener('click', () => this.h.onStop());
    this.q('.rec').addEventListener('click', () => this.h.onRecordToggle());
    this.q<HTMLSelectElement>('.cs').addEventListener('change', (e) => {
      const sel = e.target as HTMLSelectElement;
      this.h.onSelect(sel.value);
      sel.blur();
    });
    this.q('.tg').addEventListener('click', () => this.setCollapsed(!this.layout.collapsed, true));
    this.box.querySelectorAll('button').forEach((b) => b.setAttribute('tabindex', '-1')); // tránh Space/Enter kích hoạt nút khi đang chơi
    this.makeDraggable(this.q('.hd'));
  }

  private makeDraggable(handle: HTMLElement): void {
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
    handle.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).classList.contains('ib')) return;
      const r = this.box.getBoundingClientRect();
      drag = true; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.moveTo(ox + e.clientX - sx, oy + e.clientY - sy);
    });
    handle.addEventListener('pointerup', () => {
      if (!drag) return;
      drag = false;
      const r = this.box.getBoundingClientRect();
      this.layout = { ...this.layout, x: Math.round(r.left), y: Math.round(r.top) };
      this.h.onLayout(this.layout);
    });
  }

  private moveTo(x: number, y: number): void {
    const w = this.box.offsetWidth, hh = this.box.offsetHeight;
    const cx = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w));
    const cy = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - hh));
    this.box.style.right = 'auto';
    this.box.style.bottom = 'auto';
    this.box.style.left = `${cx}px`;
    this.box.style.top = `${cy}px`;
  }

  private setCollapsed(c: boolean, persist: boolean): void {
    this.layout = { ...this.layout, collapsed: c };
    this.box.classList.toggle('min', c);
    this.q('.tg').textContent = c ? '+' : '–';
    this.q('.tg').setAttribute('title', c ? t('fl.expand') : t('fl.collapse'));
    if (persist) this.h.onLayout(this.layout);
  }

  applyLayout(l: Settings['floating']): void {
    this.layout = { ...l };
    this.setCollapsed(l.collapsed, false);
    if (l.x !== null && l.y !== null) this.moveTo(l.x, l.y);
  }

  mount(): void { if (!this.host.isConnected) document.documentElement.appendChild(this.host); }
  hide(): void { this.host.remove(); this.stopTick(); }

  setFighter(id: FighterId): void { this.q<HTMLSelectElement>('.fs').value = id; }

  setCombos(combos: Combo[], selectedId: string | null): void {
    const sel = this.q<HTMLSelectElement>('.cs');
    sel.innerHTML = '';
    if (combos.length === 0) {
      const o = document.createElement('option'); o.textContent = t('fl.noCombo'); sel.appendChild(o);
    }
    for (const c of combos) {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = `${c.hotkey ? `[${formatHotkey(c.hotkey)}] ` : ''}${c.name}`; o.selected = c.id === selectedId;
      sel.appendChild(o);
    }
  }

  render(status: GameStatus, message: string | null, isError: boolean): void {
    const p = status.progress;
    this.progress = p;
    const busy = p.state === 'running' || p.state === 'paused' || p.state === 'stopping';
    const dot = this.q('.dot');
    dot.className = `dot ${p.state === 'running' ? 'run' : p.state === 'paused' ? 'pause' : p.state === 'error' ? 'err' : status.gameDetected ? 'ok' : ''}`;
    this.q('#conn').textContent = status.gameDetected ? t('conn.detected') : t('conn.notDetected');
    this.q('#state').textContent = status.recording ? t('rec.recording', { n: status.recordedEvents }) : stateLabel(p.state);
    const start = this.q<HTMLButtonElement>('.start');
    const pause = this.q<HTMLButtonElement>('.pause');
    start.disabled = busy || status.recording;
    pause.disabled = !(p.state === 'running' || p.state === 'paused');
    pause.textContent = p.state === 'paused' ? t('ctl.resume') : t('ctl.pause');
    pause.onclick = () => (p.state === 'paused' ? this.h.onResume() : this.h.onPause());
    const rec = this.q<HTMLButtonElement>('.rec');
    rec.textContent = status.recording ? t('ctl.stopRecord') : t('ctl.record');
    rec.classList.toggle('on', status.recording);
    rec.disabled = busy;
    this.q('#cur').textContent = busy ? describeLive(p.currentType, p.currentCodes) : '—';
    this.q('#stepinfo').textContent = busy ? t('ov.step', { n: p.stepIndex + 1, total: p.stepTotal }) : '';
    this.q('#iter').textContent = busy ? t('ov.iteration', { n: p.iteration, total: p.iterationsTotal || '∞' }) : '';
    const m = this.q('.msg');
    m.textContent = message ?? '';
    m.className = isError ? 'msg err' : 'msg';
    if (busy) this.startTick(); else { this.stopTick(); this.updateTime(); }
  }

  private updateTime(): void {
    const p = this.progress;
    const el = this.q('#el');
    const bar = this.q<HTMLElement>('.bar i');
    if (!p || !p.startedAt || (p.state !== 'running' && p.state !== 'paused' && p.state !== 'stopping')) {
      el.textContent = '—';
      bar.style.width = p?.state === 'completed' ? '100%' : '0';
      return;
    }
    const e = Date.now() - p.startedAt;
    el.textContent = `${formatDuration(e)}${p.estimatedMs ? ` / ≈ ${formatDuration(p.estimatedMs)}` : ''}`;
    // Tiến trình theo thao tác trong lượt hiện tại, kết hợp số lượt.
    const per = p.stepTotal ? (p.stepIndex + 1) / p.stepTotal : 0;
    const iters = p.iterationsTotal || 1;
    bar.style.width = `${Math.min(100, ((Math.max(0, p.iteration - 1) + per) / iters) * 100)}%`;
  }
  private startTick(): void { if (!this.tick) this.tick = setInterval(() => this.updateTime(), 150); this.updateTime(); }
  private stopTick(): void { if (this.tick) clearInterval(this.tick); this.tick = null; }
}
