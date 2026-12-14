/**
 * Priorità (la scheda `oggi`, prima «Oggi»): la schermata iniziale. In cima, fissa, la targhetta del margine di stima (toccata apre
 * lo storico del margine), poi l'elenco calcolato da `vistaOggi` (`shared/views.ts`): «Attività» (le prime della
 * classifica unica, con quelle già avviate nascoste dietro un pulsante), «In arrivo» (date fisse dei prossimi giorni, senza numero)
 * «Curiosità» (poche, a caso, cambiate a ogni apertura dell'app) e tre «Esperienze» (`esperienzeProposte`). Quando una nota passa «in corso» la schermata a tutto schermo (`ui/InCorso.tsx`)
 * riempie lo schermo.
 *
 * - Tocco su una riga: apre la scheda della nota; scorrendo la riga si cambia lo stato (vedi `Row` in `ui/kit.tsx`).
 * - Le attività dello stesso progetto sono riunite sotto la testata del progetto, il numero è la posizione in classifica.
 * - Telefono: titolo con i pulsanti tondi (Tema, Inbox, Altro) e «+» per la cattura. Da 900 px (`nav.wide`) la stessa
 *   colonna senza pulsanti né «+», che stanno nella barra laterale.
 */
import { Fragment, useEffect, useMemo, useState } from 'react';
import { livelloPriorita } from '../../../shared/priority.ts';
import { classificaPriorita, esperienzeProposte, listaEsperienze, raggruppaPerProgetto, svagoProposto, vistaOggi, type Entry } from '../../../shared/views.ts';
import { descriviRicorrenza } from '../../../shared/recurrence.ts';
import { useItems, useOggi, useSemeCuriosita, useSyncStatus } from '../lib/hooks.ts';
import { Fab, Sezione, GruppoProgetto, Margine, Row, Top, unisciMeta } from '../ui/kit.tsx';
import { useNav } from '../ui/nav.tsx';
import { fattaOggi } from '../../../shared/routine.ts';
import { segnaRoutine } from '../lib/actions.ts';
import { useTipiSpenti } from '../lib/sezioni.ts';
import { usePagina } from '../lib/pagina.ts';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { margineAtteso, percentuale, stimeMisurate } from '../../../shared/stima.ts';
import { clsx } from '../lib/util.ts';
import { Freccia } from '../ui/Icone.tsx';
import { chiediPosizione, posizioneRecente, posizioneSalvata, type Posizione } from '../lib/posizione.ts';
import { cercaLuoghi, coordinateNote, leggiCacheLuoghi, luoghiDaCercare } from '../lib/luoghi.ts';

