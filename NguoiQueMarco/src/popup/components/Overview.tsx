import { useEffect, useState } from 'react';
import { describeLive, formatDuration } from '../../shared/describe';
import { applyFighter, FIGHTERS, fighterById, SLOT_KEYS } from '../../shared/fighters';
import { formatHotkey } from '../../shared/keys';
import { compatLabel, stateLabel, stopReasonLabel, t } from '../../shared/i18n';
import type { LogEntry } from '../../shared/types';
import { getLogs, pauseResume, startOnGame, stopAll } from '../api';
import { useApp } from '../store';

const Pill = ({ ok, label }: { ok: boolean; label: string }) => (
  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/30 text-slate-400'}`}>{label}</span>
);

export function Overview() {
  const { data, status, mutate } = useApp();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => { const l = await getLogs(); if (alive) setLogs(l.slice(-8).reverse()); };
    void tick();
    const timer = setInterval(tick, 1000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  const p = status?.progress;
  const busy = p?.state === 'running' || p?.state === 'paused' || p?.state === 'stopping';
  const selected = data.combos.find((c) => c.id === data.settings.selectedComboId);
  const hk = data.settings.hotkeys;
  const s = data.stats;

  const start = async () => {
    setMsg(null);
    const r = await startOnGame(selected?.id);
    if (r && !r.ok) setMsg(r.error ?? null);
  };

  return (
    <div className="space-y-3">
      <div className="card">
        <div className="label">{t('ov.fighter')}</div>
        <div className="grid grid-cols-5 gap-1.5">
          {FIGHTERS.map((f) => (
            <button
              key={f.id}
              className={`btn ${data.settings.fighter === f.id ? 'btn-neon' : 'btn-ghost'}`}
              onClick={() => mutate((d) => ({ ...d, settings: { ...d.settings, fighter: f.id, selectedComboId: f.combos[0] }, combos: applyFighter(d.combos, f.id) }))}
            >
              <div>{f.name}</div>
              <div className="text-[9px] font-normal opacity-80">{f.element} · {f.bars} vạch</div>
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
          {SLOT_KEYS.map((k, i) => {
            const c = data.combos.find((x) => x.id === fighterById(data.settings.fighter).combos[i]);
            return (
              <div key={k} className="rounded border border-edge p-1.5">
                <b className="text-neon">{k}</b> {c ? c.name.replace(/^.*· /, '') : '—'}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        <div className="card"><div className="label">{t('ov.connection')}</div>
          <Pill ok={!!status} label={status ? t('conn.connected') : t('conn.noTab')} /></div>
        <div className="card"><div className="label">{t('ov.game')}</div>
          <Pill ok={!!status?.ready} label={!status ? '—' : status.ready ? t('conn.detected') : status.gameDetected ? t('conn.notReady') : t('conn.notDetected')} /></div>
        <div className="card"><div className="label">{t('ov.macro')}</div>
          <Pill ok={busy} label={stateLabel(p?.state ?? 'ready')} /></div>
        <div className="card"><div className="label">{t('ov.totalRuns')}</div>
          <div className="text-lg font-black text-neon">{s.totalRuns}</div></div>
      </div>

      <div className="card">
        <div className="label">{t('ov.current')}</div>
        {busy && p ? (
          <div>
            <div className="text-sm font-bold text-gold">{p.comboName}</div>
            <div className="text-xs text-slate-400">
              {t('ov.step', { n: p.stepIndex + 1, total: p.stepTotal })} · {t('ov.iteration', { n: p.iteration, total: p.iterationsTotal || '∞' })} · {describeLive(p.currentType, p.currentCodes)}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded bg-ink">
              <div className="h-full bg-neon transition-all" style={{ width: `${((p.stepIndex + 1) / Math.max(1, p.stepTotal)) * 100}%` }} />
            </div>
          </div>
        ) : <div className="text-xs text-slate-500">{t('ov.noneRunning')}</div>}
      </div>

      <div className="card flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="label">{t('ov.selected')}</div>
          <div className="truncate text-sm font-bold">{selected?.name ?? '—'}</div>
          <div className="text-[10px] text-slate-500">{t('set.compat')}: {compatLabel(data.settings.compat)}</div>
        </div>
        <button className="btn btn-neon" disabled={!status || !selected || busy || status.recording} onClick={start}>{t('ctl.start')}</button>
        <button className="btn btn-gold" disabled={!(p?.state === 'running' || p?.state === 'paused')} onClick={() => void pauseResume(p?.state === 'paused')}>
          {p?.state === 'paused' ? t('ctl.resume') : t('ctl.pause')}
        </button>
        <button className="btn btn-hot" disabled={!status} onClick={() => void stopAll()}>{t('ctl.emergency')}</button>
      </div>

      {(msg || p?.lastError) && <div className="rounded-md border border-hot/40 bg-hot/10 p-2 text-xs text-rose-300">{msg ?? p?.lastError}</div>}
      {p?.lastStopReason && !busy && p.lastStopReason !== 'user' && <div className="text-[11px] text-slate-400">{stopReasonLabel(p.lastStopReason)}</div>}
      {!status && <div className="rounded-md border border-gold/40 bg-gold/10 p-2 text-xs text-gold">{t('ov.openGame')}</div>}

      <p className="text-[11px] text-slate-500">
        {t('ov.hotkeyHint', { pause: formatHotkey(hk.pause), stop: formatHotkey(hk.stop) })}
      </p>

      <div className="card">
        <div className="mb-1 flex items-center justify-between">
          <div className="label !mb-0">{t('ov.stats')}</div>
          <button className="text-[10px] text-slate-500 hover:text-hot" onClick={() => mutate((d) => ({ ...d, stats: { ...d.stats, totalRuns: 0, completed: 0, stopped: 0, errors: 0, totalMs: 0 } }))}>{t('ov.resetStats')}</button>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div><div className="text-base font-black text-emerald-300">{s.completed}</div>{t('ov.completed')}</div>
          <div><div className="text-base font-black text-gold">{s.stopped}</div>{t('ov.stopped')}</div>
          <div><div className="text-base font-black text-hot">{s.errors}</div>{t('ov.errors')}</div>
          <div><div className="text-base font-black text-neon">{formatDuration(s.totalMs)}</div>{t('ov.totalTime')}</div>
        </div>
      </div>

      <div className="card">
        <div className="label">{t('ov.logs')}</div>
        <div className="max-h-28 space-y-0.5 overflow-auto font-mono text-[10px]">
          {logs.length === 0 && <div className="text-slate-600">{t('ov.noLogs')}</div>}
          {logs.map((l, i) => (
            <div key={i} className={l.level === 'error' ? 'text-hot' : l.level === 'warn' ? 'text-gold' : 'text-slate-400'}>
              {new Date(l.t).toLocaleTimeString('vi-VN')} {l.msg}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
