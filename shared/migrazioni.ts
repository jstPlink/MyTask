// Migrazioni dei dati già salvati: funzioni pure (stesso input, stesso output) che l'app applica a ogni voce all'avvio
// (web/src/lib/migrazioni.ts). Ognuna restituisce la voce corretta, oppure undefined se non c'è nulla da cambiare.
import { TIPI_INTRATTENIMENTO, type Item, type VoceChecklist } from './types.ts';
import { figli } from './views.ts';
import { avviabile } from './sessione.ts';

const BLOCCO_CHECKLIST = /(?:^|\n\n)Checklist:\n((?:- \[[ xX]\] .*(?:\n|$))+)/;

/**
 * L'app non gestisce più il campo `persone` né le checklist, tranne quella dei progetti: se una voce li ha ancora,
 * passano nelle note ("Persone: …", blocco "Checklist:") e i campi si svuotano, così non si perde nulla.
 */
export function spostaInNote(i: Item): Item | undefined {
  const persone = (i.persone?.length ?? 0) > 0;
  const checklist = i.tipo !== 'progetto' && (i.checklist?.length ?? 0) > 0;
  if (i.eliminato || (!persone && !checklist)) return undefined;
  const pezzi: string[] = [];
  if (persone) pezzi.push(`Persone: ${i.persone!.join(', ')}`);
  if (checklist) pezzi.push(`Checklist:\n${i.checklist!.map((c) => `- [${c.fatto ? 'x' : ' '}] ${c.testo}`).join('\n')}`);
  const note = [i.note?.trim(), pezzi.join('\n\n')].filter(Boolean).join('\n\n');
  return { ...i, note, persone: undefined, checklist: checklist ? undefined : i.checklist };
}

/**
 * La checklist dei progetti è un campo vero: se per errore era finita nelle note (blocco "Checklist:" con righe
 * "- [ ] testo", per effetto di `spostaInNote`), la rimette nel campo e toglie il blocco dalle note.
 */
export function ripristinaChecklistProgetto(i: Item, nuovoId: () => string): Item | undefined {
  if (i.tipo !== 'progetto' || i.eliminato || (i.checklist?.length ?? 0) > 0 || !i.note) return undefined;
  const m = BLOCCO_CHECKLIST.exec(i.note);
  if (!m) return undefined;
  const voci: VoceChecklist[] = m[1].split('\n').filter(Boolean).map((r) => {
    const x = /^- \[([ xX])\] (.*)$/.exec(r)!;
    return { id: nuovoId(), testo: x[2].trim(), fatto: x[1].toLowerCase() === 'x' };
  });
  const note = i.note.replace(BLOCCO_CHECKLIST, '').trim();
  return { ...i, checklist: voci, note: note || undefined };
}

/**
 * Le note in Inbox mai modificate (`aggiornato` uguale a `creato`) e create come «attività» senza che l'utente
 * l'abbia scelto diventano «non assegnate»: il tipo lo sceglie l'utente quando le smista.
 */
export function inboxNonAssegnata(i: Item): Item | undefined {
  if (!i.inbox || i.tipo !== 'azione' || i.aggiornato !== i.creato || i.eliminato) return undefined;
  return { ...i, tipo: 'nota' };
}

/**
 * Le opere dello svago (film, serie, giochi, libri, ricette) non hanno date: quelle rimaste (per esempio dalla vecchia
 * importazione) le facevano risultare scadute senza che si potessero togliere. Si tolgono data, scadenza e promemoria.
 */
export function senzaDataSvago(i: Item): Item | undefined {
  if (!TIPI_INTRATTENIMENTO.includes(i.tipo)) return undefined;
  if (!i.inizio && !i.fine && !i.tipoData && !i.promemoriaGiornaliero && !i.insisti && !i.oraInizio && !i.oraFine && !i.rigida) return undefined;
  return { ...i, inizio: undefined, fine: undefined, rigida: undefined, oraInizio: undefined, oraFine: undefined, tipoData: undefined, promemoriaGiornaliero: undefined, insisti: undefined };
}

/**
 * Le note dello svago (film, serie, giochi, libri, ricette) hanno solo titolo, note e cronologia: interesse, piattaforma,
 * consigliato da, con chi, durata, pagine, genere, mood ed energia rimasti nei dati si svuotano.
 */
