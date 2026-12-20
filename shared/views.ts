// Selezioni e ordinamenti che alimentano le schermate (Oggi, Attività, Progetti, Esperienze, collezioni, Inbox, Archivio, ricerca)
// e il widget. Funzioni pure sul solo elenco di voci: stesso input, stesso output. Vale ovunque la regola dei progetti:
// un progetto non compare mai da solo nelle liste di azione, compare il suo prossimo passo.
import { distanzaKm, type Coordinate } from './esperienze.ts';
import { TIPI_INTRATTENIMENTO, type Item } from './types.ts';
import { chiaveTitolo } from './testo.ts';
import { addDays, diffDays } from './dates.ts';
import {
  dueDate, isClosed, isOpen, chiavePriorita, withInheritance,
} from './priority.ts';
import { GIORNI_IN_ARRIVO, inArrivo, tipoDataDi } from './dataNota.ts';
import { fattaOggi, perOrario, routineDueToday } from './routine.ts';
import { quante } from './pagina.ts';

/** Una riga delle liste di azione con il suo punteggio di priorità. */
export interface Entry {
  /** La voce da mostrare (per un progetto, il suo prossimo passo con le eredità applicate). */
  item: Item;
  /** Progetto di cui l'item è il prossimo passo. */
  padre?: Item;
  punteggio: number;
}

/** Le voci non eliminate (la cancellazione è logica: le eliminate restano nei dati per la sincronizzazione). */
export const live = (items: Item[]) => items.filter((i) => !i.eliminato);

/** Nella Inbox: catturata e non ancora smistata, oppure ancora senza tipo. */
export const inInbox = (i: Item) => !!i.inbox || i.tipo === 'nota';

/** I passi di un progetto, nell'ordine scelto dall'utente (`ordine`); senza ordine vengono dopo, per data d'inizio e poi per creazione. */
export function figli(items: Item[], padreId: string): Item[] {
  return live(items)
    .filter((i) => i.padreId === padreId)
    .sort((a, b) => (a.ordine ?? 1e9) - (b.ordine ?? 1e9) || (a.inizio ?? '9999').localeCompare(b.inizio ?? '9999') || a.creato - b.creato);
}

/** Avanzamento di un progetto (es. 3 su 8): passi fatti e voci della checklist spuntate, sul totale. Si calcola, non si inserisce a mano. */
export function avanzamento(padre: Item, items: Item[]): { fatti: number; totale: number } {
  const f = figli(items, padre.id);
  const checklist = padre.checklist ?? [];
  const totale = f.length + checklist.length;
  const fatti = f.filter((c) => c.stato === 'fatto').length + checklist.filter((c) => c.fatto).length;
  return { fatti, totale };
}

/**
 * Se per questa voce il progetto è finito: un progetto con dei passi tutti chiusi (anche se non è mai stato segnato come fatto),
 * oppure un passo il cui progetto è chiuso o eliminato. Serve a non mandare più notifiche di scadenza.
 */
export function progettoFinito(i: Item, items: Item[]): boolean {
  if (i.padreId) {
    const padre = items.find((p) => p.id === i.padreId && p.tipo === 'progetto');
    return !!padre && !isOpen(padre);
  }
  if (i.tipo !== 'progetto') return false;
  const passi = figli(items, i.id);
  const checklist = i.checklist ?? [];
  return passi.length + checklist.length > 0 && passi.every(isClosed) && checklist.every((c) => c.fatto);
}

/** Stima di un progetto: la somma dei tempi stimati dei suoi passi ancora da fare (minuti), 0 se nessun passo ha una stima. Dipende dai passi, non si inserisce a mano. */
export function stimaProgetto(padre: Item, items: Item[]): number {
  return figli(items, padre.id)
    .filter((c) => c.stato !== 'fatto' && c.stato !== 'saltato' && c.stato !== 'parcheggiato')
    .reduce((somma, c) => somma + (c.sforzoMin ?? 0), 0);
}

/** Il primo passo ancora aperto del progetto (non archiviato), cioè quello che compare in Oggi al posto del progetto. */
export function prossimoPasso(padre: Item, items: Item[]): Item | undefined {
  return figli(items, padre.id).find((c) => isOpen(c) && c.stato !== 'parcheggiato');
}

