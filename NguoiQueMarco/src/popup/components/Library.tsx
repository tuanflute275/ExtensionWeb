import { useRef, useState } from 'react';
import { ComboManager } from '../../shared/ComboManager';
import { exportCombos, parseImport } from '../../shared/ComboValidator';
import { CATEGORY_IDS } from '../../shared/defaults';
import { categoryLabel, t } from '../../shared/i18n';
import { MacroScheduler } from '../../shared/MacroScheduler';
import type { Combo } from '../../shared/types';
import { formatHotkey } from '../../shared/keys';
import { startOnGame, startRecordOnGame, stopAll, stopRecord } from '../api';
import { HotkeyField } from './HotkeyField';
import { useApp } from '../store';

export function Library({ onEdit }: { onEdit(id: string): void }) {
  const { data, status, mutate } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ text: string; err: boolean } | null>(null);
  const p = status?.progress;
  const busy = p?.state === 'running' || p?.state === 'paused' || p?.state === 'stopping';
  const sched = new MacroScheduler();
  const estimateLabel = (c: Combo): string => {
    try { return t('lib.estimate', { s: ((sched.estimateMs(c, data.keyMap, data.settings, data.combos) * c.repeat) / 1000).toFixed(1) }); } catch { return ''; }
  };

  const add = () => {
    const c = ComboManager.create(t('lib.new'));
    c.hotkey = ComboManager.freeHotkey(data.combos, data.settings); // tự gán phím tắt còn trống
    mutate((d) => ({ ...d, combos: [...d.combos, c] }));
    onEdit(c.id);
  };
  const addChain = () => {
    const c = ComboManager.createChain(t('lib.newChainName'), data.combos);
    c.hotkey = ComboManager.freeHotkey(data.combos, data.settings);
    mutate((d) => ({ ...d, combos: [...d.combos, c] }));
    onEdit(c.id);
  };
  const remove = (c: Combo) => {
    if (!confirm(t('lib.confirmDelete', { name: c.name }))) return;
    mutate((d) => {
      const rest = d.combos.filter((x) => x.id !== c.id);
      return {
        ...d,
        combos: rest,
        settings: {
          ...d.settings,
          selectedComboId: d.settings.selectedComboId === c.id ? rest[0]?.id ?? null : d.settings.selectedComboId,
        },
      };
    });
  };
  const setHotkey = (c: Combo, hotkey: string) =>
    mutate((d) => ({ ...d, combos: d.combos.map((x) => (x.id === c.id ? { ...x, hotkey } : x)) }));
  const toggleVerified = (c: Combo) =>
    mutate((d) => ({ ...d, combos: d.combos.map((x) => (x.id === c.id ? { ...x, verified: !x.verified } : x)) }));

  const exportAll = () => {
    const url = URL.createObjectURL(new Blob([exportCombos(data.combos)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'combo-nguoi-que.json'; a.click();
    URL.revokeObjectURL(url);
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = parseImport(await f.text());
      mutate((d) => ({ ...d, combos: [...d.combos, ...r.combos].slice(0, 200) }));
      setNote({ text: `${t('lib.importOk', { n: r.combos.length })}${r.skipped ? ` (bỏ qua ${r.skipped} combo không hợp lệ)` : ''}`, err: r.combos.length === 0 });
    } catch (e) {
      setNote({ text: t('lib.importError', { msg: e instanceof Error ? e.message : String(e) }), err: true });
    }
  };
  const toggleRecord = async () => {
    if (status?.recording) {
      const r = await stopRecord();
      setNote({ text: r?.steps ? t('rec.saved', { name: r.name ?? '', n: r.steps }) : t('rec.empty'), err: !r?.steps });
    } else {
      await startRecordOnGame();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-neon" onClick={add}>＋ {t('lib.new')}</button>
        <button className="btn btn-gold" onClick={addChain}>＋ {t('lib.newChain')}</button>
        <button className="btn btn-ghost" onClick={exportAll}>{t('common.export')}</button>
        <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>{t('common.import')}</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button className={`btn ${status?.recording ? 'btn-hot' : 'btn-gold'}`} disabled={!status || busy} onClick={() => void toggleRecord()} title={t('rec.desc')}>
          {status?.recording ? `${t('ctl.stopRecord')} (${status.recordedEvents})` : t('ctl.record')}
        </button>
        <button className="btn btn-hot ml-auto" disabled={!busy} onClick={() => void stopAll()}>{t('ctl.emergency')}</button>
      </div>
      {note && <div className={`rounded-md border p-2 text-xs ${note.err ? 'border-hot/40 bg-hot/10 text-rose-300' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'}`}>{note.text}</div>}

      {CATEGORY_IDS.map((cat) => {
        const list = data.combos.filter((c) => c.category === cat);
        return (
          <div key={cat}>
            <div className="label">{categoryLabel(cat)}</div>
            {list.length === 0 && <div className="mb-2 text-[11px] text-slate-600">{t('lib.empty')}</div>}
            <div className="space-y-1.5">
              {list.map((c) => {
                const running = busy && p?.comboId === c.id;
                const est = estimateLabel(c);
                return (
                  <div key={c.id} className={`card !p-2 ${data.settings.selectedComboId === c.id ? 'border-neon/60' : ''}`}>
                    <div className="flex items-center gap-2">
                      <button className="min-w-0 flex-1 text-left" onClick={() => mutate((d) => ({ ...d, settings: { ...d.settings, selectedComboId: c.id } }))}>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold">{c.name}</span>
                          <span className={`shrink-0 rounded px-1 text-[9px] font-bold ${c.verified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-gold/20 text-gold'}`}>
                            {c.verified ? t('lib.verified') : t('lib.unverified')}
                          </span>
                          {c.hotkey && <span className="shrink-0 rounded border border-neon/40 px-1 text-[9px] font-bold text-neon">{formatHotkey(c.hotkey)}</span>}
                          {c.sample && <span className="shrink-0 rounded bg-slate-600/30 px-1 text-[9px] text-slate-400">{t('lib.sample')}</span>}
                        </div>
                        <div className="truncate text-[10px] text-slate-500">
                          {t('lib.stepsCount', { n: c.steps.length })} · {est} · {t('lib.repeat', { n: c.repeat })}{c.description ? ` · ${c.description}` : ''}
                        </div>
                      </button>
                      {running
                        ? <button className="btn btn-hot" onClick={() => void stopAll()}>{t('ctl.stop')}</button>
                        : <button className="btn btn-neon" disabled={!status || busy} onClick={() => { mutate((d) => ({ ...d, settings: { ...d.settings, selectedComboId: c.id } })); void startOnGame(c.id); }}>{t('common.run')}</button>}
                      <button className="btn btn-ghost" onClick={() => onEdit(c.id)}>{t('common.edit')}</button>
                      <button className="btn btn-ghost" onClick={() => mutate((d) => ({ ...d, combos: [...d.combos, ComboManager.duplicate(c)] }))}>{t('common.duplicate')}</button>
                      <button className="btn btn-ghost" onClick={() => remove(c)}>{t('common.delete')}</button>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <span className="text-[10px] text-slate-500">{t('lib.hotkey')}:</span>
                      <HotkeyField compact value={c.hotkey} owner={{ kind: 'combo', id: c.id }} onChange={(v) => setHotkey(c, v)} />
                      <label className="ml-auto flex items-center gap-1.5 text-[10px] text-slate-500" title={t('lib.verifyHint')}>
                        <input type="checkbox" className="accent-emerald-400" checked={c.verified} onChange={() => toggleVerified(c)} />
                        {t('lib.markVerified')}
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
