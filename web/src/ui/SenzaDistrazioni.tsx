import { bloccoDisponibile } from '../lib/blocco.ts';
import { useStatoBlocco } from '../lib/statoBlocco.ts';
import { useNav } from './nav.tsx';
import { Field, Gruppo, Toggle } from './kit.tsx';

/**
 * L'interruttore «Senza distrazioni» nella nota. App bloccate, minuti e permesso si scelgono in Impostazioni (screens/Distrazioni.tsx);
 * se da acceso sul telefono manca il permesso o non c'è nessuna app, una riga porta lì.
 */
export function SenzaDistrazioni({ acceso, onChange, spiega }: { acceso: boolean; onChange: (v: boolean) => void; spiega?: string }) {
  const nav = useNav();
  const [stato] = useStatoBlocco(acceso && bloccoDisponibile());
  const daFare = acceso && stato && (!stato.permesso || stato.app.length === 0);
  return (
    <Gruppo>
      <Field label="Senza distrazioni"><Toggle on={acceso} onChange={onChange} label="Senza distrazioni" /></Field>
      {acceso && spiega && <div className="nota-verde">{spiega}</div>}
      {daFare && <Field label="Da configurare" onClick={() => nav.push({ k: 'distrazioni' })}><b className="cs-manca">Impostazioni ›</b></Field>}
    </Gruppo>
  );
}
