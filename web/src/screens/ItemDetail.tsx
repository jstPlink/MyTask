/**
 * Scheda di una voce (editor): mostra e modifica una nota esistente oppure ne crea una nuova (`nuovo`).
 * Sul telefono occupa tutta la schermata; da 900 px il guscio dell'app la apre come finestra sopra la
 * schermata corrente (il contenuto è lo stesso).
 *
 * Il salvataggio è automatico (mezzo secondo dopo l'ultima modifica e all'uscita). Dall'alto in basso:
 * blocco della priorità (barre nel colore del livello) o, per un'opera già vista, la barra della stellina; poi i gruppi di campi
 * del tipo scelto (vedi sotto; non per le opere già viste), note e allegati, cronologia (con i dati del completamento), Elimina.
 * Titolo, tipo e stato stanno nella barra in alto (titolo da scrivere, tipo e stato come pillole con menu); una nota dell'Inbox aperta diventa di base un'attività.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NOMI_FASCIA, NOMI_TIPO, TIPI_INTRATTENIMENTO, type Fascia, type Item, type Stato, type TipoData, type Tipo, type VoceChecklist } from '../../../shared/types.ts';
import { formatLong, formatShortYear, relativeDays, today } from '../../../shared/dates.ts';
import { inizioPromemoria, tipoDataDi } from '../../../shared/dataNota.ts';
import { livelloPriorita, dueDate, componentiPunteggio, score } from '../../../shared/priority.ts';
import { avanzamento, cambiaCompletamento, classificaPriorita, figli, luoghiUsati, nomiUsati, posizioneCompletato, posizionePriorita, punteggioEffettivo, stimaProgetto } from '../../../shared/views.ts';
import { useAdesso, useItems, useSessione } from '../lib/hooks.ts';
import { tempoDi } from '../lib/sessione.ts';
import { cambiaStato, nuovaVoce, ordinaPassi, statoVisto } from '../lib/actions.ts';
import { getItem, removeItem, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { apriStatoMenu } from '../lib/statoMenu.ts';
import { cercaPagine } from '../lib/libri.ts';
import { ENERGIE, MOOD, PIATTAFORME_BASE, TIPOLOGIE } from '../../../shared/stasera.ts';
import { useRiordino } from '../ui/riordina.tsx';
import { Back, DatiProgetto, ETICHETTA, STELLA, Field, Gruppo, ImportanzaDoppia, Margine, Row, Scelta, Seg, SliderImportanza, Tacche, Toggle } from '../ui/kit.tsx';
import { BadgeTipo } from '../ui/Icone.tsx';
import { CampoTempo } from '../ui/CampoTempo.tsx';
import { AllegatiNote } from '../ui/AllegatiNote.tsx';
import { scriviQuando, scriviTrascorso } from '../../../shared/tempo.ts';
import { ROUTINE_VISIBILI, useNav } from '../ui/nav.tsx';
import { avanzamentoTempo, clsx, mapsUrl, nomeTempo, tempoCompatto } from '../lib/util.ts';
import { listaGameDesign, punteggioGameDesign } from '../../../shared/gamedesign.ts';
import { margineAtteso, stimaPer, tempoAtteso } from '../../../shared/stima.ts';
import { stimaBloccata } from '../../../shared/sessione.ts';

// Nella tendina «Tipo» film, serie, anime, gioco e libro sono un solo gruppo «Intrattenimento»
// (la tendina «Sezione» sotto sceglie quale); gli altri tipi corrispondono a un gruppo ciascuno.
// Un tipo fuori elenco (per esempio «nota», la bozza non assegnata dell'Inbox) viene aggiunto alle voci
// finché la voce lo ha, così la tendina mostra sempre il valore reale.
type GruppoTipo = Tipo | 'intrattenimento';
const GRUPPI_TIPO: GruppoTipo[] = (['azione', 'progetto', 'esperienza', 'routine', 'intrattenimento', 'ricetta', 'curiosita'] as GruppoTipo[]).filter((g) => ROUTINE_VISIBILI || g !== 'routine');
const NOMI_GRUPPO: Record<string, string> = { ...NOMI_TIPO, intrattenimento: 'Svago' };
const IS_INTRATT = (t: Tipo) => TIPI_INTRATTENIMENTO.includes(t);
const gruppoDi = (t: Tipo): GruppoTipo => (IS_INTRATT(t) ? 'intrattenimento' : t);

// Famiglie di tipi: decidono quali gruppi di campi compaiono nell'editor.
const IS_AZIONE = (t: Tipo) => t === 'azione' || t === 'progetto'; // importanza, tempo stimato, priorità calcolata
const IS_DATATO = (t: Tipo) => t === 'azione' || t === 'progetto' || t === 'esperienza'; // data, scadenza fissa, promemoria
const IS_VIDEO = (t: Tipo) => t === 'film' || t === 'serie' || t === 'anime'; // piattaforma, tipologia, mood, energia
const IS_COLLEZIONE = (t: Tipo) => IS_VIDEO(t) || t === 'gioco' || t === 'libro' || t === 'ricetta'; // gruppo «Intrattenimento» o «Ricetta»
const HA_INTERESSE = (t: Tipo) => IS_COLLEZIONE(t) || t === 'esperienza' || t === 'gamedesign'; // slider dell'interesse

/** Quanti giorni prima della scadenza parte la notifica quotidiana. */
const GIORNI_PRIMA = [1, 2, 3, 5, 7, 14, 30];

