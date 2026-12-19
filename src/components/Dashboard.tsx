import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { repo } from '../lib/db';
import { addDays, addMonths, diffDays, fmtDate, money, monthShort, today, uid } from '../lib/dates';
import { colorVar, type Data } from '../lib/hooks';
import { pendingRecurrences } from '../lib/recurrence';
import { PAYMENTS, RECURRENCES, type Expense } from '../lib/types';
import { useToast } from './Toast';

const sum = (a: Expense[]) => a.reduce((s, e) => s + e.amount, 0);

export function Dashboard({ data }: { data: Data }) {
  const { expenses, categories, settings, periods: P, catOf } = data;
  const toast = useToast();
  const t = today();
  const tk = P.periodOf(t);
  const [key, setKey] = useState(tk);
  const [payDate, setPayDate] = useState(t);
  const inP = (k: string) => { const a = P.startOf(k), z = P.endOf(k); return expenses.filter((e) => e.date >= a && e.date <= z); };
  const cur = useMemo(() => inP(key), [expenses, key, P]); // eslint-disable-line react-hooks/exhaustive-deps
  const tot = sum(cur), prev = sum(inP(addMonths(key, -1)));
  const isCur = key === tk, days = P.length(key);
  const elapsed = isCur ? diffDays(P.startOf(key), t) + 1 : key < tk ? days : 0;
  const B = settings.budget || 0;

  const byC = categories.map((c) => ({ c, v: sum(cur.filter((e) => catOf(e.categoryId).id === c.id)), b: c.budget || 0 }))
    .filter((x) => x.v || x.b).sort((a, b) => b.v - a.v);
  const mx = Math.max(1, ...byC.map((x) => Math.max(x.v, x.b)));
  const six = [...Array(6)].map((_, i) => addMonths(key, i - 5)).map((k) => ({ k, v: sum(inP(k)) }));
  const m6 = Math.max(1, B, ...six.map((x) => x.v));
  const ess = sum(cur.filter((e) => e.kind !== 'plaisir')), pl = tot - ess;
  const byP = PAYMENTS.map((p) => ({ p, v: sum(cur.filter((e) => e.payment === p.id)) })).filter((x) => x.v).sort((a, b) => b.v - a.v);
  const mp = Math.max(1, ...byP.map((x) => x.v));
  const top = [...cur].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const pending = pendingRecurrences(expenses, P, key, t);

  async function addPending(id?: string) {
    let n = 0;
    for (const { model, dates } of pending.filter((p) => !id || p.model.id === id))
      for (const date of dates) { await repo.saveExpense({ ...model, id: uid(), date, createdAt: Date.now() }); n++; }
    toast(n + (n > 1 ? ' dépenses récurrentes ajoutées.' : ' dépense récurrente ajoutée.'));
  }
  async function payArrived() {
    const d = payDate || t, k = P.nearest(d);
    const paydays = { ...settings.paydays };
    if (d === P.defStart(k)) delete paydays[k]; else paydays[k] = d;
    await repo.updateSettings({ paydays });
    setKey(k);
    toast(`${P.name(k)} : période démarrée le ${fmtDate(d, { day: 'numeric', month: 'long' })}.`);
  }

  return (
    <>
      <div className="dhead">
        <h2 style={{ margin: 0 }}>Tableau de bord</h2>
        <div className="mnav">
          <button className="btn" aria-label="Période précédente" onClick={() => setKey(addMonths(key, -1))}>‹</button>
          <div style={{ textAlign: 'center' }}><b>{P.name(key)}</b><div className="sub">{P.range(key)}</div></div>
          <button className="btn" aria-label="Période suivante" onClick={() => setKey(addMonths(key, 1))}>›</button>
        </div>
      </div>
      {(isCur || key === addMonths(tk, 1)) && (
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <span>Votre paie est arrivée ? Démarrez la nouvelle période à la bonne date.</span>
          <span className="btns"><input type="date" aria-label="Date de la paie" style={{ width: 'auto' }} value={payDate} onChange={(e) => setPayDate(e.target.value)} />
            <button className="btn pri" onClick={payArrived}>Ma paie est arrivée</button></span>
        </div>)}
      <div className="hero">
        <div>
          <div className="lbl">Dépensé sur la période</div>
          <div className="big">{money(tot)}</div>
          <div className="lbl">{B ? (tot <= B ? `Reste ${money(B - tot)} sur un budget de ${money(B)}` : `Budget de ${money(B)} dépassé de ${money(tot - B)}`) : "Aucun budget défini. Fixez-en un dans l'onglet Réglages."}</div>
          {B > 0 && <div className="meter"><i style={{ width: `${Math.min(100, (tot / B) * 100)}%` }} /></div>}
        </div>
        <div className="kpis">
          <div><b>{prev ? `${tot >= prev ? '+' : ''}${Math.round(((tot - prev) / prev) * 100)} %` : '–'}</b><span>vs période précédente</span></div>
          <div><b>{elapsed ? money(tot / elapsed) : '–'}</b><span>moyenne par jour</span></div>
          <div><b>{isCur && elapsed ? money((tot / elapsed) * days) : key < tk ? money(tot) : '–'}</b><span>projection fin de période</span></div>
          <div><b>{cur.length}</b><span>dépenses saisies</span></div>
        </div>
      </div>

      <div className="grid two" style={{ marginTop: 24 }}>
        <div className="card"><h2>Cumul de la période face au budget</h2><CumChart items={cur} start={P.startOf(key)} days={days} lastDay={elapsed} budget={B} /></div>
        <div className="card"><h2>Par catégorie</h2>
          <div className="bars">
            {byC.length ? byC.map((x) => (
              <div className="bar" key={x.c.id} title={`${x.c.name} : ${money(x.v)}`}>
                <div className="t"><span className="cat"><i style={{ background: colorVar(x.c.color) }} />{x.c.name}</span>
                  <span className={x.b && x.v > x.b ? 'over' : ''}>{money(x.v)}{tot ? ` · ${Math.round((x.v / tot) * 100)} %` : ''}{x.b ? ` / ${money(x.b)}` : ''}</span></div>
                <div className="track"><div className="fill" style={{ width: `${(x.v / mx) * 100}%`, background: colorVar(x.c.color) }} />
                  {x.b > 0 && <div className="bud" style={{ insetInlineStart: `${(x.b / mx) * 100}%` }} />}</div>
              </div>)) : <div className="empty">Pas de dépense sur cette période.</div>}
          </div>
          {byC.some((x) => x.b) && <p className="note">Le trait vertical marque le budget de la catégorie. En rouge, un budget dépassé.</p>}
        </div>
        <div className="card"><h2>Six dernières périodes</h2>
          <div className="cols">{six.map((x) => (
            <div key={x.k} className={x.k === key ? 'cur' : ''} title={`${P.name(x.k)} (${P.range(x.k)}) : ${money(x.v)}`}>
              <small>{x.v ? money(x.v) : ''}</small><i style={{ height: `${(x.v / m6) * 100}%` }} /><span>{monthShort(x.k)}</span></div>))}</div>
        </div>
        <div className="card"><h2>Essentiel ou plaisir</h2>
          <div className="split2">{tot ? <><i style={{ width: `${(ess / tot) * 100}%`, background: 'var(--c1)' }} /><i style={{ width: `${(pl / tot) * 100}%`, background: 'var(--c2)' }} /></> : <i style={{ width: '100%', background: 'var(--mist)' }} />}</div>
          <div className="legend"><span><i style={{ background: 'var(--c1)' }} />Essentiel {money(ess)}{tot ? ` (${Math.round((ess / tot) * 100)} %)` : ''}</span>
            <span><i style={{ background: 'var(--c2)' }} />Plaisir {money(pl)}{tot ? ` (${Math.round((pl / tot) * 100)} %)` : ''}</span></div>
          <h2 style={{ marginTop: 24 }}>Moyens de paiement</h2>
          <div className="bars">{byP.length ? byP.map((x) => (
            <div className="bar" key={x.p.id}><div className="t"><span>{x.p.name}</span><span>{money(x.v)}</span></div>
              <div className="track"><div className="fill" style={{ width: `${(x.v / mp) * 100}%`, background: 'var(--sigdeep)' }} /></div></div>))
            : <div className="empty">Rien à afficher.</div>}</div>
        </div>
        <div className="card"><h2>Plus grosses dépenses</h2>
          {top.length ? top.map((e) => { const c = catOf(e.categoryId); return (
            <div className="pend" key={e.id}><div><div>{e.description || c.name}</div>
              <div className="sub"><span className="cat"><i style={{ background: colorVar(c.color) }} />{c.name}</span> · {fmtDate(e.date)}</div></div>
              <b className="num">{money(e.amount)}</b></div>); }) : <div className="empty">Pas de dépense sur cette période.</div>}
        </div>
        <div className="card"><h2>Récurrentes à saisir</h2>
          {pending.length ? <>
            {pending.map(({ model: e, dates }) => (
              <div className="pend" key={e.id}><div><div>{e.description || catOf(e.categoryId).name}</div>
                <div className="sub">{money(e.amount)} {RECURRENCES[e.recurrence as 'daily'].label} · {dates.length > 1
                  ? `${dates.length} à saisir, du ${fmtDate(dates[0])} au ${fmtDate(dates[dates.length - 1])} (${money(e.amount * dates.length)})`
                  : `le ${fmtDate(dates[0])}`}</div></div>
                <button className="btn" onClick={() => addPending(e.id)}>Ajouter</button></div>))}
            {pending.length > 1 && <div className="btns" style={{ marginTop: 12 }}><button className="btn pri" onClick={() => addPending()}>Tout ajouter</button></div>}
          </> : <div className="empty">Rien à saisir. Les dépenses quotidiennes, hebdomadaires ou mensuelles apparaissent ici quand une nouvelle occurrence est due.</div>}
        </div>
      </div>
    </>
  );
}

