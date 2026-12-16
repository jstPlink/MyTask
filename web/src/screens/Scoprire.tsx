import { useMemo, useState } from 'react';
import { getItem, saveItem } from '../lib/store.ts';
import type { Item } from '../../../shared/types.ts';
import { collezione, completatiCollezione } from '../../../shared/views.ts';
import { useItems } from '../lib/hooks.ts';
import { ordinaCompletati } from '../lib/actions.ts';
import { Empty, Fab, Row, Seg, Top, Sezione } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useRiordino } from '../ui/riordina.tsx';
import { GruppoFatte } from '../ui/GruppoFatte.tsx';
import { SceltaStasera } from '../ui/SceltaStasera.tsx';
import { Scopri } from '../ui/Scopri.tsx';
import { useCatalogo } from '../lib/catalogo.ts';
import { useNav, type SubScoprire } from '../ui/nav.tsx';
import { useTipiSpenti } from '../lib/sezioni.ts';
import { apriConfronto } from '../lib/confrontoClassifica.ts';

const SUB: { id: SubScoprire; nome: string }[] = [
  { id: 'film', nome: 'Film' }, { id: 'serie', nome: 'Serie' }, { id: 'gioco', nome: 'Giochi' },
  { id: 'libro', nome: 'Libri' }, { id: 'ricetta', nome: 'Ricette' },
];

/**
 * Scheda Svago: in alto i segmenti dei tipi (film, serie, giochi, libri, ricette) e la lista del tipo scelto.
 * Ogni riga ha il biglietto dello Svago al posto del pallino e le
 * voci da fare sono in ordine casuale, nuovo a ogni ingresso nella sezione. Sopra c'è il gruppo collassabile delle voci già
 * completate, in un ordine scelto tenendo premuta una riga (la classifica delle preferite): stessa icona del tipo, con il numero
 * della posizione dentro. Le icone sono grigie e tutte della stessa misura.
 */

const NOMI_FATTI: Record<SubScoprire, string> = { film: 'Già visti', serie: 'Già viste', gioco: 'Già giocati', libro: 'Già letti', ricetta: 'Già fatte' };
const NOMI_A_CASO: Record<SubScoprire, string> = { film: 'un film', serie: 'una serie', gioco: 'un gioco', libro: 'un libro', ricetta: 'una ricetta' };
const CHIAVE_FATTI = 'mytask.intrattenimento.fatti';
/** Titolo della lista delle voci ancora da fare, che la separa dal gruppo delle già viste. */
const NOMI_DA_FARE: Record<SubScoprire, string> = { film: 'Da vedere', serie: 'Da vedere', gioco: 'Da giocare', libro: 'Da leggere', ricetta: 'Da cucinare' };

/** Numero pseudo-casuale stabile per una voce e un seme: serve a mescolare le voci da fare senza che cambino ordine a ogni modifica. */
function mescola(id: string, seme: number): number {
  let h = Math.floor(seme * 2 ** 31);
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 2654435761);
  return (h >>> 0) / 2 ** 32;
}

/** Riga di una voce: icona del tipo (con la posizione per le già viste) e, sotto, lo stato se è in corso o in pausa. */
function RigaCollezione({ i, stella, fatta, classe, extra }: { i: Item; stella?: number; fatta?: boolean; classe?: string; extra?: React.HTMLAttributes<HTMLElement> }) {
  const chiusa = fatta ?? stella !== undefined;
  const nav = useNav();
  const meta = i.stato === 'in_corso' ? 'In corso' : i.stato === 'in_pausa' ? 'In pausa' : undefined;
  return (
    <Row
      titolo={i.titolo} tipo={i.tipo}
      meta={meta || undefined}
      stella={stella}
      svago
      daSmistare={i.daSmistare}
      senzaBarra={chiusa}
      centrato
      voce={i}
      fatta={chiusa}
      classe={classe}
      extra={extra}
      selected={nav.openId === i.id} onOpen={() => {
        // aprendo una voce segnata in «Scopri» il «?» sparisce: l'ha vista, ora la metterà al suo posto
        const viva = getItem(i.id);
        if (viva?.daSmistare) saveItem({ ...viva, daSmistare: undefined, ordine: undefined });
        nav.push({ k: 'item', id: i.id });
      }}
    />
  );
}

/**
 * Gruppo collassabile delle voci già completate, ognuna con la sua posizione dentro l'icona del tipo; aperto o chiuso resta com'era
 * (salvato sul dispositivo). Tenendo premuta una riga la si sposta: l'ordine è la classifica delle preferite.
 */
