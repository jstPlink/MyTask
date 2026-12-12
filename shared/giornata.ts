// Il riepilogo che compare completando una nota senza stima: completate oggi, i giorni della settimana e il confronto con la media.
import { addDays, toISO } from './dates.ts';
import { isClosed } from './priority.ts';
import type { Item, Tipo } from './types.ts';

/** Le note che contano: quelle che si «completano», non le opere dello Svago. */
const CONTANO = new Set<Tipo>(['azione', 'progetto', 'curiosita', 'esperienza']);
/** Giorni precedenti a oggi su cui si fa la media. */
export const GIORNI_MEDIA = 28;

export interface Giornata {
  /** Completate oggi (compresa la nota appena segnata) e ieri. */
  oggi: number;
  ieri: number;
  /** Da lunedì a domenica: se quel giorno ha almeno una nota completata. */
  settimana: boolean[];
  /** Posto di oggi nella settimana (0 = lunedì). */
  giorno: number;
  /** Completate al giorno, in media, nelle ultime 4 settimane (oggi escluso). */
  media: number;
}

export function giornata(items: Item[], oggi: string): Giornata {
  const perGiorno = new Map<string, number>();
  const segna = (g: string) => perGiorno.set(g, (perGiorno.get(g) ?? 0) + 1);
  for (const i of items) {
    if (i.eliminato || !CONTANO.has(i.tipo)) continue;
    // una ricorrente non resta chiusa: contano i giorni in cui è stata spuntata
    if (i.ricorrenza) i.log?.forEach(segna);
    else if (isClosed(i) && !i.completatoInPassato) {
      const g = i.completatoIl ?? (i.completatoTs ? toISO(new Date(i.completatoTs)) : undefined);
      if (g) segna(g);
    }
  }
  const quante = (g: string) => perGiorno.get(g) ?? 0;
  const giorno = (new Date(`${oggi}T12:00:00`).getDay() + 6) % 7;
  let somma = 0;
  for (let k = 1; k <= GIORNI_MEDIA; k++) somma += quante(addDays(oggi, -k));
  return {
    oggi: quante(oggi),
    ieri: quante(addDays(oggi, -1)),
    settimana: Array.from({ length: 7 }, (_, k) => quante(addDays(oggi, k - giorno)) > 0),
    giorno,
    media: somma / GIORNI_MEDIA,
  };
}

/** Come va un numero di completate rispetto alla media: «sotto la media», «in media» o di quanto la supera. */
export function rispettoMedia(n: number, media: number): string {
  if (media <= 0) return n > 0 ? 'sopra la media' : 'in media';
  const p = Math.round((n / media - 1) * 100);
  return p > 0 ? `+${p}%` : p < 0 ? 'sotto la media' : 'in media';
}
