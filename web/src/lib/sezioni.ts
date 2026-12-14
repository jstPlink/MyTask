// Sezioni attive: salvate sul dispositivo e sincronizzate con il server (chiave `sezioni`, vince la modifica più recente), così telefono,
// sito e app per computer mostrano le stesse cose. Le note delle sezioni spente escono da `getItems` (store.ts) ma restano salvate.
import { useSyncExternalStore } from 'react';
import { leggiSpente, tipiSpenti, type IdSezione } from '../../../shared/sezioni.ts';
import type { ImpostazioniSync, Tipo } from '../../../shared/types.ts';
import { nascondiTipi } from './store.ts';

const KEY = 'mytask.sezioni';
const KEY_AGG = 'mytask.sezioni.agg';
const CHIAVE_SYNC = 'sezioni';
let spente: IdSezione[] = [];
let tipi: Set<Tipo> = new Set();
let aggiornato = 0;
const listeners = new Set<() => void>();

function usa(s: IdSezione[]) {
  spente = s;
  tipi = tipiSpenti(s);
  nascondiTipi(tipi);
  listeners.forEach((l) => l());
}

/** Applica le sezioni salvate (da chiamare all'avvio, prima di mostrare le liste). */
export function avviaSezioni() {
  try {
    aggiornato = Number(localStorage.getItem(KEY_AGG)) || 0;
    usa(leggiSpente(JSON.parse(localStorage.getItem(KEY) ?? '[]')));
  } catch { /* ignora */ }
}

function applica(s: IdSezione[], quando: number = Date.now()) {
  aggiornato = quando;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    localStorage.setItem(KEY_AGG, String(quando));
  } catch { /* ignora */ }
  usa(s);
}

export const impostaSezione = (id: IdSezione, accesa: boolean) => applica(leggiSpente(accesa ? spente.filter((x) => x !== id) : [...spente, id]));

export const subscribeSezioni = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getSpente = () => spente;
export const getTipiSpenti = () => tipi;
export const useSpente = () => useSyncExternalStore(subscribeSezioni, getSpente);
/** I tipi di nota delle sezioni spente. */
export const useTipiSpenti = () => useSyncExternalStore(subscribeSezioni, getTipiSpenti);

export function impostazioniSezioniDaInviare(): ImpostazioniSync | undefined {
  return aggiornato > 0 ? { [CHIAVE_SYNC]: { valore: spente, aggiornato } } : undefined;
}

export function applicaSezioniDaServer(imp: ImpostazioniSync | undefined): boolean {
  const r = imp?.[CHIAVE_SYNC];
  if (!r || typeof r.aggiornato !== 'number' || r.aggiornato <= aggiornato) return false;
  applica(leggiSpente(r.valore), r.aggiornato);
  return true;
}
