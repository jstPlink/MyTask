// Widget «Oggi» della schermata Home di Android. L'app scrive nel plugin nativo `Widget` la lista di oggi, la sessione
// «Inizia» e l'archivio per la ricerca; il widget accoda le azioni fatte dall'utente (note veloci per l'Inbox, voci
// spuntate, avvio/pausa/ripresa/fine della sessione, tocco che chiede la pagina Priorità) e l'app le applica, con l'orario in cui sono state fatte, appena si apre
// o torna in primo piano. Nel browser non fa nulla.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { today } from '../../../shared/dates.ts';
import { isOpen } from '../../../shared/priority.ts';
import { archivioWidget, lavoroWidget, righeWidget } from '../../../shared/widget.ts';
import { completaVoce, nuovaVoce } from './actions.ts';
import { mostraBlocco } from './blocco.ts';
import { finisciSessione, getSessione, iniziaLavoro, mettiInPausa, passaA, riprendi, subscribeSessione } from './sessione.ts';
import { getItem, getItems, saveItem, subscribe } from './store.ts';
import { getAspetto, subscribeAspetto, type Tinta } from './theme.ts';
import { colorePersonale, subscribeColori, temaAttivo } from './coloriPalette.ts';
import { debounce } from './util.ts';
import { attendiDati } from './aggiornati.ts';
import { subscribePagina } from './pagina.ts';
import { getSemeCuriosita, subscribeSemeCuriosita } from './semeCuriosita.ts';

/** Azione accodata dal widget mentre l'app era chiusa. `ts` è il momento in cui è stata fatta. */
type AzioneWidget =
  | { tipo: 'nota'; testo: string; ts: number; apri?: boolean }
  | { tipo: 'fatto'; id: string; ts: number }
  | { tipo: 'avvia'; id: string; ts: number }
  | { tipo: 'pausa' | 'riprendi' | 'fine'; ts: number }
  | { tipo: 'priorita'; ts: number }
  | { tipo: 'blocco'; app: string; ts: number };
const Widget = registerPlugin<{ aggiorna(o: { righe: string; archivio?: string; lavoro?: string; accento?: string; priorita?: string }): Promise<void>; coda(): Promise<{ azioni: AzioneWidget[] }> }>('Widget');

/** Un tocco sul widget chiede la pagina Priorità: il flag serve se l'app non ha ancora montato l'interfaccia, l'evento se è già aperta. */
let richiestaPriorita = false;
export const EVENTO_PRIORITA = 'mytask:priorita';
/** True (una sola volta) se il widget ha chiesto la pagina Priorità e l'interfaccia non l'ha ancora aperta. */
export function consumaRichiestaPriorita(): boolean { const r = richiestaPriorita; richiestaPriorita = false; return r; }

/** «Salva e apri» dal widget: la nota appena salvata da aprire nell'app (stesso schema del flag Priorità). */
let richiestaApri: string | undefined;
export const EVENTO_APRI_NOTA = 'mytask:apri-nota';
/** L'id della nota che il widget ha chiesto di aprire (una sola volta), se l'interfaccia non l'ha ancora aperta. */
export function consumaRichiestaApri(): string | undefined { const r = richiestaApri; richiestaApri = undefined; return r; }

/** Applica, nell'ordine e con il loro orario, le note scritte, le voci spuntate e i comandi della sessione fatti dal widget. */
async function applicaAzioni() {
  let azioni: AzioneWidget[] = [];
  try { azioni = (await Widget.coda()).azioni ?? []; } catch { return; }
  for (const a of azioni) {
    if (a.tipo === 'nota' && a.testo.trim()) {
      const nota = { ...nuovaVoce({ tipo: 'nota', titolo: a.testo.trim(), inbox: true }), creato: a.ts, aggiornato: a.ts };
      saveItem(nota);
      if (a.apri) { richiestaApri = nota.id; window.dispatchEvent(new Event(EVENTO_APRI_NOTA)); }
    } else if (a.tipo === 'fatto') {
      const item = getItem(a.id);
      if (item && isOpen(item)) completaVoce(item, a.ts);
    } else if (a.tipo === 'avvia') {
      if (getSessione().stato === 'ferma') iniziaLavoro(a.id, a.ts); else passaA(a.id, a.ts);
    } else if (a.tipo === 'pausa') {
      mettiInPausa(a.ts);
    } else if (a.tipo === 'riprendi') {
      riprendi(a.ts);
    } else if (a.tipo === 'fine') {
      finisciSessione(a.ts);
    } else if (a.tipo === 'blocco') {
      // toccata un'app bloccata («Senza distrazioni»): vale solo se la richiesta è appena arrivata
      if (Date.now() - a.ts < 30_000) mostraBlocco(a.app);
    } else if (a.tipo === 'priorita') {
      richiestaPriorita = true;
      window.dispatchEvent(new Event(EVENTO_PRIORITA));
    }
  }
}

