import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Item } from '../../../shared/types.ts';
import { completatiCollezione } from '../../../shared/views.ts';
import { ordinaCompletati } from '../lib/actions.ts';
import { chiudiConfronto, getConfronto, subscribeConfronto } from '../lib/confrontoClassifica.ts';
import { mostraToast } from '../lib/toast.ts';
import { useItems } from '../lib/hooks.ts';
import { useLayer } from './nav.tsx';

/** Il passo in corso del confronto: l'opera da collocare tra `altri` (già in classifica), cercando il suo posto tra `lo` e `hi`. */
type Passo = { scelto: Item; altri: Item[]; lo: number; hi: number };

const NOMI_OPERA: Record<string, string> = { film: 'film', serie: 'serie', anime: 'anime', gioco: 'gioco', libro: 'libro', ricetta: 'ricetta' };

/**
 * Foglio «Meglio o peggio» di Svago: si sceglie un'opera già completata e la si confronta con quelle già in classifica,
 * «è meglio o peggio di X?», partendo da quella a metà e dimezzando a ogni risposta (ricerca binaria: bastano pochi confronti
 * anche con tante opere). Alla fine l'opera prende il suo posto e l'ordine si salva come quello trascinato a mano.
 */
export function ConfrontoClassifica() {
  const tipo = useSyncExternalStore(subscribeConfronto, getConfronto);
  const items = useItems();
  const [passo, setPasso] = useState<Passo>();
  const [storia, setStoria] = useState<Passo[]>([]);

  useLayer('confronto', !!tipo, chiudiConfronto);
  useEffect(() => { if (!tipo) { setPasso(undefined); setStoria([]); } }, [tipo]);
  useEffect(() => {
    if (!tipo) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiConfronto(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [tipo]);

  const lista = useMemo(() => (tipo ? completatiCollezione(items, [tipo]) : []), [items, tipo]);
  if (!tipo) return null;

  const inizia = (scelto: Item) => {
    const altri = lista.filter((i) => i.id !== scelto.id);
    setStoria([]);
    setPasso({ scelto, altri, lo: 0, hi: altri.length });
  };

  /** Salva la classifica con l'opera inserita in posizione `k` (0 = la preferita). */
  const concludi = (p: Passo, k: number) => {
    const prima = lista.map((i) => i.id);
    const nuovi = p.altri.map((i) => i.id);
    nuovi.splice(k, 0, p.scelto.id);
    ordinaCompletati(nuovi);
    chiudiConfronto();
    mostraToast(`«${p.scelto.titolo}» è al n. ${k + 1} di ${nuovi.length}`, { label: 'Annulla', fn: () => ordinaCompletati(prima) });
  };

  /** Risposta: meglio = sta sopra l'opera messa a confronto, peggio = sta sotto. */
  const rispondi = (p: Passo, meglio: boolean) => {
    const meta = Math.floor((p.lo + p.hi) / 2);
    const lo = meglio ? p.lo : meta + 1;
    const hi = meglio ? meta : p.hi;
    if (lo >= hi) { concludi(p, lo); return; }
    setStoria((s) => [...s, p]);
    setPasso({ ...p, lo, hi });
  };

  const indietro = () => {
    const ultimo = storia[storia.length - 1];
    if (ultimo) { setStoria(storia.slice(0, -1)); setPasso(ultimo); }
    else setPasso(undefined);
  };

  const nome = NOMI_OPERA[tipo] ?? 'opera';
  const contro = passo ? passo.altri[Math.floor((passo.lo + passo.hi) / 2)] : undefined;

  return (
    <>
      <div className="dim" onClick={chiudiConfronto} />
      <div className="sheet confronto" role="dialog" aria-label="Meglio o peggio">
        <div className="grip" />
        {!passo || !contro ? (
          <>
            <div className="t1" style={{ fontSize: 18, marginBottom: 2 }}>Meglio o peggio</div>
            <div className="t2" style={{ marginBottom: 8 }}>
              {lista.length < 2 ? `Servono almeno due ${nome} già completati per metterli in classifica.` : `Quale ${nome} vuoi mettere in classifica?`}
            </div>
            {lista.length >= 2 && lista.map((i, k) => (
              <button key={i.id} className="stato-voce" onClick={() => inizia(i)}>
                <span className="cf-pos" aria-hidden="true">{k + 1}</span>
                <span><b>{i.titolo}</b></span>
              </button>
            ))}
          </>
        ) : (
          <>
            <div className="t2" style={{ marginBottom: 4 }}>Confronto {storia.length + 1}</div>
            <div className="t1 cf-titolo">{passo.scelto.titolo}</div>
            <div className="t2" style={{ margin: '10px 0 4px' }}>è meglio o peggio di</div>
            <div className="t1 cf-titolo">{contro.titolo}</div>
            <div className="cf-azioni">
              <button className="btn solid" onClick={() => rispondi(passo, true)}>Meglio</button>
              <button className="btn solid" onClick={() => rispondi(passo, false)}>Peggio</button>
            </div>
            <button className="btn sobrio cf-indietro" onClick={indietro}>{storia.length ? 'Torna al confronto precedente' : `Scegli un altro ${nome}`}</button>
          </>
        )}
      </div>
    </>
  );
}
