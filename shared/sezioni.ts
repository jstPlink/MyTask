// Sezioni attivabili (Impostazioni › Sezioni): una sezione spenta sparisce da tutta l'app (scheda, liste, ricerca, widget, notifiche)
// e non si può assegnare smistando; le sue note restano salvate e tornano quando la si riaccende. Funzioni pure.
import { TIPI_INTRATTENIMENTO, type Tipo } from './types.ts';

export type IdSezione = 'attivita' | 'esperienze' | 'curiosita' | 'routine' | 'film' | 'serie' | 'gioco' | 'libro' | 'ricetta';

/** I tipi di nota che ogni sezione comprende. */
export const TIPI_SEZIONE: Record<IdSezione, Tipo[]> = {
  attivita: ['azione', 'progetto'], esperienze: ['esperienza'], curiosita: ['curiosita'], routine: ['routine'],
  film: ['film'], serie: ['serie'], gioco: ['gioco'], libro: ['libro'], ricetta: ['ricetta'],
};

/** Legge il valore salvato: solo gli id conosciuti, senza doppioni. */
export function leggiSpente(v: unknown): IdSezione[] {
  return Array.isArray(v) ? (Object.keys(TIPI_SEZIONE) as IdSezione[]).filter((k) => v.includes(k)) : [];
}

export const tipiSpenti = (spente: IdSezione[]): Set<Tipo> => new Set(spente.flatMap((s) => TIPI_SEZIONE[s]));

/** Le sotto-sezioni di Svago ancora accese (nessuna = Svago spento). */
export const svagoAttivo = (spenti: Set<Tipo>): Tipo[] => TIPI_INTRATTENIMENTO.filter((t) => !spenti.has(t));
