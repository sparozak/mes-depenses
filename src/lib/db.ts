import Dexie, { type Table } from 'dexie';
import { uid } from './dates';
import { OTHER_ID, type Category, type Expense, type Settings } from './types';

/** Base locale (IndexedDB) : l'app fonctionne entièrement hors connexion. */
export class AppDB extends Dexie {
  expenses!: Table<Expense, string>;
  categories!: Table<Category, string>;
  settings!: Table<Settings, string>;
  constructor(name = 'mes-depenses') {
    super(name);
    this.version(1).stores({
      expenses: 'id, date, categoryId, series, dirty, deleted, updatedAt',
      categories: 'id, position, dirty, deleted',
      settings: 'id',
    });
  }
}

export const db = new AppDB();

const DEFAULT_CATS: [string, string][] = [
  ['alim', 'Alimentation'],
  ['logement', 'Logement'],
  ['transport', 'Transport'],
  ['loisirs', 'Loisirs'],
  ['sante', 'Santé'],
  ['shopping', 'Shopping'],
  ['resto', 'Restaurants'],
  ['factures', 'Factures et abonnements'],
  [OTHER_ID, 'Autre'],
];

export const defaultSettings = (): Settings => ({
  id: 'main',
  budget: 0,
  payDay: 25,
  paydays: {},
  lastPulledAt: 0,
  updatedAt: 0,
  deleted: 0,
  dirty: 0,
});

/** Crée les catégories et réglages par défaut au premier lancement. */
export async function ensureSeed(d: AppDB = db) {
  await d.transaction('rw', d.categories, d.settings, async () => {
    if ((await d.categories.count()) === 0) {
      await d.categories.bulkAdd(
        DEFAULT_CATS.map(([id, name], i) => ({
          id,
          name,
          color: i,
          budget: 0,
          position: id === OTHER_ID ? 999 : i,
          updatedAt: 0, // 0 : n'écrase jamais une version venue du serveur
          deleted: 0,
          dirty: 0,
        })),
      );
    }
    if (!(await d.settings.get('main'))) await d.settings.add(defaultSettings());
  });
}

const stamp = <T extends object>(o: T) => ({ ...o, updatedAt: Date.now(), dirty: 1 as const });

export const repo = {
  async saveExpense(e: Omit<Expense, 'updatedAt' | 'dirty' | 'deleted'> & Partial<Expense>, d = db) {
    await d.expenses.put(stamp({ ...e, deleted: 0 as const }) as Expense);
  },
  async deleteExpense(id: string, d = db) {
    await d.expenses.update(id, stamp({ deleted: 1 as const }));
  },
  async restoreExpense(id: string, d = db) {
    await d.expenses.update(id, stamp({ deleted: 0 as const }));
  },
  async saveCategory(c: Omit<Category, 'updatedAt' | 'dirty' | 'deleted'>, d = db) {
    await d.categories.put(stamp({ ...c, deleted: 0 as const }) as Category);
  },
  async addCategory(name: string, color: number, d = db) {
    const n = await d.categories.where('deleted').equals(0).count();
    const c = { id: 'c' + uid(), name, color, budget: 0, position: n };
    await repo.saveCategory(c, d);
    return c.id;
  },
  /** Supprime une catégorie : ses dépenses passent dans « Autre ». */
  async deleteCategory(id: string, d = db) {
    if (id === OTHER_ID) return;
    await d.transaction('rw', d.categories, d.expenses, async () => {
      await d.categories.update(id, stamp({ deleted: 1 as const }));
      const list = await d.expenses.where('categoryId').equals(id).toArray();
      await d.expenses.bulkPut(list.map((e) => stamp({ ...e, categoryId: OTHER_ID })));
    });
  },
  async updateSettings(patch: Partial<Settings>, d = db) {
    const cur = (await d.settings.get('main')) ?? defaultSettings();
    await d.settings.put(stamp({ ...cur, ...patch, id: 'main' as const }));
  },
};
