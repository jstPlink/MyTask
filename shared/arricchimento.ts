// Arricchimento delle voci dello svago con una breve descrizione presa da internet (Wikipedia, trovata tramite Wikidata), che va nelle
// note se sono ancora vuote. Le voci dello svago non hanno altri campi (genere, durata, pagine…): si cerca solo la descrizione.
// Questo file contiene solo le regole (pure, con test); le richieste di rete stanno in web/src/lib/arricchimento.ts.
import type { Item, Tipo } from './types.ts';
import { chiaveTitolo } from './testo.ts';

/** Tipi di voce che si arricchiscono. */
export const TIPI_ARRICCHIBILI: Tipo[] = ['film', 'serie', 'anime', 'gioco', 'libro'];

/** Ogni quanti giorni si riprova per una voce che non è stata trovata. */
export const GIORNI_RIPROVA = 30;

/** Come si presenta, nella descrizione breve di un risultato, un elemento di ciascun tipo. */
const RE_DESCRIZIONE: Partial<Record<Tipo, RegExp>> = {
  film: /\bfilm\b|lungometraggio|cortometraggio/,
  serie: /serie televisiva|serie tv|television series|web series|miniserie|sitcom|telenovela/,
  anime: /anime|serie animata|animated series|serie televisiva animata/,
  gioco: /videogioc|video ?game|gioco/,
  libro: /romanzo|libro|novel|saggio|raccolta|racconto|fumetto|manga|\bbook\b|poema|opera letteraria/,
};

/** Vero se la descrizione di un risultato (es. "film del 2010 diretto da…") è quella di un elemento del tipo giusto. */
export function descrizioneCompatibile(tipo: Tipo, descrizione: string | undefined): boolean {
  const re = RE_DESCRIZIONE[tipo];
  if (!re) return false;
  const d = chiaveTitolo(descrizione ?? '');
  if (tipo === 'film' && /serie|television/.test(d)) return false;
  return re.test(d);
}

/** Quello che si è trovato su internet per una voce (la ricerca di rete sta in web/src/lib/arricchimento.ts). */
export interface DatiTrovati {
  /** Breve descrizione presa da Wikipedia (le prime frasi). */
  descrizione?: string;
}

/** Prime frasi di un testo (al massimo due, entro `max` caratteri), per la descrizione di una nota. */
export function accorciaDescrizione(testo: string | undefined, max = 320): string | undefined {
  const t = (testo ?? '').replace(/\s+/g, ' ').replace(/\s*\([^)]*\)/g, '').trim();
  if (t.length < 20) return undefined;
  const frasi = t.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [t];
  let out = '';
  for (const f of frasi.slice(0, 2)) {
    if ((out + f).length > max && out) break;
    out += (out ? ' ' : '') + f.trim();
  }
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out;
}

/** Campi da aggiungere alla voce: solo la descrizione, nelle note e solo se sono ancora vuote (non sovrascrive mai quello che l'utente ha scritto). */
export function campiDaDati(item: Item, dati: DatiTrovati): Partial<Item> {
  return !item.note && dati.descrizione ? { note: dati.descrizione } : {};
}

/** Vero se alla voce manca ancora la descrizione da cercare (note vuote e mai cercata). */
export function mancaQualcosa(i: Item): boolean {
  return TIPI_ARRICCHIBILI.includes(i.tipo) && !i.note && i.descrittoIl === undefined;
}

/** Voci da arricchire adesso: dei tipi giusti, con dati mancanti, mai cercate (o non trovate da più di GIORNI_RIPROVA giorni). */
export function daArricchire(items: Item[], now: number = Date.now()): Item[] {
  const limite = now - GIORNI_RIPROVA * 86400000;
  return items
    .filter((i) => !i.eliminato && mancaQualcosa(i) && (i.arricchitoIl === undefined || i.arricchitoIl < limite))
    .sort((a, b) => b.aggiornato - a.aggiornato);
}
