/**
 * Priorità (la scheda `oggi`, prima «Oggi»): la schermata iniziale. In cima, fissa, la targhetta del margine di stima (toccata apre
 * lo storico del margine), poi l'elenco calcolato da `vistaOggi` (`shared/views.ts`): routine del giorno, «Attività» (le prime della
 * classifica unica, con quelle già avviate nascoste dietro un pulsante), «In arrivo» (date fisse dei prossimi giorni, senza numero)
 * e «Curiosità» (poche, a caso, cambiate ogni 6 ore). Quando una nota passa «in corso» la schermata a tutto schermo (`ui/InCorso.tsx`)
 * riempie lo schermo.
 *
 * - Tocco su una riga: apre la scheda della nota; scorrendo la riga si cambia lo stato (vedi `Row` in `ui/kit.tsx`).
 * - Le attività dello stesso progetto sono riunite sotto la testata del progetto, il numero è la posizione in classifica.
 * - Telefono: titolo con i pulsanti tondi (Tema, Inbox, Altro) e «+» per la cattura. Da 900 px (`nav.wide`) la stessa
 *   colonna senza pulsanti né «+», che stanno nella barra laterale.
 */
import { useMemo, useState } from 'react';
import { livelloPriorita } from '../../../shared/priority.ts';
import { classificaPriorita, raggruppaPerProgetto, vistaOggi, type Entry } from '../../../shared/views.ts';
import { fattaOggi } from '../../../shared/routine.ts';
import { descriviRicorrenza } from '../../../shared/recurrence.ts';
import { useItems, useOggi, useTurnoCuriosita, useSyncStatus } from '../lib/hooks.ts';
import { segnaRoutine } from '../lib/actions.ts';
import { Fab, Sezione, GruppoProgetto, Icona, Margine, Row, Top, unisciMeta } from '../ui/kit.tsx';
import { ROUTINE_VISIBILI, useNav } from '../ui/nav.tsx';
import { PulsanteTema } from '../ui/PulsanteAspetto.tsx';
import { margineAtteso, percentuale, stimeMisurate } from '../../../shared/stima.ts';
import { clsx } from '../lib/util.ts';

