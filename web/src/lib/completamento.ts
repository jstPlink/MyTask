import type { Giornata } from '../../../shared/giornata.ts';
import type { LivelloMargine } from '../../../shared/stima.ts';
// Stato del foglio che compare dopo aver completato una nota di cui si conosce il tempo reale: confronto tra
// stimato e reale e margine d'errore aggiornato. Piccolo store con ascoltatori; il disegno è in ui/CompletamentoSheet.tsx.

/** Una barra delle ultime note: scostamento in percentuale intera, differenza in minuti e giudizio sulla nota. */
export interface BarraNotaFoglio { p: number; min: number; livello: LivelloMargine }

/** Dati del foglio di confronto stima / tempo reale. */
interface Completamento {
  titolo: string;
  /** Tempo stimato e tempo reale, in minuti: mancano se la nota non aveva una stima o se il tempo lavorato è troppo breve per essere misurato. */
  stimaMin?: number;
  realeMin?: number;
  /** Margine delle stime (con segno) prima e dopo questa nota, in percentuale (15 = +15%, −20 = stime abbondanti). */
  margineDa: number;
  margineA: number;
  /** Lo scostamento (in percentuale: +30 = ci è voluto il 30% in più) delle ultime note completate, dalla meno recente, e di questa nota se misurata. */
  note: BarraNotaFoglio[];
  oggi?: BarraNotaFoglio;
}

/** Dati del foglio delle note senza stima (completate oggi, settimana, media). */
export interface FoglioGiornata {
  titolo: string;
  giornata: Giornata;
  /** Chiudendo si torna a Priorità (dalla schermata «in corso» a tutto schermo); altrimenti si resta dove si era. */
  tornaAPriorita: boolean;
}

/** Il foglio resta aperto il tempo dell'animazione più 2 secondi, poi si chiude da solo. */
export const DURATA_COMPLETAMENTO_MS = 8000;

let corrente: Completamento | FoglioGiornata | undefined;
const listeners = new Set<() => void>();

export const getCompletamento = () => corrente;
export const subscribeCompletamento = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Apre il foglio con questi dati. */
export function mostraCompletamento(c: Completamento | FoglioGiornata) {
  corrente = c;
  listeners.forEach((l) => l());
}

/** Chiude il foglio. */
export function chiudiCompletamento() {
  if (!corrente) return;
  corrente = undefined;
  listeners.forEach((l) => l());
}
