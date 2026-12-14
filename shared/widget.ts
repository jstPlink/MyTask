// Dati per il widget «Oggi» della schermata Home di Android: le righe della lista di oggi, la sessione «Inizia» e un
// archivio compatto delle note. L'app li calcola e li invia al widget (plugin Widget); il widget non legge i dati dell'app né usa la rete.
import type { Item } from './types.ts';
import { livelloPriorita, isClosed } from './priority.ts';
import type { Sessione } from './sessione.ts';
import { classificaPriorita, esperienzeProposte, live, svagoProposto, vistaOggi } from './views.ts';
import { getPagina, quante, type IdGruppo } from './pagina.ts';
import { fattaOggi, orarioRoutine } from './routine.ts';
import { chiaveTitolo } from './testo.ts';
import { NOMI_TIPO } from './types.ts';
import { etichettaData } from './dataNota.ts';
import { formatShortYear } from './dates.ts';

/** Una riga del widget "Oggi" della schermata Home. */
export interface RigaWidget {
  id: string;
  /** Titolo. */
  t: string;
  /** Posizione nella classifica unica di priorità (1 = la prima da fare), uguale a quella dell'app; assente se la voce non è in classifica. */
  r?: number;
  /** Millisecondi già lavorati sul task con il cronometro: il widget li usa come punto di partenza se lo avvia lui. */
  w?: number;
  /** Livello di priorità 1-3, per il colore della targhetta di posizione. */
  l: 1 | 2 | 3;
  /** 1 se il task è «in corso»: a destra il tempo lavorato al posto della stima. */
  c?: 1;
  /** 1 se il task è «in pausa»: come «in corso», con il tempo fermo. */
  z?: 1;
  /** Tempo previsto in minuti (la stima della nota), se c'è. */
  p?: number;
  /** Che cos'è, se non è un'attività: «c» curiosità (con un «?»), «r» routine, «e» esperienza, «s» svago; senza posizione. */
  k?: 'c' | 'r' | 'e' | 's';
  /** Intestazione del gruppo a cui appartiene (gli stessi nomi e lo stesso ordine della pagina Priorità). */
  g?: string;
  /** 1 se è una routine già spuntata oggi (titolo barrato). */
  f?: 1;
  /** 1 se la nota ha del testo: targhetta delle note sotto il titolo. */
  n?: 1;
  /** Scadenza o data fissa già scritta («oggi», «scaduta ieri», «entro sab 22») e `dl` = 1 se è in ritardo (rossa). */
  d?: string;
  dl?: 1;
}

function notaEData(i: Item, oggi: string): Pick<RigaWidget, 'n' | 'd' | 'dl'> {
  const e = etichettaData(i, oggi, (iso) => formatShortYear(iso, oggi));
  return { n: i.note?.trim() ? 1 : undefined, d: e?.testo, dl: e?.ritardo ? 1 : undefined };
}

/**
 * Le cose per il widget, come nella pagina Priorità: gli stessi gruppi, nello stesso ordine e con lo stesso numero di note
 * (Impostazioni › Pagina Priorità); le curiosità sono quelle dell'app grazie al `seme`. Nessuna è tagliata: il widget scorre.
 */