/** Testo e sfondo di ogni palette (chiaro|scuro): il «+» del widget è pieno nel colore del testo, con la croce nel colore dello sfondo. */
const TESTI: Record<Tinta, string> = { grafite: '#3C3C3F|#F2F2F3', menta: '#36403B|#EDF3EF', panna: '#453F37|#F5EFE6', ghiaccio: '#36404B|#EBF1F8' };
const SFONDI: Record<Tinta, string> = { grafite: '#CBCBCD|#0F0F10', menta: '#C4D4C9|#0D1210', panna: '#D7D0C1|#14110D', ghiaccio: '#BCCDDC|#0D1117' };
/** Quello che va al widget: «testoChiaro|testoScuro|sfondoChiaro|sfondoScuro» della palette scelta nell'app (o del tema creato). */
function coloriPiuWidget(): string {
  const a = getAspetto();
  const t = a.tinta;
  const ta = temaAttivo();
  const coppia = (v: '--ink' | '--bg', base: string) => {
    const d = base.split('|');
    if (ta) return [ta.chiaro[v] ?? d[0], ta.scuro[v] ?? d[1]];
    return [colorePersonale(t, 'chiaro', v) ?? d[0], colorePersonale(t, 'scuro', v) ?? d[1]];
  };
  return [...coppia('--ink', TESTI[t] ?? TESTI.grafite), ...coppia('--bg', SFONDI[t] ?? SFONDI.grafite)].join('|');
}

/** Colori delle priorità per il widget: vuoto = quelli originali (grigio, giallo, rosso), uguali in tutte le palette. */
function prioritaWidget(): string { return ''; }

/** Manda al widget le righe di oggi, la sessione di lavoro e l'archivio (per la ricerca nel widget). */
async function spingiLista() {
  try {
    const items = getItems();
    const lavoro = lavoroWidget(items, getSessione());
    await Widget.aggiorna({ righe: JSON.stringify(righeWidget(items, today(), 20, getSemeCuriosita())), archivio: JSON.stringify(archivioWidget(items)), lavoro: lavoro ? JSON.stringify(lavoro) : '', accento: coloriPiuWidget(), priorita: prioritaWidget() });
  } catch (e) {
    console.warn('Widget: aggiornamento non riuscito', e);
  }
}

/** Avvia lo scambio con il widget (solo app Android): aggiorna dopo ogni modifica (1,5 s), ogni 5 minuti e al ritorno nell'app. */
export function avviaWidget() {
  if (!Capacitor.isNativePlatform()) return;
  const spingi = debounce(() => { void spingiLista(); }, 1500);
  // le spunte fatte dal widget si applicano sui dati aggiornati (o subito, se si è offline)
  const ciclo = async () => { await attendiDati(); await applicaAzioni(); spingi(); };
  subscribe(spingi);
  subscribeSessione(spingi);
  subscribePagina(spingi); // gruppi, ordine e numeri della pagina Priorità
  subscribeSemeCuriosita(spingi); // curiosità nuove a ogni apertura: anche il widget le mostra
  subscribeColori(spingi); // colori personali: il «+» del widget prende i nuovi testo e sfondo
  subscribeAspetto(spingi); // cambio di palette: il «+» del widget e le targhette prendono i nuovi colori
  void CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) void ciclo(); });
  setInterval(spingi, 5 * 60_000);
  void ciclo();
}
