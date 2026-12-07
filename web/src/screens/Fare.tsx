/**
 * Attività (scheda «Fare»): in cima le già fatte, poi le attività aperte in ordine di priorità, con i passi dei progetti riuniti sotto
 * la cartella del progetto e in fondo quelle con la data fissa futura, senza numero.
 */
import { useMemo } from 'react';
import { livelloPriorita, dueDate, withInheritance } from '../../../shared/priority.ts';
import { classificaPriorita, listaAzioni, listaProgetti, raggruppaPerProgetto } from '../../../shared/views.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { DataRiga, Empty, Fab, GruppoProgetto, Row, Sezione, Top, unisciMeta } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useNav } from '../ui/nav.tsx';
import { GiaFatte } from '../ui/GiaFatte.tsx';

/** Scheda Attività: le già fatte e la lista. */
export function Fare() {
  const nav = useNav();
  return (
    <>
      {!nav.wide && <Top senzaTitolo title="Attività" right={<PulsanteAspetto />} />}
      <div className="scroll">
        <GiaFatte tipi={['azione', 'progetto']} chiave="mytask.attivita.fatte" />
        <Azioni />
      </div>
      <Fab />
    </>
  );
}

/**
 * Le attività aperte in ordine di priorità (i passi riuniti sotto la cartella del progetto), poi quelle con la data fissa futura senza
 * numero; il numero è la posizione nella classifica completa. In fondo i progetti che non hanno passi aperti, per poterli aprire.
 */
function Azioni() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const lista = useMemo(() => listaAzioni(items, oggi), [items, oggi]);
  const classifica = useMemo(() => classificaPriorita(items, oggi), [items, oggi]);
  const gruppi = useMemo(() => raggruppaPerProgetto(lista, items), [lista, items]);
  const senzaPassi = useMemo(() => listaProgetti(items, oggi).filter((p) => !gruppi.some((g) => g.progetto?.id === p.progetto.id)), [items, oggi, gruppi]);
  const riga = ({ item, padre }: (typeof lista)[number]) => {
    const d = dueDate(item);
    return (
      <Row
        key={item.id}
        titolo={item.titolo} tipo={item.tipo}
        dettagli={item.stato === 'parcheggiato' ? 'Parcheggiato' : unisciMeta([item.stato === 'in_corso' ? 'In corso' : undefined])}
        right={d ? <DataRiga item={item} oggi={oggi} /> : null}
        level={item.stato === 'parcheggiato' ? 1 : livelloPriorita(withInheritance(item, padre), oggi)} /* un passo ha i colori del progetto (importanza e data ereditate), come nella pagina del progetto */
        rank={classifica.get(item.id)}
        segnaposto
        light={item.stato === 'parcheggiato'}
        voce={item}
        selected={nav.openId === item.id} onOpen={() => nav.push({ k: 'item', id: item.id })}
      />
    );
  };
  return (
    <>
      {lista.length + senzaPassi.length === 0 && <Empty>Nessuna attività aperta.</Empty>}
      {lista.length + senzaPassi.length > 0 && (
        <Sezione titolo="Da fare" dettaglio={lista.length}>
          {gruppi.map((g) => g.progetto
            ? <GruppoProgetto key={g.progetto.id} progetto={g.progetto} fatti={g.fatti} totale={g.totale}>{g.voci.map(riga)}</GruppoProgetto>
            : g.voci.map(riga))}
          {senzaPassi.map((p) => (
            <GruppoProgetto key={p.progetto.id} progetto={p.progetto} fatti={p.fatti} totale={p.totale}>
              {p.totale === 0 && <div className="t2" style={{ padding: '12px 14px' }}>Nessun task: aggiungili aprendo il progetto.</div>}
            </GruppoProgetto>
          ))}
        </Sezione>
      )}
    </>
  );
}