const parcheggiata = (i: Item) => i.stato === 'parcheggiato';

/** Tipi che appartengono alle liste di azione (non collezioni, routine, persone). */
const TIPI_LISTA_AZIONE = new Set(['azione', 'progetto', 'esperienza']);

/**
 * Punteggio di una nota tenendo conto delle dipendenze: in un progetto ogni passo dipende dal precedente, quindi un passo
 * non può avere priorità più bassa di quelli che vengono dopo (se un passo successivo è urgente, anche i passi che lo precedono lo sono).
 * Per le note fuori da un progetto è il punteggio normale.
 */
export function punteggioEffettivo(i: Item, items: Item[], today: string, now: number = Date.now(), cache?: Map<string, Item[]>): number {
  const padre = i.padreId ? items.find((p) => p.id === i.padreId && p.tipo === 'progetto' && !p.eliminato) : undefined;
  if (!padre) return chiavePriorita(i, today, now);
  let passi = cache?.get(padre.id);
  if (!passi) {
    passi = figli(items, padre.id).filter((c) => isOpen(c) && !parcheggiata(c));
    cache?.set(padre.id, passi);
  }
  const k = passi.findIndex((c) => c.id === i.id);
  if (k < 0) return chiavePriorita(withInheritance(i, padre), today, now);
  return Math.max(...passi.slice(k).map((c) => chiavePriorita(withInheritance(c, padre), today, now)));
}

/**
 * Le voci tra cui scegliere cosa fare, ognuna col suo punteggio. Esclude chiuse, archiviate, Inbox e passi di progetto;
 * un progetto con passi aperti entra con il solo prossimo passo (con le eredità del progetto), uno senza passi non entra: i progetti sono solo contenitori.
 * Le note «in arrivo» (data fissa ancora futura, `inArrivo`) non entrano, a meno che si chieda proprio quelle (`soloInArrivo`).
 */
export function candidatiOggi(items: Item[], today: string, now: number, soloInArrivo = false): Entry[] {
  const tutte = live(items);
  const cache = new Map<string, Item[]>();
  const out: Entry[] = [];
  for (const i of tutte) {
    if (!isOpen(i) || parcheggiata(i) || i.inbox) continue;
    if (!TIPI_LISTA_AZIONE.has(i.tipo)) continue;
    if (i.padreId) continue; // i figli compaiono solo come prossimo passo del padre
    if (i.tipo === 'progetto') {
      const next = prossimoPasso(i, tutte);
      // i progetti sono solo contenitori: compare il loro prossimo passo; un progetto senza passi (o con tutti i passi chiusi) non compare
      if (next) {
        const eff = withInheritance(next, i);
        if (inArrivo(eff, today) === soloInArrivo) out.push({ item: eff, padre: i, punteggio: punteggioEffettivo(next, tutte, today, now, cache) });
      }
      continue;
    }
    if (inArrivo(i, today) === soloInArrivo) out.push({ item: i, punteggio: chiavePriorita(i, today, now) });
  }
  return out;
}


/**
 * La classifica di priorità, una sola per tutte le note e i progetti: ogni attività aperta (passi dei progetti compresi, una per una) col
 * suo punteggio, dalla più alla meno prioritaria. A parità di punteggio vince il gruppo (progetto o nota) creato prima e dentro un
 * progetto i passi restano nell'ordine scelto. La posizione che si legge in Priorità, Attività, nel progetto, nella scheda e nel widget
 * è sempre questa, qualunque schermata sia aperta.
 */
export function elencoPriorita(items: Item[], today: string, now: number = Date.now()): Entry[] {
  const tutte = live(items);
  const cache = new Map<string, Item[]>();
  const ordinePasso = new Map<string, number>();
  const progetti = new Map<string, Item>();
  for (const p of tutte.filter((x) => x.tipo === 'progetto')) {
    progetti.set(p.id, p);
    figli(tutte, p.id).forEach((c, n) => ordinePasso.set(c.id, n));
  }
  const gruppo = (e: Entry) => e.padre?.creato ?? e.item.creato;
  return tutte
    .filter((i) => i.tipo === 'azione' && !i.inbox && isOpen(i) && !parcheggiata(i) && !inArrivo(withInheritance(i, i.padreId ? progetti.get(i.padreId) : undefined), today))
    .map((i): Entry => {
      const padre = i.padreId ? progetti.get(i.padreId) : undefined;
      return { item: i, padre, punteggio: punteggioEffettivo(i, tutte, today, now, cache) };
    })
    .sort((a, b) => b.punteggio - a.punteggio || gruppo(a) - gruppo(b) || (ordinePasso.get(a.item.id) ?? 0) - (ordinePasso.get(b.item.id) ?? 0) || a.item.id.localeCompare(b.item.id));
}

