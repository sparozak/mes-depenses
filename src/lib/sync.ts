import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { db, type AppDB } from './db';
import type { Category, Expense, Settings } from './types';

/**
 * Synchronisation avec Supabase (PostgreSQL).
 * Principe : local d'abord. On envoie les lignes « dirty », puis on récupère
 * les lignes modifiées ailleurs depuis le dernier passage. Le plus récent gagne.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

// Conversions entre la base locale (camelCase) et PostgreSQL (snake_case).
const expToRow = (e: Expense, user_id: string) => ({
  id: e.id, user_id, amount: e.amount, date: e.date, category_id: e.categoryId, payment: e.payment,
  kind: e.kind, description: e.description, merchant: e.merchant, recurrence: e.recurrence, series: e.series,
  tags: e.tags, demo: !!e.demo, created_at: e.createdAt, updated_at: e.updatedAt, deleted: !!e.deleted,
});
const rowToExp = (r: any): Expense => ({
  id: r.id, amount: Number(r.amount), date: r.date, categoryId: r.category_id, payment: r.payment, kind: r.kind,
  description: r.description ?? '', merchant: r.merchant ?? '', recurrence: r.recurrence, series: r.series,
  tags: r.tags ?? [], demo: r.demo ? 1 : 0, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
  deleted: r.deleted ? 1 : 0, dirty: 0,
});
const catToRow = (c: Category, user_id: string) => ({
  id: c.id, user_id, name: c.name, color: c.color, budget: c.budget, position: c.position,
  updated_at: c.updatedAt, deleted: !!c.deleted,
});
const rowToCat = (r: any): Category => ({
  id: r.id, name: r.name, color: r.color, budget: Number(r.budget), position: r.position,
  updatedAt: Number(r.updated_at), deleted: r.deleted ? 1 : 0, dirty: 0,
});
const setToRow = (s: Settings, user_id: string) => ({
  user_id, budget: s.budget, pay_day: s.payDay, paydays: s.paydays, updated_at: s.updatedAt,
});

async function mergeRemote<T extends { id: string; updatedAt: number; dirty: 0 | 1 }>(
  table: AppDB['expenses'] | AppDB['categories'],
  rows: T[],
) {
  for (const r of rows) {
    const local = (await (table as any).get(r.id)) as T | undefined;
    if (!local || (r.updatedAt >= local.updatedAt && !local.dirty) || r.updatedAt > local.updatedAt)
      await (table as any).put(r);
  }
}

let running = false;
export async function syncNow(d: AppDB = db): Promise<'ok' | 'offline' | 'signed-out' | 'disabled'> {
  if (!supabase) return 'disabled';
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
  const { data: auth } = await supabase.auth.getSession();
  const user = auth.session?.user;
  if (!user) return 'signed-out';
  if (running) return 'ok';
  running = true;
  try {
    const startedAt = Date.now();
    // 1. Envoi des modifications locales
    const exps = await d.expenses.where('dirty').equals(1).toArray();
    if (exps.length) {
      const { error } = await supabase.from('expenses').upsert(exps.map((e) => expToRow(e, user.id)), { onConflict: 'user_id,id' });
      if (error) throw error;
      await d.expenses.bulkPut(exps.map((e) => ({ ...e, dirty: 0 as const })));
    }
    const cats = await d.categories.where('dirty').equals(1).toArray();
    if (cats.length) {
      const { error } = await supabase.from('categories').upsert(cats.map((c) => catToRow(c, user.id)), { onConflict: 'user_id,id' });
      if (error) throw error;
      await d.categories.bulkPut(cats.map((c) => ({ ...c, dirty: 0 as const })));
    }
    const s = await d.settings.get('main');
    if (s?.dirty) {
      const { error } = await supabase.from('settings').upsert(setToRow(s, user.id));
      if (error) throw error;
      await d.settings.update('main', { dirty: 0 });
    }
    // 2. Récupération des modifications faites sur les autres appareils
    const since = s?.lastPulledAt ?? 0;
    const [re, rc, rs] = await Promise.all([
      supabase.from('expenses').select('*').gt('updated_at', since),
      supabase.from('categories').select('*').gt('updated_at', since),
      supabase.from('settings').select('*').maybeSingle(),
    ]);
    if (re.error) throw re.error;
    if (rc.error) throw rc.error;
    await mergeRemote(d.expenses, (re.data ?? []).map(rowToExp));
    await mergeRemote(d.categories, (rc.data ?? []).map(rowToCat));
    const cur = await d.settings.get('main');
    if (rs.data && cur && !cur.dirty && Number(rs.data.updated_at) > cur.updatedAt) {
      await d.settings.put({ ...cur, budget: Number(rs.data.budget), payDay: rs.data.pay_day,
        paydays: rs.data.paydays ?? {}, updatedAt: Number(rs.data.updated_at) });
    }
    await d.settings.update('main', { lastPulledAt: startedAt - 60_000 });
    return 'ok';
  } finally {
    running = false;
  }
}
