import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Item } from '../../../shared/types.ts';
import { confrontabili } from '../../../shared/views.ts';
import { postiPossibili, postoScelto, prossimaDomanda, type Risposta } from '../../../shared/classifica.ts';
import { getItem, saveItem } from '../lib/store.ts';
import { chiudiConfronto, getConfronto, subscribeConfronto } from '../lib/confrontoClassifica.ts';
import { mostraToast } from '../lib/toast.ts';
import { useItems } from '../lib/hooks.ts';
import { clsx } from '../lib/util.ts';
import { useLayer } from './nav.tsx';
import { Rullo } from './Rullo.tsx';

const NOMI_OPERA: Record<string, string> = { film: 'film', serie: 'serie', gioco: 'gioco', libro: 'libro', ricetta: 'ricetta' };

const RIGA = 34;        // altezza di una riga della classifica nel foglio (px)
const MOVIMENTO_MS = 800; // quanto dura uno spostamento (come le transizioni .rs-* in styles.css)
const FERMO_MS = 2000;    // quanto resta fermo il risultato prima di chiudersi
const PARTENZA_MS = 1500; // quanto si vede il posto di partenza prima che la riga si muova e arrivi la prima domanda

/**
 * Foglio «Meglio o peggio»: dalla scheda di un'opera già vista (o appena la si segna come fatta) la si confronta con quelle già in classifica,
 * «è meglio o peggio di X?». Le domande (regole in `shared/classifica.ts`): le prime 3 ai quarti della classifica, le 2 dopo ai terzi, poi di
 * metà in metà. Sopra le domande c'è la classifica: la riga dell'opera si solleva, va a metà e a ogni risposta scorre nel posto più probabile
 * (la lista scorre con lei, la barra verde segna i posti ancora possibili, gli altri si spengono, l'opera del confronto è riquadrata).
 * Alla fine l'ordine si salva (come quello trascinato a mano), il risultato resta fermo 2 secondi e il foglio si chiude.
 */
