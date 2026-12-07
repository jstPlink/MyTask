import { useMemo } from 'react';
import { cercaVoci, classificaPriorita } from '../../../shared/views.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { Back, Cerca, Empty, Sezione, Top } from '../ui/kit.tsx';
import { RigaNota } from '../ui/RigaNota.tsx';
import { useNav } from '../ui/nav.tsx';

/**
 * Ricerca fra tutte le note, anche chiuse, che si aprono nel dettaglio. Sul telefono è una schermata con il suo campo (si apre dal
 * pallino con la lente in alto a destra); sul sito largo mostra i risultati di quello che si scrive nella barra laterale.
 */
export function Ricerca() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const q = nav.query.trim();
  const risultati = useMemo(() => cercaVoci(items, q), [items, q]);
  const classifica = useMemo(() => classificaPriorita(items, oggi), [items, oggi]);
  const righe = risultati.map((i) => <RigaNota key={i.id} voce={i} items={items} oggi={oggi} rank={classifica.get(i.id)} onOpen={() => nav.push({ k: 'item', id: i.id })} />);

  return (
    <div className={nav.wide ? 'page' : 'pagina-cerca'}>
      {nav.wide ? <Top title="Ricerca" sub={`${risultati.length} ${risultati.length === 1 ? 'risultato' : 'risultati'} per «${q}»`} /> : (
        <>
          <Back />
          {/* la tastiera si apre da sola solo a campo vuoto: tornando da una nota si vedono i risultati */}
          <div className="fisso cerca-tutto"><Cerca valore={nav.query} onChange={nav.setQuery} placeholder="Cerca fra tutte le note" autoFocus={!q} /></div>
        </>
      )}
      <div className="scroll">
        {q && risultati.length === 0 && <Empty>Nessuna voce corrisponde.</Empty>}
        {risultati.length > 0 && (nav.wide ? righe : <Sezione titolo="Risultati" dettaglio={risultati.length}>{righe}</Sezione>)}
      </div>
    </div>
  );
}
