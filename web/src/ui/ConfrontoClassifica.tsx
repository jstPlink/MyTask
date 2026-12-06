import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Item } from '../../../shared/types.ts';
import { completatiCollezione } from '../../../shared/views.ts';
import { postoScelto, prossimaDomanda, type Risposta } from '../../../shared/classifica.ts';
import { ordinaCompletati } from '../lib/actions.ts';
import { FASCE, assegnaFascia, chiudiConfronto, collocaInFascia, filmDellaFascia, getConfronto, subscribeConfronto, type Riordino } from '../lib/confrontoClassifica.ts';
import { mostraToast } from '../lib/toast.ts';
import { useItems } from '../lib/hooks.ts';
import { clsx } from '../lib/util.ts';
import { useLayer } from './nav.tsx';

/** Il risultato da animare: la classifica com'era (`prima`) e com'è diventata (`dopo`, solo gli id), con l'opera spostata. */
type Risultato = { prima: { id: string; titolo: string }[]; dopo: string[]; scelto: string };

const NOMI_OPERA: Record<string, string> = { film: 'film', serie: 'serie', gioco: 'gioco', libro: 'libro', ricetta: 'ricetta' };

const RIGA = 40;       // altezza di una riga nel foglio animato (px)
const VISIBILI = 5;    // righe visibili insieme
const MOVIMENTO_MS = 1500;

/**
 * Foglio «Meglio o peggio»: dalla scheda di un'opera già vista (o appena la si segna come fatta) la si confronta con quelle già in classifica,
 * «è meglio o peggio di X?». Le domande (regole in `shared/classifica.ts`): le prime 3 ai quarti della classifica, le 2 dopo ai terzi, poi di
 * metà in metà. Alla fine l'ordine si salva (come quello trascinato a mano) e lo stesso foglio mostra lo spostamento: la riga si solleva,
 * scorre al nuovo posto con i numeri che cambiano (parte piano, corre, frena piano), resta ferma 2 secondi e il foglio si chiude.
 * Nel riordino da zero dei film (Impostazioni › Debug) il foglio prima chiede la fascia di ogni film, poi fa le domande solo dentro la fascia,
 * senza animazione e fermandosi quando restano al massimo 3 posti possibili.
 */
