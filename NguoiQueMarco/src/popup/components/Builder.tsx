import { useEffect, useMemo, useState } from 'react';
import { ComboManager } from '../../shared/ComboManager';
import { hasErrors, lintCombo } from '../../shared/ComboValidator';
import { describeStep } from '../../shared/describe';
import { ACTION_GROUPS, CATEGORY_IDS, STEP_DEFAULTS, STEP_TYPES } from '../../shared/defaults';
import { actionLabel, categoryLabel, stepTypeLabel, t } from '../../shared/i18n';
import { parseKeyRef } from '../../shared/keyref';
import { LIMITS } from '../../shared/limits';
import type { Combo, ComboCategory, ComboStep, KeyRef, StepType } from '../../shared/types';
import { startOnGame, stopAll } from '../api';
import { useApp } from '../store';
import { HotkeyField } from './HotkeyField';
import { KeyCapture } from './KeyCapture';

const CUSTOM = '__custom__';
const num = (v: string, fallback: number) => (v !== '' && Number.isFinite(Number(v)) ? Number(v) : fallback);

function KeyRefPicker({ value, onChange }: { value: KeyRef; onChange(v: KeyRef): void }) {
  const p = parseKeyRef(value);
  const isCustom = p?.kind === 'code';
  return (
    <div className="flex min-w-0 flex-1 gap-1">
      <select className="input" value={isCustom ? CUSTOM : value} onChange={(e) => onChange(e.target.value === CUSTOM ? 'code:KeyX' : e.target.value)} title={t('bld.pickKey')}>
        {ACTION_GROUPS.map((g) => (
          <optgroup key={g.id} label={t(`actgrp.${g.id}`)}>
            {g.actions.map((a) => <option key={a} value={`action:${a}`}>{actionLabel(a)}</option>)}
          </optgroup>
        ))}
        <option value={CUSTOM}>{t('bld.customKey')}</option>
      </select>
      {isCustom && <div className="w-16 shrink-0"><KeyCapture compact mode="code" value={p.code} onChange={(c) => onChange(`code:${c}`)} /></div>}
    </div>
  );
}

