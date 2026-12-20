/**
 * Scheda di una voce (editor): mostra e modifica una nota esistente oppure ne crea una nuova (`nuovo`).
 * Sul telefono occupa tutta la schermata; da 900 px il guscio dell'app la apre come finestra sopra la
 * schermata corrente (il contenuto è lo stesso).
 *
 * Il salvataggio è automatico (mezzo secondo dopo l'ultima modifica e all'uscita). Dall'alto in basso:
 * blocco della priorità (barre nel colore del livello) o, per un'opera già vista, la barra della stellina; poi i gruppi di campi
 * del tipo scelto (nessuno per lo svago, che ha solo titolo, note e cronologia), note e allegati, cronologia (con i dati del completamento), Elimina.
 * Titolo, tipo e stato stanno nella barra in alto (titolo da scrivere, tipo e stato come pillole con menu); una nota dell'Inbox aperta diventa di base un'attività.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NOMI_TIPO, PAROLA_FATTO, TIPI_INTRATTENIMENTO, type Item, type Stato, type TipoData, type Tipo, type VoceChecklist } from '../../../shared/types.ts';
import { formatLong, formatShortYear, relativeDays, today } from '../../../shared/dates.ts';
import { inizioPromemoria, tipoDataDi } from '../../../shared/dataNota.ts';
import { livelloPriorita, dueDate, componentiPunteggio, score, withInheritance } from '../../../shared/priority.ts';
import { avanzamento, cambiaCompletamento, classificaPriorita, figli, luoghiUsati, posizioneCompletato, posizionePriorita, punteggioEffettivo, stimaProgetto } from '../../../shared/views.ts';
import { useAdesso, useItems, useSessione } from '../lib/hooks.ts';
import { tempoDi } from '../lib/sessione.ts';
import { bloccabile } from '../../../shared/blocco.ts';
import { scegliSuoneria, suoniDisponibili } from '../lib/suoni.ts';
import { SenzaDistrazioni } from '../ui/SenzaDistrazioni.tsx';
import { cambiaStatoDaNota, nuovaVoce, ordinaPassi, statoVisto } from '../lib/actions.ts';
import { getItem, removeItem, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { apriStatoMenu } from '../lib/statoMenu.ts';
import { apriConfronto } from '../lib/confrontoClassifica.ts';
import { PostoRullo, TargaPosto } from '../ui/PostoRullo.tsx';
import { useRiordino } from '../ui/riordina.tsx';
import { Back, DatiProgetto, Field, Gruppo, ImportanzaDoppia, Margine, Row, Scelta, Seg, SliderImportanza, Toggle } from '../ui/kit.tsx';
import { BadgeTipo, Freccia } from '../ui/Icone.tsx';
import { CampoTempo } from '../ui/CampoTempo.tsx';
import { AllegatiNote } from '../ui/AllegatiNote.tsx';
import { scriviQuando, scriviTrascorso } from '../../../shared/tempo.ts';
import { useNav } from '../ui/nav.tsx';
import { getTipiSpenti, useTipiSpenti } from '../lib/sezioni.ts';
import { avanzamentoTempo, clsx, mapsUrl, nomeTempo, tempoCompatto } from '../lib/util.ts';
import { margineAtteso, stimaPer, tempoAtteso } from '../../../shared/stima.ts';
import { useMargineNascosto } from '../lib/margineNascosto.ts';
import { avviabile, stimaBloccata } from '../../../shared/sessione.ts';

// Nella tendina «Tipo» film, serie, gioco, libro e ricetta sono un solo gruppo «Svago»
// (la tendina «Sezione» sotto sceglie quale); gli altri tipi corrispondono a un gruppo ciascuno.
// Un tipo fuori elenco (per esempio «nota», la bozza non assegnata dell'Inbox) viene aggiunto alle voci
// finché la voce lo ha, così la tendina mostra sempre il valore reale.
type GruppoTipo = Tipo | 'intrattenimento';
// quando avvisare per una routine, in minuti prima dell'orario (-1: mai)
const ANTICIPI: [number, string][] = [[0, "All'orario"], [5, '5 minuti prima'], [10, '10 minuti prima'], [15, '15 minuti prima'], [30, '30 minuti prima'], [60, '1 ora prima'], [120, '2 ore prima'], [180, '3 ore prima'], [-1, 'Nessuno']];
const GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

/** I giorni della settimana di una routine: tutti accesi vuol dire «ogni giorno»; almeno uno resta scelto. */
function SceltaGiorni({ giorni, onChange }: { giorni?: number[]; onChange: (v: number[] | undefined) => void }) {
  const scelti = giorni?.length ? giorni : [0, 1, 2, 3, 4, 5, 6];
  const cambia = (g: number) => {
    const nuovi = scelti.includes(g) ? scelti.filter((x) => x !== g) : [...scelti, g].sort();
    if (nuovi.length) onChange(nuovi.length === 7 ? undefined : nuovi);
  };
  return (
    <div className="giorni" role="group" aria-label="Giorni della settimana">
      <span>Giorni</span>
      <div>
        {GIORNI.map((nome, g) => (
          <button key={nome} type="button" className={clsx(scelti.includes(g) && 'on')} aria-pressed={scelti.includes(g)} aria-label={nome} onClick={() => cambia(g)}>{nome[0]}</button>
        ))}
      </div>
    </div>
  );
}

