import { useEffect, useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { Expenses } from './components/Expenses';
import { Settings } from './components/Settings';
import { useData } from './lib/hooks';
import { useSync } from './lib/useSync';

const TABS = [
  { id: 'depenses', name: 'Dépenses' },
  { id: 'dashboard', name: 'Dashboard' },
  { id: 'reglages', name: 'Réglages' },
] as const;
type Tab = (typeof TABS)[number]['id'];
const readTab = (): Tab => (TABS.find((t) => '#' + t.id === location.hash)?.id ?? 'depenses');

export function App() {
  const data = useData();
  const sync = useSync();
  const [tab, setTab] = useState<Tab>(readTab);
  const [editId, setEditId] = useState<string | null>(null);
  useEffect(() => {
    const h = () => setTab(readTab());
    addEventListener('hashchange', h);
    return () => removeEventListener('hashchange', h);
  }, []);
  const edit = (id: string | null) => { setEditId(id); if (id) location.hash = '#depenses'; };

  const label = { local: 'Enregistré sur cet appareil', idle: sync.user ? 'Synchronisé' : 'Non connecté : données sur cet appareil',
    syncing: 'Synchronisation…', offline: 'Hors connexion, synchro au retour du réseau', error: 'Échec de synchro, nouvel essai bientôt' }[sync.status];

  return (
    <>
      <header><div className="wrap">
        <h1>Mes dépenses</h1>
        <nav aria-label="Onglets">
          {TABS.map((t) => <a key={t.id} href={'#' + t.id} aria-current={tab === t.id ? 'page' : undefined}>{t.name}</a>)}
        </nav>
        <div className={`status sync ${sync.status === 'error' ? 'err' : sync.user && sync.status === 'idle' ? 'ok' : ''}`}><i />{label}</div>
      </div></header>
      <main className="wrap">
        {data.loading ? <div className="empty">Chargement…</div>
          : tab === 'depenses' ? <Expenses data={data} editId={editId} setEditId={edit} />
          : tab === 'dashboard' ? <Dashboard data={data} />
          : <Settings data={data} />}
      </main>
    </>
  );
}