/** Schermata Oggi (vedi l'intestazione del file). */
export function Oggi() {
  const items = useItems();
  const oggi = useOggi();
  const sync = useSyncStatus();
  const nav = useNav();
  const [mostraAvviate, setMostraAvviate] = useState(false);
  const turno = useTurnoCuriosita(); // le curiosità proposte cambiano ogni 6 ore
  const v = useMemo(() => vistaOggi(items, oggi), [items, oggi, turno]); // eslint-disable-line react-hooks/exhaustive-deps
  const margine = useMemo(() => margineAtteso(items), [items]);
  const nMisurate = useMemo(() => stimeMisurate(items), [items]);
  const classifica = useMemo(() => classificaPriorita(items, oggi), [items, oggi]); // la posizione è quella unica, uguale in ogni schermata

  // sotto il titolo solo la ricorrenza (scadenza e note le mostra la riga, la stima sta a destra)
  const dettagli = (e: Entry) => unisciMeta([e.item.ricorrenza ? descriviRicorrenza(e.item.ricorrenza) : undefined]);

  // Routine del giorno come chip da spuntare.
  const routineFatte = v.routine.filter((r) => fattaOggi(r, oggi)).length;
  const routine = ROUTINE_VISIBILI && v.routine.length > 0 && (
    <Sezione titolo="Routine di oggi" dettaglio={`${routineFatte} su ${v.routine.length}`}>
      <div className="chips" style={{ margin: '8px 0 12px' }}>
        {v.routine.map((r) => (
          <button key={r.id} className={clsx('chip', fattaOggi(r, oggi) && 'on')} onClick={() => segnaRoutine(r)} aria-pressed={fattaOggi(r, oggi)}>
            {fattaOggi(r, oggi) ? '✓ ' : ''}{r.titolo}{!fattaOggi(r, oggi) && r.obiettivo ? ` · ${r.obiettivo.toLowerCase()}` : ''}
          </button>
        ))}
      </div>
    </Sezione>
  );

  // Le prime attività, con quelle di uno stesso progetto riunite sotto la testata (toccandola si apre il progetto).
  const riga = (e: Entry) => (
    <Row
      rank={classifica.get(e.item.id)}
      key={e.item.id}
      titolo={e.item.titolo} tipo={e.item.tipo}
      dettagli={dettagli(e)}
      level={livelloPriorita(e.item, oggi)}
      voce={e.item}
      selected={nav.openId === e.item.id}
      onOpen={() => nav.push({ k: 'item', id: e.item.id })}
    />
  );
  // Targhetta del margine di stima (parte da 0%): il colore dice quanto è giusta la stima, vicino a zero è bene (verde fino a ±15%, ambra fino a ±30%, rosso oltre).
  const accuratezza = (
    <button className="acc" aria-label={`Correzione alle tue stime ${percentuale(margine)}: apri lo storico`} onClick={() => nav.push({ k: 'storicomargine' })}>
      <div className="acc-t">{Math.round(margine * 100) > 0 ? 'Stima più tempo' : Math.round(margine * 100) < 0 ? 'Stima meno tempo' : nMisurate > 0 ? 'Le stime sono corrette' : 'Ancora nessun dato'}</div>
      <span className="acc-dx"><Margine valore={margine} /><span className="acc-freccia" aria-hidden="true">›</span></span>
    </button>
  );
  const prime = (
    <Sezione titolo="Attività" senzaTitolo>
      {v.fare.length === 0 && <div className="t2" style={{ padding: '14px 0' }}>Niente di urgente. Puoi pescare qualcosa da «Attività» o «Intrattenimento».</div>}
      {raggruppaPerProgetto(v.fare, items).map((g) => g.progetto
        ? <GruppoProgetto semplice key={g.progetto.id} progetto={g.progetto} fatti={g.fatti} totale={g.totale}>{g.voci.map(riga)}</GruppoProgetto>
        : g.voci.map(riga))}
      {v.avviate.length > 0 && (
        <>
          <button className="altre-avviate" aria-expanded={mostraAvviate} onClick={() => setMostraAvviate((x) => !x)}>
            {mostraAvviate ? 'Nascondi le già avviate' : `Mostra ${v.avviate.length} ${v.avviate.length === 1 ? 'già avviata' : 'già avviate'}`}
            <span aria-hidden="true">{mostraAvviate ? '⌃' : '⌄'}</span>
          </button>
          {mostraAvviate && raggruppaPerProgetto(v.avviate, items).map((g) => g.progetto
            ? <GruppoProgetto semplice key={g.progetto.id} progetto={g.progetto} fatti={g.fatti} totale={g.totale}>{g.voci.map(riga)}</GruppoProgetto>
            : g.voci.map(riga))}
        </>
      )}
    </Sezione>
  );

  // In arrivo: attività con la data fissa nei prossimi giorni; non si possono fare adesso, quindi stanno fuori dalla classifica (nessun numero).
  const inArrivo = v.inArrivo.length > 0 && (
    <Sezione titolo="In arrivo" dettaglio={v.inArrivo.length}>
      {v.inArrivo.map((e) => (
        <Row
          key={e.item.id}
          segnaposto
          titolo={e.item.titolo} tipo={e.item.tipo}
          dettagli={dettagli(e)}
          voce={e.item}
          selected={nav.openId === e.item.id}
          onOpen={() => nav.push({ k: 'item', id: e.item.id })}
        />
      ))}
    </Sezione>
  );

  // Curiosità: poche e a caso, sotto le attività, con «?» al posto della posizione.
  const curiosita = v.curiosita.length > 0 && (
    <Sezione titolo="Curiosità">
      {v.curiosita.map((c) => (
        <Row
          key={c.id}
          titolo={c.titolo} tipo="curiosita"
          dettagli={null}
          centrato
          voce={c}
          selected={nav.openId === c.id}
          onOpen={() => nav.push({ k: 'item', id: c.id })}
        />
      ))}
    </Sezione>
  );

  // Stato di sincronizzazione: sul telefono solo se si è offline o ci sono modifiche in attesa
  // (sul sito è sempre nella barra laterale, quindi qui non viene mostrato).
  const stato = sync.online && !sync.inAttesa ? null : (
    <div style={{ textAlign: 'center', marginTop: 18 }}>
      <span className={clsx('pill-sync', !sync.online && 'off')}>
        {!sync.online ? 'Offline' : sync.inAttesa ? `${sync.inAttesa} da sincronizzare` : 'Sincronizzato'}
      </span>
    </div>
  );

  // Sito largo: titolo con il riepilogo, una sola colonna centrata.
  if (nav.wide) {
    return (
      <>
        <Top title="Priorità" sub={`${ROUTINE_VISIBILI ? `${v.routine.length} routine, ` : ''}${v.fare.length} attività, ${v.curiosita.length} curiosità`} />
        <div className="fisso senza-ombra">{accuratezza}</div>
        <div className="scroll wide-dash">
          <div className="dash">
            <div>{routine}{prime}{inArrivo}{curiosita}</div>
          </div>
        </div>
      </>
    );
  }

  // Telefono: titolo con i pulsanti tondi, contenuto e pulsante «+».
  return (
    <>
      <Top
        title="Priorità"
        senzaTitolo
        right={
          <div className="header-circles">
            <PulsanteTema />
            <button className="circ" onClick={() => nav.push({ k: 'inbox' })} aria-label={`Inbox, ${v.inbox} da smistare`}>
              <Icona nome="inbox" size={22} />
              {v.inbox > 0 && <span className="circ-badge">{v.inbox > 99 ? '99+' : v.inbox}</span>}
            </button>
            <button className="circ" onClick={() => nav.push({ k: 'altro' })} aria-label="Impostazioni">
              <Icona nome="altro" size={22} />
            </button>
          </div>
        }
      />
      <div className="fisso">{accuratezza}</div>
      <div className="scroll">
        {routine}
        {prime}
        {inArrivo}
        {curiosita}
        {stato}
      </div>
      <Fab />
    </>
  );
}
