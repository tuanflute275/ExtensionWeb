import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../../shared/defaults';
import { t } from '../../shared/i18n';
import { LIMITS } from '../../shared/limits';
import type { InputTestResult, Settings } from '../../shared/types';
import { testInput, testJumpOnGame } from '../api';
import { useApp } from '../store';
import { HotkeyField } from './HotkeyField';

function Slider(p: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange(v: number): void }) {
  return (
    <div>
      <label className="label">{p.label}: <b className="text-neon">{p.value}{p.unit ?? ''}</b></label>
      <input type="range" className="w-full accent-cyan-400" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} />
    </div>
  );
}

const Tick = ({ v }: { v: boolean | null }) => (
  <span className={v === null ? 'text-slate-500' : v ? 'text-emerald-400' : 'text-hot'}>{v === null ? '—' : v ? t('set.compat.ok') : t('set.compat.fail')}</span>
);

export function SettingsPanel() {
  const { data, status, mutate } = useApp();
  const s = data.settings;
  const [test, setTest] = useState<InputTestResult | null | 'none'>(null);
  const set = (p: Partial<Settings>) => mutate((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  const setHk = (k: keyof Settings['hotkeys'], v: string) => mutate((d) => ({ ...d, settings: { ...d.settings, hotkeys: { ...d.settings.hotkeys, [k]: v } } }));

  const setComboHotkey = (id: string, hotkey: string) =>
    mutate((d) => ({ ...d, combos: d.combos.map((c) => (c.id === id ? { ...c, hotkey } : c)) }));

  const runTest = async () => { const r = await testInput(); setTest(r ?? 'none'); };

  return (
    <div className="space-y-3">
      <section className="card space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-neon">{t('set.timing')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <Slider label={t('set.speed')} value={s.speed} min={0.25} max={3} step={0.05} unit="×" onChange={(v) => set({ speed: v })} />
          <Slider label={t('set.extraDelay')} value={s.extraDelayMs} min={0} max={500} step={5} unit="ms" onChange={(v) => set({ extraDelayMs: v })} />
          <Slider label={t('set.holdScale')} value={s.holdScale} min={0.5} max={2} step={0.05} unit="×" onChange={(v) => set({ holdScale: v })} />
          <Slider label={t('set.jitter')} value={s.jitterPct} min={0} max={30} step={1} unit="%" onChange={(v) => set({ jitterPct: v })} />
          <Slider label={t('set.minInterval')} value={s.minKeyIntervalMs} min={LIMITS.ABS_MIN_KEY_INTERVAL_MS} max={200} step={5} unit="ms" onChange={(v) => set({ minKeyIntervalMs: v })} />
        </div>
        <button className="btn btn-ghost" onClick={() => set({ speed: 1, extraDelayMs: 0, holdScale: 1, jitterPct: DEFAULT_SETTINGS.jitterPct, minKeyIntervalMs: DEFAULT_SETTINGS.minKeyIntervalMs })}>{t('set.resetTiming')}</button>
      </section>

      <section className="card space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-neon">{t('set.loop')}</h3>
        <div className="grid grid-cols-3 items-end gap-3">
          <label className="flex items-center gap-2 pb-1 text-xs">
            <input type="checkbox" className="accent-cyan-400" checked={s.autoLoop} onChange={(e) => set({ autoLoop: e.target.checked })} /> {t('set.autoLoop')}
          </label>
          <div>
            <label className="label">{t('set.maxLoop')}</label>
            <input className="input" type="number" min={1} max={LIMITS.MAX_RUN_SECONDS} value={s.maxLoopSeconds}
              onChange={(e) => set({ maxLoopSeconds: Math.min(LIMITS.MAX_RUN_SECONDS, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />
          </div>
          <Slider label={t('set.loopGap')} value={s.loopGapMs} min={0} max={3000} step={50} unit="ms" onChange={(v) => set({ loopGapMs: v })} />
        </div>
      </section>

      <section className="card space-y-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-neon">{t('set.hotkeys')}</h3>
        <p className="text-[11px] text-slate-500">{t('set.hotkeyNote')}</p>
        <div className="grid grid-cols-[1fr_150px] items-center gap-x-3 gap-y-2">
          <label className="text-xs">{t('set.hk.pause')}</label>
          <HotkeyField value={s.hotkeys.pause} owner={{ kind: 'pause' }} onChange={(v) => setHk('pause', v)} />
          <label className="text-xs font-bold text-hot">{t('set.hk.stop')}</label>
          <HotkeyField value={s.hotkeys.stop} owner={{ kind: 'stop' }} onChange={(v) => setHk('stop', v)} />
        </div>
        <div className="label !mt-3">{t('set.hkCombos')}</div>
        <p className="text-[11px] text-slate-500">{t('set.hkCombosNote')}</p>
        <div className="grid max-h-56 grid-cols-[1fr_170px] items-center gap-x-3 gap-y-1.5 overflow-auto pr-1">
          {data.combos.map((c) => (
            <div key={c.id} className="contents">
              <span className="truncate text-xs" title={c.name}>{c.name}</span>
              <HotkeyField value={c.hotkey} owner={{ kind: 'combo', id: c.id }} onChange={(v) => setComboHotkey(c.id, v)} />
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-neon">{t('set.compat')}</h3>
        <p className="text-[11px] text-slate-400">{t('set.compat.intro')}</p>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" disabled={!status} onClick={() => void runTest()}>{t('set.compat.run')}</button>
          <button className="btn btn-gold" disabled={!status} onClick={() => void testJumpOnGame()}>{t('set.compat.runJump')}</button>
        </div>
        {test === 'none' && <div className="text-[11px] text-hot">{t('set.compat.noGame')}</div>}
        {test && test !== 'none' && (
          <div className="space-y-0.5 text-xs">
            <div>{t('set.compat.step1')}: <Tick v={test.sent} /> {test.error && <span className="text-hot">({test.error})</span>}</div>
            <div>{t('set.compat.step2')}: <Tick v={test.received} /> {test.isTrusted === false && <span className="text-slate-500">(isTrusted = false)</span>}</div>
            <div>{t('set.compat.step3')}: <span className="text-slate-500">{t('set.compat.unknown')}</span></div>
          </div>
        )}
        <p className="text-[11px] text-slate-500">{t('set.compat.step3hint')}</p>
        <div className="flex items-center gap-2">
          <button className={`btn ${s.compat === 'confirmed' ? 'btn-neon' : 'btn-ghost'}`} onClick={() => set({ compat: 'confirmed' })}>{t('set.compat.seen')}</button>
          <button className={`btn ${s.compat === 'rejected' ? 'btn-hot' : 'btn-ghost'}`} onClick={() => set({ compat: 'rejected' })}>{t('set.compat.notSeen')}</button>
          <button className="btn btn-ghost" onClick={() => set({ compat: 'unknown' })}>{t('common.reset')}</button>
          <span className="ml-auto text-[11px] text-slate-400">{s.compat === 'confirmed' ? t('set.compat.confirmed') : s.compat === 'rejected' ? t('set.compat.rejected') : t('set.compat.unknown')}</span>
        </div>
        {s.compat === 'rejected' && <div className="rounded-md border border-hot/40 bg-hot/10 p-2 text-[11px] text-rose-300">{t('set.compat.rejectedHelp')}</div>}
      </section>

      <section className="card space-y-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-neon">{t('set.safety')}</h3>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-cyan-400" checked={s.floatingControl} onChange={(e) => set({ floatingControl: e.target.checked })} /> {t('set.floating')}</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-cyan-400" checked={s.requireFocus} onChange={(e) => set({ requireFocus: e.target.checked })} /> {t('set.requireFocus')}</label>
        <p className="text-[11px] text-slate-500">{t('set.safetyNote', { hold: LIMITS.MAX_HOLD_MS, run: LIMITS.MAX_RUN_SECONDS })}</p>
      </section>
    </div>
  );
}
