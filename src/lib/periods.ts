import { addDays, addMonths, daysInMonth, diffDays, fmtDate, monthName, pad, ym } from './dates';

/**
 * Une période va du jour de paie à la veille de la paie suivante.
 * Sa clé est le mois de la paie (AAAA-MM).
 */
export interface PeriodConfig {
  payDay: number;
  paydays: Record<string, string>;
}

export function makePeriods(cfg: PeriodConfig) {
  const payDay = Math.min(31, Math.max(1, cfg.payDay || 25));
  const defStart = (k: string) => `${k}-${pad(Math.min(payDay, daysInMonth(k)))}`;
  const startOf = (k: string) => cfg.paydays[k] || defStart(k);
  const endOf = (k: string) => addDays(startOf(addMonths(k, 1)), -1);
  const length = (k: string) => diffDays(startOf(k), endOf(k)) + 1;
  const periodOf = (d: string) => {
    let k = addMonths(ym(d), 1);
    for (let i = 0; i < 4; i++, k = addMonths(k, -1)) if (d >= startOf(k)) return k;
    return k;
  };
  const name = (k: string) => {
    const m = monthName(k);
    return `Paie ${/^[aeiouéâ]/i.test(m) ? "d'" : 'de '}${m}`;
  };
  const range = (k: string) =>
    `du ${fmtDate(startOf(k))} au ${fmtDate(endOf(k), { day: 'numeric', month: 'short', year: 'numeric' })}`;
  /** Période dont la paie habituelle est la plus proche de cette date. */
  const nearest = (d: string) => {
    const k = ym(d);
    return [addMonths(k, -1), k, addMonths(k, 1)].sort(
      (a, b) => Math.abs(diffDays(defStart(a), d)) - Math.abs(diffDays(defStart(b), d)),
    )[0];
  };
  return { payDay, defStart, startOf, endOf, length, periodOf, name, range, nearest };
}
export type Periods = ReturnType<typeof makePeriods>;
