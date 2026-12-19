import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { AppDB, ensureSeed, repo } from '../src/lib/db';
import { makePeriods } from '../src/lib/periods';
import { pendingRecurrences } from '../src/lib/recurrence';
import { readRows, toCSV } from '../src/lib/csv';
import { money, parseAmount } from '../src/lib/dates';
import type { Expense } from '../src/lib/types';

const P = makePeriods({ payDay: 25, paydays: { '2026-12': '2026-12-23' } });
const exp = (p: Partial<Expense>): Expense => ({ id: 'x', amount: 1000, date: '2026-12-01', categoryId: 'alim', payment: 'cash', kind: 'essentiel',
  description: '', merchant: '', recurrence: 'none', series: 'x', tags: [], demo: 0, createdAt: 0, updatedAt: 0, deleted: 0, dirty: 0, ...p });

describe('montants', () => {
  it('formate et lit les FCFA', () => {
    expect(money(15000)).toBe('15\u202f000\u00a0FCFA');
    expect(parseAmount('15 000')).toBe(15000);
    expect(parseAmount('15.000')).toBe(15000);
  });
});

describe('périodes de paie', () => {
  it('rattache une date à la paie précédente', () => {
    expect(P.periodOf('2026-11-24')).toBe('2026-10');
    expect(P.periodOf('2026-11-25')).toBe('2026-11');
    expect(P.periodOf('2026-12-22')).toBe('2026-11');
    expect(P.periodOf('2026-12-23')).toBe('2026-12'); // paie arrivée en avance
  });
  it('calcule bornes et noms', () => {
    expect(P.endOf('2026-11')).toBe('2026-12-22');
    expect(P.length('2026-11')).toBe(28);
    expect(P.name('2026-10')).toBe("Paie d'octobre 2026");
    expect(P.nearest('2027-01-02')).toBe('2026-12');
  });
});

describe('récurrences', () => {
  it('propose les occurrences dues', () => {
    const items = [
      exp({ id: 'a', series: 'a', date: '2026-12-14', recurrence: 'daily' }),
      exp({ id: 'b', series: 'b', date: '2026-12-04', recurrence: 'weekly' }),
      exp({ id: 'c', series: 'c', date: '2026-11-12', recurrence: 'monthly' }),
    ];
    const r = pendingRecurrences(items, makePeriods({ payDay: 25, paydays: {} }), '2026-11', '2026-12-18');
    expect(r.find((x) => x.model.id === 'a')!.dates).toEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
    expect(r.find((x) => x.model.id === 'b')!.dates).toEqual(['2026-12-11', '2026-12-18']);
    expect(r.find((x) => x.model.id === 'c')!.dates).toEqual(['2026-12-12']);
  });
});

describe('CSV', () => {
  it('export puis import sans perte', () => {
    const csv = toCSV([exp({ amount: 2500, description: 'Taxi; aller', recurrence: 'weekly', tags: ['a', 'b'] })],
      [{ id: 'alim', name: 'Alimentation', color: 0, budget: 0, position: 0, updatedAt: 0, deleted: 0, dirty: 0 }]);
    const [r] = readRows(csv);
    expect(r).toMatchObject({ amount: 2500, category: 'Alimentation', description: 'Taxi; aller', recurrence: 'weekly', tags: ['a', 'b'] });
  });
});

describe('base locale', () => {
  it('crée, supprime, et reclasse en Autre', async () => {
    const d = new AppDB('test-' + Math.random());
    await ensureSeed(d);
    expect(await d.categories.count()).toBe(9);
    const cid = await repo.addCategory('Tontine', 1, d);
    await repo.saveExpense({ ...exp({ id: 'e1', categoryId: cid }) }, d);
    expect((await d.expenses.get('e1'))!.dirty).toBe(1);
    await repo.deleteCategory(cid, d);
    expect((await d.expenses.get('e1'))!.categoryId).toBe('autre');
    await repo.deleteExpense('e1', d);
    expect((await d.expenses.get('e1'))!.deleted).toBe(1);
  });
});
