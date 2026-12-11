import { t, type MsgKey } from '../../shared/i18n';

const STEPS: MsgKey[] = ['guide.s1', 'guide.s2', 'guide.s3', 'guide.s4', 'guide.s5', 'guide.s6'];
const NOTES: MsgKey[] = ['guide.hotkeys', 'guide.energy', 'guide.dash', 'guide.chain', 'guide.breakCombo', 'guide.chain2'];

export function Guide() {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-black uppercase tracking-wider text-neon">{t('guide.title')}</h2>
      <ol className="card space-y-1.5 text-xs text-slate-300">
        {STEPS.map((k) => <li key={k}>{t(k)}</li>)}
      </ol>
      <div className="card space-y-2 text-xs text-slate-300">
        {NOTES.map((k) => <p key={k}>{t(k)}</p>)}
      </div>
      <div className="card text-xs text-slate-300">
        <div className="label">{t('rec.title')}</div>
        <p>{t('rec.desc')}</p>
      </div>
      <div className="rounded-md border border-gold/40 bg-gold/10 p-2 text-xs text-gold">{t('guide.fair')}</div>
    </div>
  );
}
