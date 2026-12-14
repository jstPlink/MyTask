// Modalità «Senza distrazioni»: quali note bloccano le app che distraggono, da quando, e quanto si aspetta dopo «Non adesso».
// Le regole che decidono se bloccare stanno nel servizio Android (BloccoServizio.java), che riceve queste voci.
import { addDays } from './dates.ts';
import { dueDate, isClosed } from './priority.ts';
import type { Sessione } from './sessione.ts';
import type { Item } from './types.ts';

/** Quanti giorni prima della data la nota comincia a bloccare (il giorno prima: «in scadenza»). */
export const GIORNI_PRIMA_BLOCCO = 1;
/** Per quanto restano libere le app dopo i minuti di lavoro richiesti, e dopo «Non adesso». */
export const LIBERO_DOPO_LAVORO_MIN = 60;
export const LIBERO_DOPO_RIMANDO_MIN = 10;

export interface VoceBlocco {
  id: string;
  titolo: string;
  /** Scadenza e primo giorno (ISO) in cui la nota blocca. */
  scadenza: string;
  dal: string;
  /** Tempo lavorato in ms, senza il tratto che sta correndo, e inizio di quel tratto (0 se il cronometro è fermo). */
  fatto: number;
  ref: number;
}

/** Vero se ha senso offrire l'interruttore: attività aperta, con una data vicina o passata. */
export const bloccabile = (i: Item, oggi: string): boolean => {
  const d = dueDate(i);
  return i.tipo === 'azione' && !isClosed(i) && !!d && addDays(d, -GIORNI_PRIMA_BLOCCO) <= oggi;
};

/** Le note che possono bloccare: quella sotto il cronometro per prima, poi la più scaduta. */
export function vociBlocco(items: Item[], s: Sessione): VoceBlocco[] {
  return items
    .filter((i) => !i.eliminato && !!i.costringimi && i.tipo === 'azione' && !isClosed(i) && !!dueDate(i))
    .map((i) => {
      const corre = s.stato === 'lavoro' && s.taskId === i.id;
      const sotto = s.stato !== 'ferma' && s.taskId === i.id;
      const scadenza = dueDate(i)!;
      return { id: i.id, titolo: i.titolo, scadenza, dal: addDays(scadenza, -GIORNI_PRIMA_BLOCCO), fatto: (sotto ? s.base : undefined) ?? i.lavoratoMs ?? 0, ref: corre ? s.inizio ?? 0 : 0 };
    })
    .sort((a, b) => Number(b.ref > 0) - Number(a.ref > 0) || a.scadenza.localeCompare(b.scadenza));
}

/** Una routine che blocca nel suo intervallo di tempo (il servizio riconosce queste voci da `dalle`). */
export interface VoceRoutine { id: string; titolo: string; giorni: number[]; dalle: string; alle: string; fatte: string[] }

export const vociRoutine = (items: Item[]): VoceRoutine[] => items
  .filter((i) => !i.eliminato && !!i.costringimi && i.tipo === 'routine' && i.stato !== 'parcheggiato' && !!i.orario && !!i.orarioFine)
  .map((i) => ({ id: i.id, titolo: i.titolo, giorni: i.giorni ?? [], dalle: i.orario!, alle: i.orarioFine!, fatte: (i.log ?? []).slice(-3) }));

/** Secondi di attesa per «Non adesso»: 30, poi il doppio a ogni rimando dello stesso giorno, fino a 5 minuti. */
export const attesaSecondi = (rimandiOggi: number): number => Math.min(300, 30 * 2 ** Math.max(0, rimandiOggi));
