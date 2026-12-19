export type Kind = 'essentiel' | 'plaisir';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';

/** Champs communs pour la synchronisation (dernier écrit gagne). */
export interface Syncable {
  id: string;
  updatedAt: number; // ms epoch
  deleted: 0 | 1; // suppression logique, propagée aux autres appareils
  dirty: 0 | 1; // 1 = modifié localement, pas encore envoyé
}

export interface Expense extends Syncable {
  amount: number; // FCFA, entier
  date: string; // AAAA-MM-JJ (date locale)
  categoryId: string;
  payment: string;
  kind: Kind;
  description: string;
  merchant: string;
  recurrence: Recurrence;
  series: string; // regroupe les occurrences d'une dépense récurrente
  tags: string[];
  demo: 0 | 1;
  createdAt: number;
}

export interface Category extends Syncable {
  name: string;
  color: number; // index dans la palette
  budget: number; // 0 = pas de budget
  position: number;
}

export interface Settings extends Syncable {
  id: 'main';
  budget: number; // budget global par période
  payDay: number; // jour de paie habituel
  paydays: Record<string, string>; // AAAA-MM -> date réelle de la paie
  lastPulledAt: number;
}

export const OTHER_ID = 'autre';

export const PAYMENTS = [
  { id: 'cash', name: 'Espèces' },
  { id: 'mobile', name: 'Mobile money' },
  { id: 'cb', name: 'Carte' },
  { id: 'virement', name: 'Virement' },
  { id: 'prelev', name: 'Prélèvement' },
  { id: 'cheque', name: 'Chèque' },
] as const;

export const RECURRENCES: Record<Exclude<Recurrence, 'none'>, { name: string; label: string }> = {
  daily: { name: 'quotidienne', label: 'chaque jour' },
  weekly: { name: 'hebdomadaire', label: 'chaque semaine' },
  monthly: { name: 'mensuelle', label: 'chaque mois' },
};
