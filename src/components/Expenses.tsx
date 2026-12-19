import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { repo } from '../lib/db';
import { fmtDate, money, parseAmount, today, uid } from '../lib/dates';
import { colorVar, type Data } from '../lib/hooks';
import { OTHER_ID, PAYMENTS, RECURRENCES, type Expense, type Kind, type Recurrence } from '../lib/types';
import { useToast } from './Toast';

const empty = () => ({ amount: '', date: today(), kind: 'essentiel' as Kind, categoryId: 'alim', newCat: '',
  description: '', merchant: '', payment: 'cash', recurrence: 'none' as Recurrence, tags: '' });

export function Expenses({ data, editId, setEditId }: { data: Data; editId: string | null; setEditId: (id: string | null) => void }) {
  const { expenses, categories, catOf, periods } = data;
  const toast = useToast();
  const [f, setF] = useState(empty);
  const amountRef = useRef<HTMLInputElement>(null);
  const editing = editId ? expenses.find((e) => e.id === editId) ?? null : null;
  const set = <K extends keyof ReturnType<typeof empty>>(k: K, v: ReturnType<typeof empty>[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!editing) return;
    setF({ amount: String(editing.amount), date: editing.date, kind: editing.kind, categoryId: catOf(editing.categoryId).id, newCat: '',
      description: editing.description, merchant: editing.merchant, payment: editing.payment, recurrence: editing.recurrence, tags: editing.tags.join(', ') });
    amountRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const reset = () => { setEditId(null); setF(empty()); };

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const amount = parseAmount(f.amount);
    if (!(amount > 0)) { amountRef.current?.setCustomValidity('Saisissez un montant supérieur à 0'); amountRef.current?.reportValidity(); return; }
    let categoryId = f.categoryId;
    const nn = f.newCat.trim().slice(0, 40);
    if (categoryId === OTHER_ID && nn) {
      const ex = categories.find((c) => c.name.toLowerCase() === nn.toLowerCase());
      categoryId = ex ? ex.id : await repo.addCategory(nn, categories.length - 1);
    }
    const id = editing?.id ?? uid();
    const e: Omit<Expense, 'updatedAt' | 'dirty' | 'deleted'> = {
      id, amount, date: f.date || today(), categoryId, payment: f.payment, kind: f.kind,
      description: f.description.trim().slice(0, 120), merchant: f.merchant.trim().slice(0, 80), recurrence: f.recurrence,
      series: editing?.series || id, tags: f.tags.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10),
      demo: editing?.demo ?? 0, createdAt: editing?.createdAt ?? Date.now(),
    };
    await repo.saveExpense(e);
    toast(editing ? 'Dépense modifiée.' : `${money(amount)} ajouté en ${catOf(categoryId).name}.`);
    reset();
    amountRef.current?.focus();
  }

  async function del() {
    if (!editing) return;
    const id = editing.id;
    reset();
    await repo.deleteExpense(id);
    toast('Dépense supprimée.', () => repo.restoreExpense(id));
  }

  /* filtres */
  const [q, setQ] = useState(''); const [fp, setFp] = useState(''); const [fc, setFc] = useState('');
  const [fpay, setFpay] = useState(''); const [fk, setFk] = useState('');
  const periodKeys = useMemo(() => [...new Set(expenses.map((e) => periods.periodOf(e.date)).concat(periods.periodOf(today())))].sort().reverse(), [expenses, periods]);
  const rows = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return expenses
      .filter((e) => (!fp || periods.periodOf(e.date) === fp) && (!fc || catOf(e.categoryId).id === fc) && (!fpay || e.payment === fpay) && (!fk || e.kind === fk) &&
        (!ql || [e.description, e.merchant, e.tags.join(' '), catOf(e.categoryId).name].join(' ').toLowerCase().includes(ql)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, q, fp, fc, fpay, fk, periods, categories]);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const merchants = useMemo(() => [...new Set(expenses.map((e) => e.merchant).filter(Boolean))].slice(0, 50), [expenses]);

  return (
    <div className="grid split">
      <form className="card form" onSubmit={submit} autoComplete="off">
        <h2>{editing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
        <div className="f"><label htmlFor="amount">Montant (FCFA)</label>
          <input ref={amountRef} className="amount" id="amount" inputMode="numeric" placeholder="0" required value={f.amount}
            onChange={(e) => { e.target.setCustomValidity(''); set('amount', e.target.value); }} /></div>
        <div className="row">
          <div className="f"><label htmlFor="date">Date</label><input type="date" id="date" required value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
          <div className="f"><label htmlFor="kind">Type</label><select id="kind" value={f.kind} onChange={(e) => set('kind', e.target.value as Kind)}><option value="essentiel">Essentiel</option><option value="plaisir">Plaisir</option></select></div>
        </div>
        <div className="f"><label id="lcat">Catégorie</label>
          <div className="chips" role="group" aria-labelledby="lcat">
            {categories.map((c) => (
              <button type="button" key={c.id} aria-pressed={c.id === f.categoryId} onClick={() => set('categoryId', c.id)}>
                <span className="dot" style={{ background: colorVar(c.color) }} />{c.name}
              </button>))}
          </div></div>
        {f.categoryId === OTHER_ID && (
          <div className="f"><label htmlFor="newCat">Nouvelle catégorie (facultatif)</label>
            <input id="newCat" placeholder="Ex. : Éducation, Famille, Tontine" maxLength={40} value={f.newCat} onChange={(e) => set('newCat', e.target.value)} />
            <div className="note">Laissez vide pour classer en « Autre ». Sinon la catégorie est créée et réutilisable.</div></div>)}
        <div className="f"><label htmlFor="desc">Description</label><input id="desc" placeholder="Courses de la semaine" maxLength={120} value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div className="f"><label htmlFor="shop">Commerçant ou lieu</label><input id="shop" list="shops" maxLength={80} value={f.merchant} onChange={(e) => set('merchant', e.target.value)} />
          <datalist id="shops">{merchants.map((m) => <option key={m} value={m} />)}</datalist></div>
        <div className="f"><label id="lpay">Moyen de paiement</label>
          <div className="chips" role="group" aria-labelledby="lpay">
            {PAYMENTS.map((p) => <button type="button" key={p.id} aria-pressed={p.id === f.payment} onClick={() => set('payment', p.id)}>{p.name}</button>)}
          </div></div>
        <div className="row">
          <div className="f"><label htmlFor="rec">Récurrence</label>
            <select id="rec" value={f.recurrence} onChange={(e) => set('recurrence', e.target.value as Recurrence)}>
              <option value="none">Ponctuelle</option><option value="daily">Chaque jour</option><option value="weekly">Chaque semaine</option><option value="monthly">Chaque mois</option>
            </select></div>
          <div className="f"><label htmlFor="tags">Tags</label><input id="tags" placeholder="vacances, travail" value={f.tags} onChange={(e) => set('tags', e.target.value)} /></div>
        </div>
        <div className="btns">
          <button className="btn pri" type="submit">{editing ? 'Enregistrer' : 'Ajouter la dépense'}</button>
          {editing && <><button className="btn" type="button" onClick={reset}>Annuler</button><button className="btn dan" type="button" onClick={del}>Supprimer</button></>}
        </div>
      </form>

      <div className="card">
        <h2>Historique</h2>
        <div className="filters">
          <input type="search" placeholder="Rechercher…" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Période" value={fp} onChange={(e) => setFp(e.target.value)}>
            <option value="">Toutes périodes</option>
            {periodKeys.map((k) => <option key={k} value={k}>{periods.name(k)} ({periods.range(k)})</option>)}
          </select>
          <select aria-label="Catégorie" value={fc} onChange={(e) => setFc(e.target.value)}>
            <option value="">Toutes catégories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Paiement" value={fpay} onChange={(e) => setFpay(e.target.value)}>
            <option value="">Tous paiements</option>{PAYMENTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="Type" value={fk} onChange={(e) => setFk(e.target.value)}>
            <option value="">Essentiel et plaisir</option><option value="essentiel">Essentiel</option><option value="plaisir">Plaisir</option>
          </select>
        </div>
        <div className="sum"><span>{rows.length} {rows.length > 1 ? 'dépenses' : 'dépense'}</span><span>Total <b>{money(total)}</b></span></div>
        <table className="stack">
          <thead><tr><th>Date</th><th>Dépense</th><th>Catégorie</th><th>Paiement</th><th className="r">Montant</th></tr></thead>
          <tbody>
            {rows.slice(0, 300).map((e) => {
              const c = catOf(e.categoryId);
              return (
                <tr key={e.id} tabIndex={0} onClick={() => setEditId(e.id)} onKeyDown={(k) => k.key === 'Enter' && setEditId(e.id)}>
                  <td data-l="Date">{fmtDate(e.date)}</td>
                  <td data-l="Dépense">{e.description || c.name}{e.merchant && <div className="sub">{e.merchant}</div>}
                    {e.recurrence !== 'none' && <span className="tag">{RECURRENCES[e.recurrence].name}</span>}
                    {e.kind === 'plaisir' && <span className="tag">plaisir</span>}
                    {e.tags.map((t) => <span className="tag" key={t}>#{t}</span>)}</td>
                  <td data-l="Catégorie"><span className="cat"><i style={{ background: colorVar(c.color) }} />{c.name}</span></td>
                  <td data-l="Paiement">{PAYMENTS.find((p) => p.id === e.payment)?.name ?? e.payment}</td>
                  <td data-l="Montant" className="r num">{money(e.amount)}</td>
                </tr>);
            })}
          </tbody>
        </table>
        {!expenses.length ? <div className="empty">Aucune dépense pour l'instant. Saisissez la première avec le formulaire.</div>
          : !rows.length ? <div className="empty">Aucune dépense ne correspond à ces filtres.</div>
          : rows.length > 300 ? <div className="empty">300 premières affichées. Filtrez par période pour voir le reste.</div> : null}
      </div>
    </div>
  );
}
