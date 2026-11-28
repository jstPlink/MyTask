// Sessione di lavoro: il cronometro «Inizia». Un solo cronometro alla volta, che corre su un task (`taskId`).
// Si può mettere in pausa, spostare su un altro task o chiudere. Il tempo di ogni task si accumula in `Item.lavoratoMs`
// (millisecondi realmente lavorati) e alla fine diventa il tempo reale che affina stima e margine d'errore.
// Qui ci sono solo il modello e il calcolo del tempo (funzioni pure); le azioni sono in web/src/lib/sessione.ts.
import type { Item } from './types.ts';

export type StatoSessione = 'ferma' | 'lavoro' | 'pausa';

export interface Sessione {
  /** `ferma` = nessuna sessione; `lavoro` = il cronometro corre su `taskId`; `pausa` = fermo ma la sessione resta aperta. */
  stato: StatoSessione;
  /** Il task su cui si lavora (o si lavorava prima della pausa). */
  taskId?: string;
  /** Millisecondi dell'inizio del tratto che sta correndo (solo in `lavoro`). */
  inizio?: number;
  /** Millisecondi già lavorati sul task `taskId` quando è iniziato il tratto (o, in pausa, in totale): il tempo del task si calcola da qui, non dalla copia della nota che un dispositivo può avere ancora vecchia. */
  base?: number;
  /** Ultima volta che l'utente ha confermato di star ancora lavorando (o inizio della sessione): serve al controllo periodico. */
  controllo?: number;
  /** Ultima modifica (millisecondi): nella sincronizzazione tra dispositivi vince la più recente. */
  aggiornato: number;
}

export const SESSIONE_FERMA: Sessione = { stato: 'ferma', aggiornato: 0 };

/** Dopo tanto tempo senza conferme l'app chiede «Stai ancora lavorando?». */
export const INTERVALLO_CONTROLLO_MS = 45 * 60_000;

/** Sotto questa durata il tempo lavorato non conta come misura (un tocco per sbaglio). */
const MISURA_MINIMA_MS = 30_000;

/** Controlla un valore letto dal dispositivo o arrivato dal server; null se non è una sessione valida. */
export function sessioneValida(x: unknown): Sessione | null {
  const s = x as Partial<Sessione> | null;
  if (!s || typeof s !== 'object') return null;
  if (s.stato !== 'ferma' && s.stato !== 'lavoro' && s.stato !== 'pausa') return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  if (s.stato === 'ferma') return { stato: 'ferma', aggiornato: num(s.aggiornato) ?? 0 };
  if (typeof s.taskId !== 'string' || !s.taskId) return null;
  const inizio = num(s.inizio);
  if (s.stato === 'lavoro' && inizio === undefined) return null;
  const base = num(s.base);
  return { stato: s.stato, taskId: s.taskId, inizio: s.stato === 'lavoro' ? inizio : undefined, ...(base !== undefined ? { base } : {}), controllo: num(s.controllo), aggiornato: num(s.aggiornato) ?? 0 };
}

/** Millisecondi del tratto che sta correndo adesso (0 se il cronometro non corre). */
export function msTrattoInCorso(s: Sessione, now: number): number {
  return s.stato === 'lavoro' && s.inizio !== undefined ? Math.max(0, now - s.inizio) : 0;
}

/** Il tempo lavorato su un task: quello già accumulato più, se il cronometro corre proprio su di lui, il tratto in corso. Per il task della sessione l'accumulato è `base` (stesso numero su tutti i dispositivi). */
export function tempoLavorato(item: Item, s: Sessione, now: number): number {
  if (s.taskId !== item.id) return item.lavoratoMs ?? 0;
  return (s.base ?? item.lavoratoMs ?? 0) + msTrattoInCorso(s, now);
}

/** La stima si può cambiare finché il tempo lavorato sulla nota non arriva a metà del tempo stimato; da lì resta quella. Senza stima non c'è blocco. */
export function stimaBloccata(sforzoMin: number | undefined, lavoratoMs: number): boolean {
  return !!sforzoMin && lavoratoMs >= (sforzoMin * 60_000) / 2;
}

/** Tempo lavorato in minuti interi (almeno 1), o undefined se è troppo poco per essere una misura. */
export function minutiMisurati(ms: number): number | undefined {
  return ms >= MISURA_MINIMA_MS ? Math.max(1, Math.round(ms / 60_000)) : undefined;
}

/** «1:05:09» o «42:10»: ore, minuti e secondi di un cronometro. */
export function formatoCronometro(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const due = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${due(m)}:${due(s)}` : `${due(m)}:${due(s)}`;
}

/**
 * Il task a cui passare dopo `corrente`: il primo tra `elenco` (id in ordine di priorità, come nella lista di Oggi) che segue
 * `corrente`; se `corrente` è l'ultimo o non c'è più, il primo dell'elenco. `esclusi` non vengono mai scelti.
 */
export function prossimoTask(elenco: string[], corrente: string | undefined, esclusi: string[] = []): string | undefined {
  const ok = (id: string) => id !== corrente && !esclusi.includes(id);
  const i = corrente ? elenco.indexOf(corrente) : -1;
  return elenco.slice(i + 1).find(ok) ?? elenco.find(ok);
}

/**
 * La nota «in corso» su cui deve partire il cronometro: attività o curiosità segnata «in corso» (se ce n'è più di una, l'ultima
 * segnata). Senza una nota in corso non c'è niente su cui avviare il cronometro.
 */
export function notaInCorso(items: Item[]): Item | undefined {
  return items
    .filter((i) => !i.eliminato && i.stato === 'in_corso' && (i.tipo === 'azione' || i.tipo === 'curiosita'))
    .sort((a, b) => (b.inCorsoTs ?? 0) - (a.inCorsoTs ?? 0) || b.aggiornato - a.aggiornato || a.id.localeCompare(b.id))[0];
}

/** Le note «in corso» da riportare «da fare» quando `id` diventa la nota in corso: ce n'è una sola alla volta (attività o curiosità). */
export function altreInCorso(items: Item[], id: string): Item[] {
  return items.filter((i) => i.id !== id && !i.eliminato && i.stato === 'in_corso' && (i.tipo === 'azione' || i.tipo === 'curiosita'));
}

/** Ogni quanti minuti il telefono può ricordare che il timer sta scorrendo (la scelta in Altro › Notifica del timer). */
export const INTERVALLI_PROMEMORIA_MIN = [1, 2, 5, 10, 15, 30];
export const INTERVALLO_PROMEMORIA_PREDEFINITO_MIN = 5;

/**
 * Gli istanti (millisecondi) delle prossime notifiche periodiche del timer: solo mentre il cronometro corre, uno ogni `ogniMin`
 * minuti dall'inizio del tratto in corso (ripartono da zero a ogni pausa o ripresa), fino a `orizzonteMs` da `ora` e al massimo
 * `max`. Il telefono le pianifica tutte insieme: oltre l'orizzonte se ne pianificano altre quando l'app si riapre.
 */
export function istantiPromemoriaTimer(s: Sessione, ogniMin: number, ora: number, orizzonteMs = 3 * 3_600_000, max = 60): number[] {
  if (s.stato !== 'lavoro' || !s.inizio || !(ogniMin > 0)) return [];
  const passo = ogniMin * 60_000;
  const out: number[] = [];
  for (let k = Math.floor((ora - s.inizio) / passo) + 1; out.length < max; k++) {
    const t = s.inizio + k * passo;
    if (t - ora > orizzonteMs) break;
    if (t - ora >= 5000) out.push(t); // un istante troppo vicino sarebbe già passato quando il sistema lo riceve
  }
  return out;
}
