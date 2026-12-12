// «Scopri»: la scelta a duelli (shared/scelta.ts) tra titoli di un catalogo preso da internet, con le percentuali per anno e
// piattaforma. Chi viene scartato è rimpiazzato subito, nello stesso posto, da un titolo dello stesso gruppo.
import { MAX_SCELTA, type Duello, type Passo } from './scelta.ts';
import { chiaveTitolo } from './testo.ts';
import type { Item } from './types.ts';

export type CategoriaScopri = 'film' | 'serie' | 'gioco';

/** Un titolo preso da internet, come lo scrive `server/scripts/catalogo.mjs`. */
export interface Titolo {
  c: CategoriaScopri;
  titolo: string;
  anno?: number;
  genere?: string;
  descrizione: string;
  immagine?: string;
  /** Solo i giochi: PC, Switch, PS2, 3DS o il nome di un'altra console. */
  piattaforma?: string;
}

/** Un titolo del catalogo nell'account: `id` è quello della sua nota. */
export interface Proposta extends Titolo { id: string }

/** Lo stesso titolo ha sempre lo stesso id: ricaricare il catalogo non crea doppioni. */
export function idCatalogo(t: Titolo): string {
  const testo = `${chiaveTitolo(t.titolo)} ${t.anno ?? ''}`;
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let k = 0; k < testo.length; k++) {
    a = Math.imul(a ^ testo.charCodeAt(k), 0x01000193);
    b = Math.imul(b ^ testo.charCodeAt(k), 2654435761);
  }
  return `cat_${t.c}_${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`;
}

/** La nota di catalogo di un titolo: descrizione nelle note, copertina tra gli allegati. */
export function notaDiCatalogo(t: Titolo, now: number): Item {
  return {
    id: idCatalogo(t), tipo: t.c, titolo: t.titolo, stato: 'da_fare', catalogo: true, creato: now, aggiornato: now,
    note: t.descrizione, immagini: t.immagine?.startsWith('data:') ? [t.immagine] : undefined,
    anno: t.anno, genere: t.genere, piattaforma: t.piattaforma,
  };
}

export const propostaDi = (i: Item): Proposta => ({
  id: i.id, c: i.tipo as CategoriaScopri, titolo: i.titolo, anno: i.anno, genere: i.genere,
  descrizione: i.note ?? '', immagine: i.immagini?.[0], piattaforma: i.piattaforma,
});

/** La nota di catalogo diventa dell'utente, creata adesso: tra le cose da fare o, se `gia`, tra le già fatte «in passato». */
export function faiMia(i: Item, gia: boolean, now: number): Item {
  return { ...i, catalogo: undefined, creato: now, stato: gia ? 'fatto' : 'da_fare', completatoInPassato: gia || undefined, daSmistare: gia || undefined };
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

/** I titoli di una categoria che non sono già in nessuna lista dell'utente (stesso tipo e stesso titolo). `items`: le sue note. */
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
