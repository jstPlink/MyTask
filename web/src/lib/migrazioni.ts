// Migrazioni dei dati locali, eseguite dopo ogni sincronizzazione riuscita, mai prima (idempotenti: dopo la prima non fanno nulla).
import type { Item } from '../../../shared/types.ts';
import { animeInSerie, avanzamentoProgetti, checklistInPassi, eliminaArchiviate, eliminaTipiRimossi, nonAvviabileDaFare, ripristinaChecklistProgetto, inboxNonAssegnata, senzaCampiSvago, senzaDataSvago, spostaInNote } from '../../../shared/migrazioni.ts';
import { today } from '../../../shared/dates.ts';
import { getTutte, saveMany } from './store.ts';
import { newId } from './util.ts';
import { datiAggiornati } from './aggiornati.ts';

/** Evita rientri: il salvataggio notifica gli ascoltatori, che richiamerebbero la migrazione. */
let inCorso = false;

/**
 * Sistema i dati già presenti sul dispositivo (anche quelli in arrivo dal server). Le regole sono in shared/migrazioni.ts:
 * persone e checklist (esclusa quella dei progetti) passano nelle note; la checklist di un progetto finita nelle note
 * torna nel suo campo e poi, con le altre righe di checklist di un progetto, diventa un passo vero (`checklistInPassi`); le note dei tipi che non esistono più (persona, routine, game design) vengono eliminate; le note in Inbox mai toccate create come «attività» diventano «non assegnate»; le note archiviate vengono eliminate (l'archiviazione non c'è più); gli anime diventano serie; le opere dello svago e le ricette perdono date e promemoria e poi i campi che non hanno più (interesse, piattaforma, genere…); le note che non sono attività rimaste «in corso» o «in pausa» tornano «da fare».
 * Restituisce quante voci ha cambiato.
 */
export function sistemaPersoneEChecklist(items: Item[] = getTutte()): number {
  if (inCorso || !datiAggiornati()) return 0; // mai su una copia che potrebbe essere vecchia
  const cambiate = new Map<string, Item>();
  for (const i of items) {
    const senzaData = senzaDataSvago(i);
    const x = eliminaTipiRimossi(i) ?? eliminaArchiviate(i) ?? animeInSerie(i) ?? spostaInNote(i) ?? ripristinaChecklistProgetto(i, newId) ?? inboxNonAssegnata(i) ?? senzaCampiSvago(senzaData ?? i) ?? senzaData;
    const ferma = nonAvviabileDaFare(x ?? i);
    if (ferma ?? x) cambiate.set(i.id, (ferma ?? x)!);
  }
  // le righe della checklist di un progetto diventano passi veri (note con il progetto come padre)
  const correnti = items.map((i) => cambiate.get(i.id) ?? i);
  const adesso = Date.now();
  for (const p of correnti) {
    const passi = p.tipo === 'progetto' && (p.checklist?.length ?? 0) > 0 ? checklistInPassi(p, correnti, newId, today(), adesso) : undefined;
    for (const v of passi ?? []) cambiate.set(v.id, v);
  }
  // quando un progetto si è mosso l'ultima volta (anche per passi chiusi dal widget, dall'orologio o da un altro dispositivo)
  const dopo = items.map((i) => cambiate.get(i.id) ?? i);
  for (const p of dopo) {
    const x = avanzamentoProgetti(p, dopo);
    if (x) cambiate.set(p.id, x);
  }
  const aggiornate = [...cambiate.values()];
  if (!aggiornate.length) return 0;
  inCorso = true;
  try { saveMany(aggiornate); } finally { inCorso = false; }
  return aggiornate.length;
}
