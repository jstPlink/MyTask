import { useMemo } from 'react';
import { NOMI_FASCIA, type Fascia, type Item } from '../../../shared/types.ts';
import { conteggio, fattaOggi, rigaSettimana } from '../../../shared/routine.ts';
import { formatShort, startOfWeek, addDays, weekDays, parseISO } from '../../../shared/dates.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { segnaRoutine, segnaRoutineGiorno } from '../lib/actions.ts';
import { saveItem } from '../lib/store.ts';
import { Empty, Fab, Sezione, Top } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useNav } from '../ui/nav.tsx';
import { clsx } from '../lib/util.ts';

// ordine delle sezioni; una routine senza fascia sta in «sera»
const FASCE: Fascia[] = ['mattina', 'pomeriggio', 'sera', 'prima_di_dormire'];
const nomeGiorno = (iso: string) => new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric' }).format(parseISO(iso));

/**
 * Scheda Routine: le routine attive per fascia della giornata, con la casella di oggi, la riga dei sette giorni della settimana
 * e il conteggio. Sul sito largo sopra c'è la griglia della settimana in sette colonne, dove si può spuntare qualsiasi giorno.
 * Le routine archiviate stanno in «Parcheggiate» e non compaiono in Oggi finché non si riattivano.
 */
export function Routine() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const routine = useMemo(() => items.filter((i) => i.tipo === 'routine' && !i.eliminato), [items]);
  const attive = routine.filter((r) => r.stato !== 'parcheggiato');
  const parcheggiate = routine.filter((r) => r.stato === 'parcheggiato');
  const lunedi = startOfWeek(oggi);

  const riga = (r: Item) => (
    <div key={r.id} className="row routine">
      <button className={clsx('cb', fattaOggi(r, oggi) && 'done')} aria-label={`Segna «${r.titolo}» per oggi`} aria-pressed={fattaOggi(r, oggi)} onClick={() => segnaRoutine(r)} />
      <button className="grow" style={{ textAlign: 'left' }} onClick={() => nav.push({ k: 'item', id: r.id })}>
        <div className="t1">{r.titolo}</div>
        <div className="t2">{[r.obiettivo, r.volteSettimana ? `${r.volteSettimana} volte a settimana` : 'ogni giorno', r.oraPromemoria ? `promemoria ${r.oraPromemoria}` : undefined].filter(Boolean).join(' · ')}</div>
        <div className="week" aria-hidden="true">
          {rigaSettimana(r, oggi).map((g) => <i key={g.day} className={clsx(g.fatto && 'on', g.oggi && 'today')} />)}
        </div>
      </button>
      <div className="right">{conteggio(r, oggi)}</div>
    </div>
  );

  // schermi larghi: la settimana in sette colonne, si può spuntare qualsiasi giorno
  const griglia = nav.wide && attive.length > 0 && (
    <div className="board" role="group" aria-label="Settimana">
      {weekDays(oggi).map((g) => (
        <div key={g} className={clsx('day', g === oggi && 'today')}>
          <h4>{nomeGiorno(g)}{g === oggi && <span>oggi</span>}</h4>
          {attive.map((r) => {
            const fatta = (r.log ?? []).includes(g);
            return (
              <button key={r.id} className={clsx('pill', fatta && 'done')} aria-pressed={fatta} aria-label={`${r.titolo}, ${nomeGiorno(g)}`} onClick={() => segnaRoutineGiorno(r, g)}>
                {fatta ? '✓ ' : ''}{r.titolo}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <Top senzaTitolo={!nav.wide} title="Routine" sub={nav.wide ? `Settimana dal ${formatShort(lunedi)} al ${formatShort(addDays(lunedi, 6))}` : undefined} right={<PulsanteAspetto />} />
      <div className={clsx('scroll', nav.wide && 'wide-board')}>
        {attive.length === 0 && <Empty>Nessuna routine attiva. Per aggiungerne una scrivi una nota e scegli il tipo «Routine».</Empty>}
        {griglia}
        {FASCE.map((f) => {
          const l = attive.filter((r) => (r.fascia ?? 'sera') === f);
          return l.length ? <Sezione key={f} titolo={NOMI_FASCIA[f]} dettaglio={l.length}>{l.map(riga)}</Sezione> : null;
        })}
        {parcheggiate.length > 0 && (
          <Sezione titolo="Parcheggiate" dettaglio={parcheggiate.length}>
            {parcheggiate.map((r) => (
              <div key={r.id} className="row" style={{ alignItems: 'center' }}>
                <div className="grow"><div className="t1 light">{r.titolo}</div><div className="t2">Non compare in Oggi finché non la attivi</div></div>
                <button className="chip" onClick={() => saveItem({ ...r, stato: 'da_fare' })}>Attiva</button>
              </div>
            ))}
          </Sezione>
        )}
      </div>
      <Fab />
    </>
  );
}
