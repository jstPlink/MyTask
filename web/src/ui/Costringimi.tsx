import { useEffect, useState } from 'react';
import { apriPermessoBlocco, appTelefono, bloccoDisponibile, scegliBlocco, statoBlocco, type AppTelefono, type StatoBlocco } from '../lib/blocco.ts';
import { clsx } from '../lib/util.ts';
import { Field, Gruppo, Toggle } from './kit.tsx';

const MINUTI = [5, 10, 15, 25];

/** L'interruttore «Costringimi» nella nota e, da acceso sul telefono, le app bloccate, i minuti richiesti e il permesso. */
export function Costringimi({ acceso, onChange }: { acceso: boolean; onChange: (v: boolean) => void }) {
  const [stato, setStato] = useState<StatoBlocco>();
  const [apps, setApps] = useState<AppTelefono[]>();
  const [elenco, setElenco] = useState(false);
  const telefono = bloccoDisponibile();
  // si rilegge anche tornando dalle impostazioni di Android (permesso appena attivato)
  useEffect(() => {
    if (!acceso || !telefono) return;
    const leggi = () => { if (document.visibilityState === 'visible') void statoBlocco().then(setStato); };
    leggi();
    document.addEventListener('visibilitychange', leggi);
    return () => document.removeEventListener('visibilitychange', leggi);
  }, [acceso, telefono]);

  const cambia = (o: { app?: string[]; minuti?: number }) => { setStato((s) => (s ? { ...s, ...o } : s)); void scegliBlocco(o); };
  const apriElenco = () => { setElenco(!elenco); if (!apps) void appTelefono().then(setApps); };
  const scelte = stato?.app ?? [];

  return (
    <Gruppo>
      <Field label="Costringimi"><Toggle on={acceso} onChange={onChange} label="Costringimi" /></Field>
      <div className="t2 cs-spiega">{telefono ? 'Blocca le app che distraggono finché non ci lavori.' : 'Sul telefono blocca le app che distraggono finché non ci lavori.'}</div>
      {acceso && stato && (
        <>
          {!stato.permesso && (
            <Field label="Permesso di accessibilità" onClick={() => void apriPermessoBlocco()}><b className="cs-manca">Attiva ›</b></Field>
          )}
          <Field label="App bloccate" onClick={apriElenco}><b>{scelte.length ? `${scelte.length} app` : 'Scegli'} {elenco ? '▴' : '▸'}</b></Field>
          {elenco && (
            <div className="cs-app">
              {!apps && <div className="t2">Leggo le app…</div>}
              {apps?.map((a) => {
                const si = scelte.includes(a.id);
                return (
                  <button key={a.id} type="button" className={clsx('cs-voce', si && 'on')} aria-pressed={si}
                    onClick={() => cambia({ app: si ? scelte.filter((x) => x !== a.id) : [...scelte, a.id] })}>
                    <span>{a.nome}</span><i>{si ? '✓' : ''}</i>
                  </button>
                );
              })}
            </div>
          )}
          <Field label="Si sbloccano dopo">
            <select value={stato.minuti} onChange={(e) => cambia({ minuti: Number(e.target.value) })}>
              {MINUTI.map((m) => <option key={m} value={m}>{m} min di lavoro</option>)}
            </select>
          </Field>
        </>
      )}
    </Gruppo>
  );
}
