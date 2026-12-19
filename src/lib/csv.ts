import { RECURRENCES, type Category, type Expense, PAYMENTS, type Recurrence } from './types';

const COLS = ['date', 'montant', 'categorie', 'description', 'commercant', 'paiement', 'type', 'recurrence', 'tags'];
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const payName = (id: string) => PAYMENTS.find((p) => p.id === id)?.name ?? id;

export function toCSV(items: Expense[], cats: Category[]) {
  const cn = (id: string) => cats.find((c) => c.id === id)?.name ?? 'Autre';
  return [COLS.join(';')]
    .concat(
      [...items]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((e) =>
          [e.date, e.amount, cn(e.categoryId), e.description, e.merchant, payName(e.payment), e.kind,
            e.recurrence !== 'none' ? RECURRENCES[e.recurrence].name : '', e.tags.join(', ')]
            .map(cell)
            .join(';'),
        ),
    )
    .join('\n');
}

export function parseCSV(t: string): string[][] {
  t = t.replace(/^\ufeff/, '');
  const sep = (t.split('\n')[0] || '').includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let r: string[] = [], v = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') { v += '"'; i++; } else q = false;
      } else v += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { r.push(v); v = ''; }
    else if (ch === '\n') { r.push(v); rows.push(r); r = []; v = ''; }
    else if (ch !== '\r') v += ch;
  }
  if (v || r.length) { r.push(v); rows.push(r); }
  return rows;
}

export interface ImportRow {
  date: string; amount: number; category: string; description: string; merchant: string;
  payment: string; kind: 'essentiel' | 'plaisir'; recurrence: Recurrence; tags: string[];
}

export function readRows(t: string): ImportRow[] {
  const rows = parseCSV(t);
  const h = (rows.shift() || []).map((s) => s.trim().toLowerCase());
  const g = (r: string[], k: string) => (r[h.indexOf(k)] ?? '').trim();
  const out: ImportRow[] = [];
  for (const r of rows) {
    const amount = Number(g(r, 'montant').replace(/[^\d]/g, ''));
    const date = g(r, 'date');
    if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const pn = g(r, 'paiement').toLowerCase();
    const rn = g(r, 'recurrence').toLowerCase();
    out.push({
      date, amount, category: g(r, 'categorie').slice(0, 40), description: g(r, 'description').slice(0, 120),
      merchant: g(r, 'commercant').slice(0, 80),
      payment: PAYMENTS.find((p) => p.name.toLowerCase() === pn)?.id ?? 'cash',
      kind: g(r, 'type') === 'plaisir' ? 'plaisir' : 'essentiel',
      recurrence: ((Object.keys(RECURRENCES) as Recurrence[]).find((k) => k !== 'none' && RECURRENCES[k as 'daily'].name === rn) ?? 'none'),
      tags: g(r, 'tags').split(',').map((s) => s.trim()).filter(Boolean),
    });
  }
  return out;
}
