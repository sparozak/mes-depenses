import { addDays, daysInMonth, pad, ym } from './dates';
import type { Periods } from './periods';
import type { Expense } from './types';

export interface Pending {
  model: Expense;
  dates: string[];
}

/** Occurrences dues sur la période affichée, à partir de la dernière saisie de chaque série. */
export function pendingRecurrences(items: Expense[], p: Periods, key: string, todayStr: string): Pending[] {
  const last = new Map<string, Expense>();
  for (const e of items) {
    const s = e.series || e.id;
    const cur = last.get(s);
    if (!cur || e.date > cur.date) last.set(s, e);
  }
  const a = p.startOf(key);
  const z = p.endOf(key);
  const out: Pending[] = [];
  for (const e of last.values()) {
    if (e.recurrence === 'monthly') {
      if (e.date < a) {
        const dd = Number(e.date.slice(8));
        const date =
          [ym(a), ym(z)].map((m) => `${m}-${pad(Math.min(dd, daysInMonth(m)))}`).find((x) => x >= a && x <= z) || a;
        out.push({ model: e, dates: [date] });
      }
    } else if (e.recurrence === 'daily' || e.recurrence === 'weekly') {
      const step = e.recurrence === 'daily' ? 1 : 7;
      const lim = z < todayStr ? z : todayStr;
      const dates: string[] = [];
      for (let d = addDays(e.date, step); d <= lim && dates.length < 62; d = addDays(d, step)) if (d >= a) dates.push(d);
      if (dates.length) out.push({ model: e, dates });
    }
  }
  return out;
}
