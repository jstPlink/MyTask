// Il catalogo di «Scopri» sono note dell'account segnate come «di catalogo» (si sincronizzano come le altre).
import { useMemo, useSyncExternalStore } from 'react';
import { notaDiCatalogo, propostaDi, type Proposta, type Titolo } from '../../../shared/scopri.ts';
import { getCatalogo, getItem, saveInBlocco, subscribe } from './store.ts';

export function useCatalogo(): Proposta[] {
  const note = useSyncExternalStore(subscribe, getCatalogo);
  return useMemo(() => note.map(propostaDi), [note]);
}

/**
 * Carica nell'account i titoli scaricati da `server/scripts/catalogo.mjs`. Quelli già presenti (anche se ormai dell'utente o
 * eliminati) si saltano. Si lancia dalla console del sito in localhost; restituisce quante note ha creato.
 */
export async function caricaCatalogo(titoli: Titolo[]): Promise<number> {
  const adesso = Date.now();
  const nuove = new Map(titoli.map((t) => notaDiCatalogo(t, adesso)).filter((n) => !getItem(n.id)).map((n) => [n.id, n]));
  await saveInBlocco([...nuove.values()]);
  return nuove.size;
}
