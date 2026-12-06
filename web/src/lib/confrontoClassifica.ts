// Stato del foglio «Meglio o peggio» (si apre dalla scheda di un'opera già vista, o appena la si segna come fatta): quale opera si sta
// mettendo in classifica (undefined = chiuso). Piccolo store con ascoltatori; il disegno è in ui/ConfrontoClassifica.tsx.
// Qui c'è anche il «riordino da zero» (Impostazioni › Debug): azzera l'ordine dei film già visti, poi per ogni film si sceglie una fascia (molto bello,
// bello, neutro, brutto, molto brutto) e infine i film si mettono in ordine con le domande «meglio o peggio» solo dentro la loro fascia, fermandosi
// quando restano pochi posti possibili. Coda, fasce e classifica stanno sul dispositivo, così si può interrompere e riprendere.
import type { Item, Tipo } from '../../../shared/types.ts';
import { completatiCollezione } from '../../../shared/views.ts';
import { ordinaCompletati } from './actions.ts';
import { getItem, getItems, saveItem } from './store.ts';
import { mostraToast } from './toast.ts';

/** Le fasce del riordino da zero, dalla migliore alla peggiore. */
export const FASCE = ['Molto bello', 'Bello', 'Neutro', 'Brutto', 'Molto brutto'];

/** Avanzamento del riordino da zero: `fase` (prima le fasce, poi i confronti), film già fatti nella fase e film in tutto; `fascia` è quella del film nei confronti. */
export interface Riordino { fase: 'fasce' | 'confronti'; fatti: number; totale: number; fascia?: number }
export interface StatoConfronto { item: Item; riordino?: Riordino }

let corrente: StatoConfronto | undefined;
const listeners = new Set<() => void>();
const notifica = () => listeners.forEach((l) => l());

export const getConfronto = () => corrente;
export const subscribeConfronto = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Apre il foglio per questa opera già completata. */
export function apriConfronto(item: Item, riordino?: Riordino) {
  corrente = { item, riordino };
  notifica();
}

/** Chiude il foglio (un riordino da zero resta a metà e si può riprendere). */
export function chiudiConfronto() {
  corrente = undefined;
  notifica();
}

// ---------------------------------------------------------------- riordino da zero

const CHIAVE_CODA = 'mytask.riordino.coda';
const CHIAVE_COPIA = 'mytask.riordino.copia';
interface Coda { tipo: Tipo; fase: 'fasce' | 'confronti'; tutti: string[]; ids: string[]; totale: number; fasce: Record<string, number>; classifica: string[][] }

function leggi<T>(chiave: string): T | undefined {
  try { const s = localStorage.getItem(chiave); return s ? (JSON.parse(s) as T) : undefined; } catch { return undefined; }
}
function scrivi(chiave: string, v: unknown) {
  try { if (v === undefined) localStorage.removeItem(chiave); else localStorage.setItem(chiave, JSON.stringify(v)); } catch { /* ignora */ }
}

/** Il riordino lasciato a metà (quanti film restano da fare nella fase in corso), se c'è. */
export function riordinoInCorso(): { rimasti: number; totale: number; fase: Riordino['fase'] } | undefined {
  const c = leggi<Coda>(CHIAVE_CODA);
  return c ? { rimasti: c.ids.length, totale: c.totale, fase: c.fase } : undefined;
}

/** True se c'è una copia dell'ordine di prima dell'ultimo riordino da zero. */
export const copiaOrdineDisponibile = () => leggi<Record<string, number | null>>(CHIAVE_COPIA) !== undefined;

/** I film già messi in ordine in una fascia (dal migliore), per i confronti. */
export function filmDellaFascia(fascia: number): Item[] {
  const c = leggi<Coda>(CHIAVE_CODA);
  return (c?.classifica[fascia] ?? []).map((id) => getItem(id)).filter((v): v is Item => !!v);
}

/** Azzera l'ordine dei film già visti (tenendone una copia) e comincia dalle fasce. */
export function avviaRiordino(tipo: Tipo) {
  const voci = completatiCollezione(getItems(), [tipo]);
  if (!voci.length) return;
  const ids = voci.map((v) => v.id);
  scrivi(CHIAVE_COPIA, Object.fromEntries(voci.map((v) => [v.id, v.ordine ?? null])));
  scrivi(CHIAVE_CODA, { tipo, fase: 'fasce', tutti: ids, ids: [...ids], totale: ids.length, fasce: {}, classifica: FASCE.map(() => []) } satisfies Coda);
  voci.forEach((v) => saveItem({ ...v, ordine: undefined }));
  proseguiRiordino();
}

/** Passa al prossimo film della coda (e, finite le fasce, ai confronti); finita la coda chiude il foglio. */
export function proseguiRiordino() {
  const c = leggi<Coda>(CHIAVE_CODA);
  if (!c) { chiudiConfronto(); return; }
  let voce: Item | undefined;
  while (c.ids.length && !voce) {
    const v = getItem(c.ids.shift()!);
    if (v && !v.eliminato && (v.stato === 'fatto' || v.stato === 'saltato')) voce = v;
  }
  if (!voce && c.fase === 'fasce') {
    // fasce finite: i confronti partono dai film della fascia migliore, nell'ordine di prima dentro ogni fascia
    c.fase = 'confronti';
    c.ids = c.tutti.filter((id) => c.fasce[id] !== undefined).sort((x, y) => c.fasce[x] - c.fasce[y]);
    c.totale = c.ids.length;
    scrivi(CHIAVE_CODA, c);
    proseguiRiordino();
    return;
  }
  if (!voce) { scrivi(CHIAVE_CODA, undefined); chiudiConfronto(); mostraToast('Classifica rifatta da zero'); return; }
  scrivi(CHIAVE_CODA, c);
  apriConfronto(voce, { fase: c.fase, fatti: c.totale - c.ids.length - 1, totale: c.totale, fascia: c.fasce[voce.id] });
}

/** Segna la fascia di un film (fase delle fasce) e passa al prossimo. */
export function assegnaFascia(id: string, fascia: number) {
  const c = leggi<Coda>(CHIAVE_CODA);
  if (!c) return;
  c.fasce[id] = fascia;
  scrivi(CHIAVE_CODA, c);
  proseguiRiordino();
}

/** Mette un film al posto `k` della sua fascia, salva l'ordine di tutta la classifica (fasce in fila) e passa al prossimo. */
export function collocaInFascia(id: string, fascia: number, k: number) {
  const c = leggi<Coda>(CHIAVE_CODA);
  if (!c) return;
  c.classifica[fascia].splice(k, 0, id);
  scrivi(CHIAVE_CODA, c);
  ordinaCompletati(c.classifica.flat());
  proseguiRiordino();
}

/** Rimette l'ordine che i film avevano prima dell'ultimo riordino da zero. */
export function ripristinaOrdineFilm() {
  const copia = leggi<Record<string, number | null>>(CHIAVE_COPIA);
  if (!copia) return;
  for (const [id, ordine] of Object.entries(copia)) {
    const v = getItem(id);
    if (v) saveItem({ ...v, ordine: ordine ?? undefined });
  }
  scrivi(CHIAVE_CODA, undefined);
  scrivi(CHIAVE_COPIA, undefined);
  chiudiConfronto();
  mostraToast('Ordine di prima ripristinato');
}