/** Schermata Oggi (vedi l'intestazione del file). */
export function Oggi() {
  const items = useItems();
  const oggi = useOggi();
  const sync = useSyncStatus();
  const nav = useNav();
  const pagina = usePagina(); // gruppi, ordine e quantità scelti nelle Impostazioni
  const quante = (id: string) => pagina.find((g) => g.id === id)!.n;
  const [mostraAvviate, setMostraAvviate] = useState(false);
  const attivita = !useTipiSpenti().has('azione');
  const seme = useSemeCuriosita(); // le curiosità proposte cambiano a ogni apertura dell'app
  const v = useMemo(() => vistaOggi(items, oggi, Date.now(), seme), [items, oggi, seme, pagina]);
  const margine = useMemo(() => margineAtteso(items), [items]);
  const nMisurate = useMemo(() => stimeMisurate(items), [items]);
  const classifica = useMemo(() => classificaPriorita(items, oggi), [items, oggi]); // la posizione è quella unica, uguale in ogni schermata

  // Esperienze proposte: per «la più vicina» servono la posizione del telefono (resta sul dispositivo) e le coordinate dei luoghi,
  // cercate una volta sola e ricordate.
  const [pos, setPos] = useState<Posizione | undefined>(posizioneSalvata);
  const [cacheLuoghi, setCacheLuoghi] = useState(leggiCacheLuoghi);
  const aperte = useMemo(() => { const l = listaEsperienze(items); return [...l.conData, ...l.perZona.flatMap(([, x]) => x)]; }, [items]);
  useEffect(() => {
    if (aperte.length === 0 || quante('esperienze') === 0) return;
    let attivo = true;
    if (!posizioneRecente(pos)) void chiediPosizione().then((r) => { if (attivo && r.posizione) setPos(r.posizione); });
    const daCercare = luoghiDaCercare(aperte, cacheLuoghi);
    const ricerca = daCercare.length ? cercaLuoghi(daCercare, (nuova) => { if (attivo) setCacheLuoghi({ ...nuova }); }) : undefined;
    return () => { attivo = false; ricerca?.ferma(); };
  }, [aperte.length, quante('esperienze') > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const proposte = useMemo(() => esperienzeProposte(items, oggi, seme, pos, (i) => coordinateNote(i, cacheLuoghi), quante('esperienze')), [items, oggi, seme, pos, cacheLuoghi, pagina]);
  const opere = useMemo(() => svagoProposto(items, seme, quante('svago')), [items, seme, pagina]);

  // sotto il titolo solo la ricorrenza (scadenza e note le mostra la riga, la stima sta a destra)
  const dettagli = (e: Entry) => unisciMeta([e.item.ricorrenza ? descriviRicorrenza(e.item.ricorrenza) : undefined]);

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
      <span className="acc-dx"><Margine valore={margine} /><span className="acc-freccia" aria-hidden="true"><Freccia /></span></span>
    </button>
  );
  // Routine di oggi: etichette da spuntare.
  const routine = v.routine.length > 0 && (
    <Sezione titolo="Routine di oggi" dettaglio={`${v.routine.filter((r) => fattaOggi(r, oggi)).length} su ${v.routine.length}`}>
      <div className="chips">
        {v.routine.map((r) => (
          <button key={r.id} className={clsx('chip', fattaOggi(r, oggi) && 'on')} onClick={() => segnaRoutine(r)} aria-pressed={fattaOggi(r, oggi)}>
            {fattaOggi(r, oggi) ? '✓ ' : ''}{r.titolo}
          </button>
        ))}
      </div>
    </Sezione>
  );

  const prime = attivita && quante('attivita') > 0 && (
    <Sezione titolo="Attività" dettaglio={v.fare.length}>
      {v.fare.length === 0 && <div className="t2" style={{ padding: '14px 0' }}>Niente di urgente. Puoi pescare qualcosa da «Attività» o «Svago».</div>}
      {raggruppaPerProgetto(v.fare, items).map((g) => g.progetto
        ? <GruppoProgetto semplice key={g.progetto.id} progetto={g.progetto} fatti={g.fatti} totale={g.totale}>{g.voci.map(riga)}</GruppoProgetto>
        : g.voci.map(riga))}
      {v.avviate.length > 0 && (
        <>
          <button className="altre-avviate" aria-expanded={mostraAvviate} onClick={() => setMostraAvviate((x) => !x)}>
            {mostraAvviate ? 'Nascondi le già avviate' : `Mostra ${v.avviate.length} ${v.avviate.length === 1 ? 'già avviata' : 'già avviate'}`}
            <Freccia verso={mostraAvviate ? 'su' : 'giu'} />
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
    <Sezione titolo="Curiosità" dettaglio={v.curiosita.length}>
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

  // Esperienze: una tra le prime per data, una tra le più vicine e una tra le più interessanti.
  const esperienze = proposte.length > 0 && (
    <Sezione titolo="Esperienze" dettaglio={proposte.length}>
      {proposte.map(({ item, km }) => (
        <Row
          key={item.id}
          titolo={item.titolo} tipo={item.tipo}
          dettagli={[item.zona, km !== undefined ? `a ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km` : undefined].filter(Boolean).join(' · ') || null}
          voce={item}
          selected={nav.openId === item.id}
          onOpen={() => nav.push({ k: 'item', id: item.id })}
        />
      ))}
    </Sezione>
  );

  const svago = opere.length > 0 && (
    <Sezione titolo="Svago" dettaglio={opere.length}>
      {opere.map((i) => (
        <Row key={i.id} titolo={i.titolo} tipo={i.tipo} svago centrato dettagli={null} voce={i} selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })} />
      ))}
    </Sezione>
  );

  const gruppi = { routine, attivita: prime, arrivo: inArrivo, curiosita, esperienze, svago };
  const corpo = pagina.map((g) => <Fragment key={g.id}>{gruppi[g.id]}</Fragment>);

  // Stato di sincronizzazione: sul telefono solo se si è offline o ci sono modifiche in attesa
  // (sul sito è sempre nella barra laterale, quindi qui non viene mostrato).
  const stato = sync.online && !sync.inAttesa ? null : (
    <div style={{ textAlign: 'center', marginTop: 18 }}>
      <span className={clsx('pill-sync', !sync.online && 'off')}>
        {!sync.online ? 'Offline' : sync.inAttesa ? `${sync.inAttesa} da sincronizzare` : 'Sincronizzato'}
      </span>
    </div>
  );

  // Sito largo: titolo e una sola colonna centrata.
  if (nav.wide) {
    return (
      <>
        <Top title="Priorità" />
        {attivita && <div className="fisso senza-ombra">{accuratezza}</div>}
        <div className="scroll wide-dash">
          <div className="dash">
            <div>{corpo}</div>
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
        right={<PulsanteAspetto />}
      />
      {attivita && <div className="fisso">{accuratezza}</div>}
      <div className="scroll">
        {corpo}
        {stato}
      </div>
      <Fab />
    </>
  );
}
