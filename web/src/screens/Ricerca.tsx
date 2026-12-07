import { useMemo } from 'react';
import { NOMI_TIPO, PAROLA_FATTO, type Item, type Tipo } from '../../../shared/types.ts';
import { formatShortYear } from '../../../shared/dates.ts';
import { dueDate, livelloPriorita, withInheritance } from '../../../shared/priority.ts';
import { avanzamento, cercaVoci, classificaPriorita, posizioneCompletato } from '../../../shared/views.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { Back, Cerca, Empty, Sezione, Top, dataFatta, etichettaRiga } from '../ui/kit.tsx';
import { GlifoTipo, Schermo, Spunta, Targhetta } from '../ui/Icone.tsx';
import { clsx, tempoCompatto } from '../lib/util.ts';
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
  const righe = risultati.map((i) => <RigaRicerca key={i.id} voce={i} items={items} oggi={oggi} rank={classifica.get(i.id)} />);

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

/** Come si dice che un'opera è ancora da fare. */
const DA_FARE: Partial<Record<Tipo, string>> = { film: 'da vedere', serie: 'da vedere', gioco: 'da giocare', libro: 'da leggere', ricetta: 'da cucinare' };

/**
 * Un risultato. A sinistra l'icona del tipo o, quando c'è, la posizione: per un'attività in classifica il numero nel colore della
 * priorità (targhetta tratteggiata se non è in classifica, per esempio con una data futura), per un'opera completata il posto tra le
 * preferite. A destra stima, data o percentuale; le completate hanno la data di completamento e la spunta.
 */
function RigaRicerca({ voce: i, items, oggi, rank }: { voce: Item; items: Item[]; oggi: string; rank?: number }) {
  const nav = useNav();
  const chiusa = i.stato === 'fatto' || i.stato === 'saltato';
  const svago = PAROLA_FATTO[i.tipo] !== undefined;
  const padre = i.padreId ? items.find((x) => x.id === i.padreId) : undefined;
  const posto = svago && chiusa ? posizioneCompletato(items, i) : undefined;
  const passi = i.tipo === 'progetto' ? avanzamento(i, items) : undefined;
  const data = chiusa ? undefined : etichettaRiga(i, oggi);
  const d = dueDate(i);
  const inClassifica = i.tipo === 'azione' && !chiusa && rank !== undefined;

  const icona = posto ? <Schermo n={posto.pos} />
    : inClassifica ? <Targhetta n={rank} />
    : i.tipo === 'azione' && !chiusa && !i.inbox ? <Targhetta />
    : <GlifoTipo tipo={i.tipo} size={30} />;

  const destra = chiusa ? dataFatta(i, oggi)
    : passi ? (passi.totale ? `${Math.round((passi.fatti / passi.totale) * 100)}%` : '')
    : i.tipo === 'azione' && inClassifica && i.sforzoMin ? tempoCompatto(i.sforzoMin)
    : d ? formatShortYear(d, oggi) : '';

  // una bozza senza tipo dice solo che è in Inbox
  const bozza = i.tipo === 'nota' && !!i.inbox && !chiusa;
  const dettagli = [
    bozza ? 'In Inbox' : NOMI_TIPO[i.tipo],
    posto ? `${posto.pos}° su ${posto.tot}` : undefined,
    padre?.titolo,
    passi?.totale ? `${passi.fatti} di ${passi.totale} fatti` : undefined,
    i.tipo === 'esperienza' ? i.zona : undefined,
    i.tipo === 'azione' && !chiusa && !inClassifica && i.tipoData === 'fissa' && d && d > oggi ? 'data fissa' : undefined,
    i.stato === 'saltato' ? 'saltata' : i.stato === 'parcheggiato' ? 'archiviata'
      : i.inbox ? (bozza ? undefined : 'in Inbox') : !chiusa ? DA_FARE[i.tipo] : undefined,
  ].filter(Boolean).join(' · ');

  return (
    <button type="button" className={clsx('rr', chiusa && 'chiusa', nav.openId === i.id && 'sel')} onClick={() => nav.push({ k: 'item', id: i.id })}>
      <span className={clsx('rr-sx', inClassifica && `p${livelloPriorita(withInheritance(i, padre), oggi)}`)} aria-hidden="true">{icona}</span>
      <span className="rr-testo">
        <span className="rr-t1">{i.titolo}</span>
        <span className="rr-t2">{dettagli}{data?.ritardo && <b> · {data.testo}</b>}</span>
      </span>
      <span className="rr-dx">
        {destra && <span>{destra}</span>}
        {chiusa && <Spunta />}
      </span>
    </button>
  );
}
