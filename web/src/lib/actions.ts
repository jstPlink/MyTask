// Azioni sulle voci (creare, completare, cambiare stato, ordinare i passi): unico punto in cui la logica di dominio
// condivisa (shared/) incontra l'archivio locale, i toast e i fogli di conferma. Le schermate chiamano queste funzioni.
import type { Item, Stato, Tipo } from '../../../shared/types.ts';
import { toISO, formatShort, today } from '../../../shared/dates.ts';
import { completa, riapri } from '../../../shared/recurrence.ts';
import { isOpen } from '../../../shared/priority.ts';
import { avanzamento, daNumerare, figli } from '../../../shared/views.ts';
import { getItem, getItems, saveItem } from './store.ts';
import { toggleOggi } from '../../../shared/routine.ts';
import { barraNota, margineAtteso, ultimeNote } from '../../../shared/stima.ts';
import { margineNascosto } from './margineNascosto.ts';
import { dopoCompletamento, fermaSessioneSe, lasciaInCorsoSolo, passaA, tempoDi } from './sessione.ts';
import { avviabile, minutiMisurati } from '../../../shared/sessione.ts';
import { mostraCompletamento } from './completamento.ts';
import { giornata } from '../../../shared/giornata.ts';
import { mostraToast } from './toast.ts';
import { newId, nomeTempo } from './util.ts';
import { chiediRecensione } from './recensione.ts';
import { mostraAvanzamento, type PassoProgetto } from './avanzamento.ts';

/** Crea una voce nuova in memoria (da passare a `saveItem`): id casuale, da fare, date di creazione e modifica adesso. */
export function nuovaVoce(p: Partial<Item> & { tipo: Tipo; titolo: string }): Item {
  const now = Date.now();
  return { id: newId(), stato: 'da_fare', creato: now, aggiornato: now, ...p };
}

/** Tipi per cui, prima di segnarli fatti, si chiede un commento (foglio «Com'è andata?»). */
export const TIPI_CON_VOTO = new Set<Tipo>(['film', 'serie', 'gioco', 'libro', 'ricetta']);
const SENZA_STIMA = new Set<Tipo>(['azione', 'curiosita', 'esperienza']);

/** Il progetto com'è adesso: passi (checklist e voci figlie) e avanzamento; il passo `idTarget` risulta ancora da fare. */
function fotografaProgetto(progetto: Item, idTarget: string) {
  const passi: PassoProgetto[] = [
    ...(progetto.checklist ?? []).map((c) => ({ id: c.id, testo: c.testo, fatto: c.fatto })),
    ...figli(getItems(), progetto.id).filter((c) => c.stato !== 'parcheggiato').map((c) => ({ id: c.id, testo: c.titolo, fatto: c.stato === 'fatto' && c.id !== idTarget, target: c.id === idTarget || undefined })),
  ];
  return { padre: progetto, passi, prima: avanzamento(progetto, getItems()) };
}

/**
 * Spunta una voce. Offre «Annulla» e, se era l'ultimo passo di un progetto, di chiudere il progetto.
 * Registra il tempo impiegato: quello del cronometro «Inizia» (`lavoratoMs`); senza cronometro non si registra nessuna
 * durata. Se il cronometro correva su
 * questo task, passa al successivo della lista di Oggi. `ora` (di base adesso) è il momento del completamento: il widget
 * lo passa quando l'azione è stata fatta mentre l'app era chiusa.
 */