export function Builder({ editId, onPick }: { editId: string | null; onPick(id: string | null): void }) {
  const { data, status, mutate } = useApp();
  const source = data.combos.find((c) => c.id === editId) ?? null;
  const [draft, setDraft] = useState<Combo | null>(source);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [newType, setNewType] = useState<StepType>('tap');

  useEffect(() => { setDraft(source); setSaved(false); }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(source), [draft, source]);
  const issues = useMemo(() => (draft ? lintCombo(draft, data.keyMap, data.settings, data.combos) : []), [draft, data.keyMap, data.settings, data.combos]);
  const p = status?.progress;
  const busy = p?.state === 'running' || p?.state === 'paused' || p?.state === 'stopping';

  if (!draft) {
    return (
      <div className="card space-y-2">
        <div className="label">{t('bld.pick')}</div>
        <div className="flex flex-wrap gap-1">
          {data.combos.map((c) => <button key={c.id} className="btn btn-ghost" onClick={() => onPick(c.id)}>{c.name}</button>)}
        </div>
      </div>
    );
  }

  const edit = (c: Combo) => { setDraft(c); setSaved(false); };
  const patch = (stepId: string, ch: Partial<ComboStep>) => edit(ComboManager.updateStep(draft, stepId, ch));

  const changeType = (s: ComboStep, type: StepType) => {
    if (type === 'combo') {
      const first = data.combos.find((c) => c.id !== draft.id);
      patch(s.id, { type, keys: [], comboId: first?.id, ...STEP_DEFAULTS[type] });
      return;
    }
    let keys = s.keys.slice();
    if (type === 'wait') keys = [];
    else if (type === 'chord' || type === 'simultaneous') { if (keys.length === 0) keys = ['action:attack']; while (keys.length < 2) keys.push('action:jump'); }
    else keys = keys.length ? [keys[0]] : ['action:attack'];
    patch(s.id, { type, keys, comboId: undefined, ...STEP_DEFAULTS[type] });
  };

  const save = (): Combo => {
    const clean = ComboManager.normalize(draft);
    setDraft(clean);
    mutate((d) => ({ ...d, combos: d.combos.map((c) => (c.id === clean.id ? clean : c)) }));
    setSaved(true);
    return clean;
  };
  const saveAndTest = async () => { const c = save(); await startOnGame(c.id); };

  return (
    <div className="space-y-3">
      <div className="card grid grid-cols-[1fr_150px_80px] gap-2">
        <div>
          <label className="label">{t('bld.name')}</label>
          <input className="input" maxLength={80} value={draft.name} onChange={(e) => edit({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <label className="label">{t('bld.category')}</label>
          <select className="input" value={draft.category} onChange={(e) => edit({ ...draft, category: e.target.value as ComboCategory })}>
            {CATEGORY_IDS.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t('bld.repeat')}</label>
          <input className="input" type="number" min={1} max={LIMITS.MAX_REPEAT} value={draft.repeat} onChange={(e) => edit({ ...draft, repeat: num(e.target.value, draft.repeat) })} />
        </div>
        <div className="col-span-2">
          <label className="label">{t('bld.desc')}</label>
          <input className="input" maxLength={300} value={draft.description} onChange={(e) => edit({ ...draft, description: e.target.value })} />
        </div>
        <div>
          <label className="label">{t('bld.hotkey')}</label>
          <HotkeyField compact value={draft.hotkey} owner={{ kind: 'combo', id: draft.id }} onChange={(v) => edit({ ...draft, hotkey: v })} />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-[14px_16px_120px_1fr_62px_62px_20px] gap-1.5 px-2 text-[10px] uppercase tracking-wider text-slate-500">
          <span /><span title={t('bld.on')}>✓</span><span>{t('bld.type')}</span><span>{t('bld.keys')}</span><span>{t('bld.hold')}</span><span>{t('bld.wait')}</span><span />
        </div>
        {draft.steps.map((s, i) => {
          const noHold = s.type === 'keyDown' || s.type === 'keyUp' || s.type === 'wait' || s.type === 'combo';
          const multi = s.type === 'chord' || s.type === 'simultaneous';
          return (
            <div
              key={s.id}
              draggable
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
              onDragEnd={() => { setDragFrom(null); setOverIdx(null); }}
              onDrop={() => { if (dragFrom !== null) edit(ComboManager.moveStep(draft, dragFrom, i)); setDragFrom(null); setOverIdx(null); }}
              className={`card grid grid-cols-[14px_16px_120px_1fr_62px_62px_20px] items-start gap-1.5 !p-2 ${overIdx === i && dragFrom !== null ? 'border-neon' : ''} ${dragFrom === i ? 'opacity-40' : ''} ${s.enabled ? '' : 'opacity-50'}`}
            >
              <span className="cursor-grab select-none pt-1 text-slate-500" title={t('bld.drag')}>⠿</span>
              <input type="checkbox" className="mt-1.5 accent-cyan-400" checked={s.enabled} onChange={(e) => patch(s.id, { enabled: e.target.checked })} title={t('bld.on')} />
              <select className="input" value={s.type} title={t(`step.${s.type}.desc`, { max: LIMITS.MAX_HOLD_MS })} onChange={(e) => changeType(s, e.target.value as StepType)}>
                {STEP_TYPES.map((x) => <option key={x} value={x}>{stepTypeLabel(x)}</option>)}
              </select>
              <div className="min-w-0 space-y-1">
                {s.type === 'wait' && <div className="pt-1 text-[11px] text-slate-500">—</div>}
                {s.type === 'combo' && (
                  <select className="input" value={s.comboId ?? ''} onChange={(e) => patch(s.id, { comboId: e.target.value || undefined })}>
                    <option value="">{t('bld.pickCombo')}</option>
                    {data.combos.filter((c) => c.id !== draft.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
                {s.keys.map((k, ki) => (
                  <div key={ki} className="flex items-center gap-1">
                    <KeyRefPicker value={k} onChange={(v) => patch(s.id, { keys: s.keys.map((x, xi) => (xi === ki ? v : x)) })} />
                    {multi && s.keys.length > 2 && <button className="text-hot" onClick={() => patch(s.id, { keys: s.keys.filter((_, xi) => xi !== ki) })}>✕</button>}
                  </div>
                ))}
                {multi && s.keys.length < 4 && <button className="text-[10px] text-neon" onClick={() => patch(s.id, { keys: [...s.keys, 'action:attack'] })}>＋ {t('bld.addKey')}</button>}
              </div>
              <input className="input" type="number" disabled={noHold} min={LIMITS.MIN_HOLD_MS} max={LIMITS.MAX_HOLD_MS} value={noHold ? 0 : s.holdMs} onChange={(e) => patch(s.id, { holdMs: num(e.target.value, s.holdMs) })} />
              <input className="input" type="number" min={0} max={LIMITS.MAX_WAIT_MS} value={s.waitMs} onChange={(e) => patch(s.id, { waitMs: num(e.target.value, s.waitMs) })} />
              <button className="pt-1 text-hot" title={t('bld.removeStep')} onClick={() => edit(ComboManager.removeStep(draft, s.id))}>✕</button>
            </div>
          );
        })}
        {draft.steps.length === 0 && <div className="card text-center text-xs text-slate-500">{t('bld.noSteps')}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select className="input !w-40" value={newType} onChange={(e) => setNewType(e.target.value as StepType)}>
          {STEP_TYPES.map((x) => <option key={x} value={x}>{stepTypeLabel(x)}</option>)}
        </select>
        <button className="btn btn-ghost" onClick={() => edit(ComboManager.addStep(draft, newType, data.combos))}>＋ {t('bld.addStep')}</button>
        <span className="text-[10px] text-slate-500">{t('bld.limits', { max: LIMITS.MAX_HOLD_MS, min: LIMITS.MIN_HOLD_MS, steps: LIMITS.MAX_STEPS })}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="card">
          <div className="label">{t('bld.preview')}</div>
          <ol className="max-h-40 list-decimal space-y-0.5 overflow-auto pl-4 text-[11px] text-slate-300">
            {draft.steps.map((s) => <li key={s.id} className={s.enabled ? '' : 'text-slate-600'}>{describeStep(s, data.keyMap, data.combos)}</li>)}
          </ol>
        </div>
        <div className="card">
          <div className="label">{t('bld.issues')}</div>
          <ul className="max-h-40 space-y-1 overflow-auto text-[11px]">
            {issues.length === 0 && <li className="text-emerald-400">{t('bld.noIssues')}</li>}
            {issues.map((x, i) => <li key={i} className={x.level === 'error' ? 'text-hot' : 'text-gold'}>{x.level === 'error' ? '⛔' : '⚠'} {x.message}</li>)}
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {dirty ? <span className="text-[11px] text-gold">{t('bld.dirty')}</span> : saved && <span className="text-[11px] text-emerald-400">{t('common.saved')}</span>}
        <div className="ml-auto flex gap-2">
          <button className="btn btn-ghost" onClick={() => { setDraft(source); setSaved(false); }} disabled={!dirty}>{t('common.cancel')}</button>
          {busy && <button className="btn btn-hot" onClick={() => void stopAll()}>{t('ctl.emergency')}</button>}
          <button className="btn btn-gold" disabled={!status || busy || hasErrors(issues)} onClick={() => void saveAndTest()}>{t('bld.saveTest')}</button>
          <button className="btn btn-neon" disabled={!dirty} onClick={save}>{t('common.save')}</button>
        </div>
      </div>
    </div>
  );
}
