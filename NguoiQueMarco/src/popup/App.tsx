import { useEffect, useState } from 'react';
import { t, type MsgKey } from '../shared/i18n';
import { Builder } from './components/Builder';
import { Guide } from './components/Guide';
import { KeyMapping } from './components/KeyMapping';
import { Library } from './components/Library';
import { Overview } from './components/Overview';
import { SettingsPanel } from './components/SettingsPanel';
import { startSync, useApp } from './store';

type Tab = 'overview' | 'library' | 'builder' | 'keys' | 'settings' | 'guide';
const TABS: Tab[] = ['overview', 'library', 'builder', 'keys', 'settings', 'guide'];

export function App() {
  const ready = useApp((s) => s.ready);
  const status = useApp((s) => s.status);
  const [tab, setTab] = useState<Tab>('overview');
  const [editId, setEditId] = useState<string | null>(null);

  useEffect(() => startSync(), []);

  const edit = (id: string | null) => { setEditId(id); setTab('builder'); };

  if (!ready) return <div className="p-4 text-sm text-slate-400">{t('common.loading')}</div>;

  return (
    <div className="p-3">
      <header className="mb-3 flex items-center gap-2">
        <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-neon to-hot" />
        <div>
          <h1 className="text-sm font-black uppercase tracking-widest">{t('app.title')}</h1>
          <div className="text-[10px] text-slate-500">{t('app.subtitle')}</div>
        </div>
        <span className="ml-auto flex items-center gap-1.5 text-[10px] text-slate-400">
          <span className={`h-2 w-2 rounded-full ${status ? 'bg-emerald-400' : 'bg-slate-600'}`} />
          {status ? t('conn.connected') : t('conn.disconnected')}
        </span>
      </header>
      <nav className="mb-3 flex gap-0.5 border-b border-edge">
        {TABS.map((id) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-2.5 py-1.5 text-xs font-bold ${tab === id ? 'border-b-2 border-neon text-neon' : 'text-slate-400 hover:text-slate-200'}`}>
            {t(`tab.${id}` as MsgKey)}
          </button>
        ))}
      </nav>
      {tab === 'overview' && <Overview />}
      {tab === 'library' && <Library onEdit={edit} />}
      {tab === 'builder' && <Builder editId={editId} onPick={edit} />}
      {tab === 'keys' && <KeyMapping />}
      {tab === 'settings' && <SettingsPanel />}
      {tab === 'guide' && <Guide />}
    </div>
  );
}
