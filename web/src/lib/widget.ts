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
import { finisciSessione, getSessione, iniziaLavoro, mettiInPausa, passaA, riprendi, subscribeSessione } from './sessione.ts';
import { getItem, getItems, saveItem, subscribe } from './store.ts';
import { getAspetto, subscribeAspetto, type Tinta } from './theme.ts';
import { colorePersonale, subscribeColori, temaAttivo } from './coloriPalette.ts';
import { debounce } from './util.ts';
import { getSemeCuriosita, subscribeSemeCuriosita } from './semeCuriosita.ts';

/** Azione accodata dal widget mentre l'app era chiusa. `ts` è il momento in cui è stata fatta. */
type AzioneWidget =
  | { tipo: 'nota'; testo: string; ts: number; apri?: boolean }
  | { tipo: 'fatto'; id: string; ts: number }
  | { tipo: 'avvia'; id: string; ts: number }
  | { tipo: 'pausa' | 'riprendi' | 'fine'; ts: number }
  | { tipo: 'priorita'; ts: number };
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
    } else if (a.tipo === 'priorita') {
      richiestaPriorita = true;
      window.dispatchEvent(new Event(EVENTO_PRIORITA));
    }
  }
}

/** Colore primario della palette scelta nell'app, chiaro e scuro («#chiaro|#scuro»): il «+» del widget lo usa per il segno e il contorno. */
const ACCENTI: Record<Tinta, string> = { grafite: '#4B5058|#C3C7CF', menta: '#2E7D63|#6FCF9B', panna: '#B0693A|#E6B084', ghiaccio: '#2F6DB0|#8DBDF0' };
function accentoWidget(): string {
  const t = getAspetto().tinta;
  const [c, s] = (ACCENTI[t] ?? ACCENTI.grafite).split('|');
  const ta = temaAttivo();
  if (ta) return `${ta.chiaro['--accent'] ?? c}|${ta.scuro['--accent'] ?? s}`;
  return `${colorePersonale(t, 'chiaro', '--accent') ?? c}|${colorePersonale(t, 'scuro', '--accent') ?? s}`;
}

/**
 * Colori delle priorità (basso, medio, alto) per il widget, chiari e scuri («#b,#m,#a|#b,#m,#a»): nello stile Morbido quelli della
 * palette (come `--p1..3` in styles.css), negli altri stili quelli di base.
 */
const PRIORITA: Record<Tinta, string> = {
  grafite: '#A3A6AC,#5E636B,#1F2227|#6E7178,#B4B8C0,#F7F8FA',
  menta: '#9DB5A8,#4FA37F,#1E6B50|#6C8277,#6FCF9B,#B4F2D0',
  panna: '#B3A897,#A06A3C,#6B3A22|#7E7568,#D9A273,#F5D2B0',
  ghiaccio: '#9FB3C8,#4C86C6,#1C4E89|#6B7C8F,#8DBDF0,#D6E8FF',
};
function prioritaWidget(): string {
  const a = getAspetto();
  return a.stile === 'morbido' ? (PRIORITA[a.tinta] ?? '') : '';
}

/** Manda al widget le righe di oggi, la sessione di lavoro e l'archivio (per la ricerca nel widget). */
async function spingiLista() {
  try {
    const items = getItems();
    const lavoro = lavoroWidget(items, getSessione());
    await Widget.aggiorna({ righe: JSON.stringify(righeWidget(items, today(), 20, getSemeCuriosita())), archivio: JSON.stringify(archivioWidget(items)), lavoro: lavoro ? JSON.stringify(lavoro) : '', accento: accentoWidget(), priorita: prioritaWidget() });
  } catch (e) {
    console.warn('Widget: aggiornamento non riuscito', e);
  }
}

/** Avvia lo scambio con il widget (solo app Android): aggiorna dopo ogni modifica (1,5 s), ogni 5 minuti e al ritorno nell'app. */
export function avviaWidget() {
  if (!Capacitor.isNativePlatform()) return;
  const spingi = debounce(() => { void spingiLista(); }, 1500);
  const ciclo = async () => { await applicaAzioni(); spingi(); };
  subscribe(spingi);
  subscribeSessione(spingi);
  subscribeSemeCuriosita(spingi); // curiosità nuove a ogni apertura: anche il widget le mostra
  subscribeColori(spingi); // colori personali: il «+» del widget prende il nuovo primario
  subscribeAspetto(spingi); // cambio di palette: il «+» del widget e le targhette prendono i nuovi colori
  void CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) void ciclo(); });
  setInterval(spingi, 5 * 60_000);
  void ciclo();
}
