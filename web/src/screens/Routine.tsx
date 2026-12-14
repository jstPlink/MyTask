import { useMemo } from 'react';
import type { Item } from '../../../shared/types.ts';
import { dueToday, giornoUtile, perOrario } from '../../../shared/routine.ts';
import { formatShort, startOfWeek, addDays, weekDays, parseISO } from '../../../shared/dates.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { segnaRoutineGiorno } from '../lib/actions.ts';
import { saveItem } from '../lib/store.ts';
import { Empty, Fab, Sezione, Top } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { RigaRoutine } from '../ui/RigaRoutine.tsx';
import { useNav } from '../ui/nav.tsx';
import { clsx } from '../lib/util.ts';

const nomeGiorno = (iso: string) => new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric' }).format(parseISO(iso));

/**
 * Scheda Routine: le routine di oggi e degli altri giorni in ordine di orario, con la casella di oggi, la riga dei sette giorni della settimana
 * e il conteggio. Sul sito largo sopra c'è la griglia della settimana in sette colonne, dove si può spuntare qualsiasi giorno.
 * Le routine archiviate stanno in «Parcheggiate» e non compaiono in Oggi finché non si riattivano.
 */
export function Routine() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const routine = useMemo(() => items.filter((i) => i.tipo === 'routine' && !i.eliminato), [items]);
  const attive = routine.filter((r) => r.stato !== 'parcheggiato').sort(perOrario);
  const parcheggiate = routine.filter((r) => r.stato === 'parcheggiato');
  const lunedi = startOfWeek(oggi);

  const riga = (r: Item) => <RigaRoutine key={r.id} r={r} settimana />;

  // schermi larghi: la settimana in sette colonne, si può spuntare qualsiasi giorno
  const griglia = nav.wide && attive.length > 0 && (
    <div className="board" role="group" aria-label="Settimana">
      {weekDays(oggi).map((g) => (
        <div key={g} className={clsx('day', g === oggi && 'today')}>
          <h4>{nomeGiorno(g)}{g === oggi && <span>oggi</span>}</h4>
          {attive.map((r) => {
            const fatta = (r.log ?? []).includes(g);
            return (
              <button key={r.id} className={clsx('pill', fatta && 'done', !fatta && !giornoUtile(r, g) && 'fuori')} aria-pressed={fatta} aria-label={`${r.titolo}, ${nomeGiorno(g)}`} onClick={() => segnaRoutineGiorno(r, g)}>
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
        {[['Oggi', attive.filter((r) => dueToday(r, oggi))] as const, ['Altri giorni', attive.filter((r) => !dueToday(r, oggi))] as const]
          .map(([nome, l]) => (l.length ? <Sezione key={nome} titolo={nome} dettaglio={l.length}>{l.map(riga)}</Sezione> : null))}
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