function CumChart({ items, start, days, lastDay, budget }: { items: Expense[]; start: string; days: number; lastDay: number; budget: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setHover(null), [start]);
  const H = 220, L = 64, R = 12, T = 12, Bt = 28;
  const daily = Array(days + 1).fill(0);
  for (const e of items) { const i = diffDays(start, e.date) + 1; if (i >= 1 && i <= days) daily[i] += e.amount; }
  const cum = [0]; for (let d = 1; d <= days; d++) cum[d] = cum[d - 1] + daily[d];
  const top = Math.max(1, budget, cum[days]) * 1.08;
  const x = (d: number) => L + ((d - 1) / Math.max(1, days - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - Bt);
  const ticks = [0, top / 2, top].map((v) => Math.round(v / 1000) * 1000);
  const pts = [...Array(lastDay)].map((_, i) => `${x(i + 1)},${y(cum[i + 1])}`).join(' ');
  const onMove = (ev: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = (ev.clientX - r.left) * (W / r.width);
    setHover(Math.max(1, Math.min(days, Math.round(((px - L) / (W - L - R)) * (days - 1)) + 1)));
  };
  return (
    <>
      <svg ref={ref} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumul des dépenses de la période" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--mute)">{money(v)}</text></g>)}
        {[1, Math.ceil(days / 2), days].map((d) => <text key={d} x={x(d)} y={H - 8} textAnchor={d === 1 ? 'start' : d === days ? 'end' : 'middle'} fontSize="12" fill="var(--mute)">{fmtDate(addDays(start, d - 1))}</text>)}
        {budget > 0 && <line x1={x(1)} y1={y(budget / days)} x2={x(days)} y2={y(budget)} stroke="var(--c2)" strokeWidth="2" strokeDasharray="6 5" />}
        {lastDay > 0 && <><polyline points={pts} fill="none" stroke="var(--sigdeep)" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx={x(lastDay)} cy={y(cum[lastDay])} r="5" fill="var(--sigdeep)" stroke="var(--card)" strokeWidth="2" /></>}
        {hover && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - Bt} stroke="var(--mute)" />}
      </svg>
      <div className="legend" style={{ marginTop: 10 }}>
        <span><i style={{ background: 'var(--sigdeep)' }} />Dépenses cumulées</span>
        {budget > 0 && <span><i style={{ background: 'var(--c2)' }} />Rythme du budget</span>}
      </div>
      <p className="note" style={{ minHeight: 20 }}>{hover ? `${fmtDate(addDays(start, hover - 1), { weekday: 'short', day: 'numeric', month: 'short' })} : ` +
        (hover <= lastDay ? `${money(cum[hover])} cumulés, ${money(daily[hover])} ce jour-là` : 'à venir') + (budget ? ` · budget à date ${money((budget / days) * hover)}` : '') : '\u00a0'}</p>
    </>
  );
}