export function senzaCampiSvago(i: Item): Item | undefined {
  if (!TIPI_INTRATTENIMENTO.includes(i.tipo)) return undefined;
  const campi = ['interesse', 'piattaforma', 'consigliatoDa', 'conChi', 'durataMin', 'pagine', 'genere', 'mood', 'energia'] as const;
  if (!campi.some((k) => i[k] !== undefined)) return undefined;
  const x: Item = { ...i };
  for (const k of campi) delete x[k];
  return x;
}

/** Tipi che l'app non ha più: i contatti della vecchia importazione e le idee di game design. */
const TIPI_RIMOSSI = ['persona', 'gamedesign'];

/**
 * Le note di un tipo che non esiste più si eliminano (scelta dell'utente) con una cancellazione logica, che arriva anche agli
 * altri dispositivi e al server.
 */
export function eliminaTipiRimossi(i: Item): Item | undefined {
  return TIPI_RIMOSSI.includes(i.tipo) && !i.eliminato ? { ...i, eliminato: true } : undefined;
}

/** Segna sul progetto quando è stato chiuso l'ultimo passo (`avanzatoTs`): da lì si conta l'età dei suoi passi. */
export function avanzamentoProgetti(progetto: Item, tutti: Item[]): Item | undefined {
  if (progetto.tipo !== 'progetto' || progetto.eliminato) return undefined;
  const ultimo = Math.max(0, ...figli(tutti, progetto.id).map((p) => p.completatoTs ?? 0));
  return ultimo > (progetto.avanzatoTs ?? 0) ? { ...progetto, avanzatoTs: ultimo } : undefined;
}

/**
 * Le righe della checklist di un progetto non erano vere note (non si aprivano né avevano priorità): diventano **passi veri**, cioè note di
 * tipo attività che hanno il progetto come padre, nello stesso ordine in cui si vedevano (prima le righe della checklist, poi i passi già
 * presenti). Una riga spuntata diventa un passo fatto. Il progetto resta senza checklist, quindi la conversione non si ripete.
 * Restituisce le voci da salvare (il progetto, i passi nuovi e i passi esistenti con la nuova posizione), oppure undefined se non c'è nulla da fare.
 */
export function checklistInPassi(progetto: Item, tutti: Item[], nuovoId: () => string, oggi: string, now: number): Item[] | undefined {
  const righe = progetto.checklist ?? [];
  if (progetto.tipo !== 'progetto' || progetto.eliminato || righe.length === 0) return undefined;
  const nuovi: Item[] = righe.map((c, k) => ({
    id: nuovoId(), tipo: 'azione', titolo: c.testo, stato: c.fatto ? 'fatto' : 'da_fare', creato: now + k, aggiornato: now + k,
    padreId: progetto.id, ordine: k,
    ...(c.fatto ? { completatoIl: oggi, completatoTs: now } : {}),
  }));
  const esistenti = figli(tutti, progetto.id).map((p, n) => ({ ...p, ordine: righe.length + n, aggiornato: Math.max(p.aggiornato, now) }));
  return [{ ...progetto, checklist: undefined, aggiornato: Math.max(progetto.aggiornato, now) }, ...nuovi, ...esistenti];
}

/**
 * Solo le attività si avviano: una curiosità, un'opera dello svago o un'altra nota rimasta «in corso» o «in pausa» (da prima di
 * questa regola) torna «da fare». Il tempo già lavorato resta.
 */
export function nonAvviabileDaFare(i: Item): Item | undefined {
  if (i.eliminato || avviabile(i) || (i.stato !== 'in_corso' && i.stato !== 'in_pausa')) return undefined;
  return { ...i, stato: 'da_fare', inCorsoTs: undefined };
}

/** Il tipo «anime» non esiste più: gli anime sono serie (hanno più episodi). */
export function animeInSerie(i: Item): Item | undefined {
  return (i.tipo as string) === 'anime' ? { ...i, tipo: 'serie' } : undefined;
}

/** L'archiviazione non esiste più: le note rimaste archiviate si eliminano (scelta dell'utente). */
export function eliminaArchiviate(i: Item): Item | undefined {
  return i.stato === 'parcheggiato' && i.tipo !== 'routine' && !i.eliminato ? { ...i, eliminato: true } : undefined;
}
