// Pianificazione delle notifiche locali (app Android): calcola in anticipo, per i prossimi giorni,
// quali notifiche vanno programmate nel sistema operativo, così arrivano anche ad app chiusa.
// Si ricalcola a ogni modifica dei dati. Funzione pura.
import type { Item } from './types.ts';
import { addDays, diffDays, today as oggiDi, parseISO } from './dates.ts';
import { dueDate, isOpen } from './priority.ts';
import { haNotificaIl, oraNotifica, testoPromemoria } from './dataNota.ts';
import { fattaOggi, istantePromemoria } from './routine.ts';
import { progettoFinito } from './views.ts';

/** Una notifica locale da programmare nel telefono. */
export interface Notifica {
  /** Intero positivo stabile per la stessa notifica (serve ad Android per sostituirla). */
  id: number;
  titolo: string;
  corpo: string;
  /** Istante in millisecondi */
  quando: number;
  /** Nota a cui appartiene: la notifica nuova di una nota prende il posto di quella ancora a schermo (Android). */
  voce: string;
  /** Suoneria scelta per la routine (Android). */
  suoneria?: { uri: string; nome: string };
}

/** Numero intero positivo ricavato dal testo (hash FNV-1a): la stessa notifica ha sempre lo stesso id, così Android la sostituisce invece di duplicarla. */
function idStabile(chiave: string): number {
  let h = 2166136261;
  for (let i = 0; i < chiave.length; i++) { h ^= chiave.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 1) || 1;
}

/** Istante (millisecondi) di un giorno YYYY-MM-DD a una certa ora HH:MM locale. */
function alle(giorno: string, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const d = parseISO(giorno);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/**
 * Notifiche da programmare per i prossimi `giorni` (al massimo `max`, le più vicine):
 * - promemoria scelti sulla voce (N giorni prima della scadenza, all'ora indicata);
 * - notifica quotidiana (`promemoriaGiornaliero`): una al giorno, all'ora indicata, dal giorno di inizio (a scadenza N giorni prima, con la data
 *   fissa dal giorno stesso) fino a quando la voce non è spuntata, anche dopo la data.
 * Non considera voci chiuse, eliminate o archiviate, né i progetti finiti (tutti i passi chiusi) e i passi dei progetti chiusi.
 */
export function pianificaNotifiche(items: Item[], ora: Date, giorni = 14, max = 100): Notifica[] {
  const ora_ms = ora.getTime();
  const oggi = oggiDi(ora);
  const fine = addDays(oggi, giorni);
  const out: Notifica[] = [];
  const aggiungi = (chiave: string, voce: string, titolo: string, corpo: string, quando: number, suoneria?: Notifica['suoneria']) => {
    if (quando > ora_ms && quando <= alle(fine, '23:59')) out.push({ id: idStabile(chiave), voce, titolo, corpo, quando, ...(suoneria && { suoneria }) });
  };

  for (const i of items) {
    if (i.eliminato || !isOpen(i) || i.stato === 'parcheggiato') continue;

    if (i.tipo === 'routine') {
      for (let n = 0; n <= giorni; n++) {
        const g = addDays(oggi, n);
        const quando = istantePromemoria(i, g);
        if (quando === undefined || (g === oggi && fattaOggi(i, oggi))) continue;
        aggiungi(`${i.id}|routine|${g}`, i.id, i.titolo, `Alle ${i.orario}`, quando, i.suoneria);
      }
      continue;
    }

    const due = dueDate(i);
    if (!due || progettoFinito(i, items)) continue;

    for (const p of i.promemoria ?? []) {
      const g = addDays(due, -p.giorniPrima);
      aggiungi(`${i.id}|${p.giorniPrima}|${due}`, i.id, i.titolo, p.giorniPrima === 0 ? 'Scade oggi' : p.giorniPrima === 1 ? 'Scade domani' : `Scade tra ${p.giorniPrima} giorni`, alle(g, p.ora));
    }

    // notifica quotidiana: dal giorno di inizio alla data («Ricordamelo ogni giorno»), poi ogni giorno finché non è spuntata («Ripeti finché non spunto»)
    for (let n = 0; n <= giorni; n++) {
      const g = addDays(oggi, n);
      if (haNotificaIl(i, g)) aggiungi(`${i.id}|giorno|${g}`, i.id, i.titolo, testoPromemoria(i, g), alle(g, oraNotifica(i)));
    }
  }
  return out.sort((a, b) => a.quando - b.quando).slice(0, max);
}