export function ConfrontoClassifica() {
  const voce = useSyncExternalStore(subscribeConfronto, getConfronto);
  useLayer('confronto', !!voce, chiudiConfronto);
  useEffect(() => {
    if (!voce) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiConfronto(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [voce]);
  return voce ? <Foglio key={voce.id} voce={voce} /> : null;
}

/** Il foglio di una sola opera (si rimonta per ogni opera): la classifica di partenza è quella di quando si apre. */
function Foglio({ voce }: { voce: Item }) {
  const items = useItems();
  // classifica di partenza e opere con cui confrontarsi: restano quelle di quando si apre, anche se i dati cambiano a fine confronto
  const [classifica] = useState(() => confrontabili(items, voce.tipo));
  const [altri] = useState(() => classifica.filter((i) => i.id !== voce.id));
  const [visibili] = useState(() => Math.min(altri.length + 1, Math.max(5, Math.min(12, Math.floor((window.innerHeight * 0.82 - 230) / RIGA)))));
  const [risposte, setRisposte] = useState<Risposta[]>([]);
  // 0 = classifica com'è, 1 = la riga si solleva, 2 = va a metà, 3 = domande
  const [avvio, setAvvio] = useState(0);
  const [posto, setPosto] = useState<number>();  // il posto finale (0 = la preferita), quando le domande sono finite
  const [chiude, setChiude] = useState(false);
  const finito = useRef(false);
  const ultimoTocco = useRef(0);
  const trovato = classifica.findIndex((i) => i.id === voce.id);
  const vecchio = trovato < 0 ? altri.length : trovato;
  const totale = altri.length + 1;

  useEffect(() => {
    if (!altri.length) return;
    const t = [300, PARTENZA_MS + 300, PARTENZA_MS + 300 + MOVIMENTO_MS].map((ms, k) => window.setTimeout(() => setAvvio(k + 1), ms));
    return () => t.forEach(window.clearTimeout);
  }, [altri.length]);

  /** Fine dell'animazione (o chiusura anticipata): chiude il foglio e, se il posto è cambiato, offre di annullare. */
  const fine = () => {
    if (posto === undefined || finito.current) return;
    finito.current = true;
    chiudiConfronto();
    if (posto === vecchio) mostraToast(`«${voce.titolo}» resta al n. ${posto + 1} di ${totale}`);
    else mostraToast(`«${voce.titolo}» ora è al n. ${posto + 1} di ${totale}`, { label: 'Annulla', fn: annulla });
  };

  /** Riporta le posizioni com'erano all'apertura (anche «nessuna posizione», per un'opera ancora da sistemare). */
  const annulla = () => {
    for (const o of [...altri, voce]) {
      const c = getItem(o.id);
      const era = (classifica.find((i) => i.id === o.id) ?? voce).ordine;
      if (c && c.ordine !== era) saveItem({ ...c, ordine: era });
    }
  };

  useEffect(() => {
    if (posto === undefined) return;
    const t = [
      window.setTimeout(() => setChiude(true), MOVIMENTO_MS + FERMO_MS),
      window.setTimeout(fine, MOVIMENTO_MS + FERMO_MS + 450),
    ];
    return () => t.forEach(window.clearTimeout);
  }, [posto]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Risposta: meglio = sta sopra l'opera messa a confronto, peggio = sta sotto. Un secondo tocco mentre la riga si muove non conta. */
  const rispondi = (indice: number, meglio: boolean) => {
    if (Date.now() - ultimoTocco.current < MOVIMENTO_MS / 2) return;
    ultimoTocco.current = Date.now();
    const nuove = [...risposte, { indice, meglio }];
    setRisposte(nuove);
    if (prossimaDomanda(altri.length, nuove) !== undefined) return;
    const k = postoScelto(altri.length, nuove);
    if (k !== vecchio || trovato < 0 || voce.ordine === undefined) {
      const nuovi = altri.map((i) => i.id);
      nuovi.splice(k, 0, voce.id);
      // qui le posizioni si scrivono tutte: la lista contiene solo le opere confrontabili e quella appena collocata
      nuovi.forEach((id, n) => { const c = getItem(id); if (c && c.ordine !== n) saveItem({ ...c, ordine: n }); });
    }
    const collocata = getItem(voce.id);
    if (collocata?.daSmistare) saveItem({ ...collocata, daSmistare: undefined }); // adesso un posto ce l'ha
    setPosto(k);
  };

  const indietro = () => {
    if (risposte.length) setRisposte(risposte.slice(0, -1));
    else chiudiConfronto();
  };

  const nome = NOMI_OPERA[voce.tipo] ?? 'opera';
  const indiceContro = posto === undefined && avvio >= 3 ? prossimaDomanda(altri.length, risposte) : undefined;
  const contro = indiceContro === undefined ? undefined : altri[indiceContro];

  // dove sta la riga dell'opera adesso, e fra quali posti può ancora finire
  const qui = posto ?? (avvio < 2 ? vecchio : postoScelto(altri.length, risposte));
  const possibili = postiPossibili(altri.length, risposte);
  const basso = possibili[0], alto = possibili[possibili.length - 1];
  const camera = Math.min((totale - visibili) * RIGA, Math.max(0, (qui - Math.floor((visibili - 1) / 2)) * RIGA)); // la riga resta a metà
  const salita = vecchio - qui;
  // se l'opera del confronto è fuori dalla parte di classifica a schermo, la si riporta fissa sul bordo dalla sua parte
  const slotContro = indiceContro === undefined ? undefined : indiceContro < qui ? indiceContro : indiceContro + 1;
  const primaRiga = camera / RIGA;
  const bordo = slotContro === undefined ? undefined : slotContro < primaRiga ? 'alto' : slotContro >= primaRiga + visibili ? 'basso' : undefined;

  const riga = (id: string, titolo: string, slot: number, classi: string) => (
    <div key={id} className={clsx('rs-riga', classi)} style={{ transform: `translateY(${slot * RIGA}px)` }}>
      <span className="rs-badge"><Rullo n={slot + 1} /></span>
      <b>{titolo}</b>
      {id === voce.id && <span className={clsx('rs-tag', posto !== undefined && salita !== 0 && 'on')}>{salita > 0 ? `▲ +${salita}` : `▼ ${-salita}`}</span>}
    </div>
  );

  return (
    <>
      <div className="dim dim-confronto" onClick={posto === undefined ? chiudiConfronto : fine} />
      <div className={clsx('sheet confronto', chiude && 'chiude')} role="dialog" aria-label="Riordina in classifica">
        <div className="grip" />
        {!altri.length ? (
          <div className="t2" style={{ marginBottom: 8 }}>Servono almeno due {nome} già completati per metterli in classifica.</div>
        ) : (
          <>
            <div className="rs-vista" style={{ height: visibili * RIGA }}>
              <div className="rs-pista" style={{ height: totale * RIGA, transform: `translateY(${-camera}px)` }}>
                {risposte.length > 0 && posto === undefined && <i className="rs-zona" style={{ transform: `translateY(${basso * RIGA}px)`, height: (alto - basso + 1) * RIGA }} />}
                {altri.map((o, j) => riga(o.id, o.titolo, j < qui ? j : j + 1, clsx(
                  posto === undefined && risposte.length > 0 && (j < basso || j >= alto) && 'esclusa',
                  j === indiceContro && 'contro',
                )))}
                {riga(voce.id, voce.titolo, qui, clsx('scelta', avvio >= 1 && 'alzata', posto !== undefined && 'arrivata'))}
              </div>
              {bordo && contro && (
                <div key={contro.id} className={clsx('rs-riga contro fissata', bordo)} style={{ top: bordo === 'alto' ? 0 : (visibili - 1) * RIGA }}>
                  <span className="rs-badge"><Rullo n={slotContro! + 1} /></span>
                  <b>{contro.titolo}</b>
                  <span className="rs-dove" aria-hidden="true">{bordo === 'alto' ? '↑' : '↓'}</span>
                </div>
              )}
            </div>
            <div className="cf-sotto">
              {posto !== undefined ? (
                <div key="fine" className="cf-blocco">
                  <div className="cf-grande">{posto + 1}° su {totale}</div>
                  <span className="cf-salto">{salita === 0 ? 'resta dov’era' : `${salita > 0 ? '▲ sale' : '▼ scende'} di ${Math.abs(salita)} ${Math.abs(salita) === 1 ? 'posto' : 'posti'}`}</span>
                </div>
              ) : contro ? (
                <div key={risposte.length} className="cf-blocco">
                  <div className="cf-conto">Confronto {risposte.length + 1}</div>
                  <p><strong>{voce.titolo}</strong> è meglio o peggio di <strong>{contro.titolo}</strong>?</p>
                  <div className="cf-azioni">
                    <button className="btn cf-meglio" onClick={() => rispondi(indiceContro!, true)}>▲ Meglio</button>
                    <button className="btn cf-peggio" onClick={() => rispondi(indiceContro!, false)}>▼ Peggio</button>
                  </div>
                  <button className="btn sobrio cf-indietro" onClick={indietro}>{risposte.length ? 'Torna al confronto precedente' : 'Annulla'}</button>
                </div>
              ) : (
                <div key="cerco" className="cf-blocco">
                  <div className="cf-conto">Meglio o peggio</div>
                  <p>Cerco il posto di <strong>{voce.titolo}</strong>…</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
