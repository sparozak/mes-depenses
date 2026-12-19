import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { db } from './db';
import { supabase, syncNow } from './sync';

type Status = 'local' | 'idle' | 'syncing' | 'offline' | 'error';
let listeners: (() => void)[] = [];
const state: { status: Status; lastSync: number; user: User | null } = { status: supabase ? 'idle' : 'local', lastSync: 0, user: null };
const emit = () => listeners.forEach((l) => l());

async function run() {
  if (!supabase || !state.user) return;
  state.status = 'syncing'; emit();
  try {
    const r = await syncNow();
    state.status = r === 'offline' ? 'offline' : 'idle';
    if (r === 'ok') state.lastSync = Date.now();
  } catch (e) {
    console.error('sync', e);
    state.status = 'error';
  }
  emit();
}

let started = false;
function start() {
  if (started || !supabase) return;
  started = true;
  supabase.auth.getSession().then(({ data }) => { state.user = data.session?.user ?? null; emit(); run(); });
  supabase.auth.onAuthStateChange((_e, s) => { state.user = s?.user ?? null; emit(); if (s) run(); });
  // Envoi peu après chaque modification locale, et toutes les 2 minutes.
  let t: number | undefined;
  const soon = () => { clearTimeout(t); t = window.setTimeout(run, 1500); };
  // Seules les écritures marquées « dirty » (faites par l'utilisateur) relancent une synchro.
  for (const tb of [db.expenses, db.categories, db.settings] as any[]) {
    tb.hook('creating', (_k: unknown, obj: { dirty?: number }) => { if (obj.dirty === 1) soon(); });
    tb.hook('updating', (mods: { dirty?: number }) => { if (mods.dirty === 1) soon(); });
  }
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && run());
  setInterval(run, 120_000);
}

export function useSync() {
  const [, force] = useState(0);
  useEffect(() => {
    start();
    const l = () => force((n) => n + 1);
    listeners.push(l);
    return () => { listeners = listeners.filter((x) => x !== l); };
  }, []);
  return { ...state, run: useCallback(run, []) };
}