export function completaVoce(item: Item, ora = Date.now(), opzioni: { sempreFoglio?: boolean } = {}) {
  // film, serie, libri, giochi…: prima si chiede un commento, poi si segna come fatto
  if (TIPI_CON_VOTO.has(item.tipo) && !item.ricorrenza) { chiediRecensione(item); return; }
  const oggi = today();
  const prima = item;
  const padre = item.padreId ? getItem(item.padreId) : undefined;
  // passo di un progetto: si fotografa il progetto prima del segno di fatto, per l'animazione dell'avanzamento
  const progetto = padre?.tipo === 'progetto' && !item.ricorrenza ? padre : undefined;
  const fotoPrima = progetto ? fotografaProgetto(progetto, item.id) : undefined;
  // il tempo impiegato non si chiede: arriva dal cronometro «Inizia»
  const lavoratoMs = tempoDi(item, ora);
  const misurabile = item.tipo === 'azione' && !item.ricorrenza; // le curiosità non hanno stima: niente confronto col tempo reale
  const durata = misurabile ? minutiMisurati(lavoratoMs) : undefined;
  const dopo = { ...completa(item, oggi, ora), ...(lavoratoMs > 0 ? { lavoratoMs: Math.round(lavoratoMs) } : {}), ...(durata ? { durataRealeMin: durata } : {}) };
  dopoCompletamento(item.id, ora); // il cronometro si ferma: la prossima nota la sceglie l'utente
  const margineDa = margineAtteso(getItems());
  const pcMin = (b: ReturnType<typeof barraNota>) => ({ p: Math.round(b.scostamento * 100), min: b.differenzaMin, livello: b.livello });
  const note = ultimeNote(getItems(), 7).map(pcMin);
  const oggiPc = durata && item.sforzoMin ? pcMin(barraNota(item.sforzoMin, durata)) : undefined;
  saveItem(dopo);
  // con il tempo misurato e una stima si apre il foglio con il confronto e il margine d'errore aggiornato
  // con il tempo misurato e una stima si apre il foglio con il confronto; da «in corso» a tutto schermo (`sempreFoglio`) si apre sempre
  // per le attività, anche senza stima o con un tempo troppo breve (allora il margine non cambia e il foglio lo spiega)
  // senza stima non c'è niente da confrontare: si mostra la giornata (completate oggi, settimana, media)
  const senzaStima = !item.sforzoMin && SENZA_STIMA.has(item.tipo) && toISO(new Date(ora)) === oggi;
  const confronto = senzaStima
    ? () => mostraCompletamento({ titolo: item.titolo, giornata: giornata(getItems(), oggi), tornaAPriorita: !!opzioni.sempreFoglio })
    : (durata && item.sforzoMin && !margineNascosto()) || (opzioni.sempreFoglio && misurabile)
      ? () => mostraCompletamento({ titolo: item.titolo, stimaMin: item.sforzoMin, realeMin: durata, margineDa: Math.round(margineDa * 100), margineA: Math.round(margineAtteso(getItems()) * 100), note, oggi: oggiPc })
      : undefined;

  if (progetto && fotoPrima) mostraAvanzamento({ ...fotoPrima, dopo: avanzamento(progetto, getItems()), alTermine: confronto });
  else confronto?.();

  if (padre && isOpen(padre) && !figli(getItems(), padre.id).some(isOpen)) {
    mostraToast(`Ultimo passo di «${padre.titolo}»`, {
      label: 'Chiudi progetto',
      fn: () => saveItem(completa(padre, oggi, Date.now())),
    }, 8000);
    return;
  }
  if (item.ricorrenza) {
    mostraToast(`Fatto · prossima ${formatShort(dopo.fine ?? dopo.inizio ?? oggi)}`, { label: 'Annulla', fn: () => saveItem(prima) });
  } else {
    mostraToast(confronto ? 'Fatto' : durata ? `Fatto in ${nomeTempo(durata)}${item.sforzoMin ? ` (stimati ${nomeTempo(item.sforzoMin)})` : ''}` : 'Fatto', { label: 'Annulla', fn: () => saveItem(prima) });
  }
}

/**
 * Cambio di stato scelto dalla nota aperta: mettendola in corso o segnandola fatta la nota si chiude prima, così si vedono la
 * schermata «in corso» e il foglio di fine lavoro. Restano aperte le opere con il voto e i cambi a «da fare» o «in pausa».
 */
