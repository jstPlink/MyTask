import { useMemo } from 'react';
import type { Tipo } from '../../../shared/types.ts';
import { completate } from '../../../shared/views.ts';
import { useItems } from '../lib/hooks.ts';
import { Row } from './kit.tsx';
import { useNav } from './nav.tsx';
import { GruppoFatte } from './GruppoFatte.tsx';

/** In cima a una scheda, il gruppo collassabile delle note già fatte dei tipi indicati, le più recenti prima. */
export function GiaFatte({ tipi, chiave }: { tipi: Tipo[]; chiave: string }) {
  const nav = useNav();
  const items = useItems();
  const voci = useMemo(() => completate(items, tipi), [items, tipi.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <GruppoFatte nome="Già fatte" n={voci.length} chiave={chiave} sottoAperto="le più recenti prima">
      {(quante) => (
        <div className="sz-corpo">
          {voci.slice(0, quante).map((i) => (
            <Row key={i.id} titolo={i.titolo} tipo={i.tipo} voce={i} centrato senzaBarra fatta
              selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })} />
          ))}
        </div>
      )}
    </GruppoFatte>
  );
}
