// «Scopri»: la scelta a duelli (shared/scelta.ts) tra titoli di un catalogo preso da internet, con le percentuali per anno e
// piattaforma. Chi viene scartato è rimpiazzato subito, nello stesso posto, da un titolo dello stesso gruppo.
import { MAX_SCELTA, type Duello, type Passo } from './scelta.ts';
import { chiaveTitolo } from './testo.ts';
import type { Item } from './types.ts';

export type CategoriaScopri = 'film' | 'serie' | 'gioco';

/** Un titolo del catalogo (`web/public/catalogo.json`, scritto da `server/scripts/catalogo.mjs`). */
export interface Proposta {
  c: CategoriaScopri;
  titolo: string;
  anno?: number;
  genere?: string;
  descrizione: string;
  immagine?: string;
  /** Solo i giochi: PC, Switch, PS2, 3DS o il nome di un'altra console. */
  piattaforma?: string;
}

/** Quanti titoli di ogni gruppo in un giro da 10: film e serie 9 dal 1996 in poi e 1 di prima; giochi per piattaforma. */
export const QUOTE: Record<CategoriaScopri, Record<string, number>> = {
  film: { nuovo: 9, vecchio: 1 },
  serie: { nuovo: 9, vecchio: 1 },
  gioco: { PC: 5, Switch: 2, PS2: 1, '3DS': 1, altro: 1 },
};

export function gruppo(p: Proposta): string {
  if (p.c !== 'gioco') return (p.anno ?? 0) > 1995 ? 'nuovo' : 'vecchio';
  return p.piattaforma && p.piattaforma in QUOTE.gioco ? p.piattaforma : 'altro';
}

/** I titoli di una categoria che non sono già in nessuna lista dell'utente (stesso tipo e stesso titolo). */
export function proponibili(catalogo: Proposta[], items: Item[], c: CategoriaScopri): Proposta[] {
  const miei = new Set(items.filter((i) => !i.eliminato && i.tipo === c).map((i) => chiaveTitolo(i.titolo)));
  return catalogo.filter((p) => p.c === c && !miei.has(chiaveTitolo(p.titolo)));
}

/** Un giro da `mescolate` (tutte della stessa categoria): rispetta le quote e, se un gruppo non basta, completa con le altre. */
export function iniziaScopri(mescolate: Proposta[]): Duello<Proposta> | undefined {
  if (mescolate.length < 2) return undefined;
  const scelte = new Set(Object.entries(QUOTE[mescolate[0].c]).flatMap(([g, n]) => mescolate.filter((p) => gruppo(p) === g).slice(0, n)));
  for (const p of mescolate) if (scelte.size < MAX_SCELTA) scelte.add(p);
  const [inTesta, sfidante, ...coda] = mescolate.filter((p) => scelte.has(p));
  return { inTesta, sfidante, coda, riserve: [], vinti: 0, fatti: 0 };
}

/** Toglie una delle due e mette al suo posto una di `libere` (mai uscite in questo giro), se possibile dello stesso gruppo. */
export function rimpiazza(d: Duello<Proposta>, quale: 'inTesta' | 'sfidante', libere: Proposta[]): Passo<Proposta> {
  const nuova = libere.find((p) => gruppo(p) === gruppo(d[quale])) ?? libere[0] ?? d.coda[0];
  if (!nuova) return { vincitore: d[quale === 'inTesta' ? 'sfidante' : 'inTesta'] };
  return { duello: { ...d, [quale]: nuova, coda: d.coda.filter((p) => p !== nuova), vinti: quale === 'inTesta' ? 0 : d.vinti } };
}