/**
 * Posizione di ogni nota nella classifica unica (1 = la prima): per le attività e i passi quella della nota; per un progetto quella del suo
 * passo più avanti. Chi non compare nella classifica (esperienze, curiosità, Inbox, progetti senza passi) non ha una posizione.
 */
export function classificaPriorita(items: Item[], today: string, now: number = Date.now()): Map<string, number> {
  const mappa = new Map<string, number>();
  elencoPriorita(items, today, now).forEach((e, n) => {
    mappa.set(e.item.id, n + 1);
    if (e.padre && !mappa.has(e.padre.id)) mappa.set(e.padre.id, n + 1);
  });
  return mappa;
}

/** Posizione di una nota (anche non ancora salvata o con modifiche in corso) nella classifica unica; `tot` sono le voci in classifica. */
export function posizionePriorita(items: Item[], nota: Item, today: string, now: number = Date.now()): { pos: number; tot: number } {
  const con = items.some((i) => i.id === nota.id) ? items.map((i) => (i.id === nota.id ? nota : i)) : [...items, nota];
  const elenco = elencoPriorita(con, today, now);
  const mappa = classificaPriorita(con, today, now);
  const pos = mappa.get(nota.id);
  if (pos !== undefined) return { pos, tot: elenco.length };
  // voce che non è in classifica (un progetto senza passi): si colloca per punteggio
  const mio = chiavePriorita(nota, today, now);
  return { pos: elenco.filter((e) => e.punteggio > mio).length + 1, tot: elenco.length + 1 };
}

/** Opere di Svago da fare proposte in Priorità: a caso (secondo il `seme`), alternando le sotto-sezioni. */
export function svagoProposto(items: Item[], seme: number, max: number): Item[] {
  const liste = TIPI_INTRATTENIMENTO
    .map((t) => collezione(items, [t]).sort((a, b) => sorte(`${a.id}:${seme}:svago`) - sorte(`${b.id}:${seme}:svago`)))
    .filter((l) => l.length > 0)
    .sort((a, b) => sorte(`${a[0].tipo}:${seme}`) - sorte(`${b[0].tipo}:${seme}`));
  const out: Item[] = [];
  for (let giro = 0; out.length < max && liste.some((l) => l[giro]); giro++) for (const l of liste) if (l[giro] && out.length < max) out.push(l[giro]);
  return out;
}

export interface VistaOggi {
  /** Le routine di oggi (gruppo a parte, senza posizione in classifica). */
  routine: Item[];
  fare: Entry[];
  /** Le curiosità proposte (scelta casuale che cambia a ogni apertura dell'app, `seme`), in un gruppo separato dalle attività. */
  curiosita: Item[];
  prossimi: Entry[];
  /** Attività già avviate (in pausa o in corso) che non rientrano nelle prime 3: la pagina Priorità le mostra a richiesta sotto. */
  avviate: Entry[];
  /** Note con la data fissa nei prossimi giorni (`inArrivo`): fuori dalla classifica, in una sezione a parte sotto le attività. */
  inArrivo: Entry[];
  inbox: number;
}

/** Quante curiosità mostra al massimo la pagina Priorità nel gruppo «Curiosità». */
export const MAX_CURIOSITA_OGGI = 3;

