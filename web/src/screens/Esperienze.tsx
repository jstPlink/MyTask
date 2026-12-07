/**
 * Scheda Esperienze: in cima le esperienze già fatte, poi quelle aperte con i quattro ordini (Data, Luogo, Interesse, Per te).
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatShortYear } from '../../../shared/dates.ts';
import type { Item } from '../../../shared/types.ts';
import { dueDate } from '../../../shared/priority.ts';
import { listaEsperienze } from '../../../shared/views.ts';
import { ordinaPerTe } from '../../../shared/esperienze.ts';
import { chiediPosizione, posizioneRecente, posizioneSalvata, type EsitoPosizione, type Posizione } from '../lib/posizione.ts';
import { cercaLuoghi, coordinateNote, leggiCacheLuoghi, luoghiDaCercare } from '../lib/luoghi.ts';
import { useItems, useOggi } from '../lib/hooks.ts';
import { Empty, Fab, Row, Seg, Sezione, Top } from '../ui/kit.tsx';
import { PulsanteAspetto } from '../ui/PulsanteAspetto.tsx';
import { useNav } from '../ui/nav.tsx';
import { GiaFatte } from '../ui/GiaFatte.tsx';
import { mapsUrl } from '../lib/util.ts';
import { Freccia } from '../ui/Icone.tsx';

export function Esperienze() {
  const nav = useNav();
  return (
    <>
      {!nav.wide && <Top senzaTitolo title="Esperienze" right={<PulsanteAspetto />} />}
      <div className="scroll">
        <GiaFatte tipi={['esperienza']} chiave="mytask.esperienze.fatte" />
        <RigheEsperienze />
      </div>
      <Fab />
    </>
  );
}

// Ordine scelto per le esperienze, ricordato su questo dispositivo.
type OrdineEsperienze = 'data' | 'luogo' | 'interesse' | 'perte';
const CHIAVE_ORDINE = 'mytask.esperienze.ordine';
const leggiOrdine = (): OrdineEsperienze => { try { const v = localStorage.getItem(CHIAVE_ORDINE); return v === 'luogo' || v === 'interesse' || v === 'perte' ? v : 'data'; } catch { return 'data'; } };

/**
 * Esperienze, ordinabili per data (di base: «Con data» poi «Senza data»), luogo (una sezione per luogo),
 * interesse o «Per te» (punteggio che unisce interesse, data più vicina e distanza dalla posizione del telefono).
 */
