import { useRef, useState } from 'react';
import type { Item } from '../../../shared/types.ts';
import { iniziaScelta, quantiDuelli, scarta, scegli, type Passo } from '../../../shared/scelta.ts';
import { GlifoTipo } from './Icone.tsx';
import { useLayer, useNav, type SubScoprire } from './nav.tsx';

const DOMANDE: Record<SubScoprire, string> = { film: 'Cosa guardo stasera?', serie: 'Cosa guardo stasera?', gioco: 'Cosa gioco stasera?', libro: 'Cosa leggo?', ricetta: 'Cosa cucino?' };
const RISPOSTE: Record<SubScoprire, string> = { film: 'Stasera guardi', serie: 'Stasera guardi', gioco: 'Stasera giochi', libro: 'Leggi', ricetta: 'Cucini' };

const mescolate = (voci: Item[]) => voci.map((i) => ({ i, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.i);

/**
 * Il pulsante «Cosa guardo stasera?» di Svago con il suo foglio: duelli tra poche voci da fare estratte a caso (regole in
 * `shared/scelta.ts`). Si tocca quella che si preferisce, «Questo no» la scarta; alla fine la scelta si può aprire. Non salva niente.
 */
export function SceltaStasera({ voci, sub }: { voci: Item[]; sub: SubScoprire }) {
  const nav = useNav();
  const [passo, setPasso] = useState<Passo<Item>>();
  const ultimoTocco = useRef(0);
  const chiudi = () => setPasso(undefined);
  useLayer('scelta', !!passo, chiudi);

  const inizia = () => {
    const duello = iniziaScelta(mescolate(voci));
    if (duello) setPasso({ duello });
  };
  /** Un secondo tocco subito dopo non conta: le schede cambiano sotto il dito. */
  const tocca = (nuovo: Passo<Item>) => {
    if (Date.now() - ultimoTocco.current < 300) return;
    ultimoTocco.current = Date.now();
    setPasso(nuovo);
  };

  const duello = passo && 'duello' in passo ? passo.duello : undefined;
  const scheda = (quale: 'inTesta' | 'sfidante') => {
    const d = duello!;
    const prima = quale === 'inTesta';
    return (
      <div key={d[quale].id} className="sc-voce">
        <button type="button" className="sc-scheda" onClick={() => tocca(scegli(d, quale))}>
          {prima && d.vinti > 0 && <span className="sc-targa">In testa</span>}
          <strong>{d[quale].titolo}</strong>
          <small>{prima && d.vinti > 0 ? `ha vinto ${d.vinti} ${d.vinti === 1 ? 'duello' : 'duelli'}` : d.fatti === 0 ? 'estratto a caso' : 'sfidante'}</small>
        </button>
        <button type="button" className="sc-no" onClick={() => tocca(scarta(d, quale))}>Questo no</button>
      </div>
    );
  };

  return (
    <>
      <button type="button" className="sc-vai" onClick={inizia}><GlifoTipo tipo={sub} size={22} />{DOMANDE[sub]}</button>
      {passo && (
        <>
          <div className="dim dim-confronto" onClick={chiudi} />
          <div className="sheet sc-foglio" role="dialog" aria-label={DOMANDE[sub]}>
            <div className="grip" />
            {'duello' in passo ? (
              <>
                <div className="sc-testa"><b>{DOMANDE[sub]}</b><span>{passo.duello.fatti + 1} di {quantiDuelli(passo.duello)}</span></div>
                <div className="sc-barra"><i style={{ width: `${(passo.duello.fatti / quantiDuelli(passo.duello)) * 100}%` }} /></div>
                {scheda('inTesta')}
                <div className="sc-o">oppure</div>
                {scheda('sfidante')}
                <button type="button" className="sc-btn" onClick={chiudi}>Annulla</button>
              </>
            ) : (
              <>
                <div className="sc-fine">
                  <small>{RISPOSTE[sub]}</small>
                  <GlifoTipo tipo={sub} size={52} />
                  <strong>{passo.vincitore.titolo}</strong>
                </div>
                <button type="button" className="sc-btn pieno" onClick={() => { chiudi(); nav.push({ k: 'item', id: passo.vincitore.id }); }}>Apri</button>
                <div className="sc-due">
                  <button type="button" className="sc-btn" onClick={inizia}>Rifai</button>
                  <button type="button" className="sc-btn" onClick={chiudi}>Chiudi</button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
