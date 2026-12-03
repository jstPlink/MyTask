import { useMemo, useState } from 'react';
import type { Item } from '../../../shared/types.ts';
import { cercaVoci, collezione, completatiCollezione } from '../../../shared/views.ts';
import { clsx } from '../lib/util.ts';
import { useItems } from '../lib/hooks.ts';
import { ordinaCompletati } from '../lib/actions.ts';
import { Cerca, Empty, Fab, Row, Seg, Top, Sezione } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useRiordino } from '../ui/riordina.tsx';
import { useNav, type SubScoprire } from '../ui/nav.tsx';

const SUB: { id: SubScoprire; nome: string }[] = [
  { id: 'film', nome: 'Film' }, { id: 'serie', nome: 'Serie' }, { id: 'anime', nome: 'Anime' }, { id: 'gioco', nome: 'Giochi' },
  { id: 'libro', nome: 'Libri' }, { id: 'ricetta', nome: 'Ricette' },
];

/**
 * Scheda Svago: in alto la ricerca, poi i segmenti dei tipi (film, serie, anime, giochi, libri, ricette) e la lista del tipo scelto.
 * Le opere hanno il pallino dell'interesse (1-5) e sono ordinate per interesse; le ricette hanno il cappello da chef, senza numero,
 * e un ordine casuale nuovo a ogni ingresso nella sezione. Per film, serie e anime c'è «Cosa guardo stasera?»; sotto (in cima per
 * gli altri tipi) il gruppo collassabile delle voci già completate, con la stellina e l'ordine scelto tenendo premuta una riga.
 */
/** Riepilogo in alto: «3 film», «1 serie tv», «2 giochi»… per la sezione aperta. */
const NOMI_CONTA: Record<SubScoprire, [string, string]> = {
  film: ['film', 'film'], serie: ['serie tv', 'serie tv'], anime: ['anime', 'anime'], gioco: ['gioco', 'giochi'], libro: ['libro', 'libri'], ricetta: ['ricetta', 'ricette'],
};
function contaScoprire(n: number, sub: SubScoprire): string { return `${n} ${NOMI_CONTA[sub][n === 1 ? 0 : 1]}`; }

const NOMI_FATTI: Record<SubScoprire, string> = { film: 'Già visti', serie: 'Già viste', anime: 'Già visti', gioco: 'Già giocati', libro: 'Già letti', ricetta: 'Già fatte' };
const CHIAVE_FATTI = 'mytask.intrattenimento.fatti';
/** Titolo della lista delle voci ancora da fare, che la separa dal gruppo delle già viste. */
const NOMI_DA_FARE: Record<SubScoprire, string> = { film: 'Da vedere', serie: 'Da vedere', anime: 'Da vedere', gioco: 'Da giocare', libro: 'Da leggere', ricetta: 'Da cucinare' };

/** Numero pseudo-casuale stabile per una voce e un seme: serve a mescolare le ricette senza che cambino ordine a ogni modifica. */
function mescola(id: string, seme: number): number {
  let h = Math.floor(seme * 2 ** 31);
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 2654435761);
  return (h >>> 0) / 2 ** 32;
}

/** Riga di una voce: pallino dell'interesse (cappello per le ricette, stellina con la posizione per le già viste), stato e piattaforma sotto. */
function RigaCollezione({ i, stella, classe, extra }: { i: Item; stella?: number; classe?: string; extra?: React.HTMLAttributes<HTMLElement> }) {
  const nav = useNav();
  const meta = [i.stato === 'in_corso' ? 'In corso' : i.stato === 'in_pausa' ? 'In pausa' : undefined, i.piattaforma, i.consigliatoDa ? `consigliato da ${i.consigliatoDa}` : undefined, i.genere].filter(Boolean).join(' · ');
  const ricetta = i.tipo === 'ricetta';
  const interesse = i.interesse ?? 3;
  return (
    <Row
      titolo={i.titolo} tipo={i.tipo}
      meta={meta || undefined}
      interesse={stella === undefined && !ricetta ? interesse : undefined}
      stella={stella}
      cappello={stella === undefined && ricetta}
      senzaBarra={stella !== undefined}
      centrato
      light={stella === undefined && !ricetta && interesse <= 1}
      voce={i}
      classe={classe}
      extra={extra}
      selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })}
    />
  );
}

/**
 * Gruppo collassabile delle voci già completate, ognuna con la stellina e la sua posizione; aperto o chiuso resta com'era
 * (salvato sul dispositivo). Tenendo premuta una riga la si sposta: l'ordine è la classifica delle preferite. Durante una
 * ricerca le righe non si spostano (la lista è parziale).
 */
function GiaFatti({ voci, nome, riordinabile }: { voci: Item[]; nome: string; riordinabile: boolean }) {
  const [aperto, setAperto] = useState(() => localStorage.getItem(CHIAVE_FATTI) === '1');
  const ord = useRiordino(voci.map((i) => i.id), ordinaCompletati);
  if (voci.length === 0) return null;
  const alterna = () => { localStorage.setItem(CHIAVE_FATTI, aperto ? '0' : '1'); setAperto(!aperto); };
  const posizione = new Map(voci.map((i, k) => [i.id, k + 1]));
  return (
    <section className={clsx('sezione gia-fatti', aperto && 'aperta')} aria-label={nome}>
      <button className="acc" aria-expanded={aperto} onClick={alterna}>
        <span className="acc-t">{nome} <span className="acc-n">{voci.length}</span></span>
        <span className="acc-dx"><span className="acc-azione">{aperto ? 'Nascondi' : 'Mostra'}</span><span className={clsx('acc-freccia', aperto && 'aperta')} aria-hidden="true">›</span></span>
      </button>
      {aperto && (
        <div ref={ord.cont} className="sz-corpo riordinabile">
          {ord.ordinati(voci).map((i) => (
            <RigaCollezione key={i.id} i={i} stella={posizione.get(i.id)}
              classe={ord.preso === i.id ? 'sollevata' : undefined}
              extra={riordinabile ? ord.presa(i.id) : undefined} />
          ))}
        </div>
      )}
    </section>
  );
}

export function Scoprire() {
  const nav = useNav();
  const items = useItems();
  const sub = nav.scoprireSub;
  const video = sub === 'film' || sub === 'serie' || sub === 'anime';
  const [q, setQ] = useState('');
  // seme dell'ordine casuale delle ricette: nuovo a ogni ingresso nella scheda e a ogni cambio di sezione
  const [seme, setSeme] = useState(Math.random);
  const filtro = useMemo(() => (q.trim() ? new Set(cercaVoci(items, q, 5000).map((i) => i.id)) : null), [items, q]);
  const lista = useMemo(() => {
    const l = collezione(items, [sub]).filter((i) => !filtro || filtro.has(i.id));
    return sub === 'ricetta' ? l.sort((a, b) => mescola(a.id, seme) - mescola(b.id, seme)) : l;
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
        {video && !filtro && (
          <Sezione titolo="Stasera">
            <button className="card strong tap" onClick={() => nav.push({ k: 'stasera' })}>
              <b>Cosa guardo stasera?</b><span>›</span>
            </button>
          </Sezione>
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
