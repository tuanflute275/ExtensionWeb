import { ACTION_GROUPS } from '../../shared/defaults';
import { actionLabel, t } from '../../shared/i18n';
import { formatCode } from '../../shared/keys';
import { KeyMappingManager } from '../../shared/KeyMappingManager';
import { useApp } from '../store';
import { KeyCapture } from './KeyCapture';

export function KeyMapping() {
  const { data, mutate } = useApp();
  const map = data.keyMap;
  const conflicts = KeyMappingManager.conflicts(map);
  const setMap = (fn: () => typeof map) => mutate((d) => ({ ...d, keyMap: fn() }));

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <p className="flex-1 text-[11px] text-slate-400">{t('keys.intro')}</p>
        <button className="btn btn-ghost" onClick={() => setMap(() => KeyMappingManager.reset())}>{t('common.reset')}</button>
      </div>
      <p className="text-[11px] text-gold">{t('keys.altNote')}</p>

      {ACTION_GROUPS.map((g) => (
        <section key={g.id} className="card">
          <h3 className="mb-2 text-xs font-black uppercase tracking-wider text-neon">{t(`actgrp.${g.id}`)}</h3>
          <div className="grid grid-cols-[1fr_110px_1fr] items-start gap-x-3 gap-y-2">
            <div className="text-[10px] uppercase text-slate-500" />
            <div className="text-[10px] uppercase text-slate-500">{t('keys.primary')}</div>
            <div className="text-[10px] uppercase text-slate-500">{t('keys.alt')}</div>
            {g.actions.map((a) => (
              <div key={a} className="contents">
                <div className="pt-1 text-xs">{actionLabel(a)}</div>
                <KeyCapture mode="code" value={map[a].primary} onChange={(v) => setMap(() => KeyMappingManager.setPrimary(map, a, v))} />
                <div className="flex flex-wrap items-center gap-1">
                  {map[a].alt.map((c) => (
                    <span key={c} className="flex items-center gap-1 rounded border border-edge bg-ink px-1.5 py-0.5 text-[11px] text-slate-300">
                      {formatCode(c)}
                      <button className="text-hot" title={t('keys.clearAlt')} onClick={() => setMap(() => KeyMappingManager.removeAlt(map, a, c))}>✕</button>
                    </span>
                  ))}
                  {map[a].alt.length < 4 && (
                    <div className="w-24"><KeyCapture compact mode="code" value="" onChange={(v) => setMap(() => KeyMappingManager.addAlt(map, a, v))} /></div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="card text-[11px]">
        {conflicts.length === 0
          ? <span className="text-emerald-400">{t('keys.conflictNone')}</span>
          : conflicts.map((c) => <div key={c.code} className="text-gold">⚠ {t('keys.conflict', { key: formatCode(c.code), actions: c.actions.map(actionLabel).join(', ') })}</div>)}
      </div>
      <div className="card">
        <div className="label">{t('keys.specialTitle')}</div>
        <p className="text-[11px] text-slate-400">{t('keys.specialBody')}</p>
      </div>
    </div>
  );
}