export function ConfrontoClassifica() {
  const stato = useSyncExternalStore(subscribeConfronto, getConfronto);
  const voce = stato?.item;
  useLayer('confronto', !!voce, chiudiConfronto);
  useEffect(() => {
    if (!voce) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiConfronto(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [voce]);
  return stato ? <Foglio key={stato.item.id} voce={stato.item} riordino={stato.riordino} /> : null;
}

/** Il foglio di una sola opera (si rimonta per ogni opera): la classifica di partenza è quella di quando si apre. */
function Foglio({ voce, riordino }: { voce: Item; riordino?: Riordino }) {
  const items = useItems();
  // classifica di partenza e opere con cui confrontarsi: restano quelle di quando si apre, anche se i dati cambiano a fine confronto
  // nel riordino da zero ci si confronta solo con i film già messi in ordine nella stessa fascia
  const confronti = riordino?.fase === 'confronti';
  const [prima] = useState(() => completatiCollezione(items, [voce.tipo]).map((i) => ({ id: i.id, titolo: i.titolo })));
  const [altri] = useState(() => (confronti ? filmDellaFascia(riordino!.fascia ?? 0) : completatiCollezione(items, [voce.tipo]).filter((i) => i.id !== voce.id)));
  const opz = riordino ? { soloMeta: true, fermaA: 3 } : {};
  const [risposte, setRisposte] = useState<Risposta[]>([]);
  const [risultato, setRisultato] = useState<Risultato>();
  const finito = useRef(false);
  // riordino da zero: se con i film già nella fascia non serve nessuna domanda (per esempio il primo), si mette subito al suo posto
  useEffect(() => { if (confronti && prossimaDomanda(altri.length, [], opz) === undefined) collocaInFascia(voce.id, riordino!.fascia ?? 0, postoScelto(altri.length, [])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const vecchio = prima.findIndex((p) => p.id === voce.id);

  /** Salva la classifica con l'opera inserita in posizione `k` (0 = la preferita) e passa all'animazione. */
  const concludi = (k: number) => {
    if (confronti) { collocaInFascia(voce.id, riordino!.fascia ?? 0, k); return; } // riordino da zero: niente animazione, si passa al film dopo
    const nuovi = altri.map((i) => i.id);
    nuovi.splice(k, 0, voce.id);
    if (k === vecchio) { chiudiConfronto(); mostraToast(`«${voce.titolo}» resta al n. ${k + 1} di ${nuovi.length}`); return; }
    ordinaCompletati(nuovi);
    setRisultato({ prima, dopo: nuovi, scelto: voce.id });
  };

  /** Risposta: meglio = sta sopra l'opera messa a confronto, peggio = sta sotto. */
  const rispondi = (indice: number, meglio: boolean) => {
    const nuove = [...risposte, { indice, meglio }];
    if (prossimaDomanda(altri.length, nuove, opz) === undefined) { concludi(postoScelto(altri.length, nuove)); return; }
    setRisposte(nuove);
  };

  const indietro = () => {
    if (risposte.length) setRisposte(risposte.slice(0, -1));
    else chiudiConfronto();
  };

  /** Fine dell'animazione (o chiusura anticipata): chiude il foglio e offre di annullare. */
  const fine = () => {
    if (!risultato || finito.current) return;
    finito.current = true;
    const k = risultato.dopo.indexOf(risultato.scelto);
    const precedenti = risultato.prima.map((p) => p.id);
    chiudiConfronto();
    mostraToast(`«${voce.titolo}» ora è al n. ${k + 1} di ${risultato.dopo.length}`, { label: 'Annulla', fn: () => ordinaCompletati(precedenti) });
  };

  const nome = NOMI_OPERA[voce.tipo] ?? 'opera';
  const indiceContro = prossimaDomanda(altri.length, risposte, opz);
  const contro = indiceContro === undefined ? undefined : altri[indiceContro];

  if (riordino?.fase === 'fasce') {
    return (
      <>
        <div className="dim dim-confronto" onClick={chiudiConfronto} />
        <div className="sheet confronto" role="dialog" aria-label="Fascia del film">
          <div className="grip" />
          <div className="t2" style={{ marginBottom: 4 }}>Fasce · film {riordino.fatti + 1} di {riordino.totale}</div>
          <div className="t1 cf-titolo">{voce.titolo}</div>
          <div className="t2" style={{ margin: '10px 0 8px' }}>Com'era?</div>
          <div className="cf-fasce">
            {FASCE.map((nomeFascia, k) => <button key={nomeFascia} className="btn solid" onClick={() => assegnaFascia(voce.id, k)}>{nomeFascia}</button>)}
          </div>
          <button className="btn sobrio cf-indietro" onClick={chiudiConfronto}>Interrompi (si riprende dalle impostazioni)</button>
        </div>
      </>
    );
  }
  if (confronti && !contro) return null; // nessuna domanda da fare: la voce è già stata messa al suo posto

  return (
    <>
      <div className="dim dim-confronto" onClick={risultato ? fine : chiudiConfronto} />
      {risultato ? (
        <RisultatoAnimato r={risultato} fine={fine} />
      ) : (
        <div className="sheet confronto" role="dialog" aria-label="Meglio o peggio">
          <div className="grip" />
          {!contro ? (
            <div className="t2" style={{ marginBottom: 8 }}>Servono almeno due {nome} già completati per metterli in classifica.</div>
          ) : (
            <>
              <div className="t2" style={{ marginBottom: 4 }}>{riordino ? `${FASCE[riordino.fascia ?? 0]} · film ${riordino.fatti + 1} di ${riordino.totale} · ` : ''}Confronto {risposte.length + 1}</div>
              <div className="t1 cf-titolo">{voce.titolo}</div>
              <div className="t2" style={{ margin: '10px 0 4px' }}>è meglio o peggio di</div>
              <div className="t1 cf-titolo">{contro.titolo}</div>
              <div className="cf-azioni">
                <button className="btn solid" onClick={() => rispondi(indiceContro!, true)}>Meglio</button>
                <button className="btn solid" onClick={() => rispondi(indiceContro!, false)}>Peggio</button>
              </div>
              <button className="btn sobrio cf-indietro" onClick={indietro}>{risposte.length ? 'Torna al confronto precedente' : riordino ? 'Interrompi (si riprende dalle impostazioni)' : 'Annulla'}</button>
            </>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Lo spostamento animato. Fasi: 0 compare (ordine di prima), 1 la riga si solleva, 2 scorre al nuovo posto (le altre righe fanno
 * posto, i numeri scorrono, la «telecamera» segue la riga), 3 resta ferma con «▲ +N», 4 il foglio si chiude.
 */
function RisultatoAnimato({ r, fine }: { r: Risultato; fine: () => void }) {
  const [fase, setFase] = useState(0);
  useEffect(() => {
    const t = [
      window.setTimeout(() => setFase(1), 650),
      window.setTimeout(() => setFase(2), 1100),
      window.setTimeout(() => setFase(3), 1100 + MOVIMENTO_MS + 100),
      window.setTimeout(() => setFase(4), 1100 + MOVIMENTO_MS + 100 + 2000),
      window.setTimeout(fine, 1100 + MOVIMENTO_MS + 100 + 2000 + 450),
    ];
    return () => t.forEach(window.clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const n = r.prima.length;
  const posPrima = new Map(r.prima.map((p, k) => [p.id, k + 1]));
  const posDopo = new Map(r.dopo.map((id, k) => [id, k + 1]));
  const da = posPrima.get(r.scelto) ?? 1;
  const a = posDopo.get(r.scelto) ?? 1;
  const massima = Math.max(0, (n - VISIBILI) * RIGA);
  const camera = (pos: number) => Math.min(massima, Math.max(0, (pos - 1) * RIGA - 2 * RIGA)); // la riga resta a metà del foglio
  const cam0 = camera(da), cam1 = camera(a);
  const primoVisto = Math.floor(Math.min(cam0, cam1) / RIGA) - 1;
  const ultimoVisto = Math.ceil(Math.max(cam0, cam1) / RIGA) + VISIBILI + 1;
  const mossa = fase >= 2;
  const salita = da - a;

  return (
    <div className={clsx('sheet confronto risultato', fase === 4 && 'chiude')} role="dialog" aria-label="Nuova posizione in classifica">
      <div className="grip" />
      <div className="rs-vista" style={{ height: VISIBILI * RIGA }}>
        <div className="rs-pista" style={{ transform: `translateY(${-(mossa ? cam1 : cam0)}px)` }}>
          {r.prima.map((p) => {
            const pp = posPrima.get(p.id)!, pd = posDopo.get(p.id)!;
            if ((pp < primoVisto && pd < primoVisto) || (pp > ultimoVisto && pd > ultimoVisto)) return null;
            const scelta = p.id === r.scelto;
            const numeri: number[] = [];
            if (pp <= pd) for (let k = pp; k <= pd; k++) numeri.push(k); else for (let k = pp; k >= pd; k--) numeri.push(k);
            return (
              <div key={p.id} className={clsx('rs-riga', scelta && 'scelta', scelta && fase >= 1 && 'alzata')}
                style={{ transform: `translateY(${((mossa ? pd : pp) - 1) * RIGA}px) scale(${scelta && fase >= 1 && fase < 3 ? 1.04 : 1})` }}>
                <span className="rs-badge"><span className="rs-num"><span style={{ transform: `translateY(${mossa ? -(numeri.length - 1) * 24 : 0}px)` }}>
                  {numeri.map((x) => <span key={x}>{x}</span>)}
                </span></span></span>
                <b>{p.titolo}</b>
                {scelta && <span className={clsx('rs-tag', fase >= 3 && 'on')}>{salita > 0 ? `▲ +${salita}` : `▼ ${salita}`}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
