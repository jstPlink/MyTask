import { useMemo, useState } from 'react';
import { completate, curiosita } from '../../../shared/views.ts';
import { useItems } from '../lib/hooks.ts';
import { Empty, Fab, Row, Top, Sezione } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useNav } from '../ui/nav.tsx';
import { GruppoFatte } from '../ui/GruppoFatte.tsx';

/** Numero pseudo-casuale stabile per una nota e un seme: l'ordine non cambia mentre si sta nella pagina. */
function sorte(id: string, seme: number): number {
  let h = Math.floor(seme * 2 ** 31);
  for (let n = 0; n < id.length; n++) h = Math.imul(h ^ id.charCodeAt(n), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Scheda Curiosità: le note da approfondire, in ordine casuale nuovo a ogni ingresso nella scheda (le archiviate in fondo). Non hanno stima, interesse né
 * posizione: ogni riga ha la stessa targhetta verde con «?». In cima il gruppo collassabile delle già approfondite. Nella pagina principale ne compaiono alcune a
 * caso, diverse a ogni apertura dell'app.
 */
export function Curiosita() {
  const nav = useNav();
  const items = useItems();
  const [seme] = useState(Math.random);
  const lista = useMemo(() => {
    const aperte = curiosita(items).map((i) => [sorte(i.id, seme), i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
    return [...aperte.filter((c) => c.stato !== 'parcheggiato'), ...aperte.filter((c) => c.stato === 'parcheggiato')];
  }, [items, seme]);
  const fatte = useMemo(() => completate(items, ['curiosita']), [items]);

  return (
    <>
      {!nav.wide && <Top senzaTitolo title="Curiosità" right={<PulsanteAspetto />} />}
      <div className="scroll">
        {/* in cima il gruppo collassabile delle curiosità già approfondite, le più recenti prima */}
        <GruppoFatte nome="Già approfondite" n={fatte.length} chiave="mytask.curiosita.fatte" sottoAperto="le più recenti prima">
          {(quante) => (
            <div className="sz-corpo">
              {fatte.slice(0, quante).map((i) => (
                <Row key={i.id} titolo={i.titolo} tipo="curiosita" voce={i} centrato senzaBarra fatta
                  selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })} />
              ))}
            </div>
          )}
        </GruppoFatte>
        {lista.length === 0 && <Empty>Niente da approfondire. Scrivi una curiosità con il pulsante +: di tanto in tanto comparirà nella pagina principale.</Empty>}
        {lista.length > 0 && (
          <Sezione titolo="Da approfondire" dettaglio={lista.length}>
          {lista.map((i) => (
            <Row
              key={i.id}
              titolo={i.titolo} tipo="curiosita"
              check="square"
              centrato
              voce={i}
              selected={nav.openId === i.id}
              onOpen={() => nav.push({ k: 'item', id: i.id })}
            />
          ))}
          </Sezione>
        )}
      </div>
      <Fab />
    </>
  );
}