function GiaFatti({ voci, sub }: { voci: Item[]; sub: SubScoprire }) {
  // le voci da smistare (con il «?») non hanno ancora un posto: i numeri partono dalle altre
  const viste = voci.filter((i) => !i.daSmistare);
  const posizione = new Map(viste.map((i, k) => [i.id, k + 1]));
  return (
    <GruppoFatte nome={NOMI_FATTI[sub]} n={voci.length} chiave={CHIAVE_FATTI} classifica blocco={50}
      sottoAperto="in ordine di preferenza"
      azione={viste.length >= 2 && (
        <button type="button" className="btn sobrio cf-caso" onClick={() => apriConfronto(viste[Math.floor(Math.random() * viste.length)])}>Riordina {NOMI_A_CASO[sub]} a caso</button>
      )}>
      {(quante) => <RigheFatte voci={voci} quante={quante} posizione={posizione} />}
    </GruppoFatte>
  );
}

/** Le prime `quante` opere già viste, riordinabili tra loro; il nuovo ordine tiene in coda quelle non ancora mostrate. */
function RigheFatte({ voci, quante, posizione }: { voci: Item[]; quante: number; posizione: Map<string, number> }) {
  const visibili = voci.slice(0, quante);
  const resto = voci.slice(quante).map((i) => i.id);
  const ord = useRiordino(visibili.map((i) => i.id), (nuovi) => ordinaCompletati([...nuovi, ...resto]));
  return (
    <div ref={ord.cont} className="sz-corpo riordinabile">
      {ord.ordinati(visibili).map((i) => (
        <RigaCollezione key={i.id} i={i} stella={posizione.get(i.id)} fatta
          classe={ord.preso === i.id ? 'sollevata' : undefined}
          extra={ord.presa(i.id)} />
      ))}
    </div>
  );
}

export function Scoprire() {
  const nav = useNav();
  const items = useItems();
  const spenti = useTipiSpenti();
  const voci = SUB.filter((x) => !spenti.has(x.id));
  // la sotto-sezione ricordata può essere spenta (o essere il vecchio «anime»): allora la prima accesa
  const sub: SubScoprire = voci.some((x) => x.id === nav.scoprireSub) ? nav.scoprireSub : (voci[0]?.id ?? 'serie');
  // seme dell'ordine casuale delle voci da fare: nuovo a ogni ingresso nella scheda e a ogni cambio di sezione
  const [seme, setSeme] = useState(Math.random);
  const lista = useMemo(() => {
    return collezione(items, [sub]).sort((a, b) => mescola(a.id, seme) - mescola(b.id, seme));
  }, [items, sub, seme]);
  const fatti = useMemo(() => completatiCollezione(items, [sub]), [items, sub]);
  // «Scopri» (titoli presi da internet) c'è solo se il catalogo è stato scaricato
  const catalogo = useCatalogo();
  const conScopri = catalogo.length > 0 && (['film', 'serie', 'gioco'] as const).some((c) => !spenti.has(c));
  const [scopri, setScopri] = useState(false);

  return (
    <>
      {/* sul sito largo niente titolo né tema (stanno nella barra laterale): la testata c'è solo per «Scopri» */}
      {(!nav.wide || conScopri) && (
        <Top senzaTitolo title="Svago" right={!nav.wide && <PulsanteAspetto />}
          left={conScopri && <button type="button" className="sp-apri" onClick={() => setScopri(true)}>✦ Scopri</button>} />
      )}
      {scopri && <Scopri catalogo={catalogo} onChiudi={() => setScopri(false)} />}
      <div className="scroll">
        {/* in cima la scelta tra film, serie, giochi, libri e ricette; sotto le già fatte */}
        <Seg nav uguali voci={voci} attivo={sub} onChange={(s) => { nav.setScoprireSub(s); setSeme(Math.random()); }} />
        <GiaFatti key={sub} voci={fatti} sub={sub} />
        {lista.length === 0 && <Empty>Niente in lista.</Empty>}
        {lista.length >= 2 && <SceltaStasera key={`scelta-${sub}`} voci={lista} sub={sub} />}
        {lista.length > 0 && (
          <Sezione titolo={NOMI_DA_FARE[sub]} dettaglio={lista.length}>
            {lista.map((i) => <RigaCollezione key={i.id} i={i} />)}
          </Sezione>
        )}
      </div>
      <Fab />
    </>
  );
}
