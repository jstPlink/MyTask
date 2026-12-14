import type { Item } from '../../../shared/types.ts';
import { fattaOggi, giornoUtile, orarioRoutine, rigaSettimana } from '../../../shared/routine.ts';
import { segnaRoutine } from '../lib/actions.ts';
import { useOggi } from '../lib/hooks.ts';
import { clsx } from '../lib/util.ts';
import { Icona } from './kit.tsx';
import { useNav } from './nav.tsx';

/**
 * Riga di una routine, in Priorità e nella scheda Routine: icona, titolo con l'orario in targhetta e la casella di oggi.
 * Con `settimana` sotto ci sono i sette giorni: pieni quelli attivi, con la spunta quelli fatti, contornato oggi.
 */
export function RigaRoutine({ r, settimana }: { r: Item; settimana?: boolean }) {
  const nav = useNav();
  const oggi = useOggi();
  const fatta = fattaOggi(r, oggi);
  const orario = orarioRoutine(r);
  return (
    <div className={clsx('rt-card', fatta && 'fatta')}>
      <div className="rt-riga">
        <Icona nome="routine" size={24} />
        <button type="button" className="rt-testo" onClick={() => nav.push({ k: 'item', id: r.id })}>
          <span className="rt-titolo">{r.titolo}</span>
          {(orario || r.costringimi) && (
            <span className="rt-meta">
              {orario && <span className="rt-orario">{orario}</span>}
              {r.costringimi && <span className="rt-orario sd">senza distrazioni</span>}
            </span>
          )}
        </button>
        <button type="button" className={clsx('cb', fatta && 'done')} aria-label={`Segna «${r.titolo}» per oggi`} aria-pressed={fatta} onClick={() => segnaRoutine(r)} />
      </div>
      {settimana && (
        <div className="rt-giorni">
          {rigaSettimana(r, oggi).map((g, k) => (
            <i key={g.day} className={clsx(giornoUtile(r, g.day) && 'attivo', g.oggi && 'oggi')}>{g.fatto ? '✓' : 'LMMGVSD'[k]}</i>
          ))}
        </div>
      )}
    </div>
  );
}
