import { useEffect, useState } from 'react';
import { db, repo } from '../lib/db';
import { addDays, addMonths, diffDays, money, parseAmount, today, uid } from '../lib/dates';
import { readRows, toCSV } from '../lib/csv';
import { COLORS, colorVar, type Data } from '../lib/hooks';
import { OTHER_ID, type Expense } from '../lib/types';
import { Account } from './Account';
import { useToast } from './Toast';

interface Row { id: string; name: string; color: number; budget: string; isNew?: boolean }

export function Settings({ data }: { data: Data }) {
  const { categories, settings, periods: P, expenses } = data;
  const toast = useToast();

  /* budget + catégories (brouillon enregistré d'un coup) */
  const [total, setTotal] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const resetDraft = () => {
    setTotal(settings.budget ? String(settings.budget) : '');
    setRows(categories.map((c) => ({ id: c.id, name: c.name, color: c.color, budget: c.budget ? String(c.budget) : '' })));
    setRemoved([]);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(resetDraft, [categories.length, settings.updatedAt]);
  const upd = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function saveBudget() {
    const b = parseAmount(total);
    await repo.updateSettings({ budget: b > 0 ? b : 0 });
    for (const id of removed) await repo.deleteCategory(id);
    const seen = new Set<string>();
    let pos = 0;
    for (const r of rows) {
      const name = r.name.trim().slice(0, 40);
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const v = parseAmount(r.budget);
      const old = categories.find((c) => c.id === r.id);
      const next = { id: r.id, name, color: r.color, budget: v > 0 ? v : 0, position: r.id === OTHER_ID ? 999 : pos++ };
      if (!old || old.name !== next.name || old.color !== next.color || old.budget !== next.budget || old.position !== next.position)
        await repo.saveCategory(next);
    }
    toast('Budget et catégories enregistrés.');
  }

  /* périodes */
  const [payDay, setPayDay] = useState('');
  const keys = [...Array(7)].map((_, i) => addMonths(P.nearest(today()), -i));
  const [dates, setDates] = useState<Record<string, string>>({});
  useEffect(() => {
    setPayDay(String(settings.payDay || 25));
    setDates(Object.fromEntries(keys.map((k) => [k, P.startOf(k)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.updatedAt]);
  async function savePeriods() {
    const v = parseAmount(payDay);
    const pd = v >= 1 && v <= 31 ? v : 25;
    const tmp = { ...settings.paydays };
    const def = (k: string) => `${k}-${String(Math.min(pd, new Date(+k.slice(0, 4), +k.slice(5), 0).getDate())).padStart(2, '0')}`;
    for (const k of keys) { if (dates[k] && dates[k] !== def(k)) tmp[k] = dates[k]; else delete tmp[k]; }
    await repo.updateSettings({ payDay: pd, paydays: tmp });
    toast('Périodes enregistrées.');
  }

  /* export / import */
  function download() {
    const blob = new Blob(['\ufeff' + toCSV(expenses, categories)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `depenses-${today()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importFile(file: File) {
    const list = readRows(await file.text());
    const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
    for (const r of list) {
      let cid = r.category ? byName.get(r.category.toLowerCase()) : OTHER_ID;
      if (!cid) { cid = await repo.addCategory(r.category, byName.size); byName.set(r.category.toLowerCase(), cid); }
      const id = uid();
      await repo.saveExpense({ id, series: id, amount: r.amount, date: r.date, categoryId: cid, payment: r.payment, kind: r.kind,
        description: r.description, merchant: r.merchant, recurrence: r.recurrence, tags: r.tags, demo: 0, createdAt: Date.now() });
    }
    toast(`${list.length} dépenses importées.`);
  }

  /* exemples */
  async function addDemo() {
    if (expenses.some((e) => e.demo)) { toast('Les exemples sont déjà là.'); return; }
    const t = today(), tk = P.periodOf(t);
    const T: [string, string, string, string, 'essentiel' | 'plaisir', number, number][] = [
      ['alim', 'Courses', 'Supermarché', 'cb', 'essentiel', 15000, 45000], ['resto', 'Déjeuner', 'Maquis du quartier', 'cash', 'plaisir', 2000, 6000],
      ['transport', 'Carburant', 'Station-service', 'cash', 'essentiel', 15000, 30000], ['transport', 'Taxi', '', 'cash', 'essentiel', 1000, 3000],
      ['loisirs', 'Sortie', '', 'mobile', 'plaisir', 3000, 10000], ['shopping', 'Vêtements', 'Marché', 'cash', 'plaisir', 5000, 25000],
      ['sante', 'Pharmacie', 'Pharmacie', 'cash', 'essentiel', 2000, 12000], ['alim', 'Pain et petit-déjeuner', 'Boulangerie', 'cash', 'essentiel', 500, 2000]];
    const fixed: [string, string, string, number, number][] = [['logement', 'Loyer', 'virement', 150000, 5], ['factures', 'Électricité', 'mobile', 20000, 10],
      ['factures', 'Forfait internet et mobile', 'mobile', 15000, 12], ['factures', 'Eau', 'mobile', 8000, 15]];
    const list: Expense[] = [];
    const base = { deleted: 0 as const, dirty: 1 as const, updatedAt: Date.now(), createdAt: Date.now(), demo: 1 as const, tags: ['exemple'] };
    for (let k = -2; k <= 0; k++) {
      const m = addMonths(tk, k), a = P.startOf(m), last = k === 0 ? diffDays(a, t) + 1 : P.length(m);
      for (const f of fixed) if (f[4] <= last) list.push({ ...base, id: uid(), series: 'demo-' + f[1], amount: f[3], date: addDays(a, f[4] - 1), categoryId: f[0], payment: f[2], kind: 'essentiel', description: f[1], merchant: '', recurrence: 'monthly' });
      for (let i = 0; i < Math.round(last * 0.7); i++) {
        const r = T[Math.floor(Math.random() * T.length)], id = uid();
        list.push({ ...base, id, series: id, amount: Math.round((r[5] + Math.random() * (r[6] - r[5])) / 100) * 100, date: addDays(a, Math.floor(Math.random() * last)),
          categoryId: r[0], payment: r[3], kind: r[4], description: r[1], merchant: r[2], recurrence: 'none' });
      }
    }
    await db.expenses.bulkPut(list);
    if (!settings.budget) await repo.updateSettings({ budget: 500000 });
    toast(`${list.length} dépenses d'exemple ajoutées.`);
    location.hash = '#dashboard';
  }
  async function delDemo() {
    const d = expenses.filter((e) => e.demo);
    for (const e of d) await repo.deleteExpense(e.id);
    toast(d.length ? `${d.length} exemples supprimés.` : 'Aucun exemple à supprimer.');
  }

  const sumBudgets = rows.reduce((s, r) => s + (parseAmount(r.budget) || 0), 0);

  return (
    <div className="grid two">
      <div className="card">
        <h2>Budget et catégories</h2>
        <div className="f"><label htmlFor="bTotal">Budget global par période (FCFA)</label>
          <input id="bTotal" inputMode="numeric" placeholder="500 000" value={total} onChange={(e) => setTotal(e.target.value)} /></div>
        <p className="note">Renommez une catégorie, touchez la pastille pour changer sa couleur, fixez un budget par période (facultatif) ou supprimez-la. Les dépenses d'une catégorie supprimée passent dans « Autre ».</p>
        <div className="chead"><span /><span>Catégorie</span><span>Budget / période</span><span /></div>
        {rows.map((r, i) => (
          <div className="crow" key={r.id}>
            <button type="button" className="sw" style={{ background: colorVar(r.color) }} aria-label={`Changer la couleur de ${r.name}`} onClick={() => upd(i, { color: (r.color + 1) % COLORS.length })} />
            <input value={r.name} placeholder="Nom de la catégorie" maxLength={40} aria-label="Nom" readOnly={r.id === OTHER_ID} autoFocus={r.isNew} onChange={(e) => upd(i, { name: e.target.value })} />
            <input value={r.budget} inputMode="numeric" placeholder="—" aria-label="Budget" onChange={(e) => upd(i, { budget: e.target.value })} />
            <button type="button" className="x" aria-label={`Supprimer ${r.name}`} disabled={r.id === OTHER_ID}
              onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); if (categories.some((c) => c.id === r.id)) setRemoved((x) => [...x, r.id]); }}>×</button>
          </div>))}
        {sumBudgets > 0 && <p className="note">Total des budgets par catégorie : {money(sumBudgets)}</p>}
        <div className="btns" style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={() => setRows((x) => { const o = x.findIndex((r) => r.id === OTHER_ID); const n = [...x]; n.splice(o < 0 ? n.length : o, 0, { id: 'c' + uid(), name: '', color: x.length % 8, budget: '', isNew: true }); return n; })}>+ Ajouter une catégorie</button>
          <button className="btn pri" onClick={saveBudget}>Enregistrer</button>
          <button className="btn" onClick={resetDraft}>Annuler les changements</button>
        </div>
      </div>

      <div className="grid">
        <Account />
        <div className="card">
          <h2>Période de paie</h2>
          <p className="note">Une période va du jour où vous recevez la paie jusqu'à la veille de la paie suivante. Mettez 1 pour revenir aux mois classiques.</p>
          <div className="f"><label htmlFor="pDay">Jour de paie habituel</label><input id="pDay" inputMode="numeric" style={{ maxWidth: 120 }} value={payDay} onChange={(e) => setPayDay(e.target.value)} /></div>
          <p className="note">Date réelle de chaque paie, si elle diffère du jour habituel :</p>
          {keys.map((k) => (
            <div className="crow" key={k} style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
              <label htmlFor={'pd-' + k} style={{ margin: 0 }}>{P.name(k)}</label>
              <input type="date" id={'pd-' + k} value={dates[k] ?? ''} onChange={(e) => setDates((d) => ({ ...d, [k]: e.target.value }))} />
            </div>))}
          <div className="btns" style={{ marginTop: 12 }}><button className="btn pri" onClick={savePeriods}>Enregistrer les périodes</button></div>
        </div>
        <div className="card">
          <h2>Exporter et importer</h2>
          <p className="note">Le fichier CSV s'ouvre dans Excel ou Google Sheets. L'import accepte un CSV exporté par cette application ou par la version précédente.</p>
          <div className="btns"><button className="btn" onClick={download}>Télécharger en CSV</button></div>
          <div className="f" style={{ marginTop: 16 }}><label htmlFor="imp">Importer un CSV</label>
            <input type="file" id="imp" accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} /></div>
          <h2 style={{ marginTop: 24 }}>Données d'exemple</h2>
          <p className="note">Pour essayer le tableau de bord. Les exemples se suppriment en un clic.</p>
          <div className="btns"><button className="btn" onClick={addDemo}>Ajouter des exemples</button><button className="btn dan" onClick={delDemo}>Supprimer les exemples</button></div>
        </div>
      </div>
    </div>
  );
}