const GRUPPI_TIPO: GruppoTipo[] = ['azione', 'progetto', 'esperienza', 'intrattenimento', 'curiosita', 'routine'];
const NOMI_GRUPPO: Record<string, string> = { ...NOMI_TIPO, intrattenimento: 'Svago' };
const IS_INTRATT = (t: Tipo) => TIPI_INTRATTENIMENTO.includes(t);
const gruppoDi = (t: Tipo): GruppoTipo => (IS_INTRATT(t) ? 'intrattenimento' : t);

// Famiglie di tipi: decidono quali gruppi di campi compaiono nell'editor.
const IS_AZIONE = (t: Tipo) => t === 'azione' || t === 'progetto'; // importanza, tempo stimato, priorità calcolata
const IS_DATATO = (t: Tipo) => t === 'azione' || t === 'progetto' || t === 'esperienza'; // data, scadenza fissa, promemoria
const IS_COLLEZIONE = (t: Tipo) => IS_INTRATT(t); // svago: solo titolo, note e cronologia
const HA_INTERESSE = (t: Tipo) => t === 'esperienza'; // slider dell'interesse

/** Il tipo che prende una nota dell'Inbox aperta: attività o, se la sezione è spenta, il primo tipo acceso. */
const tipoDiBase = (): Tipo => (['azione', 'esperienza', 'curiosita', ...TIPI_INTRATTENIMENTO, 'routine'] as Tipo[]).find((x) => !getTipiSpenti().has(x)) ?? 'azione';

/** Quanti giorni prima della scadenza parte la notifica quotidiana. */
const GIORNI_PRIMA = [1, 2, 3, 5, 7, 14, 30];

/** Come si chiamano, nella barra della stellina, le opere completate di ciascun tipo. */
const NOMI_COMPLETATI: Partial<Record<Tipo, string>> = { film: 'film già visti', serie: 'serie già viste', gioco: 'giochi già giocati', libro: 'libri già letti', ricetta: 'ricette già fatte' };

