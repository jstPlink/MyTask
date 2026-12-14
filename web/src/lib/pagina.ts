// Pagina Priorità (gruppi, ordine e quantità): salvata sul dispositivo e sincronizzata con il server (chiave `pagina`, vince la modifica più recente).
import { useSyncExternalStore } from 'react';
import { getPagina, impostaPagina, type Gruppo } from '../../../shared/pagina.ts';
import type { ImpostazioniSync } from '../../../shared/types.ts';
import { rinfrescaListe } from './store.ts';

const KEY = 'mytask.pagina';
const KEY_AGG = 'mytask.pagina.agg';
const CHIAVE_SYNC = 'pagina';
let aggiornato = 0;
const listeners = new Set<() => void>();

function usa(v: unknown) {
  impostaPagina(v);
  listeners.forEach((l) => l());
  rinfrescaListe();
}

/** Applica la pagina salvata (da chiamare all'avvio, prima di mostrare le liste). */
export function avviaPagina() {
  try {
    aggiornato = Number(localStorage.getItem(KEY_AGG)) || 0;
    usa(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch { /* ignora */ }
}

export function salvaPagina(v: Gruppo[] | undefined, quando: number = Date.now()) {
  aggiornato = quando;
  usa(v);
  try {
    localStorage.setItem(KEY, JSON.stringify(getPagina()));
    localStorage.setItem(KEY_AGG, String(quando));
  } catch { /* ignora */ }
}

export const subscribePagina = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const usePagina = () => useSyncExternalStore(subscribePagina, getPagina);

export function impostazioniPaginaDaInviare(): ImpostazioniSync | undefined {
  return aggiornato > 0 ? { [CHIAVE_SYNC]: { valore: getPagina(), aggiornato } } : undefined;
}

export function applicaPaginaDaServer(imp: ImpostazioniSync | undefined): boolean {
  const r = imp?.[CHIAVE_SYNC];
  if (!r || typeof r.aggiornato !== 'number' || r.aggiornato <= aggiornato) return false;
  salvaPagina(r.valore as Gruppo[], r.aggiornato);
  return true;
}
