import { TIPI_SEZIONE, type IdSezione } from '../../../shared/sezioni.ts';
import { useItems } from '../lib/hooks.ts';
import { impostaSezione, useSpente } from '../lib/sezioni.ts';
import { getTutte } from '../lib/store.ts';
import { Back, Field, Gruppo, Toggle, Top } from '../ui/kit.tsx';

const PRINCIPALI: [IdSezione, string][] = [['attivita', 'Attività e progetti'], ['esperienze', 'Esperienze'], ['curiosita', 'Curiosità'], ['routine', 'Routine']];
const SVAGO: [IdSezione, string][] = [['film', 'Film'], ['serie', 'Serie TV e anime'], ['gioco', 'Giochi'], ['libro', 'Libri'], ['ricetta', 'Ricette']];

/** Impostazioni › Sezioni: un interruttore per sezione; per quelle spente si dice quante note restano nascoste. */
export function Sezioni() {
  const spente = useSpente();
  useItems(); // ridisegna quando cambiano le note
  const nascoste = (id: IdSezione) => getTutte().filter((i) => !i.eliminato && !i.catalogo && TIPI_SEZIONE[id].includes(i.tipo)).length;
  const riga = ([id, nome]: [IdSezione, string]) => {
    const accesa = !spente.includes(id);
    const n = accesa ? 0 : nascoste(id);
    return (
      <Field key={id} label={n ? `${nome} · ${n} ${n === 1 ? 'nascosta' : 'nascoste'}` : nome}>
        <Toggle label={nome} on={accesa} onChange={(v) => impostaSezione(id, v)} />
      </Field>
    );
  };
  return (
    <>
      <Back />
      <Top title="Sezioni" />
      <div className="scroll">
        <Gruppo titolo="Sezioni">{PRINCIPALI.map(riga)}</Gruppo>
        <Gruppo titolo="Svago">{SVAGO.map(riga)}</Gruppo>
        <div className="t2" style={{ padding: '12px 2px' }}>Una sezione spenta sparisce dall'app e non si può assegnare a una nota. Le sue note non si cancellano: tornano quando la riaccendi.</div>
      </div>
    </>
  );
}
