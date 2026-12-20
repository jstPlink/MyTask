// «Nascondi il margine di stima» (Impostazioni › Bilanciatore del margine, in prova): con l'interruttore acceso il margine non si
// vede da nessuna parte (Priorità, scheda, scelta del tempo, foglio di fine lavoro). Il calcolo resta. Si sincronizza con la chiave
// `margineNascosto`, così vale su tutti i dispositivi.
import { useSyncExternalStore } from 'react';
import type { ImpostazioniSync } from '../../../shared/types.ts';

const KEY = 'mytask.margineNascosto';
const KEY_AGG = 'mytask.margineNascosto.agg';
const CHIAVE_SYNC = 'margineNascosto';

const leggi = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
let nascosto = leggi(KEY) === '1';
let aggiornato = Number(leggi(KEY_AGG)) || 0;
const listeners = new Set<() => void>();

export const margineNascosto = () => nascosto;
export const subscribeMargineNascosto = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useMargineNascosto = () => useSyncExternalStore(subscribeMargineNascosto, margineNascosto);

export function impostaMargineNascosto(v: boolean, quando: number = Date.now()) {
  nascosto = v;
  aggiornato = quando;
  try { localStorage.setItem(KEY, v ? '1' : '0'); localStorage.setItem(KEY_AGG, String(quando)); } catch { /* ignora */ }
  listeners.forEach((l) => l());
}

export function impostazioniMargineNascostoDaInviare(): ImpostazioniSync | undefined {
  return aggiornato > 0 ? { [CHIAVE_SYNC]: { valore: nascosto, aggiornato } } : undefined;
}

export function applicaMargineNascostoDaServer(imp: ImpostazioniSync | undefined) {
  const r = imp?.[CHIAVE_SYNC];
  if (r && typeof r.aggiornato === 'number' && r.aggiornato > aggiornato) impostaMargineNascosto(r.valore === true, r.aggiornato);
}
