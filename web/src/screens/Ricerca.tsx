import { useMemo } from 'react';
import { NOMI_TIPO } from '../../../shared/types.ts';
import { formatShortYear } from '../../../shared/dates.ts';
import { dueDate } from '../../../shared/priority.ts';
import { cercaVoci } from '../../../shared/views.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { completaVoce } from '../lib/actions.ts';
import { Back, Cerca, Empty, Row, Top } from '../ui/kit.tsx';
import { useNav } from '../ui/nav.tsx';

/**
 * Ricerca fra tutte le note, anche chiuse, che si aprono nel dettaglio. Sul telefono è una schermata con il suo campo (si apre dal
 * pallino con la lente in alto a destra); sul sito largo mostra i risultati di quello che si scrive nella barra laterale.
 * La casella completa l'attività senza aprirla; per le voci già chiuse è ferma.
 */
export function Ricerca() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const q = nav.query.trim();
  const risultati = useMemo(() => cercaVoci(items, q), [items, q]);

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
        {risultati.map((i) => {
          const chiusa = i.stato === 'fatto' || i.stato === 'saltato';
          const d = dueDate(i);
          return (
            <Row
              key={i.id}
              titolo={i.titolo} tipo={i.tipo}
              meta={[NOMI_TIPO[i.tipo], chiusa ? (i.stato === 'saltato' ? 'saltata' : 'completata') : undefined].filter(Boolean).join(' · ')}
              right={d && !chiusa ? formatShortYear(d, oggi) : undefined}
              check={i.tipo === 'azione' || i.tipo === 'progetto' ? 'circle' : 'square'}
              done={chiusa}
              light={chiusa}
              selected={nav.openId === i.id}
              onCheck={chiusa ? undefined : () => completaVoce(i)}
              onOpen={() => nav.push({ k: 'item', id: i.id })}
            />
          );
        })}
      </div>
    </div>
  );
}
