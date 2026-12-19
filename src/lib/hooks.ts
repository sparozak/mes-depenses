import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db, defaultSettings } from './db';
import { makePeriods } from './periods';
import { OTHER_ID, type Category } from './types';

export const COLORS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7', '--c8', '--c9'];
export const colorVar = (i: number) => `var(${COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]})`;

const sortCats = (a: Category, b: Category) =>
  (a.id === OTHER_ID ? 1 : 0) - (b.id === OTHER_ID ? 1 : 0) || a.position - b.position;

export function useData() {
  const expenses = useLiveQuery(() => db.expenses.where('deleted').equals(0).toArray(), []);
  const categories = useLiveQuery(async () => (await db.categories.where('deleted').equals(0).toArray()).sort(sortCats), []);
  const settings = useLiveQuery(() => db.settings.get('main'), []) ?? defaultSettings();
  const periods = useMemo(
    () => makePeriods({ payDay: settings.payDay, paydays: settings.paydays }),
    [settings.payDay, settings.paydays],
  );
  const cats = categories ?? [];
  const catOf = (id: string) => cats.find((c) => c.id === id) ?? cats.find((c) => c.id === OTHER_ID) ?? { id: OTHER_ID, name: 'Autre', color: 8 } as Category;
  return { loading: !expenses || !categories, expenses: expenses ?? [], categories: cats, settings, periods, catOf };
}
export type Data = ReturnType<typeof useData>;