export function righeWidget(items: Item[], oggi: string, max = 20, seme = 0): RigaWidget[] {
  const classifica = classificaPriorita(items, oggi); // la stessa posizione che si legge nell'app
  const v = vistaOggi(items, oggi, Date.now(), seme);
  const stato = (i: Item) => ({ w: i.lavoratoMs || undefined, c: i.stato === 'in_corso' ? 1 as const : undefined, z: i.stato === 'in_pausa' ? 1 as const : undefined });
  const gruppi: Record<IdGruppo, () => RigaWidget[]> = {
    routine: () => v.routine.map((i) => ({ id: i.id, t: i.titolo, l: 1, k: 'r', g: 'Routine di oggi', d: orarioRoutine(i), f: fattaOggi(i, oggi) ? 1 : undefined })),
    attivita: () => v.fare.slice(0, max).map((e) => ({ id: e.item.id, t: e.item.titolo, r: classifica.get(e.item.id), l: livelloPriorita(e.item, oggi), g: 'Attività', p: e.item.sforzoMin || undefined, ...stato(e.item), ...notaEData(e.item, oggi) })),
    arrivo: () => v.inArrivo.map(({ item }) => ({ id: item.id, t: item.titolo, l: 1, g: 'In arrivo', p: item.sforzoMin || undefined, ...stato(item), ...notaEData(item, oggi) })),
    curiosita: () => v.curiosita.map((i) => ({ id: i.id, t: i.titolo, l: 1, k: 'c', g: 'Curiosità', ...stato(i), ...notaEData(i, oggi) })),
    esperienze: () => esperienzeProposte(items, oggi, seme, undefined, undefined, quante('esperienze')).map(({ item }) => ({ id: item.id, t: item.titolo, l: 1, k: 'e', g: 'Esperienze', ...notaEData(item, oggi) })),
    svago: () => svagoProposto(items, seme, quante('svago')).map((i) => ({ id: i.id, t: i.titolo, l: 1, k: 's', g: 'Svago' })),
  };
  return getPagina().flatMap((g) => (g.n > 0 ? gruppi[g.id]() : []));
}

/** La sessione «Inizia» come la vede il widget: il cronometro mostra `base` più, se corre (`lavoro`), il tempo da `ref`. */
export interface LavoroWidget {
  stato: 'lavoro' | 'pausa';
  id: string;
  /** Titolo del task. */
  t: string;
  /** Millisecondi già accumulati sul task (senza il tratto che sta correndo). */
  base: number;
  /** Inizio del tratto che sta correndo (millisecondi). */
  ref: number;
  /** Tempo previsto per il task in minuti (la sua stima), se c'è: il widget mostra «su 1 h 20 min». */
  p?: number;
}

/** La sessione da mostrare nel widget, o null se non si sta lavorando (o il task non esiste più). */
export function lavoroWidget(items: Item[], s: Sessione): LavoroWidget | null {
  if (s.stato === 'ferma' || !s.taskId) return null;
  const item = items.find((i) => i.id === s.taskId && !i.eliminato);
  return item ? { stato: s.stato, id: item.id, t: item.titolo, base: s.base ?? item.lavoratoMs ?? 0, ref: s.inizio ?? 0, p: (item.tipo !== 'curiosita' && item.sforzoMin) || undefined } : null;
}

/** Una nota nell'archivio del widget: serve alla nota veloce per mostrare le note con parole simili. */
export interface VoceArchivio {
  id: string;
  /** Titolo. */
  t: string;
  /** Riga grigia: tipo, piattaforma, stato. */
  m: string;
  /** 1 se completata, saltata o archiviata. */
  c: 0 | 1;
  /** Testo di ricerca già normalizzato (titolo, note e campi di testo), accorciato. */
  k: string;
  /** Ultima modifica. */
  a: number;
}

/** Il testo di ricerca di ogni nota è accorciato a tanti caratteri, per tenere piccolo l'archivio passato al widget. */
const LUNGHEZZA_CHIAVE = 300;

/** Tutte le note (esclusi i contatti) in forma compatta, per la ricerca di note simili dentro il widget. */
export function archivioWidget(items: Item[]): VoceArchivio[] {
  return live(items)
    .map((i) => ({
      id: i.id,
      t: i.titolo,
      m: [NOMI_TIPO[i.tipo], i.piattaforma, i.stato === 'fatto' ? 'completata' : i.stato === 'saltato' ? 'saltata' : i.stato === 'parcheggiato' ? 'archiviata' : i.inbox ? 'in Inbox' : undefined].filter(Boolean).join(' · '),
      c: (isClosed(i) ? 1 : 0) as 0 | 1,
      k: chiaveTitolo([i.titolo, i.note, i.consigliatoDa, i.conChi, i.piattaforma, i.genere, ...(i.checklist ?? []).map((c) => c.testo)].filter(Boolean).join(' ')).slice(0, LUNGHEZZA_CHIAVE),
      a: i.aggiornato,
    }));
}