function RigheEsperienze() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const [ordine, setOrdine] = useState<OrdineEsperienze>(leggiOrdine);
  const cambiaOrdine = (o: OrdineEsperienze) => { setOrdine(o); try { localStorage.setItem(CHIAVE_ORDINE, o); } catch { /* ignora */ } };
  const v = useMemo(() => listaEsperienze(items), [items]);
  const senzaData = useMemo(
    () => v.perZona.flatMap(([, l]) => l).sort((a, b) => (b.interesse ?? 3) - (a.interesse ?? 3) || a.titolo.localeCompare(b.titolo, 'it')),
    [v],
  );
  const tutte = useMemo(() => [...v.conData, ...senzaData], [v, senzaData]);
  // «Per te»: posizione del telefono (resta sul dispositivo) e coordinate dei luoghi, cercate una volta sola e ricordate.
  const [pos, setPos] = useState<Posizione | undefined>(posizioneSalvata);
  const [esitoPos, setEsitoPos] = useState<EsitoPosizione | 'attesa' | undefined>();
  const [cacheLuoghi, setCacheLuoghi] = useState(leggiCacheLuoghi);
  const aggiornaPosizione = () => {
    setEsitoPos('attesa');
    void chiediPosizione().then((r) => { setEsitoPos(r.esito); if (r.posizione) setPos(r.posizione); });
  };
  useEffect(() => {
    if (ordine !== 'perte') return;
    let attivo = true;
    if (!posizioneRecente(pos)) {
      setEsitoPos('attesa');
      void chiediPosizione().then((r) => { if (!attivo) return; setEsitoPos(r.esito); if (r.posizione) setPos(r.posizione); });
    }
    const daCercare = luoghiDaCercare(tutte, cacheLuoghi);
    const ricerca = daCercare.length ? cercaLuoghi(daCercare, (nuova) => { if (attivo) setCacheLuoghi({ ...nuova }); }) : undefined;
    return () => { attivo = false; ricerca?.ferma(); };
  }, [ordine, tutte.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (tutte.length === 0) return <Empty>Nessuna esperienza in lista.</Empty>;
  const riga = (i: Item, km?: number) => (
    <Row key={i.id} titolo={i.titolo} tipo={i.tipo} meta={[i.oraInizio, ordine !== 'luogo' ? i.zona : undefined, km !== undefined ? `a ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km` : undefined, `interesse ${Math.round(i.interesse ?? 3)}`].filter(Boolean).join(' · ')}
      light={!dueDate(i)}
      right={dueDate(i)
        ? formatShortYear(dueDate(i)!, oggi)
        : <a href={i.linkMaps ?? mapsUrl(i.titolo, i.zona)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Maps <Freccia /></a>}
      voce={i} selected={nav.openId === i.id} onOpen={() => nav.push({ k: 'item', id: i.id })} />
  );
  const perData = (a: Item, b: Item) => (dueDate(a) ?? '9999').localeCompare(dueDate(b) ?? '9999') || (b.interesse ?? 3) - (a.interesse ?? 3);
  let corpo: ReactNode;
  if (ordine === 'luogo') {
    const gruppi = new Map<string, Item[]>();
    for (const i of tutte) { const z = i.zona?.trim() || 'Senza luogo'; gruppi.set(z, [...(gruppi.get(z) ?? []), i]); }
    const elenco = [...gruppi.entries()].sort((a, b) => (a[0] === 'Senza luogo' ? 1 : b[0] === 'Senza luogo' ? -1 : a[0].localeCompare(b[0], 'it')));
    corpo = elenco.map(([z, l]) => <Sezione key={z} titolo={z} dettaglio={l.length}>{[...l].sort(perData).map((i) => riga(i))}</Sezione>);
  } else if (ordine === 'perte') {
    const ordinate = ordinaPerTe(tutte, oggi, pos, (i) => coordinateNote(i, cacheLuoghi));
    const senzaLuogo = pos ? ordinate.filter((e) => e.km === undefined).length : 0;
    const stato = esitoPos === 'attesa' && !posizioneRecente(pos) ? 'Cerco la tua posizione…'
      : esitoPos === 'negata' && !pos ? 'Posizione non concessa: ordino per interesse e data. Puoi consentirla dalle impostazioni del telefono.'
      : esitoPos === 'non_disponibile' && !pos ? 'Posizione non disponibile: ordino per interesse e data.'
      : pos ? `Ordinate per interesse, data più vicina e distanza da te${senzaLuogo ? ` · ${senzaLuogo} senza luogo trovato` : ''}.`
      : 'Ordinate per interesse e data più vicina.';
    corpo = (
      <>
        <div className="t2 perte-info">{stato} <button type="button" className="chip" onClick={aggiornaPosizione}>Aggiorna posizione</button></div>
        <Sezione titolo="Per te" dettaglio={ordinate.length}>{ordinate.map((e) => riga(e.item, e.km))}</Sezione>
      </>
    );
  } else if (ordine === 'interesse') {
    corpo = <Sezione titolo="Per interesse" dettaglio={tutte.length}>{[...tutte].sort((a, b) => (b.interesse ?? 3) - (a.interesse ?? 3) || perData(a, b)).map((i) => riga(i))}</Sezione>;
  } else {
    corpo = (
      <>
        {v.conData.length > 0 && <Sezione titolo="Con data" dettaglio={v.conData.length}>{v.conData.map((i) => riga(i))}</Sezione>}
        {senzaData.length > 0 && <Sezione titolo="Senza data" dettaglio={senzaData.length}>{senzaData.map((i) => riga(i))}</Sezione>}
      </>
    );
  }
  return (
    <>
      <Seg<OrdineEsperienze> uguali voci={[{ id: 'data', nome: 'Data' }, { id: 'luogo', nome: 'Luogo' }, { id: 'interesse', nome: 'Interesse' }, { id: 'perte', nome: 'Per te' }]} attivo={ordine} onChange={cambiaOrdine} />
      {corpo}
    </>
  );
}
