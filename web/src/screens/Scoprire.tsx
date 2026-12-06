import { useMemo, useState } from 'react';
import type { Item } from '../../../shared/types.ts';
import { cercaVoci, collezione, completatiCollezione } from '../../../shared/views.ts';
import { useItems } from '../lib/hooks.ts';
import { ordinaCompletati } from '../lib/actions.ts';
import { Cerca, Empty, Fab, Row, Seg, Top, Sezione, ICONA_SVAGO } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useRiordino } from '../ui/riordina.tsx';
import { GruppoFatte } from '../ui/GruppoFatte.tsx';
import { useNav, type SubScoprire } from '../ui/nav.tsx';
import { apriConfronto } from '../lib/confrontoClassifica.ts';

const SUB: { id: SubScoprire; nome: string }[] = [
  { id: 'film', nome: 'Film' }, { id: 'serie', nome: 'Serie' }, { id: 'anime', nome: 'Anime' }, { id: 'gioco', nome: 'Giochi' },
  { id: 'libro', nome: 'Libri' }, { id: 'ricetta', nome: 'Ricette' },
];

/**
 * Scheda Svago: in alto la ricerca, poi i segmenti dei tipi (film, serie, anime, giochi, libri, ricette) e la lista del tipo scelto.
 * Ogni riga ha l'icona del suo tipo al posto del pallino (pellicola per film, serie e anime, gamepad, libro, cappello da chef) e le
 * voci da fare sono in ordine casuale, nuovo a ogni ingresso nella sezione. Sopra c'è il gruppo collassabile delle voci già
 * completate, in un ordine scelto tenendo premuta una riga (la classifica delle preferite): stessa icona del tipo, con il numero
 * della posizione dentro. Le icone sono grigie e tutte della stessa misura.
 */
/** Riepilogo in alto: «3 film», «1 serie tv», «2 giochi»… per la sezione aperta. */
const NOMI_CONTA: Record<SubScoprire, [string, string]> = {
  film: ['film', 'film'], serie: ['serie tv', 'serie tv'], anime: ['anime', 'anime'], gioco: ['gioco', 'giochi'], libro: ['libro', 'libri'], ricetta: ['ricetta', 'ricette'],
};
function contaScoprire(n: number, sub: SubScoprire): string { return `${n} ${NOMI_CONTA[sub][n === 1 ? 0 : 1]}`; }

const NOMI_FATTI: Record<SubScoprire, string> = { film: 'Già visti', serie: 'Già viste', anime: 'Già visti', gioco: 'Già giocati', libro: 'Già letti', ricetta: 'Già fatte' };
const NOMI_A_CASO: Record<SubScoprire, string> = { film: 'un film', serie: 'una serie', anime: 'un anime', gioco: 'un gioco', libro: 'un libro', ricetta: 'una ricetta' };
const CHIAVE_FATTI = 'mytask.intrattenimento.fatti';
/** Titolo della lista delle voci ancora da fare, che la separa dal gruppo delle già viste. */
const NOMI_DA_FARE: Record<SubScoprire, string> = { film: 'Da vedere', serie: 'Da vedere', anime: 'Da vedere', gioco: 'Da giocare', libro: 'Da leggere', ricetta: 'Da cucinare' };

/** Numero pseudo-casuale stabile per una voce e un seme: serve a mescolare le voci da fare senza che cambino ordine a ogni modifica. */
function mescola(id: string, seme: number): number {
  let h = Math.floor(seme * 2 ** 31);
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 2654435761);
  return (h >>> 0) / 2 ** 32;
}

/** Riga di una voce: icona del tipo (con la posizione per le già viste) e, sotto, lo stato se è in corso o in pausa. */
function RigaCollezione({ i, stella, classe, extra }: { i: Item; stella?: number; classe?: string; extra?: React.HTMLAttributes<HTMLElement> }) {
  const nav = useNav();
  const meta = i.stato === 'in_corso' ? 'In corso' : i.stato === 'in_pausa' ? 'In pausa' : undefined;
  return (
    <Row
      titolo={i.titolo} tipo={i.tipo}
      meta={meta || undefined}
      stella={stella}
      icona={ICONA_SVAGO[i.tipo] ?? 'pellicola'}
      senzaBarra={stella !== undefined}
      centrato
      voce={i}
      classe={classe}
      extra={extra}
      selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })}
    />
  );
}

