import { useEffect, useState, useSyncExternalStore } from 'react';
import { attesaSecondi, LIBERO_DOPO_LAVORO_MIN, LIBERO_DOPO_RIMANDO_MIN, vociBlocco } from '../../../shared/blocco.ts';
import { addDays, diffDays, formatShort } from '../../../shared/dates.ts';
import type { Item } from '../../../shared/types.ts';
import { bloccaOra } from '../../../shared/routine.ts';
import { cambiaStato, segnaRoutine } from '../lib/actions.ts';
import { chiudiBlocco, getRichiestaBlocco, permettiApp, statoBlocco, subscribeBlocco, type StatoBlocco } from '../lib/blocco.ts';
import { useAdesso, useItems, useOggi, useSessione } from '../lib/hooks.ts';
import { passaA } from '../lib/sessione.ts';
import { getItem, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { GlifoTipo } from './Icone.tsx';
import { useLayer, useNav } from './nav.tsx';

/** Quanti rimandi oggi (per allungare l'attesa): si tiene su questo dispositivo. */
const CHIAVE = 'mytask-rimandi';
const rimandi = (oggi: string): number => { const [g, n] = (localStorage.getItem(CHIAVE) ?? '').split(' '); return g === oggi ? Number(n) || 0 : 0; };

/**
 * La schermata che compare aprendo un'app bloccata: la nota in ritardo, «Faccio N minuti», le tre uscite utili (sposta la
 * data, spezza in passi, lascia perdere) e, in piccolo, «Non adesso», che chiede il motivo e fa aspettare.
 */
export function Blocco() {
  const richiesta = useSyncExternalStore(subscribeBlocco, getRichiestaBlocco);
  useLayer('blocco', !!richiesta, chiudiBlocco);
  return richiesta ? <Schermata app={richiesta.app} /> : null;
}

function Schermata({ app }: { app?: string }) {
  const nav = useNav();
  const items = useItems();
  const sessione = useSessione();
  const oggi = useOggi();
  const [stato, setStato] = useState<StatoBlocco>();
  const [rimando, setRimando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [fine, setFine] = useState(0);
  const adesso = useAdesso(true);
  useEffect(() => { void statoBlocco().then(setStato); }, []);

  const voce = vociBlocco(items, sessione).find((v) => v.dal <= oggi);
  // una routine nel suo intervallo viene prima delle attività
  const routine = items.find((i) => bloccaOra(i, new Date(adesso)));
  const nota = routine ?? (voce ? items.find((i) => i.id === voce.id) : undefined);
  useEffect(() => { if (!nota) chiudiBlocco(); }, [nota]);
  if (!nota) return null;

  const minuti = stato?.minuti ?? 10;
  const lavorato = voce ? voce.fatto + (voce.ref ? Math.max(0, adesso - voce.ref) : 0) : 0;
  const fatti = voce ? Math.max(0, lavorato - (stato?.basi[nota.id] ?? lavorato)) : 0;
  const mancano = Math.max(1, Math.ceil((minuti * 60_000 - fatti) / 60_000));
  const ritardo = voce ? diffDays(oggi, voce.scadenza) : 0;
  const quando = routine ? `fino alle ${routine.orarioFine}` : !voce ? '' : ritardo > 0 ? (ritardo === 1 ? 'scaduta ieri' : `scaduta da ${ritardo} giorni`) : ritardo === 0 ? 'scade oggi' : voce.scadenza === addDays(oggi, 1) ? 'scade domani' : `scade il ${formatShort(voce.scadenza)}`;
  const attesa = attesaSecondi(rimandi(oggi));
  const resta = Math.max(0, Math.ceil((fine - adesso) / 1000));

  // la nota va «in corso» e il cronometro parte o riprende: si passa alla schermata «In corso»
  const lavora = () => {
    chiudiBlocco();
    nav.chiudiNotaPoi(() => { cambiaStato(getItem(nota.id) ?? nota, 'in_corso'); passaA(nota.id); });
  };
  const apri = (id: string) => { chiudiBlocco(); nav.push({ k: 'item', id }); };
  const spezza = () => { saveItem({ ...nota, tipo: 'progetto', padreId: undefined, costringimi: undefined, importanza: nota.importanza ?? 3, aggiornato: Date.now() }); apri(nota.id); };
  const lascia = () => {
    const prima: Item = nota;
    saveItem({ ...nota, costringimi: undefined, inizio: undefined, fine: undefined, tipoData: undefined, promemoriaGiornaliero: undefined, insisti: undefined, aggiornato: Date.now() });
    chiudiBlocco();
    mostraToast('Tolta la data: non blocca più', { label: 'Annulla', fn: () => saveItem({ ...prima, aggiornato: Date.now() }) }, 8000);
  };
  const entra = () => {
    localStorage.setItem(CHIAVE, `${oggi} ${rimandi(oggi) + 1}`);
    const riga = `Rimandata il ${formatShort(oggi)}: ${motivo.trim()}`;
    saveItem({ ...nota, note: nota.note ? `${nota.note}\n${riga}` : riga, aggiornato: Date.now() });
    chiudiBlocco();
    void permettiApp(LIBERO_DOPO_RIMANDO_MIN, app);
  };
  const fatta = () => { segnaRoutine(nota); chiudiBlocco(); };
  const tasto = routine
    ? <button type="button" className="bk-primo" onClick={fatta}>✓ Fatta</button>
    : <button type="button" className="bk-primo" onClick={lavora}>▶ {fatti > 0 ? `Ancora ${mancano} minuti` : `Faccio ${minuti} minuti`}</button>;

  return (
    <div className="bk" role="dialog" aria-label="App bloccata">
      <div className="bk-testa">{rimando ? 'Non adesso' : 'Quest’app è bloccata da MyTask'}</div>
      <div className="bk-centro">
        {rimando ? (
          <>
            <div className="bk-nota"><h3>Perché la rimandi?</h3><small>Lo ritroverai scritto nella nota</small></div>
            <textarea className="bk-campo" value={motivo} placeholder="Scrivi il motivo" aria-label="Motivo del rimando" onChange={(e) => { setMotivo(e.target.value); if (!fine && e.target.value.trim()) setFine(Date.now() + attesa * 1000); }} />
            <button type="button" className="bk-attesa" disabled={!fine || resta > 0 || motivo.trim().length < 3} onClick={entra}>
              <i style={{ width: `${fine ? 100 - (resta / attesa) * 100 : 0}%` }} />
              <span>{!fine ? `Attesa di ${attesa} secondi` : resta > 0 ? `Entra tra ${resta} secondi` : `Entra per ${LIBERO_DOPO_RIMANDO_MIN} minuti`}</span>
            </button>
            {tasto}
          </>
        ) : (
          <>
            <div className="bk-nota"><span className="bk-segno" aria-hidden="true"><GlifoTipo tipo={routine ? 'routine' : 'azione'} size={44} /></span><h3>{nota.titolo}</h3><span className="bk-data">{quando}</span></div>
            {tasto}
            {routine ? (
              <div className="bk-tre"><button type="button" onClick={() => apri(nota.id)}>Apri la routine</button></div>
            ) : (
              <>
                <div className="bk-poi">Poi le app restano libere per {LIBERO_DOPO_LAVORO_MIN === 60 ? 'un’ora' : `${LIBERO_DOPO_LAVORO_MIN} minuti`}</div>
                <div className="bk-tre">
                  <button type="button" onClick={() => apri(nota.id)}>Sposta la data</button>
                  <button type="button" onClick={spezza}>Spezza in passi</button>
                  <button type="button" onClick={lascia}>Lascia perdere</button>
                </div>
              </>
            )}
          </>
        )}
      </div>
      <button type="button" className="bk-non" onClick={() => { setRimando(!rimando); setFine(0); setMotivo(''); }}>{rimando ? 'Torna indietro' : 'Non adesso'}</button>
    </div>
  );
}
