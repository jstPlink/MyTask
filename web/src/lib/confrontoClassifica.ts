// Stato del foglio «Meglio o peggio» di Svago: quale tipo di opere si sta classificando (undefined = chiuso).
// Piccolo store con ascoltatori; il disegno è in ui/ConfrontoClassifica.tsx.
import type { SubScoprire } from '../ui/nav.tsx';

let corrente: SubScoprire | undefined;
const listeners = new Set<() => void>();

export const getConfronto = () => corrente;
export const subscribeConfronto = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Apre il foglio per le opere già completate di questo tipo. */
export function apriConfronto(tipo: SubScoprire) {
  corrente = tipo;
  listeners.forEach((l) => l());
}

/** Chiude il foglio. */
export function chiudiConfronto() {
  corrente = undefined;
  listeners.forEach((l) => l());
}
