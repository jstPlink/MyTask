import { useMemo, useState } from 'react';
import type { Tipo } from '../../../shared/types.ts';
import { SENZA_PIATTAFORMA, cercaVoci, collezione, opereSenzaPiattaforma, piattformeUsate } from '../../../shared/views.ts';
import { useItems } from '../lib/hooks.ts';
import { Cerca, ChipsMulti, Empty, Fab, Row, Seg, Top, Sezione } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useNav, type SubScoprire } from '../ui/nav.tsx';

const SUB: { id: SubScoprire; nome: string }[] = [
  { id: 'film', nome: 'Film' }, { id: 'serie', nome: 'Serie' }, { id: 'anime', nome: 'Anime' }, { id: 'gioco', nome: 'Giochi' },
  { id: 'libro', nome: 'Libri' }, { id: 'ricetta', nome: 'Ricette' },
];

/**
 * Scheda Intrattenimento: una lista per tipo (film, serie, anime, giochi, libri, ricette) scelta con i segmenti, con ricerca.
 * Per film, serie e anime ci sono il filtro per piattaforma e il collegamento «Cosa guardo stasera?». Su ogni riga: interesse (1-5)
 * e casella a quattro stati. Sul sito largo i segmenti si nascondono perché le sotto-sezioni sono nella barra laterale.
 */
/** Riepilogo in alto: «3 film», «1 serie tv», «2 giochi»… per la sezione aperta. */
const NOMI_CONTA: Record<SubScoprire, [string, string]> = {
  film: ['film', 'film'], serie: ['serie tv', 'serie tv'], anime: ['anime', 'anime'], gioco: ['gioco', 'giochi'], libro: ['libro', 'libri'], ricetta: ['ricetta', 'ricette'],
};
function contaScoprire(n: number, sub: SubScoprire): string { return `${n} ${NOMI_CONTA[sub][n === 1 ? 0 : 1]}`; }

export function Scoprire() {
  const nav = useNav();
  const items = useItems();
  const sub = nav.scoprireSub;
  const [scelte, setScelte] = useState<string[]>([]);
  const video = sub === 'film' || sub === 'serie' || sub === 'anime';
  const tipi: Tipo[] = [sub];
  const [q, setQ] = useState('');
  const filtro = useMemo(() => (q.trim() ? new Set(cercaVoci(items, q, 5000).map((i) => i.id)) : null), [items, q]);
  const lista = useMemo(
    () => collezione(items, tipi, video ? scelte : []).filter((i) => !filtro || filtro.has(i.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, sub, scelte, filtro],
  );
  const piattaforme = useMemo(() => {
    if (!video) return [];
    const usate = piattformeUsate(items, tipi);
    // «Senza piattaforma» compare solo se ci sono opere senza piattaforma (o se è già scelta)
    return opereSenzaPiattaforma(items, tipi) > 0 || scelte.includes(SENZA_PIATTAFORMA) ? [...usate, SENZA_PIATTAFORMA] : usate;
  }, [items, sub, video, scelte]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Top senzaTitolo={!nav.wide} title="Intrattenimento" sub={contaScoprire(lista.length, sub)} right={<PulsanteAspetto />} />
      <div className="fisso">
        <Seg nav uguali voci={SUB} attivo={sub} onChange={(s) => { nav.setScoprireSub(s); setScelte([]); }} />
        {!nav.wide && <Cerca valore={q} onChange={setQ} placeholder="Cerca in intrattenimento" />}
      </div>
      <div className="scroll">
        {video && piattaforme.length > 0 && <ChipsMulti voci={piattaforme} scelte={scelte} onChange={setScelte} />}
        {video && !filtro && (
          <Sezione titolo="Stasera">
            <button className="card strong tap" onClick={() => nav.push({ k: 'stasera' })}>
              <b>Cosa guardo stasera?</b><span>›</span>
            </button>
          </Sezione>
        )}
        {lista.length === 0 && <Empty>{filtro ? 'Nessun risultato: prova con altre parole.' : 'Niente in lista.'}</Empty>}
        {lista.length > 0 && (
          <Sezione titolo={`${SUB.find((x) => x.id === sub)?.nome ?? ''} da fare`} senzaTitolo>
            {lista.map((i) => {
          const meta = [i.stato === 'in_corso' ? 'In corso' : i.stato === 'in_pausa' ? 'In pausa' : undefined, i.piattaforma, i.consigliatoDa ? `consigliato da ${i.consigliatoDa}` : undefined, i.genere].filter(Boolean).join(' · ');
          const interesse = i.interesse ?? 3;
          return (
            <Row
              key={i.id}
              titolo={i.titolo} tipo={i.tipo}
              meta={meta || undefined}
              interesse={interesse}
              check="square"
              centrato
              light={interesse <= 1}
              voce={i}
              selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })}
            />
          );
            })}
          </Sezione>
        )}
      </div>
      <Fab />
    </>
  );
}