/** Come si chiamano, nella barra della stellina, le opere completate di ciascun tipo. */
const NOMI_COMPLETATI: Partial<Record<Tipo, string>> = { film: 'film già visti', serie: 'serie già viste', anime: 'anime già visti', gioco: 'giochi già giocati', libro: 'libri già letti', ricetta: 'ricette già fatte' };

const TIPI_PIATTO = ['Antipasto', 'Primo', 'Secondo', 'Contorno', 'Dolce', 'Piatto unico', 'Zuppa', 'Pane e lievitati', 'Bevanda'];

/** Editor di una voce. `id` apre una voce esistente; `nuovo` precompila una voce da creare (tipo, titolo…). */
export function ItemDetail({ id, nuovo }: { id?: string; nuovo?: Partial<Item> }) {
  const nav = useNav();
  const tutte = useItems();
  const flatStile = true;
  const iniziale = useMemo<Item>(() => (id && getItem(id)) || nuovaVoce({ tipo: nuovo?.tipo ?? 'azione', titolo: '', ...nuovo }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Una nota non assegnata (Inbox) che si apre diventa di base un'attività da fare; sarà l'utente a convertirla in altro.
  const [d, setD] = useState<Item>(() => (iniziale.tipo === 'nota' ? { ...iniziale, tipo: 'azione', inbox: undefined, importanza: iniziale.importanza ?? 3 } : iniziale));
  const ultimoSalvato = useRef<string>(id && getItem(id) ? JSON.stringify(iniziale) : '');
  const ref = useRef(d);
  ref.current = d;

  const salva = (x: Item) => {
    if (!x.titolo.trim()) return;
    const s = JSON.stringify(x);
    if (s === ultimoSalvato.current) return;
    // una voce modificata nell'editor è smistata, ma resta in Inbox finché non ha un tipo; il tempo lavorato si prende sempre
    // dalla voce salvata (il cronometro può averlo aggiornato mentre l'editor era aperto)
    saveItem({ ...x, lavoratoMs: getItem(x.id)?.lavoratoMs ?? x.lavoratoMs, inbox: x.tipo === 'nota' ? true : undefined });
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
    setD((x) => (x.stato === stato && x.completatoIl === completatoIl && x.completatoTs === completatoTs && x.completatoInPassato === completatoInPassato && x.inCorsoTs === inCorsoTs && x.voto === voto && x.commento === commento && x.durataRealeMin === durataRealeMin
      ? x
      : { ...x, stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin }));
    if (ultimoSalvato.current) {
      try { ultimoSalvato.current = JSON.stringify({ ...JSON.parse(ultimoSalvato.current), stato, completatoIl, completatoTs, completatoInPassato, inCorsoTs, voto, commento, durataRealeMin }); } catch { /* ignora */ }
    }
  }, [salvataOra?.stato, salvataOra?.completatoIl, salvataOra?.completatoTs, salvataOra?.completatoInPassato, salvataOra?.inCorsoTs, salvataOra?.voto, salvataOra?.commento, salvataOra?.durataRealeMin]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = d.tipo;
  const oggi = today();
  const persone = useMemo(() => nomiUsati(tutte), [tutte]);
  const piattaforme = useMemo(() => [...new Set(tutte.map((i) => i.piattaforma).filter((x): x is string => !!x))], [tutte]);
  const progetti = useMemo(() => tutte.filter((i) => !i.eliminato && i.tipo === 'progetto' && i.id !== d.id && (i.id === d.padreId || (i.stato !== 'fatto' && i.stato !== 'saltato' && i.stato !== 'parcheggiato'))), [tutte, d.id, d.padreId]);
  // Stima del tempo: da attività simili già fatte, con il margine d'errore atteso (solo per le attività).
  const suggerita = useMemo(() => (t === 'azione' && d.titolo.trim().length >= 3 ? stimaPer(d.titolo, tutte.filter((i) => i.id !== d.id)) : undefined), [tutte, t, d.titolo, d.id]);
  const margine = useMemo(() => (suggerita ? suggerita.margine : margineAtteso(tutte)), [suggerita, tutte]);
  // Game design: punteggio di priorità dell'idea e posizione tra le altre idee aperte
  const prioritaIdea = useMemo(() => {
    if (t !== 'gamedesign') return '';
    const altre = listaGameDesign(tutte.filter((i) => i.id !== d.id));
    const mio = punteggioGameDesign(d);
    return `${Math.round(mio)} su 100 · ${altre.filter((e) => e.punteggio > mio).length + 1}ª su ${altre.length + 1}`;
  }, [tutte, d, t]);
  // Tempo lavorato con il cronometro «Inizia» (anche il tratto che sta correndo adesso) e quota sul tempo stimato
  const sessione = useSessione();
  const inLavoro = sessione.stato === 'lavoro' && sessione.taskId === d.id;
  const adesso = useAdesso(inLavoro);
  const salvataLavoro = tutte.find((i) => i.id === d.id);
  const lavoratoMs = salvataLavoro ? tempoDi(salvataLavoro, adesso) : 0;
  const lavorato = lavoratoMs >= 1000 ? avanzamentoTempo(lavoratoMs, d.tipo === 'curiosita' ? undefined : d.sforzoMin) : undefined;
  // La stima si blocca quando il tempo lavorato arriva a metà; la correzione proposta (stima + margine) si applica con un tocco,
  // poi il pulsante sparisce finché la stima non viene cambiata a mano
  const bloccata = stimaBloccata(d.sforzoMin, lavoratoMs);
  const corretta = d.sforzoMin ? tempoAtteso(d.sforzoMin, margine) : undefined;
  const proposta = d.sforzoMin && d.stimaCorretta !== d.sforzoMin && Math.round(margine * 100) !== 0 && corretta !== d.sforzoMin ? corretta : undefined;
  // Stato: solo per voci già salvate, escluse routine (si spuntano per giorno), bozze non assegnate e progetti (lo stato dipende dalle note sotto)
  const conStato = !!getItem(d.id) && t !== 'routine' && t !== 'nota' && t !== 'progetto';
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
  // La durata di un gioco si scrive in ore (anche con la virgola) ma si salva in minuti: serve il testo grezzo.
  const [oreTesto, setOreTesto] = useState(() => (d.durataMin ? String(+(d.durataMin / 60).toFixed(1)).replace('.', ',') : ''));
  const [ricercaPagine, setRicercaPagine] = useState<'' | 'cerco' | 'trovate' | 'nonTrovate'>('');
  const ultimoTitoloCercato = useRef('');

  // Libro: le pagine si cercano da sole su Open Library (in rete va solo il titolo) quando il titolo è
  // scritto e le pagine mancano; il risultato non sovrascrive ciò che si è scritto nel frattempo.
  useEffect(() => {
    if (d.tipo !== 'libro' || d.pagine !== undefined) return;
    const titolo = d.titolo.trim();
    if (titolo.length < 3 || titolo === ultimoTitoloCercato.current) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      ultimoTitoloCercato.current = titolo;
      setRicercaPagine('cerco');
      const pagine = await cercaPagine(titolo, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (pagine) { setD((x) => (x.pagine === undefined && x.titolo.trim() === titolo ? { ...x, pagine } : x)); setRicercaPagine('trovate'); }
      else setRicercaPagine('nonTrovate');
    }, 900);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [d.titolo, d.tipo, d.pagine]);

  // Luoghi già inseriti nelle esperienze: si scelgono con un tocco (si restringono mentre si scrive, escluso quello già scelto).
  const luoghiProposti = useMemo(() => {
    const scritto = (d.zona ?? '').trim().toLowerCase();
    return luoghiUsati(tutte).filter((z) => z.toLowerCase() !== scritto && z.toLowerCase().includes(scritto)).slice(0, 12);
  }, [tutte, d.zona]);
  const generi = (d.genere ?? '').split(',').map((x) => x.trim()).filter(Boolean);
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
    return x.padreId ? { ...x, importanza: x.importanza ?? getItem(x.padreId)?.importanza, fine: x.fine ?? (x.inizio ? undefined : getItem(x.padreId)?.fine) } : x;
  }

  // Cambiando tipo la voce esce dall'Inbox e riceve i valori di base dei campi del nuovo tipo.
  const cambiaTipo = (nt: Tipo) => {
    const p: Partial<Item> = { tipo: nt, inbox: undefined };
    if (nt !== 'azione') p.padreId = undefined;
    if (HA_INTERESSE(nt) && d.interesse === undefined) p.interesse = 3;
    if (IS_AZIONE(nt) && d.importanza === undefined) p.importanza = 3;
    if (nt === 'routine') { p.fascia = d.fascia ?? 'sera'; p.log = d.log ?? []; }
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

  return (
    <>
      <Back label={nuovo && !id ? 'Annulla' : 'Indietro'} />
      <div className="prio-alto">
        {/* Opera già vista: barra nel colore primario con la stellina e la posizione tra le preferite */}
        {giaVista && (
          <div className="prio pstella" aria-label={`${giaVista.pos}ª preferita su ${giaVista.tot}`}>
            <div className="prio-testa">
              <span className="prio-n stella"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={STELLA} /></svg><b>{giaVista.pos}</b></span>
              <div className="prio-t">
                <b>{giaVista.pos}ª preferita</b>
                <span>su {giaVista.tot} {NOMI_COMPLETATI[t] ?? 'già completate'}</span>
              </div>
            </div>
          </div>
        )}
        {/* Blocco della priorità: posizione in classifica, livello e, se aperto, il peso di ciascun parametro */}
        {puntegg !== undefined && d.stato !== 'fatto' && (
          <div className={clsx('prio', `p${livello}`, prioAperta && 'aperta')} aria-label={`Priorità ${['', 'bassa', 'media', 'alta'][livello]}, ${posizione.pos}ª da fare su ${posizione.tot}`}>
            <button type="button" className="prio-testa" aria-expanded={prioAperta} aria-controls="prio-dettagli" onClick={alternaPrio}>
              <span className="prio-n"><svg viewBox="0 0 40 32" preserveAspectRatio="none" aria-hidden="true"><path d={ETICHETTA} /></svg><b>{posizione.pos}</b></span>
              <div className="prio-t">
                <b>{posizione.pos}ª da fare</b>
                <span>su {posizione.tot}</span>
              </div>
              <span className="prio-lvl">Priorità {['', 'bassa', 'media', 'alta'][livello]}</span>
              <span className="prio-chev" aria-hidden="true">▾</span>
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
              {d.sforzoMin ? <span>{nomeTempo(d.sforzoMin)} <Margine valore={margine} /></span> : null}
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
                onChange={(g) => cambiaTipo(g === 'intrattenimento' ? (IS_INTRATT(t) ? t : 'film') : (g as Tipo))}
                voci={(GRUPPI_TIPO.includes(gruppoDi(t)) ? GRUPPI_TIPO : [...GRUPPI_TIPO, gruppoDi(t)]).map((g) => ({ id: g, nome: NOMI_GRUPPO[g], icona: <BadgeTipo tipo={g === 'intrattenimento' ? 'film' : (g as Tipo)} /> }))} />
              {IS_INTRATT(t) && (
                <Scelta pillola label="Sezione" valore={t} onChange={cambiaTipo}
                  voci={TIPI_INTRATTENIMENTO.map((x) => ({ id: x, nome: NOMI_TIPO[x], icona: <BadgeTipo tipo={x} /> }))} />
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
            <Field label="Data"><input type="date" value={d.inizio ?? ''} onChange={(e) => cambiaData(e.target.value)} /></Field>
            {d.inizio && (
              <Seg<TipoData> uguali compatto attivo={tipoDataDi(d)} onChange={cambiaTipoData}
                voci={[{ id: 'scadenza', nome: 'Entro il giorno' }, { id: 'fissa', nome: 'Dal giorno' }]} />
            )}
            {IS_AZIONE(t) && !(t === 'azione' && d.padreId) && <ImportanzaDoppia label="Importanza" valore={d.importanza} onChange={(v) => up({ importanza: v })} />}
            {/* Progetto: i passi (voci figlie) riordinabili; l'ordine è la priorità, il primo passo aperto è il prossimo da fare */}
            {t === 'progetto' && (
              <div className="passi-progetto">
                {avanz && avanz.totale > 0 && (flatStile
                  ? <div className="gp-h gp-h-passi"><DatiProgetto solo="pc" stima={0} fatti={avanz.fatti} totale={avanz.totale} /><b>Passi</b><DatiProgetto solo="tt" stima={stimaProgetto(d, tutte)} fatti={avanz.fatti} totale={avanz.totale} /></div>
                  : <div className="t2 passi-t">Passi · {avanz.fatti} su {avanz.totale}</div>)}
            {!flatStile && avanz && avanz.totale > 0 && <Tacche fatti={avanz.fatti} totale={avanz.totale} />}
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
              <CampoTempo label="Tempo stimato" valore={d.sforzoMin} onChange={(m) => up({ sforzoMin: m, stimaCorretta: undefined })} margine={margine} bloccata={bloccata} onProgetto={t === 'azione' ? () => cambiaTipo('progetto') : undefined} />
            )}
            {t === 'azione' && bloccata && <div className="t2" style={{ padding: '6px 0 10px' }}>Hai già lavorato almeno metà del tempo stimato: la stima non si cambia più.</div>}
            {t === 'azione' && !bloccata && proposta !== undefined && (
              <div style={{ padding: '6px 0 10px' }}>
                <button type="button" className="btn applica-stima" onClick={() => up({ sforzoMin: proposta, stimaCorretta: proposta })}>
                  <span>{Math.round(margine * 100) > 0 ? 'Aumenta' : 'Riduci'} la stima del <Margine valore={margine} solo /></span>
                  <b>{tempoCompatto(d.sforzoMin!)} → {tempoCompatto(proposta)}</b>
                </button>
              </div>
            )}
            {t === 'azione' && !d.sforzoMin && suggerita && (
              <div className="t2" style={{ padding: '6px 0 10px' }}>
                Stima suggerita da {suggerita.campioni} {suggerita.campioni === 1 ? 'attività simile' : 'attività simili'}: <b>{nomeTempo(suggerita.minuti)}</b> <Margine valore={suggerita.margine} />{' '}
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
              <a className="field link" href={mapsUrl(d.titolo, d.zona)} target="_blank" rel="noreferrer"><b style={{ fontWeight: 620 }}>Apri in Google Maps</b><span className="muted">›</span></a>
            )}
          </Gruppo>
        )}

        {/* Promemoria: solo con una data. Una notifica al giorno (da N giorni prima a scadenza, dal giorno stesso con la data fissa) e «Ripeti finché non spunto» */}
        {IS_DATATO(t) && d.inizio && (
          <Gruppo titolo="Promemoria">
            <Field label={tipoDataDi(d) === 'fissa' ? 'Ricordamelo dal giorno' : 'Ricordamelo ogni giorno'}>
              <Toggle on={!!d.promemoriaGiornaliero} label="Notifica quotidiana"
                onChange={(v) => up(v ? { promemoriaGiornaliero: { giorniPrima: tipoDataDi(d) === 'fissa' ? 0 : 7, ora: '07:00' }, insisti: { ogniMinuti: 1440 } } : { promemoriaGiornaliero: undefined, insisti: undefined })} />
            </Field>
            {d.promemoriaGiornaliero && (
              <>
                {tipoDataDi(d) === 'scadenza' && (
                  <Field label="Da">
                    <select value={d.promemoriaGiornaliero.giorniPrima} onChange={(e) => up({ promemoriaGiornaliero: { ...d.promemoriaGiornaliero!, giorniPrima: Number(e.target.value) } })}>
                      {GIORNI_PRIMA.map((g) => <option key={g} value={g}>{g === 1 ? '1 giorno prima' : `${g} giorni prima`}</option>)}
                    </select>
                  </Field>
                )}
                <Field label="Alle"><input type="time" value={d.promemoriaGiornaliero.ora} onChange={(e) => up({ promemoriaGiornaliero: { ...d.promemoriaGiornaliero!, ora: e.target.value || '07:00' } })} /></Field>
              </>
            )}
            {d.promemoriaGiornaliero && (
              <div className="nota-verde">
                Da {formatLong(inizioPromemoria(d)!).toLowerCase()} una notifica al giorno fino a quando non la spunti.
              </div>
            )}
          </Gruppo>
        )}

        {/* Game design: un'idea di videogioco con interesse, tempo stimato e difficoltà; dalla loro media pesata (50/30/20) esce la priorità */}
        {t === 'gamedesign' && (
          <Gruppo titolo="Idea">
            <Field label="Interesse"><SliderImportanza verde label="Interesse" valore={d.interesse} onChange={(v) => up({ interesse: v })} /></Field>
            <CampoTempo label="Tempo stimato" valore={d.sforzoMin} onChange={(m) => up({ sforzoMin: m })} />
            <Field label="Difficoltà"><SliderImportanza label="Difficoltà" valore={d.difficolta} onChange={(v) => up({ difficolta: v })} /></Field>
            <Field label="Priorità"><b>{prioritaIdea}</b></Field>
          </Gruppo>
        )}

        {/* Intrattenimento e ricette: interesse e, secondo il tipo, piattaforma, consigliato da, con chi, durata,
            pagine, genere o tipologia, mood ed energia (genere, mood ed energia li compila anche l'arricchimento) */}
        {IS_COLLEZIONE(t) && !giaVista && (
          <Gruppo titolo={IS_INTRATT(t) ? 'Svago' : NOMI_TIPO[t]}>
            <Field label="Interesse"><SliderImportanza verde label="Interesse" valore={d.interesse} onChange={(v) => up({ interesse: v })} /></Field>
            {IS_VIDEO(t) && <Field label="Piattaforma"><input list="piattaforme" value={d.piattaforma ?? ''} placeholder="es. Netflix" onChange={(e) => up({ piattaforma: e.target.value || undefined })} /></Field>}
            {IS_VIDEO(t) && piattaforme.length > 0 && (
              <div className="chips luoghi-scelta" role="group" aria-label="Piattaforme già inserite">
                {piattaforme.map((p) => <button key={p} type="button" className={clsx('chip', d.piattaforma === p && 'on')} aria-pressed={d.piattaforma === p} onClick={() => up({ piattaforma: d.piattaforma === p ? undefined : p })}>{p}</button>)}
              </div>
            )}
            <datalist id="piattaforme">{[...new Set([...piattaforme, ...PIATTAFORME_BASE])].map((p) => <option key={p} value={p} />)}</datalist>
            {t !== 'ricetta' && t !== 'film' && (
              <>
                <Field label="Consigliato da"><input list="persone" value={d.consigliatoDa ?? ''} onChange={(e) => up({ consigliatoDa: e.target.value || undefined })} /></Field>
                <datalist id="persone">{persone.map((p) => <option key={p} value={p} />)}</datalist>
                <Field label="Con chi"><input list="persone" value={d.conChi ?? ''} onChange={(e) => up({ conChi: e.target.value || undefined })} /></Field>
              </>
            )}
            {(t === 'serie' || t === 'anime') && <Field label="Durata (minuti)"><input inputMode="numeric" value={d.durataMin ?? ''} onChange={(e) => up({ durataMin: Number(e.target.value.replace(/\D/g, '')) || undefined })} /></Field>}
            {t === 'gioco' && (
              <Field label="Durata (ore)">
                <input inputMode="decimal" value={oreTesto} placeholder="es. 12" onChange={(e) => {
                  const testo = e.target.value.replace(/[^\d.,]/g, '');
                  setOreTesto(testo);
                  const ore = parseFloat(testo.replace(',', '.'));
                  up({ durataMin: Number.isFinite(ore) && ore > 0 ? Math.round(ore * 60) : undefined });
                }} />
              </Field>
            )}
            {t === 'libro' && (
              <>
                <Field label="Pagine"><input inputMode="numeric" value={d.pagine ?? ''} placeholder="cerco online…" onChange={(e) => up({ pagine: Number(e.target.value.replace(/\D/g, '')) || undefined })} /></Field>
                {ricercaPagine === 'cerco' && d.pagine === undefined && <div className="t2" style={{ padding: '6px 0' }}>Cerco le pagine online…</div>}
                {ricercaPagine === 'trovate' && d.pagine !== undefined && <div className="t2" style={{ padding: '6px 0' }}>Pagine trovate online (puoi correggerle).</div>}
                {ricercaPagine === 'nonTrovate' && d.pagine === undefined && <div className="t2" style={{ padding: '6px 0' }}>Non ho trovato le pagine: scrivile tu.</div>}
              </>
            )}
            {(t === 'gioco' || t === 'libro') && <Field label="Genere"><input value={d.genere ?? ''} onChange={(e) => up({ genere: e.target.value || undefined })} /></Field>}
            {(t === 'ricetta' || IS_VIDEO(t)) && (
              <>
                <div className="t2" style={{ marginTop: 12 }}>{t === 'ricetta' ? 'Genere' : 'Tipologia'}</div>
                <div className="chips" style={{ marginBottom: 12 }}>
                  {[...(t === 'ricetta' ? TIPI_PIATTO : TIPOLOGIE), ...generi.filter((g) => !(t === 'ricetta' ? TIPI_PIATTO : TIPOLOGIE).includes(g))].map((g) => {
                    const on = generi.includes(g);
                    return <button key={g} type="button" aria-pressed={on} className={clsx('chip', on && 'on')}
                      onClick={() => up({ genere: (on ? generi.filter((x) => x !== g) : [...generi, g]).join(', ') || undefined })}>{g}</button>;
                  })}
                </div>
              </>
            )}
            {IS_VIDEO(t) && (
              <>
                <div className="t2">Mood</div>
                <div className="chips">
                  {MOOD.map((m) => <button key={m} type="button" aria-pressed={d.mood === m} className={clsx('chip', d.mood === m && 'on')} onClick={() => up({ mood: d.mood === m ? undefined : m })}>{m}</button>)}
                </div>
                <div className="t2" style={{ marginTop: 12 }}>Energia richiesta</div>
                <div className="chips" style={{ marginBottom: 12 }}>
                  {ENERGIE.map((e) => <button key={e.id} type="button" aria-pressed={d.energia === e.id} className={clsx('chip', d.energia === e.id && 'on')} onClick={() => up({ energia: d.energia === e.id ? undefined : e.id })}>{e.nome}</button>)}
                </div>
              </>
            )}
          </Gruppo>
        )}

        {/* Routine: momento della giornata, frequenza settimanale, obiettivo minimo, ora del promemoria */}
        {t === 'routine' && (
          <Gruppo titolo="Routine">
            <Field label="Attiva"><Toggle label="Routine attiva" on={d.stato !== 'parcheggiato'} onChange={(on) => up({ stato: on ? 'da_fare' : 'parcheggiato' })} /></Field>
            <Field label="Momento">
              <select value={d.fascia ?? 'sera'} onChange={(e) => up({ fascia: e.target.value as Fascia })}>
                {(Object.keys(NOMI_FASCIA) as Fascia[]).map((f) => <option key={f} value={f}>{NOMI_FASCIA[f]}</option>)}
              </select>
            </Field>
            <Field label="Frequenza">
              <select value={d.volteSettimana ?? 0} onChange={(e) => up({ volteSettimana: Number(e.target.value) || undefined })}>
                <option value={0}>Ogni giorno</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'volta' : 'volte'} a settimana</option>)}
              </select>
            </Field>
            <Field label="Obiettivo minimo"><input value={d.obiettivo ?? ''} placeholder="es. Leggere 10 minuti" onChange={(e) => up({ obiettivo: e.target.value || undefined })} /></Field>
            <Field label="Promemoria alle"><input type="time" value={d.oraPromemoria ?? ''} onChange={(e) => up({ oraPromemoria: e.target.value || undefined })} /></Field>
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
                <span><b style={{ fontWeight: 650 }}>{d.completatoInPassato ? 'In passato' : d.completatoTs ? scriviQuando(d.completatoTs) : d.completatoIl ? formatShortYear(d.completatoIl, oggi) : '—'}</b> <span className="muted">{modCompletata ? '▴' : '›'}</span></span>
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
 * se è già stata iniziata (tutti e due solo con il contorno nel colore d'accento). La pausa è nella schermata a tutto schermo del timer. Tenendo premuto «Fatta» si apre il menu di tutti gli
 * stati (in pausa, archiviata, da fare). Una nota fatta o archiviata ha solo «Riapri».
 */
function BarraStato({ voce, lavoratoMs, prima }: { voce: Item; lavoratoMs: number; prima: () => void }) {
  const s = statoVisto(voce.stato);
  const timer = useRef<number | undefined>(undefined);
  const lungo = useRef(false);
  const vai = (stato: Stato) => { prima(); cambiaStato(getItem(voce.id) ?? voce, stato); };
  if (s === 'fatto' || s === 'parcheggiato') {
    return (
      <div className="barra-stato">
        <button type="button" className="bs-btn riapri" onClick={() => vai('da_fare')}>↺ {s === 'fatto' ? 'Riapri' : 'Ripristina'}</button>
      </div>
    );
  }
  const iniziata = s === 'in_pausa' || s === 'in_corso' || lavoratoMs >= 1000;
  // con il timer (attività e curiosità) «Riprendi» su una nota già in corso riapre la schermata a tutto schermo; per gli altri tipi non serve
  const destra = s === 'in_corso' && voce.tipo !== 'azione' && voce.tipo !== 'curiosita' ? null : (
    <button type="button" className={clsx('bs-btn', iniziata ? 'riprendi' : 'inizia')} onClick={() => vai('in_corso')}>{iniziata ? '↻ Riprendi' : '▶ Inizia'}</button>
  );
  return (
    <div className="barra-stato">
      <button type="button" className="bs-btn fatta"
        onPointerDown={() => { lungo.current = false; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { lungo.current = true; navigator.vibrate?.(25); prima(); apriStatoMenu(getItem(voce.id) ?? voce); }, 450); }}
        onPointerUp={() => window.clearTimeout(timer.current)} onPointerLeave={() => window.clearTimeout(timer.current)} onPointerCancel={() => window.clearTimeout(timer.current)}
        onContextMenu={(e) => { e.preventDefault(); if (!lungo.current) { prima(); apriStatoMenu(getItem(voce.id) ?? voce); } }}
        onClick={() => { if (lungo.current) { lungo.current = false; return; } vai('fatto'); }}>✓ Fatta</button>
      {destra}
    </div>
  );
}