/** Numero «casuale» ma ripetibile ricavato da un testo (FNV-1a con rimescolamento finale). */
function sorte(testo: string): number {
  let h = 0x811c9dc5;
  for (let n = 0; n < testo.length; n++) h = Math.imul(h ^ testo.charCodeAt(n), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Le curiosità da proporre in Priorità: una scelta casuale tra quelle aperte (non parcheggiate) che dipende solo dal `seme` (l'app ne
 * sceglie uno nuovo a ogni apertura) e non dall'ordine dei dati. Quelle già iniziate (in corso o in pausa) restano sempre.
 */
export function curiositaDaSmaltire(items: Item[], seme: number, max: number = MAX_CURIOSITA_OGGI): Item[] {
  const avviata = (i: Item) => (i.stato === 'in_corso' || i.stato === 'in_pausa' ? 0 : 1);
  return curiosita(items)
    .filter((i) => i.stato !== 'parcheggiato')
    .sort((a, b) => avviata(a) - avviata(b) || sorte(`${a.id}:${seme}`) - sorte(`${b.id}:${seme}`) || a.id.localeCompare(b.id))
    .slice(0, max);
}

/** Fra quante esperienze (le prime per data, le più vicine, le più interessanti) si sorteggia quella da proporre in Priorità. */
export const ROSA_ESPERIENZE = 5;

/** Un'esperienza proposta in Priorità; `km` è la distanza dall'utente, se nota. */
export interface EsperienzaProposta { item: Item; km?: number }

/**
 * Le tre esperienze di Priorità, sempre diverse tra loro: una a caso tra le 5 con la data più prossima (da oggi in poi), una a caso tra le
 * 5 più vicine a `posizione` e una a caso tra le 5 più interessanti (a pari interesse decide la sorte). Il caso dipende solo dal `seme`.
 * Se manca una data futura, o la posizione e i luoghi non sono noti (sul computer di solito), il posto lo prende un'altra delle 5 più
 * interessanti: restano sempre tre, finché ce ne sono.
 */
export function esperienzeProposte(items: Item[], today: string, seme: number, posizione?: Coordinate, coordinate: (i: Item) => Coordinate | undefined = () => undefined, max = 3): EsperienzaProposta[] {
  const v = listaEsperienze(items);
  const tutte = [...v.conData, ...v.perZona.flatMap(([, l]) => l)];
  const km = new Map<string, number>();
  if (posizione) for (const i of tutte) { const luogo = coordinate(i); if (luogo) km.set(i.id, distanzaKm(posizione, luogo)); }
  const scelte: Item[] = [];
  const libere = (l: Item[]) => l.filter((i) => !scelte.includes(i));
  const aCaso = (l: Item[], giro: string) => [...l].sort((a, b) => sorte(`${a.id}:${seme}:${giro}`) - sorte(`${b.id}:${seme}:${giro}`) || a.id.localeCompare(b.id))[0];
  const aggiungi = (i: Item | undefined) => { if (i) scelte.push(i); };
  aggiungi(aCaso(v.conData.filter((i) => dueDate(i)! >= today).slice(0, ROSA_ESPERIENZE), 'data'));
  aggiungi(aCaso(libere(tutte.filter((i) => km.has(i.id)).sort((a, b) => km.get(a.id)! - km.get(b.id)!)).slice(0, ROSA_ESPERIENZE), 'vicine'));
  const perInteresse = libere(tutte).sort((a, b) => (b.interesse ?? 3) - (a.interesse ?? 3) || sorte(`${a.id}:${seme}:pari`) - sorte(`${b.id}:${seme}:pari`));
  aggiungi(aCaso(perInteresse.slice(0, ROSA_ESPERIENZE), 'interesse'));
  while (scelte.length < max && libere(perInteresse).length) aggiungi(aCaso(libere(perInteresse).slice(0, ROSA_ESPERIENZE), 'ancora'));
  return scelte.slice(0, max).map((item) => ({ item, km: km.get(item.id) }));
}

/** Quante attività mostra Priorità: le 3 con la posizione migliore, e basta (niente scadute o «in pausa» oltre la terza). */
export const MAX_OGGI = 3;
/** Un'attività in scadenza entro questi giorni (o già scaduta) è sempre tra quelle mostrate in Priorità. */
export const GIORNI_SCADENZA_VICINA = 7;

/**
 * Cosa compare in Priorità: le 3 note con la posizione migliore nella classifica unica (anche con una scadenza futura;
 * un progetto con il suo prossimo passo; le esperienze solo se scadute o in scadenza oggi), mai di più, poi le scadenze dei prossimi 7 giorni
 * e il numero di note in Inbox. Il numero che ogni nota porta è la sua posizione nella classifica unica.
 */
export function vistaOggi(items: Item[], today: string, now: number = Date.now(), seme = 0): VistaOggi {
  const cand = candidatiOggi(items, today, now);
  const due = (e: Entry) => dueDate(e.item);
  const classifica = classificaPriorita(items, today, now);
  const posizione = (e: Entry) => classifica.get(e.item.id) ?? Number.MAX_SAFE_INTEGER;
  const perClassifica = (a: Entry, b: Entry) => b.punteggio - a.punteggio || posizione(a) - posizione(b) || a.item.id.localeCompare(b.item.id);
  const dovuta = (e: Entry) => { const d = due(e); return d !== undefined && diffDays(d, today) <= 0; };

  // 3 attività, le migliori della classifica; quella in scadenza (entro 7 giorni o già passata) più importante c'è sempre:
  // se non è tra le prime 3 prende il posto della terza
  const attivita = cand.filter((e) => e.item.tipo !== 'esperienza' || dovuta(e)).sort(perClassifica);
  // una nota con la data fissa ancora futura («dal giorno») non si può fare oggi: non scavalca le altre anche se è vicina
  const urgente = attivita.find((e) => { const d = due(e); return d !== undefined && diffDays(d, today) <= GIORNI_SCADENZA_VICINA && !(tipoDataDi(e.item) === 'fissa' && d > today); });
  const fare = attivita.slice(0, quante('attivita'));
  if (urgente && fare.length > 0 && !fare.includes(urgente)) fare[fare.length - 1] = urgente;

  const limite = addDays(today, 7);
  const prossimi = live(items)
    .filter((i) => isOpen(i) && !parcheggiata(i) && !i.inbox && i.tipo !== 'routine')
    .filter((i) => { const d = dueDate(i); return d !== undefined && d > today && d <= limite; })
    .map((i) => ({ item: i, punteggio: chiavePriorita(i, today, now) }))
    .sort((a, b) => (dueDate(a.item) ?? '').localeCompare(dueDate(b.item) ?? ''));

  const nelleCinque = new Set(fare.map((e) => e.item.id));
  // tutte, anche i passi che non sono il prossimo del loro progetto (le candidate hanno solo quello)
  const avviate = elencoPriorita(items, today, now)
    .filter((e) => (e.item.stato === 'in_pausa' || e.item.stato === 'in_corso') && !nelleCinque.has(e.item.id))
    .filter((e) => !e.padre || (isOpen(e.padre) && !parcheggiata(e.padre)))
    .map((e): Entry => ({ ...e, item: withInheritance(e.item, e.padre) }));

  return {
    routine: routineDueToday(items, today).sort(perOrario).sort((a, b) => Number(fattaOggi(a, today)) - Number(fattaOggi(b, today))).slice(0, quante('routine')),
    fare,
    avviate,
    curiosita: curiositaDaSmaltire(items, seme, quante('curiosita')),
    prossimi,
    inArrivo: candidatiOggi(items, today, now, true)
      .filter((e) => diffDays(dueDate(e.item)!, today) <= GIORNI_IN_ARRIVO)
      .sort((a, b) => dueDate(a.item)!.localeCompare(dueDate(b.item)!) || a.item.creato - b.item.creato)
      .slice(0, quante('arrivo')),
    inbox: live(items).filter(inInbox).length,
  };
}

/**
 * Tutte le attività aperte (comprese le scadute), nell'ordine della classifica unica di priorità (`elencoPriorita`), e in fondo, per data,
 * quelle con la data fissa ancora futura («in arrivo»), che non hanno posizione.
 */
export function listaAzioni(items: Item[], today: string, now: number = Date.now()): Entry[] {
  // in fondo, senza posizione, le attività con la data fissa («dal giorno») ancora nel futuro: non sono in classifica ma si vedono lo stesso
  const tutte = live(items);
  const progetti = new Map(tutte.filter((x) => x.tipo === 'progetto').map((p) => [p.id, p]));
  const future = tutte
    .filter((i) => i.tipo === 'azione' && !i.inbox && isOpen(i) && !parcheggiata(i))
    .map((i): Entry => { const padre = i.padreId ? progetti.get(i.padreId) : undefined; return { item: i, padre, punteggio: 0 }; })
    .filter((e) => (!e.padre || (isOpen(e.padre) && !parcheggiata(e.padre))) && inArrivo(withInheritance(e.item, e.padre), today))
    .sort((a, b) => (dueDate(withInheritance(a.item, a.padre)) ?? '').localeCompare(dueDate(withInheritance(b.item, b.padre)) ?? '') || a.item.creato - b.item.creato);
  return [...elencoPriorita(items, today, now), ...future];
}

/** Raggruppa le voci per progetto: il gruppo sta dove sta la sua voce più prioritaria; le attività senza progetto restano singole. */
export function raggruppaPerProgetto<T extends { padre?: Item }>(voci: T[], items: Item[]): { progetto?: Item; fatti: number; totale: number; voci: T[] }[] {
  const out: { progetto?: Item; fatti: number; totale: number; voci: T[] }[] = [];
  const perId = new Map<string, (typeof out)[number]>();
  for (const v of voci) {
    if (!v.padre) { out.push({ fatti: 0, totale: 0, voci: [v] }); continue; }
    let g = perId.get(v.padre.id);
    if (!g) { g = { progetto: v.padre, ...avanzamento(v.padre, items), voci: [] }; perId.set(v.padre.id, g); out.push(g); }
    g.voci.push(v);
  }
  return out;
}

/** Un progetto con avanzamento e prossimo passo. */
export interface VoceProgetto { progetto: Item; fatti: number; totale: number; prossimo?: Item }

/** Progetti aperti, dal più prioritario. */
export function listaProgetti(items: Item[], today: string, now: number = Date.now()): VoceProgetto[] {
  const tutte = live(items);
  return tutte
    .filter((i) => i.tipo === 'progetto' && isOpen(i) && !parcheggiata(i))
    .map((p) => ({ progetto: p, ...avanzamento(p, tutte), prossimo: prossimoPasso(p, tutte) }))
    .sort((a, b) => chiavePriorita(b.progetto, today, now) - chiavePriorita(a.progetto, today, now));
}

/** Esperienze aperte: con una data (in ordine di data) e senza data (raggruppate per luogo, `zona`, con «Altro» in fondo). */
export interface VistaEsperienze { conData: Item[]; perZona: [string, Item[]][] }

/** Esperienze aperte divise in «con data» e «senza data»; le senza data sono una lista di desideri ordinata per interesse. */
export function listaEsperienze(items: Item[]): VistaEsperienze {
  const e = live(items).filter((i) => i.tipo === 'esperienza' && isOpen(i) && !i.inbox && !parcheggiata(i));
  const conData = e.filter((i) => dueDate(i)).sort((a, b) => (dueDate(a) ?? '').localeCompare(dueDate(b) ?? ''));
  const senza = e.filter((i) => !dueDate(i)).sort((a, b) => (b.interesse ?? 3) - (a.interesse ?? 3) || a.titolo.localeCompare(b.titolo));
  const mappa = new Map<string, Item[]>();
  for (const i of senza) {
    const z = i.zona ?? 'Altro';
    mappa.set(z, [...(mappa.get(z) ?? []), i]);
  }
  const perZona = [...mappa.entries()].sort((a, b) => (a[0] === 'Altro' ? 1 : b[0] === 'Altro' ? -1 : b[1].length - a[1].length));
  return { conData, perZona };
}

/** Voci di collezione (film, serie, libri…) di questi tipi ancora da fare, in corso o in pausa, per interesse. */
export function collezione(items: Item[], tipi: Item['tipo'][]): Item[] {
  return live(items)
    .filter((i) => tipi.includes(i.tipo) && (i.stato === 'da_fare' || i.stato === 'in_corso' || i.stato === 'in_pausa') && !i.inbox)
    .sort((a, b) => (b.interesse ?? 3) - (a.interesse ?? 3) || a.titolo.localeCompare(b.titolo, 'it'));
}

/**
 * Cambia quando una voce è stata completata: `giorno` (AAAA-MM-GG) imposta quel giorno senza ora, `'passato'` la segna completata
 * in un momento passato che non si ricorda (né giorno né ora).
 */
export function cambiaCompletamento(i: Item, giorno: string | 'passato'): Item {
  return giorno === 'passato'
    ? { ...i, completatoIl: undefined, completatoTs: undefined, completatoInPassato: true }
    : { ...i, completatoIl: giorno, completatoTs: undefined, completatoInPassato: undefined };
}

/**
 * Le voci di questi tipi già completate (fatte o saltate): il gruppo «Già visti» di Svago. In testa quelle «da smistare» (segnate
 * viste in «Scopri», la più recente prima); poi l'ordine scelto dall'utente trascinando le righe (`ordine`, 0 = la preferita);
 * quelle mai spostate vengono dopo, le più recenti prima.
 */
export function completatiCollezione(items: Item[], tipi: Item['tipo'][]): Item[] {
  const quando = (i: Item) => i.completatoTs ?? ((i.completatoIl && Date.parse(i.completatoIl)) || 0);
  return live(items)
    .filter((i) => tipi.includes(i.tipo) && (i.stato === 'fatto' || i.stato === 'saltato') && !i.inbox)
    .sort((a, b) => Number(!!b.daSmistare) - Number(!!a.daSmistare) || (a.daSmistare && b.daSmistare ? b.creato - a.creato : 0) || (a.ordine ?? 1e9) - (b.ordine ?? 1e9) || quando(b) - quando(a) || a.titolo.localeCompare(b.titolo, 'it'));
}

/**
 * Le opere già viste con cui ci si può confrontare in «Meglio o peggio»: solo quelle che hanno già un posto (`ordine`) e non sono
 * da smistare. Se nessuna è mai stata messa in ordine valgono tutte quelle non da smistare.
 */
export function confrontabili(items: Item[], tipo: Item['tipo']): Item[] {
  const lista = completatiCollezione(items, [tipo]).filter((i) => !i.daSmistare);
  const sistemate = lista.filter((i) => i.ordine !== undefined);
  return sistemate.length ? sistemate : lista;
}

/**
 * Gli id che ricevono una posizione quando si riordina a mano (`ids`, nel nuovo ordine): non le opere da smistare e non quelle
 * ancora da sistemare rimaste in coda, dopo l'ultima che un posto ce l'ha già.
 */
export function daNumerare(items: Item[], ids: string[]): string[] {
  const per = new Map(items.map((i) => [i.id, i]));
  const lista = ids.filter((id) => !per.get(id)?.daSmistare);
  const ultima = lista.findLastIndex((id) => per.get(id)?.ordine !== undefined);
  return ultima < 0 ? lista : lista.slice(0, ultima + 1);
}

/** Posizione di un'opera già vista tra le completate del suo tipo (1 = la preferita) e quante sono; undefined se non è completata o è ancora da smistare (quelle non contano nella classifica). */
export function posizioneCompletato(items: Item[], voce: Item): { pos: number; tot: number } | undefined {
  if (voce.daSmistare) return undefined;
  const lista = completatiCollezione(items, [voce.tipo]).filter((i) => !i.daSmistare);
  const k = lista.findIndex((i) => i.id === voce.id);
  return k < 0 ? undefined : { pos: k + 1, tot: lista.length };
}

/** Note completate (fatte o saltate) dei tipi dati, fuori dall'Inbox, dalla più recente; quelle completate «in passato» per ultime. */
export function completate(items: Item[], tipi: Item['tipo'][]): Item[] {
  const quando = (i: Item) => (i.completatoInPassato ? 0 : i.completatoTs ?? ((i.completatoIl && Date.parse(i.completatoIl)) || i.aggiornato));
  return live(items)
    .filter((i) => tipi.includes(i.tipo) && isClosed(i) && !i.inbox)
    .sort((a, b) => quando(b) - quando(a) || a.titolo.localeCompare(b.titolo, 'it'));
}

/** Curiosità non ancora chiuse, le più recenti prima. */
export function curiosita(items: Item[]): Item[] {
  return live(items)
    .filter((i) => i.tipo === 'curiosita' && i.stato !== 'fatto' && i.stato !== 'saltato' && !i.inbox)
    .sort((a, b) => b.aggiornato - a.aggiornato);
}

/** Note in Inbox (da smistare o senza tipo), le più recenti prima. */
export function inbox(items: Item[]): Item[] {
  return live(items).filter(inInbox).sort((a, b) => b.creato - a.creato);
}

/** Data usata per ordinare l'archivio; le voci completate «in passato» (senza data) vengono per ultime. */
export function dataChiusura(i: Item): string {
  if (i.completatoInPassato) return '0000-01-01';
  return i.completatoIl ?? i.fine ?? i.inizio ?? new Date(i.aggiornato).toISOString().slice(0, 10);
}

/** Voci chiuse (fatte o saltate), esclusi i passi di progetto (si leggono dentro il progetto), per data di chiusura. */
export function archivio(items: Item[]): Item[] {
  return live(items)
    .filter((i) => isClosed(i) && i.tipo !== 'routine' && !i.padreId)
    .sort((a, b) => dataChiusura(b).localeCompare(dataChiusura(a)));
}

/** Luoghi già inseriti nelle esperienze, dal più usato al meno usato (a parità in ordine alfabetico), per sceglierli senza riscriverli. */
export function luoghiUsati(items: Item[]): string[] {
  const conta = new Map<string, number>();
  for (const i of live(items)) {
    const z = i.zona?.trim();
    if (z) conta.set(z, (conta.get(z) ?? 0) + 1);
  }
  return [...conta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it')).map(([z]) => z);
}

/** Ricerca per parole nel titolo, nelle note e nei campi di testo. Tutte le parole devono comparire. */
export function cercaVoci(items: Item[], q: string, max = 60): Item[] {
  const parole = chiaveTitolo(q).split(' ').filter(Boolean);
  if (parole.length === 0) return [];
  const chiave = (i: Item) => chiaveTitolo([i.titolo, i.note, i.consigliatoDa, i.conChi, i.area, i.zona, i.piattaforma, i.genere, ...(i.persone ?? []), ...(i.checklist ?? []).map((c) => c.testo)].filter(Boolean).join(' '));
  const primo = chiaveTitolo(parole[0]);
  return live(items)
    .map((i) => ({ i, k: chiave(i) }))
    .filter(({ k }) => parole.every((p) => k.includes(p)))
    .sort((a, b) => {
      const aperta = Number(isClosed(a.i)) - Number(isClosed(b.i));
      const inizio = Number(!chiaveTitolo(a.i.titolo).startsWith(primo)) - Number(!chiaveTitolo(b.i.titolo).startsWith(primo));
      return aperta || inizio || b.i.aggiornato - a.i.aggiornato;
    })
    .slice(0, max)
    .map(({ i }) => i);
}

/** Articoli, preposizioni e congiunzioni: non dicono di cosa parla una nota. La stessa lista è in `NotaRapidaActivity.java`. */
const PAROLE_VUOTE = new Set(('il lo la le gli un uno una di del dello della dei degli delle dell da dal dallo dalla dai dagli dalle dall ' +
  'in nel nello nella nei negli nelle nell su sul sullo sulla sui sugli sulle sull al allo alla ai agli alle all con col per tra fra ed od che').split(' '));

/** Le parole di un testo, staccate anche all'apostrofo («dell'amore» sono due). */
const paroleDi = (testo: string) => chiaveTitolo(testo).split(/[ ']+/).filter(Boolean);

/**
 * Note con le parole scritte nel titolo, anche in forme diverse (stessa radice): serve a non inserire due volte la stessa nota.
 * La radice si cerca solo all'inizio delle parole del titolo; articoli e preposizioni non contano, a meno che non ci sia altro.
 * Prima quelle con più parole in comune, poi le aperte, poi le più recenti.
 */
export function cercaSimili(items: Item[], q: string, max = 30): Item[] {
  const scritte = paroleDi(q).filter((p) => p.length >= 2);
  const piene = scritte.filter((p) => !PAROLE_VUOTE.has(p));
  const parole = piene.length ? piene : scritte;
  if (parole.length === 0) return [];
  const radici = parole.map((p) => (p.length > 5 ? p.slice(0, p.length - 2) : p));
  const minimo = parole.length <= 2 ? 1 : Math.ceil(parole.length / 2);
  // solo il titolo: note, genere, piattaforma e descrizioni prese da internet facevano comparire note senza le parole scritte
  return live(items)
    .map((i) => { const titolo = paroleDi(i.titolo); return { i, punti: radici.filter((r) => titolo.some((p) => p.startsWith(r))).length }; })
    .filter((x) => x.punti >= minimo)
    .sort((a, b) => b.punti - a.punti || Number(isClosed(a.i)) - Number(isClosed(b.i)) || b.i.aggiornato - a.i.aggiornato)
    .slice(0, max)
    .map((x) => x.i);
}