/** Editor di una voce. `id` apre una voce esistente; `nuovo` precompila una voce da creare (tipo, titolo…). */
export function ItemDetail({ id, nuovo }: { id?: string; nuovo?: Partial<Item> }) {
  const nav = useNav();
  const tutte = useItems();
  const iniziale = useMemo<Item>(() => (id && getItem(id)) || nuovaVoce({ tipo: nuovo?.tipo ?? tipoDiBase(), titolo: '', ...nuovo }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Una nota non assegnata (Inbox) che si apre diventa di base un'attività da fare; sarà l'utente a convertirla in altro.
  const [d, setD] = useState<Item>(() => (iniziale.tipo === 'nota' ? { ...iniziale, tipo: tipoDiBase(), inbox: undefined, importanza: iniziale.importanza ?? 3 } : iniziale));
  const ultimoSalvato = useRef<string>(id && getItem(id) ? JSON.stringify(iniziale) : '');
  const ref = useRef(d);
  ref.current = d;

  const salva = (x: Item) => {
    if (!x.titolo.trim()) return;
    const s = JSON.stringify(x);
    if (s === ultimoSalvato.current) return;
    // una voce modificata nell'editor è smistata, ma resta in Inbox finché non ha un tipo; il tempo lavorato si prende sempre
    // dalla voce salvata (il cronometro può averlo aggiornato mentre l'editor era aperto), e così la posizione in classifica e il «?»,
    // che cambiano fuori dall'editor («Meglio o peggio», trascinamento): la copia dell'editor li riporterebbe indietro
    const viva = getItem(x.id);
    saveItem({ ...x, lavoratoMs: viva?.lavoratoMs ?? x.lavoratoMs, ...(viva && { ordine: viva.ordine, daSmistare: viva.daSmistare }), inbox: x.tipo === 'nota' ? true : undefined });
    ultimoSalvato.current = s;
  };

  // Salvataggio automatico: mezzo secondo dopo l'ultima modifica e all'uscita dalla schermata.
  // Una voce senza titolo non viene salvata.
  useEffect(() => {
    const t = setTimeout(() => salva(d), 500);
    return () => clearTimeout(t);
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => salva(ref.current), []); // eslint-disable-line react-hooks/exhaustive-deps

  const up = (p: Partial<Item>) => setD((x) => ({ ...x, ...p }));
  // «Ripeti finché non spunto» è sempre acceso: anche le note con un promemoria impostato in passato lo prendono quando si aprono.
  useEffect(() => { if (d.promemoriaGiornaliero && !d.insisti) up({ insisti: { ogniMinuti: 1440 } }); }, [d.promemoriaGiornaliero, d.insisti]); // eslint-disable-line react-hooks/exhaustive-deps

  // La voce può cambiare stato fuori da questa scheda (casella della riga, finestra del voto): la scheda ne segue
  // stato e dati di completamento senza perdere ciò che si sta scrivendo.
  const salvataOra = tutte.find((i) => i.id === d.id);
  useEffect(() => {
    if (!salvataOra) return;
    const { stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin } = salvataOra;
    // anche la copia usata dal salvataggio all'uscita si aggiorna subito: se la scheda si chiude prima di ridisegnarsi (per
    // esempio «Inizia» sul sito largo) non deve riscrivere lo stato vecchio
    ref.current = { ...ref.current, stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin };
    setD((x) => (x.stato === stato && x.completatoIl === completatoIl && x.completatoTs === completatoTs && x.completatoInPassato === completatoInPassato && x.inCorsoTs === inCorsoTs && x.voto === voto && x.commento === commento && x.durataRealeMin === durataRealeMin
      ? x
      : { ...x, stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin }));
    if (ultimoSalvato.current) {
      try { ultimoSalvato.current = JSON.stringify({ ...JSON.parse(ultimoSalvato.current), stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin }); } catch { /* ignora */ }
    }
  }, [salvataOra?.stato, salvataOra?.completatoIl, salvataOra?.completatoTs, salvataOra?.completatoInPassato, salvataOra?.inCorsoTs, salvataOra?.voto, salvataOra?.commento, salvataOra?.durataRealeMin]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = d.tipo;
  // le sezioni spente non si possono assegnare
  const spenti = useTipiSpenti();
  const svago = TIPI_INTRATTENIMENTO.filter((x) => !spenti.has(x));
  const gruppi = GRUPPI_TIPO.filter((g) => (g === 'intrattenimento' ? svago.length > 0 : !spenti.has(g)));
  const oggi = today();
  const progetti = useMemo(() => tutte.filter((i) => !i.eliminato && i.tipo === 'progetto' && i.id !== d.id && (i.id === d.padreId || (i.stato !== 'fatto' && i.stato !== 'saltato' && i.stato !== 'parcheggiato'))), [tutte, d.id, d.padreId]);
  // Stima del tempo: da attività simili già fatte, con il margine d'errore atteso (solo per le attività).
  const suggerita = useMemo(() => (t === 'azione' && d.titolo.trim().length >= 3 ? stimaPer(d.titolo, tutte.filter((i) => i.id !== d.id)) : undefined), [tutte, t, d.titolo, d.id]);
  const margine = useMemo(() => (suggerita ? suggerita.margine : margineAtteso(tutte)), [suggerita, tutte]);
  const senzaMargine = useMargineNascosto();
  // Tempo lavorato con il cronometro «Inizia» (anche il tratto che sta correndo adesso) e quota sul tempo stimato
  const sessione = useSessione();
  // per un progetto il tempo lavorato è la somma di quello dei suoi passi (più l'eventuale tempo del progetto stesso)
  const sottoNote = t === 'progetto' ? figli(tutte, d.id) : [];
  const inLavoro = sessione.stato === 'lavoro' && (sessione.taskId === d.id || sottoNote.some((c) => c.id === sessione.taskId));
  const adesso = useAdesso(inLavoro);
  const salvataLavoro = tutte.find((i) => i.id === d.id);
  const lavoratoMs = (salvataLavoro ? tempoDi(salvataLavoro, adesso) : 0) + sottoNote.reduce((somma, c) => somma + tempoDi(c, adesso), 0);
  const lavorato = lavoratoMs >= 1000 ? avanzamentoTempo(lavoratoMs, d.tipo === 'curiosita' || d.tipo === 'progetto' ? undefined : d.sforzoMin) : undefined;
  // La stima si blocca quando il tempo lavorato arriva a metà; la correzione proposta (stima + margine) si applica con un tocco,
  // poi il pulsante sparisce finché la stima non viene cambiata a mano
  const bloccata = stimaBloccata(d.sforzoMin, lavoratoMs);
  const corretta = d.sforzoMin ? tempoAtteso(d.sforzoMin, margine) : undefined;
  const proposta = d.sforzoMin && d.stimaCorretta !== d.sforzoMin && Math.round(margine * 100) !== 0 && corretta !== d.sforzoMin ? corretta : undefined;
  // Stato: solo per voci già salvate, escluse bozze non assegnate e progetti (lo stato dipende dalle note sotto)
  const conStato = !!getItem(d.id) && t !== 'nota' && t !== 'progetto' && t !== 'routine'; // le routine si spuntano giorno per giorno
  const classifica = useMemo(() => classificaPriorita(tutte, oggi), [tutte, oggi]); // posizione unica, uguale in tutte le schermate
  const passi = useMemo(() => (t === 'progetto' ? figli(tutte, d.id).filter((c) => c.stato !== 'parcheggiato') : []), [tutte, t, d.id]);
  const checklist = d.checklist ?? [];
  // Blocco della priorità in cima: chiuso di base, ricorda l'ultima scelta (solo su questo dispositivo).
  const [modCompletata, setModCompletata] = useState(false);
  const [prioAperta, setPrioAperta] = useState(() => { try { return localStorage.getItem('mytask.prio.aperta') === '1'; } catch { return false; } });
  const alternaPrio = () => setPrioAperta((v) => { try { localStorage.setItem('mytask.prio.aperta', v ? '0' : '1'); } catch { /* ignora */ } return !v; });
  const setCheck = (c: VoceChecklist[]) => up({ checklist: c.length ? c : undefined });
  const ordChecklist = useRiordino(checklist.map((c) => c.id), (idsNuovi) => setCheck(idsNuovi.map((i) => checklist.find((c) => c.id === i)!)));
  // «Aggiungi un passo»: crea una nota vera (attività con il progetto come padre), che si apre, ha la sua priorità e si segna come tutte le altre
  const aggiungiPasso = (titolo: string) => {
    if (!d.titolo.trim()) { mostraToast('Dai prima un nome al progetto'); return; }
    salva(d); // il progetto deve esistere prima di avere dei passi
    const ordine = Math.max(-1, ...passi.map((p) => p.ordine ?? -1)) + 1;
    saveItem(nuovaVoce({ tipo: 'azione', titolo, padreId: d.id, ordine }));
  };
  const ordPassi = useRiordino(passi.map((c) => c.id), (idsNuovi) => ordinaPassi(d.id, idsNuovi));
  const avanz = t === 'progetto' ? avanzamento(d, tutte) : undefined;

  // Luoghi già inseriti nelle esperienze: si scelgono con un tocco (si restringono mentre si scrive, escluso quello già scelto).
  const luoghiProposti = useMemo(() => {
    const scritto = (d.zona ?? '').trim().toLowerCase();
    return luoghiUsati(tutte).filter((z) => z.toLowerCase() !== scritto && z.toLowerCase().includes(scritto)).slice(0, 12);
  }, [tutte, d.zona]);
  // Priorità: solo attività e progetti hanno un punteggio; un'attività di un progetto eredita importanza e scadenza dal progetto.
  const puntegg = IS_AZIONE(t) ? punteggioEffettivo(withTemp(d), tutte, oggi) : undefined;
  const due = dueDate(d);
  // Posizione in classifica tra le attività aperte (1 = la più prioritaria), la stessa dei numeri in Oggi e in Attività.
  const posizione = useMemo(() => {
    if (puntegg === undefined) return { pos: 1, tot: 1 };
    return posizionePriorita(tutte, withTemp(d), oggi);
  }, [tutte, oggi, d, puntegg]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opera già vista (svago completato): posizione tra le preferite del suo tipo, scelta trascinando le righe in «Già visti»
  const giaVista = IS_COLLEZIONE(t) && (d.stato === 'fatto' || d.stato === 'saltato') ? posizioneCompletato(tutte, d) : undefined;
  // fine della nota per il «Tempo trascorso»: il momento esatto, o mezzogiorno del giorno scelto a mano; niente se «in passato»
  const fineMs = d.completatoInPassato ? undefined : d.completatoTs ?? (d.completatoIl ? new Date(`${d.completatoIl}T12:00:00`).getTime() : undefined);
  const comp = componentiPunteggio(withTemp(d), oggi); // le quattro componenti del punteggio (scadenza, importanza, tempo stimato, età), 0-100
  const livello = puntegg !== undefined ? livelloPriorita(withTemp(d), oggi) : 1;

  /** La voce con importanza e scadenza prese dal progetto, se non le ha proprie. */
  function withTemp(x: Item): Item {
    return x.padreId ? withInheritance(x, getItem(x.padreId)) : x; // stessa eredità usata nelle liste: colori e posizione uguali ovunque
  }

  // Cambiando tipo la voce esce dall'Inbox e riceve i valori di base dei campi del nuovo tipo.
  const cambiaTipo = (nt: Tipo) => {
    const p: Partial<Item> = { tipo: nt, inbox: undefined };
    if (nt !== 'azione') p.padreId = undefined;
    if (HA_INTERESSE(nt) && d.interesse === undefined) p.interesse = 3;
    if (nt === 'routine') { p.log = d.log ?? []; }
    if (IS_AZIONE(nt) && d.importanza === undefined) p.importanza = 3;
    up(p);
  };

  // Data: la prima volta che si imposta una data (attività e progetti) la notifica quotidiana parte 7 giorni prima, alle 9:00, e «Ripeti
  // finché non spunto» è acceso; togliendo la data si tolgono anche tipo e promemoria.
  const cambiaData = (v: string) => {
    if (!v) { up({ inizio: undefined, fine: undefined, rigida: undefined, oraInizio: undefined, oraFine: undefined, tipoData: undefined, promemoriaGiornaliero: undefined, insisti: undefined }); return; }
    const prima = !d.inizio && t !== 'esperienza';
    up({ inizio: v, rigida: undefined, ...(prima ? { promemoriaGiornaliero: { giorniPrima: 7, ora: '07:00' }, insisti: { ogniMinuti: 1440 } } : {}) });
  };
  const cambiaTipoData = (td: TipoData) => up({ tipoData: td, ...(d.promemoriaGiornaliero ? { promemoriaGiornaliero: { ...d.promemoriaGiornaliero, giorniPrima: td === 'fissa' ? 0 : 7 } } : {}) });


  const elimina = () => {
    if (!window.confirm(`Eliminare «${d.titolo || 'questa voce'}»?`)) return;
    ultimoSalvato.current = JSON.stringify(d);
    ref.current = { ...ref.current, titolo: '' }; // senza titolo l'uscita non risalva la voce
    if (getItem(d.id)) {
      const prima = getItem(d.id)!;
      removeItem(d.id);
      mostraToast('Eliminata', { label: 'Annulla', fn: () => saveItem(prima) });
    }
    nav.pop();
  };

  // Data su una riga sola: il selettore «Entro il / Dal» (solo con una data) e, dopo, la data, così si legge «entro il 19/12».
  const campoData = (
    <div className="field campo-data">
      <span>Data</span>
      {d.inizio && (
        <Seg<TipoData> uguali compatto attivo={tipoDataDi(d)} onChange={cambiaTipoData}
          voci={[{ id: 'scadenza', nome: 'Entro il' }, { id: 'fissa', nome: 'Dal' }]} />
      )}
      <input type="date" aria-label="Data" value={d.inizio ?? ''} onChange={(e) => cambiaData(e.target.value)} />
    </div>
  );

  return (
    <>
      <Back label={nuovo && !id ? 'Annulla' : 'Indietro'} />
      <div className="prio-alto">
        {/* Opera già vista: barra grigia con l'icona del tipo e dentro la posizione tra le preferite */}
        {giaVista && (
          <div className="prio psvago" aria-label={`${giaVista.pos}ª preferita su ${giaVista.tot}`}>
            <div className="prio-testa">
              <span className="prio-svago"><TargaPosto n={giaVista.pos} /></span>
              <div className="prio-t">
                <b><PostoRullo n={giaVista.pos} />ª preferita</b>
                <span>su {giaVista.tot} {NOMI_COMPLETATI[t] ?? 'già completate'}</span>
              </div>
              {giaVista.tot >= 2 && <button type="button" className="btn sobrio cf-apri" onClick={() => apriConfronto(getItem(d.id) ?? d)}>Riordina</button>}
            </div>
          </div>
        )}
        {/* Blocco della priorità: posizione in classifica, livello e, se aperto, il peso di ciascun parametro */}
        {puntegg !== undefined && d.stato !== 'fatto' && (
          <div className={clsx('prio', 'fascia', `p${livello}`, prioAperta && 'aperta')} aria-label={`Priorità ${['', 'bassa', 'media', 'alta'][livello]}, ${posizione.pos}° su ${posizione.tot}`}>
            <button type="button" className="prio-testa" aria-expanded={prioAperta} aria-controls="prio-dettagli" onClick={alternaPrio}>
              <b className="prio-posto">{posizione.pos}°</b>
              <span className="prio-su">su {posizione.tot}</span>
              <span className="prio-lvl">Priorità {['', 'bassa', 'media', 'alta'][livello]}</span>
              <span className="prio-chev" aria-hidden="true"><Freccia verso="giu" /></span>
            </button>
            <div className="prio-corpo" id="prio-dettagli" aria-hidden={!prioAperta} inert={!prioAperta}>
              <div className="prio-corpo-in">
            <div className="prio-parti">
              {([['Data di scadenza', comp.scadenza], ['Importanza', comp.importanza], ['Tempo stimato', comp.tempo], ['Età', comp.eta]] as const).map(([nome, v]) => (
                <div key={nome} className="prio-riga"><span>{nome}</span><div className="prio-bar" aria-hidden="true"><i style={{ width: `${v}%` }} /></div></div>
              ))}
            </div>
            <div className="prio-dati">
              <span>{due ? `Scadenza ${relativeDays(due, oggi)}` : 'Senza scadenza'}</span>
              <span>Punteggio {score(withTemp(d), oggi)} su 100</span>
              <span>Importanza {['', 'molto bassa', 'bassa', 'media', 'alta', 'molto alta'][Math.round(d.importanza ?? 3)]}</span>
              {d.sforzoMin ? <span>{nomeTempo(d.sforzoMin)} {!senzaMargine && <Margine valore={margine} />}</span> : null}
            </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="scroll">
        {/* Titolo (al centro in altezza) e, a destra, il tasto quadrato del tipo con sotto, per lo svago, la pillola della sezione
            (film, serie…); lo stato si cambia con la barra in fondo alla scheda */}
        <section className="gruppo blocco-titolo">
          <div className="titolo-riga">
            <TitoloNota valore={d.titolo} autoFocus={!id} onChange={(v) => up({ titolo: v })} />
            <div className="tipo-col">
              <Scelta quadrato label="Tipo" valore={gruppoDi(t)}
                onChange={(g) => cambiaTipo(g === 'intrattenimento' ? (IS_INTRATT(t) ? t : (svago[0] ?? 'film')) : (g as Tipo))}
                voci={(gruppi.includes(gruppoDi(t)) ? gruppi : [...gruppi, gruppoDi(t)]).map((g) => ({ id: g, nome: NOMI_GRUPPO[g], icona: <BadgeTipo tipo={g === 'intrattenimento' ? 'film' : (g as Tipo)} /> }))} />
              {IS_INTRATT(t) && (
                <Scelta pillola label="Sezione" valore={t} onChange={cambiaTipo}
                  voci={svago.map((x) => ({ id: x, nome: NOMI_TIPO[x], icona: <BadgeTipo tipo={x} /> }))} />
              )}
            </div>
          </div>
        </section>
        {/* Attività, progetto, esperienza: progetto di appartenenza, data e scadenza fissa, importanza o interesse, tempo stimato, luogo, promemoria */}
        {IS_DATATO(t) && (
          <Gruppo titolo={NOMI_TIPO[t]}>
            {t === 'azione' && (
              <Scelta label="Progetto" valore={d.padreId ?? ''}
                onChange={(v) => up({ padreId: v || undefined, ...(v ? { importanza: undefined } : {}) })} /* con un progetto l'importanza è la sua */
                voci={[{ id: '', nome: 'Nessuno', icona: null }, ...progetti.map((p) => ({ id: p.id, nome: p.titolo, icona: <BadgeTipo tipo="progetto" /> }))]} />
            )}
            {t === 'esperienza' && campoData}
            {IS_AZIONE(t) && !(t === 'azione' && d.padreId) && <ImportanzaDoppia label="Importanza" valore={d.importanza} onChange={(v) => up({ importanza: v })} />}
            {/* Progetto: i passi (voci figlie) riordinabili; l'ordine è la priorità, il primo passo aperto è il prossimo da fare */}
            {t === 'progetto' && (
              <div className="passi-progetto">
                {avanz && avanz.totale > 0 && (
                  <div className="gp-h gp-h-passi"><DatiProgetto solo="pc" stima={0} fatti={avanz.fatti} totale={avanz.totale} /><b>Passi</b><DatiProgetto solo="tt" stima={stimaProgetto(d, tutte)} fatti={avanz.fatti} totale={avanz.totale} /></div>
                )}
            <div ref={ordChecklist.cont} className="riordinabile">
              {ordChecklist.ordinati(checklist).map((c) => (
                <div key={c.id} className={clsx('row', ordChecklist.preso === c.id && 'sollevata')} {...ordChecklist.presa(c.id)}>
                  <span className="maniglia" data-grip aria-hidden="true"><i /></span>
                  <div className={clsx('grow t1 light', c.fatto && 'struck')}>{c.testo}</div>
                  <button className="chip" aria-label="Togli la voce" onClick={() => setCheck(checklist.filter((x) => x.id !== c.id))}>✕</button>
                  <button className={clsx('cb', c.fatto && 'done')} aria-label={`Segna «${c.testo}»`} onClick={() => setCheck(checklist.map((x) => x.id === c.id ? { ...x, fatto: !x.fatto } : x))} />
                </div>
              ))}
            </div>
            <div ref={ordPassi.cont} className="riordinabile">
              {ordPassi.ordinati(passi).map((c) => (
                <Row key={c.id} voce={c} titolo={c.titolo} tipo={c.tipo} maniglia rank={classifica.get(c.id)}
                  level={livelloPriorita(withTemp(c), oggi)}
                  meta={[c.sforzoMin ? nomeTempo(c.sforzoMin) : undefined, dueDate(c) ? formatShortYear(dueDate(c)!, oggi) : undefined].filter(Boolean).join(' · ') || undefined}
                  dettagli={null}
                  classe={ordPassi.preso === c.id ? 'sollevata' : undefined}
                  extra={ordPassi.presa(c.id)}
                  onOpen={() => nav.push({ k: 'item', id: c.id })} />
              ))}
            </div>
            {(passi.length > 1 || checklist.length > 1) && <div className="t2" style={{ padding: '6px 0 4px' }}>L'ordine è la priorità: il primo passo aperto è il prossimo da fare. Tieni premuta una riga, o trascinala dal bordo sinistro, per spostarla.</div>}
            <AggiungiRiga placeholder="Aggiungi un passo" onAdd={aggiungiPasso} />
              </div>
            )}
            {t === 'esperienza' && <Field label="Interesse"><SliderImportanza verde label="Interesse" valore={d.interesse} onChange={(v) => up({ interesse: v })} /></Field>}
            {t === 'azione' && (
              <CampoTempo label="Tempo stimato" valore={d.sforzoMin} onChange={(m) => up({ sforzoMin: m, stimaCorretta: undefined })} margine={senzaMargine ? undefined : margine} bloccata={bloccata} onProgetto={t === 'azione' ? () => cambiaTipo('progetto') : undefined} />
            )}
            {t === 'azione' && bloccata && <div className="t2" style={{ padding: '6px 0 10px' }}>Hai già lavorato almeno metà del tempo stimato: la stima non si cambia più.</div>}
            {t === 'azione' && !senzaMargine && !bloccata && proposta !== undefined && (
              <div style={{ padding: '6px 0 10px' }}>
                <button type="button" className="btn applica-stima" onClick={() => up({ sforzoMin: proposta, stimaCorretta: proposta })}>
                  <span>{Math.round(margine * 100) > 0 ? 'Aumenta' : 'Riduci'} la stima del <Margine valore={margine} solo /></span>
                  <b>{tempoCompatto(d.sforzoMin!)} → {tempoCompatto(proposta)}</b>
                </button>
              </div>
            )}
            {t === 'azione' && !d.sforzoMin && suggerita && (
              <div className="t2" style={{ padding: '6px 0 10px' }}>
                Stima suggerita da {suggerita.campioni} {suggerita.campioni === 1 ? 'attività simile' : 'attività simili'}: <b>{nomeTempo(suggerita.minuti)}</b> {!senzaMargine && <Margine valore={suggerita.margine} />}{' '}
                <button type="button" className="chip" onClick={() => up({ sforzoMin: suggerita.minuti })}>Usa</button>
              </div>
            )}
            {t === 'esperienza' && <Field label="Luogo"><input value={d.zona ?? ''} placeholder="es. Torino, Osteria da Gigi" onChange={(e) => up({ zona: e.target.value || undefined })} /></Field>}
            {t === 'esperienza' && luoghiProposti.length > 0 && (
              <div className="chips luoghi-scelta" role="group" aria-label="Luoghi già inseriti">
                {luoghiProposti.map((z) => <button key={z} type="button" className="chip" onClick={() => up({ zona: z })}>{z}</button>)}
              </div>
            )}
            {t === 'esperienza' && d.titolo.trim() && (
              <a className="field link" href={mapsUrl(d.titolo, d.zona)} target="_blank" rel="noreferrer"><b style={{ fontWeight: 620 }}>Apri in Google Maps</b><span className="muted"><Freccia /></span></a>
            )}
            {t !== 'esperienza' && campoData}
          </Gruppo>
        )}

        {t === 'routine' && (
          <Gruppo titolo="Routine">
            <Field label="Attiva"><Toggle label="Routine attiva" on={d.stato !== 'parcheggiato'} onChange={(on) => up({ stato: on ? 'da_fare' : 'parcheggiato' })} /></Field>
            <div className="coppia">
              <label className="coppia-box">
                <span>Dalle</span>
                <input type="time" value={d.orario ?? ''} onChange={(e) => up({ orario: e.target.value || undefined })} />
              </label>
              <label className="coppia-box">
                <span>Alle</span>
                <input type="time" value={d.orarioFine ?? ''} onChange={(e) => up({ orarioFine: e.target.value || undefined })} />
              </label>
            </div>
            <SceltaGiorni giorni={d.giorni} onChange={(giorni) => up({ giorni })} />
            {d.orario && (
              <Field label="Promemoria">
                <select value={d.anticipoMin ?? 0} onChange={(e) => up({ anticipoMin: Number(e.target.value) || undefined })}>
                  {ANTICIPI.map(([m, nome]) => <option key={m} value={m}>{nome}</option>)}
                </select>
              </Field>
            )}
            {d.orario && (d.anticipoMin ?? 0) >= 0 && suoniDisponibili() && (
              <Field label="Suoneria" onClick={() => void scegliSuoneria(d.suoneria).then((s) => { if (s !== null) up({ suoneria: s }); })}>
                <b>{d.suoneria ? d.suoneria.nome : 'Predefinita'} ›</b>
              </Field>
            )}
          </Gruppo>
        )}

        {t === 'routine' && d.orario && d.orarioFine && (
          <SenzaDistrazioni acceso={!!d.costringimi} onChange={(v) => up({ costringimi: v || undefined })}
            spiega={`Nei giorni scelti, dalle ${d.orario} alle ${d.orarioFine}, le app scelte sono bloccate finché non la spunti.`} />
        )}
        {/* «Blocco app»: per un'attività scaduta o in scadenza */}
        {t === 'azione' && (d.costringimi || bloccabile(d, oggi)) && <SenzaDistrazioni acceso={!!d.costringimi} onChange={(v) => up({ costringimi: v || undefined })} />}

        {/* Promemoria: solo con una data. Una notifica al giorno (da N giorni prima a scadenza, dal giorno stesso con la data fissa) e «Ripeti finché non spunto» */}
        {IS_DATATO(t) && d.inizio && (
          <Gruppo titolo="Promemoria">
            <Field label={tipoDataDi(d) === 'fissa' ? 'Ricordamelo dal giorno' : 'Ricordamelo ogni giorno'}>
              <Toggle on={!!d.promemoriaGiornaliero} label="Notifica quotidiana"
                onChange={(v) => up(v ? { promemoriaGiornaliero: { giorniPrima: tipoDataDi(d) === 'fissa' ? 0 : 7, ora: '07:00' }, insisti: { ogniMinuti: 1440 } } : { promemoriaGiornaliero: undefined, insisti: undefined })} />
            </Field>
            {d.promemoriaGiornaliero && (
              <>
                <div className="coppia">
                  {tipoDataDi(d) === 'scadenza' && (
                    <label className="coppia-box">
                      <span>Da</span>
                      <select value={d.promemoriaGiornaliero.giorniPrima} onChange={(e) => up({ promemoriaGiornaliero: { ...d.promemoriaGiornaliero!, giorniPrima: Number(e.target.value) } })}>
                        {GIORNI_PRIMA.map((g) => <option key={g} value={g}>{g === 1 ? '1 giorno prima' : `${g} giorni prima`}</option>)}
                      </select>
                    </label>
                  )}
                  <label className="coppia-box ora">
                    <span>Alle</span>
                    <input type="time" value={d.promemoriaGiornaliero.ora} onChange={(e) => up({ promemoriaGiornaliero: { ...d.promemoriaGiornaliero!, ora: e.target.value || '07:00' } })} />
                  </label>
                </div>
              </>
            )}
            {d.promemoriaGiornaliero && (
              <div className="nota-verde">
                Da {formatLong(inizioPromemoria(d)!).toLowerCase()} una notifica al giorno fino a quando non la spunti.
              </div>
            )}
          </Gruppo>
        )}

        <AllegatiNote link={d.link} immagini={d.immagini} onChange={(p) => up(p)}>
          <AreaNote valore={d.note ?? ''} onChange={(v) => up({ note: v || undefined })} />
        </AllegatiNote>

        {/* Cronologia: creata, tempo lavorato, in corso dal e, per una nota fatta, quando, quanto è passato, tempo impiegato e commento */}
        {getItem(d.id) && (
          <Gruppo titolo="Cronologia">
            <div className="field"><span>Creata</span><b style={{ fontWeight: 650 }}>{scriviQuando(d.creato)}</b></div>
            {lavorato && (
              <div className="field cron-lavorato">
                <span>Tempo lavorato</span>
                <span>
                  <b style={{ fontWeight: 650 }}>{lavorato.testo}</b>
                  {lavorato.quota !== undefined && <span className="lv-barra" aria-hidden="true"><i className={lavorato.quota > 1 ? 'oltre' : undefined} style={{ width: `${Math.min(100, lavorato.quota * 100)}%` }} /></span>}
                  {inLavoro && <small className="lv-live">in lavorazione adesso</small>}
                </span>
              </div>
            )}
            {d.inCorsoTs && d.stato !== 'parcheggiato' && (
              <div className="field"><span>In corso dal</span><b style={{ fontWeight: 650 }}>{scriviQuando(d.inCorsoTs)}</b></div>
            )}
            {/* Completata: toccandola si sceglie un altro giorno oppure «In passato» (per esempio un film visto anni fa) */}
            {(d.stato === 'fatto' || d.stato === 'saltato') && (
              <button type="button" className="field link cron-completata" aria-expanded={modCompletata} onClick={() => setModCompletata(!modCompletata)}>
                <span>Completata</span>
                <span><b style={{ fontWeight: 650 }}>{d.completatoInPassato ? 'In passato' : d.completatoTs ? scriviQuando(d.completatoTs) : d.completatoIl ? formatShortYear(d.completatoIl, oggi) : '—'}</b> <span className="muted"><Freccia verso={modCompletata ? 'su' : 'destra'} /></span></span>
              </button>
            )}
            {(d.stato === 'fatto' || d.stato === 'saltato') && modCompletata && (
              <div className="cron-modifica">
                <Field label="Giorno"><input type="date" max={oggi} value={d.completatoInPassato ? '' : d.completatoIl ?? ''} onChange={(e) => { if (e.target.value) up(cambiaCompletamento(d, e.target.value)); }} /></Field>
                <div className="chips">
                  <button type="button" className={clsx('chip', d.completatoInPassato && 'on')} aria-pressed={!!d.completatoInPassato} onClick={() => { up(cambiaCompletamento(d, 'passato')); setModCompletata(false); }}>In passato</button>
                  <button type="button" className={clsx('chip', !d.completatoInPassato && d.completatoIl === oggi && 'on')} onClick={() => { up(cambiaCompletamento(d, oggi)); setModCompletata(false); }}>Oggi</button>
                </div>
              </div>
            )}
            {d.stato === 'fatto' && fineMs !== undefined && fineMs >= d.creato && (
              <div className="field"><span>Tempo trascorso</span><span className="cron-trascorso">{scriviTrascorso(fineMs - d.creato)}</span></div>
            )}
            {d.stato === 'fatto' && d.durataRealeMin !== undefined && <div className="field"><span>Tempo impiegato</span><span>{nomeTempo(d.durataRealeMin)}{d.sforzoMin ? ` (stimato ${nomeTempo(d.sforzoMin)})` : ''}</span></div>}
            {d.stato === 'fatto' && d.commento && <div className="t2" style={{ padding: '10px 0 12px', whiteSpace: 'pre-wrap' }}>{d.commento}</div>}
          </Gruppo>
        )}

        {getItem(d.id) && (
          <div className="btns" style={{ marginTop: 18 }}>
            <button className="btn danger elimina-grande" onClick={elimina}>Elimina</button>
          </div>
        )}
      </div>
      {conStato && <BarraStato voce={salvataOra ?? d} lavoratoMs={lavoratoMs} prima={() => salva(d)} />}
    </>
  );
}

/** Campo con pulsante «Aggiungi» per inserire una riga di checklist. */
/** Campo delle note: non si ridimensiona a mano, cresce da solo e mostra sempre tutto il testo. */
function AreaNote({ valore, onChange }: { valore: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [valore]);
  return <textarea ref={ref} className="textarea textarea-auto" value={valore} placeholder="Appunti" onChange={(e) => onChange(e.target.value)} />;
}

function AggiungiRiga({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('');
  const invia = () => { const x = v.trim(); if (x) { onAdd(x); setV(''); } };
  return (
    <form className="field" onSubmit={(e) => { e.preventDefault(); invia(); }}>
      <input value={v} placeholder={placeholder} style={{ textAlign: 'left' }} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="chip" disabled={!v.trim()}>Aggiungi</button>
    </form>
  );
}

/** Titolo della nota: va a capo da solo (resta tutto visibile accanto al tasto del tipo); Invio chiude la modifica invece di andare a capo. */
function TitoloNota({ valore, onChange, autoFocus }: { valore: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [valore]);
  return (
    <textarea ref={ref} className="title-input" rows={1} value={valore} placeholder="Cosa?" aria-label="Titolo" autoFocus={autoFocus}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} />
  );
}

/**
 * Barra in fondo alla scheda: «Fatta» (verde pieno) a sinistra; a destra «Inizia» se la nota non è mai partita, «Riprendi»
 * se è già stata iniziata (tutti e due solo con il contorno nel colore d'accento), solo per le attività: le altre note hanno solo «Fatta». La pausa è nella schermata a tutto schermo del timer. Tenendo premuto «Fatta» si apre il menu di tutti gli
 * stati (in pausa, da fare). Una nota fatta ha solo «Riapri». «Inizia», «Riprendi» e «Fatta» chiudono anche la nota
 * (tranne «Fatta» sulle opere dello Svago, dove resta per il voto).
 */
function BarraStato({ voce, lavoratoMs, prima }: { voce: Item; lavoratoMs: number; prima: () => void }) {
  const s = statoVisto(voce.stato);
  const timer = useRef<number | undefined>(undefined);
  const lungo = useRef(false);
  const nav = useNav();
  const vai = (stato: Stato) => { prima(); cambiaStatoDaNota(getItem(voce.id) ?? voce, stato, nav.chiudiNotaPoi); };
  if (s === 'fatto') {
    return (
      <div className="barra-stato">
        <button type="button" className="bs-btn riapri" onClick={() => vai('da_fare')}>↺ Riapri</button>
      </div>
    );
  }
  const iniziata = s === 'in_pausa' || s === 'in_corso' || lavoratoMs >= 1000;
  // solo le attività si avviano (curiosità, svago e il resto si segnano solo fatti); «Riprendi» su una nota in corso riapre il timer
  const destra = !avviabile(voce) ? null : (
    <button type="button" className={clsx('bs-btn', iniziata ? 'riprendi' : 'inizia')} onClick={() => vai('in_corso')}>{iniziata ? '↻ Riprendi' : '▶ Inizia'}</button>
  );
  return (
    <div className="barra-stato">
      <button type="button" className="bs-btn fatta"
        onPointerDown={() => { lungo.current = false; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { lungo.current = true; navigator.vibrate?.(25); prima(); apriStatoMenu(getItem(voce.id) ?? voce); }, 450); }}
        onPointerUp={() => window.clearTimeout(timer.current)} onPointerLeave={() => window.clearTimeout(timer.current)} onPointerCancel={() => window.clearTimeout(timer.current)}
        onContextMenu={(e) => { e.preventDefault(); if (!lungo.current) { prima(); apriStatoMenu(getItem(voce.id) ?? voce); } }}
        onClick={() => { if (lungo.current) { lungo.current = false; return; } vai('fatto'); }}>✓ {PAROLA_FATTO[voce.tipo] ?? 'Fatta'}</button>
      {destra}
    </div>
  );
}