export function cambiaStatoDaNota(item: Item, nuovo: Stato, chiudiNotaPoi: (azione: () => void) => void) {
  const chiude = nuovo === 'in_corso' ? avviabile(item) : nuovo === 'fatto' && statoVisto(item.stato) !== 'fatto' && (!TIPI_CON_VOTO.has(item.tipo) || !!item.ricorrenza);
  if (chiude) chiudiNotaPoi(() => cambiaStato(item, nuovo));
  else cambiaStato(item, nuovo);
}

/**
 * Imposta l'ordine dei passi aperti di un progetto (`idsNuovi`, dal primo all'ultimo). L'ordine è anche la priorità:
 * il primo passo aperto è il prossimo da fare. I passi parcheggiati restano al loro posto; tutti ricevono una posizione.
 */
export function ordinaPassi(padreId: string, idsNuovi: string[]) {
  const lista = figli(getItems(), padreId);
  const visibili = new Set(lista.filter((c) => c.stato !== 'parcheggiato').map((c) => c.id));
  const per = new Map(lista.map((c) => [c.id, c]));
  const coda = idsNuovi.filter((i) => visibili.has(i));
  const nuovo = lista.map((c) => (visibili.has(c.id) ? per.get(coda.shift() ?? c.id)! : c));
  nuovo.forEach((c, n) => { if (c.ordine !== n) saveItem({ ...c, ordine: n }); });
}

/** Imposta l'ordine delle opere già viste di un tipo (`ids`, dalla preferita in giù): ognuna riceve la sua posizione in `ordine`. */
export function ordinaCompletati(ids: string[]) {
  daNumerare(getItems(), ids).forEach((id, n) => { const c = getItem(id); if (c && c.ordine !== n) saveItem({ ...c, ordine: n }); });
}

/** Segna (o toglie) la routine per oggi. */
export function segnaRoutine(item: Item) {
  saveItem(toggleOggi(item, today(), Date.now()));
}

/** Segna o toglie la routine per un giorno qualsiasi (griglia settimanale). */
export function segnaRoutineGiorno(item: Item, giorno: string) {
  saveItem(toggleOggi(item, giorno, Date.now()));
}

/** Gli stati che l'utente può scegliere (menu «Stato»): da fare, in corso, in pausa, fatta. */
export const STATI_NOTA: { id: Stato; nome: string; descr: string }[] = [
  { id: 'da_fare', nome: 'Da fare', descr: 'Non ancora iniziata' },
  { id: 'in_corso', nome: 'In corso', descr: 'Ci sto lavorando' },
  { id: 'in_pausa', nome: 'In pausa', descr: 'Già iniziata, messa da parte' },
  { id: 'fatto', nome: 'Fatta', descr: 'Completata' },
];

/** Lo stato che l'utente vede: «saltato» conta come fatta. */
export const statoVisto = (s: Stato): Stato => (s === 'saltato' ? 'fatto' : s);

/**
 * Porta una nota in uno stato. «Fatta» passa da `completaVoce` (voto, durata, ricorrenze, progetti).
 */
export function cambiaStato(item: Item, nuovo: Stato) {
  if (statoVisto(item.stato) === nuovo) return;
  if ((nuovo === 'in_corso' || nuovo === 'in_pausa') && !avviabile(item)) return; // solo le attività si avviano
  if (nuovo === 'fatto') { completaVoce(item); return; }
  const base = statoVisto(item.stato) === 'fatto' ? riapri(item, Date.now()) : item;
  const ora = Date.now();
  saveItem({
    ...base,
    stato: nuovo,
    inCorsoTs: nuovo === 'in_corso' ? ora : nuovo === 'da_fare' ? undefined : base.inCorsoTs,
    aggiornato: ora,
  });
  // una sola nota «in corso»: la precedente passa «in pausa» e il cronometro parte (o passa) sulla nuova; se si toglie quella del cronometro, si ferma
  if (nuovo === 'in_corso') { lasciaInCorsoSolo(item.id, ora); passaA(item.id, ora); }
  else if (statoVisto(item.stato) === 'in_corso') fermaSessioneSe(item.id, ora);
}
