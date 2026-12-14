import { useEffect, useState } from 'react';
import { apriPermessoBlocco, appTelefono, bloccoDisponibile, type AppTelefono } from '../lib/blocco.ts';
import { useStatoBlocco } from '../lib/statoBlocco.ts';
import { Back, Empty, Field, Gruppo, Toggle, Top } from '../ui/kit.tsx';

const MINUTI = [5, 10, 15, 25];

/** Impostazioni › Senza distrazioni (solo telefono): permesso, minuti che sbloccano e app da bloccare, anche tutte insieme. */
export function Distrazioni() {
  const [stato, cambia] = useStatoBlocco(bloccoDisponibile());
  const [apps, setApps] = useState<AppTelefono[]>();
  useEffect(() => { if (bloccoDisponibile()) void appTelefono().then(setApps).catch(() => setApps([])); }, []);
  const scelte = stato?.app ?? [];
  const tutte = !!apps?.length && apps.every((a) => scelte.includes(a.id));
  return (
    <>
      <Back />
      <Top title="Senza distrazioni" />
      <div className="scroll">
        {!bloccoDisponibile() && <Empty>Si configura dal telefono.</Empty>}
        {stato && (
          <>
            <Gruppo>
              {stato.permesso
                ? <Field label="Permesso di accessibilità"><b>Attivo ✓</b></Field>
                : <Field label="Permesso di accessibilità" onClick={() => void apriPermessoBlocco()}><b className="cs-manca">Attiva ›</b></Field>}
              <Field label="Le app si sbloccano dopo">
                <select value={stato.minuti} onChange={(e) => cambia({ minuti: Number(e.target.value) })}>
                  {MINUTI.map((m) => <option key={m} value={m}>{m} min di lavoro</option>)}
                </select>
              </Field>
            </Gruppo>
            <Gruppo titolo="App da bloccare">
              {!apps && <div className="t2">Leggo le app…</div>}
              {!!apps?.length && <Field label="Tutte le app"><Toggle label="Tutte le app" on={tutte} onChange={(v) => cambia({ app: v ? apps.map((a) => a.id) : [] })} /></Field>}
              {apps?.map((a) => (
                <Field key={a.id} label={<span className="cs-nome">{a.icona && <img src={a.icona} alt="" />}{a.nome}</span>}>
                  <Toggle label={a.nome} on={scelte.includes(a.id)} onChange={(v) => cambia({ app: v ? [...scelte, a.id] : scelte.filter((x) => x !== a.id) })} />
                </Field>
              ))}
            </Gruppo>
          </>
        )}
      </div>
    </>
  );
}