/**
 * Gruppo collassabile delle voci già completate, ognuna con la sua posizione dentro l'icona del tipo; aperto o chiuso resta com'era
 * (salvato sul dispositivo). Tenendo premuta una riga la si sposta: l'ordine è la classifica delle preferite. Durante una
 * ricerca le righe non si spostano (la lista è parziale).
 */
function GiaFatti({ voci, nome, riordinabile }: { voci: Item[]; nome: string; riordinabile: boolean }) {
  const posizione = new Map(voci.map((i, k) => [i.id, k + 1]));
  return (
    <GruppoFatte nome={nome} n={voci.length} chiave={CHIAVE_FATTI}>
      {(quante) => <RigheFatte voci={voci} quante={quante} posizione={posizione} riordinabile={riordinabile} />}
    </GruppoFatte>
  );
}

/** Le prime `quante` opere già viste, riordinabili tra loro; il nuovo ordine tiene in coda quelle non ancora mostrate. */
function RigheFatte({ voci, quante, posizione, riordinabile }: { voci: Item[]; quante: number; posizione: Map<string, number>; riordinabile: boolean }) {
  const visibili = voci.slice(0, quante);
  const resto = voci.slice(quante).map((i) => i.id);
  const ord = useRiordino(visibili.map((i) => i.id), (nuovi) => ordinaCompletati([...nuovi, ...resto]));
  return (
    <div ref={ord.cont} className="sz-corpo riordinabile">
      {ord.ordinati(visibili).map((i) => (
        <RigaCollezione key={i.id} i={i} stella={posizione.get(i.id)}
          classe={ord.preso === i.id ? 'sollevata' : undefined}
          extra={riordinabile ? ord.presa(i.id) : undefined} />
      ))}
    </div>
  );
}

export function Scoprire() {
  const nav = useNav();
  const items = useItems();
  const sub = nav.scoprireSub;
  const [q, setQ] = useState('');
  // seme dell'ordine casuale delle voci da fare: nuovo a ogni ingresso nella scheda e a ogni cambio di sezione
  const [seme, setSeme] = useState(Math.random);
  const filtro = useMemo(() => (q.trim() ? new Set(cercaVoci(items, q, 5000).map((i) => i.id)) : null), [items, q]);
  const lista = useMemo(() => {
    const l = collezione(items, [sub]).filter((i) => !filtro || filtro.has(i.id));
    return l.sort((a, b) => mescola(a.id, seme) - mescola(b.id, seme));
  }, [items, sub, filtro, seme]);
  const fatti = useMemo(() => completatiCollezione(items, [sub]).filter((i) => !filtro || filtro.has(i.id)), [items, sub, filtro]);

  return (
    <>
      <Top senzaTitolo={!nav.wide} title="Svago" sub={contaScoprire(lista.length, sub)} right={<PulsanteAspetto />} />
      <div className="fisso">
        {!nav.wide && <Cerca valore={q} onChange={setQ} placeholder="Cerca nello svago" />}
        <Seg nav uguali voci={SUB} attivo={sub} onChange={(s) => { nav.setScoprireSub(s); setSeme(Math.random()); }} />
      </div>
      <div className="scroll">
        {fatti.length >= 2 && !filtro && (
          <button type="button" className="btn sobrio cf-caso" onClick={() => apriConfronto(fatti[Math.floor(Math.random() * fatti.length)])}>Riordina {NOMI_A_CASO[sub]} a caso</button>
        )}
        <GiaFatti key={sub} voci={fatti} nome={NOMI_FATTI[sub]} riordinabile={!filtro} />
        {lista.length === 0 && <Empty>{filtro ? 'Nessun risultato: prova con altre parole.' : 'Niente in lista.'}</Empty>}
        {lista.length > 0 && (
          <Sezione titolo={NOMI_DA_FARE[sub]}>
            {lista.map((i) => <RigaCollezione key={i.id} i={i} />)}
          </Sezione>
        )}
      </div>
      <Fab />
    </>
  );
}
