export const pad = (n: number) => String(n).padStart(2, '0');

/** Date locale du jour, jamais toISOString (qui donne l'UTC). */
export const today = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const parseD = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const ym = (s: string) => s.slice(0, 7);
export const addDays = (s: string, n: number) => {
  const d = parseD(s);
  d.setDate(d.getDate() + n);
  return fmt(d);
};
export const diffDays = (a: string, b: string) => Math.round((parseD(b).getTime() - parseD(a).getTime()) / 864e5);
export const addMonths = (k: string, n: number) => {
  const [y, m] = k.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const daysInMonth = (k: string) => {
  const [y, m] = k.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
export const monthName = (k: string) => {
  const [y, m] = k.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};
export const monthShort = (k: string) => {
  const [y, m] = k.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short' });
};
export const fmtDate = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  parseD(s).toLocaleDateString('fr-FR', o);

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const money = (v: number) => `${nf.format(Math.round(v || 0))}\u00a0FCFA`;
/** Lit « 15 000 », « 15.000 » ou « 15000 ». */
export const parseAmount = (s: string) => {
  const t = String(s ?? '').replace(/[^\d]/g, '');
  return t ? Number(t) : NaN;
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
