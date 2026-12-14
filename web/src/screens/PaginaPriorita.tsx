import { MAX_GRUPPO, riordinaGruppi, type Gruppo as Voce, type IdGruppo } from '../../../shared/pagina.ts';
import type { Tipo } from '../../../shared/types.ts';
import { svagoAttivo } from '../../../shared/sezioni.ts';
import { salvaPagina, usePagina } from '../lib/pagina.ts';
import { useTipiSpenti } from '../lib/sezioni.ts';
import { Back, Gruppo, Top } from '../ui/kit.tsx';
import { useRiordino } from '../ui/riordina.tsx';
import { clsx } from '../lib/util.ts';

const NOMI: Record<IdGruppo, string> = { routine: 'Routine di oggi', attivita: 'Attività', arrivo: 'In arrivo', curiosita: 'Curiosità', esperienze: 'Esperienze', svago: 'Svago' };
const TIPO: Record<Exclude<IdGruppo, 'svago'>, Tipo> = { routine: 'routine', attivita: 'azione', arrivo: 'azione', curiosita: 'curiosita', esperienze: 'esperienza' };

/** Impostazioni › Pagina Priorità: ordine dei gruppi e quante note per ciascuno (0 = nascosto). Le sezioni spente non compaiono. */
export function PaginaPriorita() {
  const pagina = usePagina();
  const spenti = useTipiSpenti();
  const gruppi = pagina.filter((g) => (g.id === 'svago' ? svagoAttivo(spenti).length > 0 : !spenti.has(TIPO[g.id])));
  const ids = gruppi.map((g) => g.id);
  const { cont, presa, preso, ordinati } = useRiordino(ids, (nuovi) => salvaPagina(riordinaGruppi(pagina, nuovi)));
  const cambia = (id: IdGruppo, n: number) => salvaPagina(pagina.map((g) => (g.id === id ? { ...g, n } : g)));
  const quanti = (g: Voce) => (g.n === 0 ? 'No' : g.id === 'routine' && g.n === MAX_GRUPPO.routine ? 'Tutte' : String(g.n));
  // tra «1» e «tutte» le routine passano per i numeri fino a 10
  const piu = (g: Voce) => (g.id === 'routine' && g.n >= 10 ? MAX_GRUPPO.routine : g.n + 1);
  const meno = (g: Voce) => (g.id === 'routine' && g.n > 10 ? 10 : g.n - 1);
  return (
    <>
      <Back />
      <Top title="Pagina Priorità" />
      <div className="scroll">
        <Gruppo titolo="Gruppi, dall'alto in basso">
          <div ref={cont} className="pag-lista">
          {ordinati(gruppi).map((g) => (
            <div key={g.id} {...presa(g.id)} className={clsx('field', 'pag-riga', preso === g.id && 'sollevata')}>
              <span className="pag-maniglia" data-grip aria-hidden="true"><i /></span>
              <b className={g.n === 0 ? 'muted' : undefined}>{NOMI[g.id]}</b>
              <span className="pag-quanti">
                <button type="button" className="chip" aria-label={`Meno ${NOMI[g.id]}`} disabled={g.n === 0} onClick={() => cambia(g.id, meno(g))}>−</button>
                <span aria-live="polite">{quanti(g)}</span>
                <button type="button" className="chip" aria-label={`Più ${NOMI[g.id]}`} disabled={g.n === MAX_GRUPPO[g.id]} onClick={() => cambia(g.id, piu(g))}>+</button>
              </span>
            </div>
          ))}
          </div>
        </Gruppo>
        <div className="t2" style={{ padding: '12px 2px' }}>Trascina un gruppo per spostarlo. Il numero è quante note mostrare in ogni gruppo; con «No» il gruppo non compare. Il widget mostra gli stessi gruppi nello stesso ordine.</div>
        <button type="button" className="btn" onClick={() => salvaPagina(undefined)}>Ripristina</button>
      </div>
    </>
  );
}
