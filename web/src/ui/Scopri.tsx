import { useRef, useState } from 'react';
import { quantiDuelli, scegli, type Passo } from '../../../shared/scelta.ts';
import { faiMia, iniziaScopri, proponibili, rimpiazza, type CategoriaScopri, type Proposta } from '../../../shared/scopri.ts';
import { useItems } from '../lib/hooks.ts';
import { getItem, getTutte, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { useLayer } from './nav.tsx';
import { useTipiSpenti } from '../lib/sezioni.ts';

const CATEGORIE: CategoriaScopri[] = ['film', 'serie', 'gioco'];
const TESTI: Record<CategoriaScopri, { nome: string; domanda: string; visto: string; lista: string; dafare: string; stasera: string }> = {
  film: { nome: 'Film', domanda: 'Cosa guardo stasera?', visto: 'L’ho già visto', lista: 'Già visti', dafare: 'Da vedere', stasera: 'Stasera guardi' },
  serie: { nome: 'Serie TV', domanda: 'Cosa guardo stasera?', visto: 'L’ho già vista', lista: 'Già viste', dafare: 'Da vedere', stasera: 'Stasera guardi' },
  gioco: { nome: 'Videogiochi', domanda: 'Cosa gioco stasera?', visto: 'L’ho già giocato', lista: 'Già giocati', dafare: 'Da giocare', stasera: 'Stasera giochi' },
};

const mescolate = <T,>(l: T[]) => l.map((x) => ({ x, k: Math.random() })).sort((a, b) => a.k - b.k).map((y) => y.x);
const etichetta = (p: Proposta) => [p.anno, p.genere, p.piattaforma].filter(Boolean).join(' · ');

function Locandina({ p }: { p: Proposta }) {
  const [rotta, setRotta] = useState(false);
  return p.immagine && !rotta
    ? <img className="sp-loc" src={p.immagine} alt="" onError={() => setRotta(true)} />
    : <span className="sp-loc" aria-hidden="true">{p.titolo.slice(0, 1).toUpperCase()}</span>;
}

/**
 * Foglio di «Scopri»: la scelta a duelli tra 10 titoli presi da internet, di una categoria a caso (regole in `shared/scopri.ts`).
 * «L'ho già visto» lo aggiunge alle già fatte (in passato, senza data), «Questo no» lo scarta; in tutti e due i casi ne arriva un altro.
 * Il vincitore si può mettere tra le cose da fare.
 */
export function Scopri({ catalogo, onChiudi }: { catalogo: Proposta[]; onChiudi: () => void }) {
  useItems(); // ridisegna quando si aggiunge o si annulla
  useLayer('scopri', true, onChiudi);
  const usate = useRef(new Set<string>());
  const spenti = useTipiSpenti();
  const categorie = CATEGORIE.filter((c) => !spenti.has(c));
  const ultimoTocco = useRef(0);
  const disponibili = (c: CategoriaScopri) => proponibili(catalogo, getTutte(), c).filter((p) => !usate.current.has(p.id));

  const giro = (quale?: CategoriaScopri): { c: CategoriaScopri; passo: Passo<Proposta> } | undefined => {
    usate.current = new Set();
    const c = quale ?? mescolate(categorie).find((x) => disponibili(x).length >= 2);
    const duello = c && iniziaScopri(mescolate(disponibili(c)));
    if (!c || !duello) return undefined;
    [duello.inTesta, duello.sfidante, ...duello.coda].forEach((p) => usate.current.add(p.id));
    return { c, passo: { duello } };
  };
  const [stato, setStato] = useState(() => giro());

  /** Un secondo tocco subito dopo non conta: le schede cambiano sotto il dito. */
  const troppoPresto = () => {
    if (Date.now() - ultimoTocco.current < 300) return true;
    ultimoTocco.current = Date.now();
    return false;
  };

  const aggiungi = (p: Proposta, gia: boolean) => {
    const nota = getItem(p.id);
    if (!nota) return;
    saveItem(faiMia(nota, gia, Date.now()));
    mostraToast(`«${p.titolo}» aggiunto a ${gia ? TESTI[p.c].lista : TESTI[p.c].dafare}`, { label: 'Annulla', fn: () => saveItem(nota) }); // torna una nota di catalogo
  };

  const corpo = () => {
    if (!stato) return <p className="sp-vuoto">Non ci sono abbastanza titoli nuovi da proporre.</p>;
    const { c, passo } = stato;
    const t = TESTI[c];
    if ('vincitore' in passo) {
      const v = passo.vincitore;
      return (
        <>
          <div className="sc-fine">
            <small>{t.stasera}</small>
            <Locandina key={v.id} p={v} />
            <strong>{v.titolo}</strong>
            <small>{etichetta(v)}</small>
            <p>{v.descrizione}</p>
          </div>
          <button type="button" className="sc-btn pieno" onClick={() => { aggiungi(v, false); onChiudi(); }}>+ Aggiungi a {t.dafare}</button>
          <div className="sc-due">
            <button type="button" className="sc-btn" onClick={() => setStato(giro())}>Un altro giro</button>
            <button type="button" className="sc-btn" onClick={onChiudi}>Chiudi</button>
          </div>
        </>
      );
    }
    const d = passo.duello;
    const togli = (quale: 'inTesta' | 'sfidante', gia: boolean) => {
      if (troppoPresto()) return;
      const fuori = d[quale];
      if (gia) aggiungi(fuori, true);
      const nuovo = rimpiazza(d, quale, mescolate(disponibili(c)));
      if ('duello' in nuovo) usate.current.add(nuovo.duello[quale].id);
      setStato({ c, passo: nuovo });
    };
    const scheda = (quale: 'inTesta' | 'sfidante') => {
      const p = d[quale];
      return (
        <div key={p.id} className="sc-voce">
          <button type="button" className="sp-scheda" onClick={() => { if (!troppoPresto()) setStato({ c, passo: scegli(d, quale) }); }}>
            <Locandina p={p} />
            <span className="sp-testo">
              {quale === 'inTesta' && d.vinti > 0 && <span className="sc-targa">In testa</span>}
              <strong>{p.titolo}</strong>
              <em>{etichetta(p)}</em>
              <span className="sp-desc">{p.descrizione}</span>
            </span>
          </button>
          <div className="sp-sotto">
            <button type="button" onClick={() => togli(quale, true)}>✓ {t.visto}</button>
            <button type="button" onClick={() => togli(quale, false)}>✕ Questo no</button>
          </div>
        </div>
      );
    };
    return (
      <>
        <div className="sc-testa"><b>{t.domanda}</b><span>{t.nome} · {d.fatti + 1} di {quantiDuelli(d)}</span></div>
        <div className="sc-barra"><i style={{ width: `${(d.fatti / quantiDuelli(d)) * 100}%` }} /></div>
        {scheda('inTesta')}
        <div className="sc-o">oppure</div>
        {scheda('sfidante')}
        <div className="sc-due">
          <button type="button" className="sc-btn" onClick={onChiudi}>Chiudi</button>
          <button type="button" className="sc-btn" onClick={() => setStato(giro(categorie[(categorie.indexOf(c) + 1) % categorie.length]) ?? stato)}>⟳ Cambia categoria</button>
        </div>
        <p className="sp-fonti">Dati e immagini da TMDB, RAWG e Wikipedia. Non approvato né certificato da TMDB.</p>
      </>
    );
  };

  return (
    <>
      <div className="dim dim-confronto" onClick={onChiudi} />
      <div className="sheet sc-foglio" role="dialog" aria-label="Scopri">
        <div className="grip" />
        {corpo()}
      </div>
    </>
  );
}
