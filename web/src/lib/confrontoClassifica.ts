// Stato del foglio «Meglio o peggio» (si apre dalla scheda di un'opera già vista, appena la si segna come fatta o dal pulsante «a caso» di
// Svago): quale opera si sta mettendo in classifica (undefined = chiuso). Piccolo store con ascoltatori; il disegno è in ui/ConfrontoClassifica.tsx.
import type { Item } from '../../../shared/types.ts';

let corrente: Item | undefined;
const listeners = new Set<() => void>();

export const getConfronto = () => corrente;
export const subscribeConfronto = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Apre il foglio per questa opera già completata. */
export function apriConfronto(item: Item) {
  corrente = item;
  listeners.forEach((l) => l());
}

/** Chiude il foglio. */
export function chiudiConfronto() {
  corrente = undefined;
  listeners.forEach((l) => l());
}
