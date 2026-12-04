// Componenti di base condivisi da tutte le schermate: intestazioni, righe di lista, controlli dei moduli,
// barra delle schede (telefono), pulsante "+" e raggruppamenti. Sul sito largo (≥900px) la barra delle schede
// non si vede: la navigazione è nella Sidebar.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { clsx, tempoCompatto } from '../lib/util.ts';
import { useAdesso, useItems, useOggi, useSessione } from '../lib/hooks.ts';
import { tempoDi } from '../lib/sessione.ts';
import { avviabile } from '../../../shared/sessione.ts';
import { stimaProgetto } from '../../../shared/views.ts';
import { livelloMargine, percentuale } from '../../../shared/stima.ts';
import { ROUTINE_VISIBILI, useLayer, useNav, type Tab } from './nav.tsx';
import { cambiaStato, statoVisto } from '../lib/actions.ts';
import { useScorri, type AzioniScorrimento } from './scorri.ts';
import type { Item, Stato, Tipo } from '../../../shared/types.ts';
import { etichettaData } from '../../../shared/dataNota.ts';
import { dueDate } from '../../../shared/priority.ts';
import { CENTRO_SVAGO, DISEGNI_SVAGO } from './Icone.tsx';
import { formatShortYear } from '../../../shared/dates.ts';

/** Intestazione di una schermata: titolo, sottotitolo grigio e, a destra, un elemento libero (di solito i pulsanti tondi). */
export function Top({ title, sub, subNode, right, onTitle, placeholder, autoFocus, senzaTitolo }: { title: string; senzaTitolo?: boolean; sub?: string; subNode?: ReactNode; right?: ReactNode; onTitle?: (t: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <div className={senzaTitolo ? 'top top-senza-titolo' : 'top'}>
      <div style={{ minWidth: 0, flex: 1 }}>
        {senzaTitolo ? null : onTitle
          ? <input className="title title-input" value={title} placeholder={placeholder} aria-label="Titolo" autoFocus={autoFocus} onChange={(e) => onTitle(e.target.value)} />
          : <div className="title">{title}</div>}
        {subNode ? <div className="sub sub-pillole">{subNode}</div> : sub && <div className="sub">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

/** Freccia «‹ etichetta» in cima alle schermate aperte sopra una scheda: torna alla schermata precedente della pila. */
export function Back({ label = 'Indietro' }: { label?: string }) {
  const { pop } = useNav();
  return <div style={{ padding: 'calc(env(safe-area-inset-top) + 6px) 18px 0', background: 'var(--bg)' }}><button className="back" onClick={pop} aria-label={label}><span aria-hidden="true" style={{ fontSize: 24, lineHeight: 1 }}>‹</span>{label}</button></div>;
}

/** Intestazione di sezione piccola (grigia, maiuscola): testo a sinistra `a` e un dettaglio opzionale `b` a destra. */
export function Sec({ a, b }: { a: string; b?: ReactNode }) {
  return <div className="sec"><span>{a}</span><span>{b}</span></div>;
}

/** Proprietà di `Row`. */
interface RowProps {
  titolo: string;
  /** Forza l'icona «ha delle note» (di base si ricava da `voce.note`). */
  conNote?: boolean;
  /** Riga grigia sotto il titolo (solo righe senza `voce`; con `voce` vale `dettagli`). */
  meta?: ReactNode;
  /** Parte destra libera (solo righe senza `voce`). */
  right?: ReactNode;
  /** Tipo della nota: con «curiosita» la targhetta è il «?» uguale per tutte. */
  tipo?: Tipo;
  /** Cerchio tratteggiato vuoto al posto del numero di classifica (note «in arrivo»: non hanno una posizione, ma restano allineate alle altre righe). */
  segnaposto?: boolean;
  /** Livello di priorità (1-3): classe `p1`-`p3` della riga. */
  level?: 1 | 2 | 3;
  /** Parte destra centrata in verticale sulla riga. */
  centrato?: boolean;
  /** Posizione in classifica (1 = la prima da fare): targhetta a sinistra del titolo. */
  rank?: number;
  /** Interesse 1-5 (Intrattenimento, Esperienze): numero in un pallino verde che si riempie con l'interesse, fermo; con `rank` il numero è la posizione. */
  interesse?: number;
  /** Opera già vista (Svago): la posizione scelta dall'utente, scritta dentro l'icona del tipo (`icona`). */
  stella?: number;
  /** Voce di Svago: icona del tipo al posto del pallino (cappello, gamepad, libro, pellicola); con `stella` la posizione va dentro. */
  icona?: IconaSvago;
  /** Titolo normale anche se la nota è fatta (le opere già viste non si barrano). */
  senzaBarra?: boolean;
  /** La nota della riga: con `voce` la riga è quella a altezza fissa (stile Flat, valido in tutti gli stili), senza casella; si scorre per cambiare stato. */
  voce?: Item;
  /** Riga riordinabile: a sinistra c'è la maniglia di trascinamento. */
  maniglia?: boolean;
  /** Classe in più (es. riga sollevata durante il trascinamento). */
  classe?: string;
  /** Attributi in più sulla riga (gestori del trascinamento). */
  extra?: React.HTMLAttributes<HTMLElement>;
  /** Forma della casella a destra (`none` la toglie); solo righe senza `voce`. */
  check?: 'circle' | 'square' | 'none';
  /** Casella piena, per le righe senza `voce`. */
  done?: boolean;
  /** Righe con `voce`: altre informazioni sotto il titolo, dopo icona delle note e scadenza (la stima sta a destra). Se manca si usa `meta`. */
  dettagli?: ReactNode;
  /** Titolo attenuato (voci chiuse o poco interessanti). */
  light?: boolean;
  /** Titolo barrato. */
  struck?: boolean;
  /** Riga evidenziata: è la voce aperta nel pannello a destra (schermo molto largo). */
  selected?: boolean;
  /** Tocco sulla casella semplice (senza `voce`); senza questo la casella non è interattiva. */
  onCheck?: () => void;
  /** Se c'è, la riga è un pulsante che apre la voce. */
  onOpen?: () => void;
}

/** Classe CSS della casella di uno stato (la usa il foglio degli stati, `StatoMenu`): «da fare», «in corso» (pallino che pulsa), «in pausa», «fatta», «archiviata». */
export function ClasseCasella(s: Stato): string {
  const v = statoVisto(s);
  return v === 'in_corso' ? 'viva' : v === 'in_pausa' ? 'pausa' : v === 'fatto' ? 'done' : v === 'parcheggiato' ? 'arch' : 'dafare';
}

/**
 * Lampadina con il punto interrogativo nel bulbo: icona delle curiosità (righe, barra delle schede, badge del tipo). Il bulbo scende
 * fino all'attacco a vite (riempito anche lui), sotto c'è il contatto: la lampadina è intera, non tagliata in basso.
 */
export const LAMPADINA = <><path className="riemp" d="M12 2.6a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.6h6c0-1.1.3-1.9 1-2.6A6 6 0 0 0 12 2.6z" /><path className="riemp" d="M9 15.7h6v2.4a1.4 1.4 0 0 1-1.4 1.4h-3.2A1.4 1.4 0 0 1 9 18.1z" /><path d="M10.8 21.4h2.4" /><path className="segno" d="M10.3 7.5a1.8 1.8 0 0 1 3.5.6c0 1.2-1.8 1.4-1.8 2.7" /><path className="segno" d="M12 13v.1" /></>;
/** Icona dello svago che prende il posto del pallino nelle righe di Svago. */
export type IconaSvago = keyof typeof DISEGNI_SVAGO;
/** Icona di ciascun tipo di Svago: pellicola per film, serie e anime, gamepad, libro, cappello da chef. */
export const ICONA_SVAGO: Record<string, IconaSvago> = { film: 'pellicola', serie: 'pellicola', anime: 'pellicola', gioco: 'gamepad', libro: 'libro', ricetta: 'cappello' };

/**
 * Targhetta di una voce di Svago: l'icona del tipo (pellicola, gamepad, libro, cappello) in grigio, la stessa per le voci da fare e per
 * quelle già fatte, che hanno dentro il numero della posizione tra le preferite. Stessa misura per tutte.
 */
export function TargaSvago({ icona, n, classe }: { icona: IconaSvago; n?: number; classe?: string }) {
  const [x, y] = CENTRO_SVAGO[icona];
  return (
    <span className={clsx('rank rank-svago', classe)} role={n !== undefined ? 'img' : undefined} aria-hidden={n === undefined ? true : undefined} aria-label={n !== undefined ? `${n}ª tra le preferite` : undefined}>
      <span className="sv-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DISEGNI_SVAGO[icona]}</svg>
        {n !== undefined && <b style={{ left: `${x}%`, top: `${y}%` }}>{n}</b>}
      </span>
    </span>
  );
}

/** Contorno dell'etichetta intera (40 × 32, punta a destra): lo usa il numero di posizione nella scheda di una nota. */
export const ETICHETTA = 'M6 1.6 H28.4 L36.8 13 Q38.4 16 36.8 19 L28.4 30.4 H6 Q1.6 30.4 1.6 26 V6 Q1.6 1.6 6 1.6 Z';

/**
 * Riga di lista. Due forme:
 * - **con `voce`** (tutte le note vere): riga a altezza fissa con targhetta di posizione, titolo, sotto icona delle note, scadenza e
 *   `dettagli`; a destra la stima o, se la nota è cominciata, il tempo lavorato con la barra della quota di stima. Niente casella:
 *   lo stato si cambia aprendo la nota o scorrendo la riga (destra = in corso/pausa, sinistra = fatta).
 * - **senza `voce`** (anteprime, classifiche, liste semplici): titolo con `meta` sotto, parte destra libera (`right`) e casella
 *   semplice comandata da `done`/`onCheck`.
 */
export function Row({ titolo, meta, dettagli, right, conNote, tipo, level, rank, segnaposto, interesse, stella, icona, senzaBarra, voce, maniglia, classe, extra, check = 'circle', done, light, struck, centrato, selected, onCheck, onOpen }: RowProps) {
  // una nota «in corso» o «in pausa» mostra a destra il tempo lavorato con la barra della quota di stima
  const sessione = useSessione();
  const vs = voce ? statoVisto(voce.stato) : undefined;
  const conTempo = !!voce && (vs === 'in_corso' || vs === 'in_pausa');
  // le curiosità non hanno stima, interesse né posizione: la targhetta con «?» è la stessa per tutte
  const domanda = (voce?.tipo ?? tipo) === 'curiosita';
  const stimaMin = domanda ? undefined : voce?.sforzoMin;
  const targaDomanda = <span className="rank rank-svago" aria-hidden="true"><span className="sv-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{LAMPADINA}</svg></span></span>;
  const adesso = useAdesso(conTempo && sessione.stato === 'lavoro' && sessione.taskId === voce?.id);
  const ms = conTempo ? tempoDi(voce, adesso) : 0;
  const quota = conTempo && stimaMin ? ms / (stimaMin * 60_000) : undefined;
  // la nota non si legge nella riga: se ha del testo si vede solo un'icona (pallino grigio) sopra la data, a destra
  const haNote = conNote ?? !!voce?.note?.trim();
  const detGrezzo = dettagli !== undefined ? dettagli : meta;
  const det = Array.isArray(detGrezzo) ? (detGrezzo.length > 0 ? detGrezzo : null) : detGrezzo; // un elenco vuoto non crea la riga dei dettagli (il titolo resta centrato)
  const oggi = useOggi();
  // Scorrimento della riga (solo attività da fare o in pausa): in tutte e due le direzioni la mette «in corso». Per segnarla
  // fatta bisogna aprirla o metterla prima in corso (dalla schermata a tutto schermo), così un gesto sbagliato non chiude niente.
  // sul sito largo, se è aperta la finestra di una nota, mettendo in corso una riga la finestra si chiude e resta il timer
  const nav = useNav();
  const inCorso = voce ? { testo: 'In corso', tipo: 'corso' as const, esegui: () => { cambiaStato(voce, 'in_corso'); if (nav.wide && nav.openId) nav.pop(); } } : undefined;
  const azioni: AzioniScorrimento | undefined = voce && inCorso && avviabile(voce) && (vs === 'da_fare' || vs === 'in_pausa')
    ? { destra: inCorso, sinistra: inCorso }
    : undefined;
  const scorri = useScorri(azioni, !!maniglia);
  const body = voce ? (
    <>
      {maniglia && <span className="maniglia" data-grip aria-hidden="true"><i /></span>}
      {domanda ? targaDomanda : icona ? <TargaSvago icona={icona} n={stella} /> : <>
        {rank !== undefined && interesse !== undefined && <span className={clsx('rank', 'rank-int', `g${Math.round(interesse)}`)} aria-label={`Posizione ${rank}, interesse ${Math.round(interesse)} su 5`}>{rank}</span>}
        {rank !== undefined && interesse === undefined && (
          <span className="rank et" aria-label={`Posizione ${rank}`}>
            <svg viewBox="0 0 40 32" preserveAspectRatio="none" aria-hidden="true"><path d={ETICHETTA} /></svg>
            <b>{rank}</b>
          </span>
        )}
        {segnaposto && rank === undefined && <span className="rank rank-vuoto" aria-hidden="true" />}
        {interesse !== undefined && rank === undefined && <span className={clsx('rank', 'rank-int', `g${Math.round(interesse)}`)} role="img" aria-label={`Interesse ${Math.round(interesse)} su 5`}>{Math.round(interesse)}</span>}
      </>}
      <div className="grow">
        <div className="line">
          <div className={clsx('t1', !senzaBarra && (light || (statoVisto(voce.stato) !== 'da_fare' && statoVisto(voce.stato) !== 'in_corso' && statoVisto(voce.stato) !== 'in_pausa')) && 'light', !senzaBarra && (struck || statoVisto(voce.stato) === 'fatto') && 'struck')}>{titolo}</div>
        </div>
        {(etichettaRiga(voce, oggi) || haNote || det) && (
          <div className="bd">
            {haNote && (
              <span className="tg tg-nt" role="img" aria-label="Ha delle note">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9" /></svg>
              </span>
            )}
            <DataRiga item={voce} oggi={oggi} />
            {det && <span className="bd-t">{det}</span>}
          </div>
        )}
      </div>
      {/* a destra, in una colonna di larghezza fissa: se la nota è cominciata il tempo corrente con la barra orizzontale sotto (intera e tenue se non c'è stima); altrimenti solo la stima */}
      <div className={clsx('r2', vs === 'in_pausa' && 'pausa')}>
        {conTempo && <span className={clsx('tc', !stimaMin && 'piena', vs === 'in_pausa' && 'pausa')} style={{ ['--p' as string]: `${stimaMin ? Math.min(1, quota ?? 0) * 100 : 100}%` }}><span className="tc-n">{tempoCompatto(ms / 60_000)}</span><span className="tc-b" aria-hidden="true"><i /></span></span>}
        {!conTempo && !!stimaMin && <span className="sti2">{tempoCompatto(stimaMin)}</span>}
      </div>
    </>
  ) : (
    <>
      {maniglia && <span className="maniglia" data-grip aria-hidden="true"><i /></span>}
      {domanda ? targaDomanda : <>
        {rank !== undefined && interesse !== undefined && <span className={clsx('rank', 'rank-int', `g${Math.round(interesse)}`)} aria-label={`Posizione ${rank}, interesse ${Math.round(interesse)} su 5`}>{rank}</span>}
        {rank !== undefined && interesse === undefined && (
          <span className="rank et" aria-label={`Posizione ${rank}`}>
            <svg viewBox="0 0 40 32" preserveAspectRatio="none" aria-hidden="true"><path d={ETICHETTA} /></svg>
            <b>{rank}</b>
          </span>
        )}
        {segnaposto && rank === undefined && <span className="rank rank-vuoto" aria-hidden="true" />}
        {interesse !== undefined && rank === undefined && <span className={clsx('rank', 'rank-int', `g${Math.round(interesse)}`)} role="img" aria-label={`Interesse ${Math.round(interesse)} su 5`}>{Math.round(interesse)}</span>}
      </>}
      <div className="grow">
        <div className="line">
          <div className={clsx('t1', light && 'light', struck && 'struck')}>{titolo}</div>
        </div>
        {meta && <div className="t2">{meta}</div>}
      </div>
      {(right || haNote) && (
        <div className={clsx('right', haNote && 'col-note')}>
          {haNote && (
            <span className="pn-nota" role="img" aria-label="Ha delle note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9" /></svg>
            </span>
          )}
          {right}
        </div>
      )}
      {check !== 'none' && (
        <span
          className={clsx('cb', done && 'done')}
          role={onCheck ? 'checkbox' : undefined}
          aria-checked={onCheck ? !!done : undefined}
          aria-label={onCheck ? `Segna «${titolo}»` : undefined}
          onClick={onCheck ? (e) => { e.stopPropagation(); onCheck(); } : undefined}
          style={onCheck ? { cursor: 'pointer' } : undefined}
        />
      )}
    </>
  );
  const cls = clsx('row', voce && 'riga-a', level && `p${level}`, centrato && 'ctr', selected && 'sel', voce && statoVisto(voce.stato) === 'parcheggiato' && 'st-arch', conTempo && 'lav', vs === 'in_pausa' && 'pausa-lav', quota !== undefined && quota > 1 && 'oltre-lav', classe);
  // i gestori dello scorrimento si sommano a quelli del trascinamento per riordinare (`extra`)
  const gesti = scorri
    ? { ...extra, ...scorri, onPointerDown: (e: React.PointerEvent<HTMLElement>) => { extra?.onPointerDown?.(e); scorri.onPointerDown(e); } }
    : extra;
  const clsGesti = clsx(cls, scorri && 'scorribile');
  return onOpen ? <button className={clsGesti} onClick={onOpen} {...gesti}>{body}</button> : <div className={clsGesti} {...gesti}>{body}</div>;
}

/** Fila di pulsanti-filtro: `attivo` è quello scelto; con `scroll` scorre in orizzontale invece di andare a capo. */
export function Chips({ voci, attivo, onChange, scroll }: { voci: string[]; attivo: string; onChange: (v: string) => void; scroll?: boolean }) {
  return (
    <div className={clsx('chips', scroll && 'scroll-x')}>
      {voci.map((v) => <button key={v} className={clsx('chip', v === attivo && 'on')} onClick={() => onChange(v)}>{v}</button>)}
    </div>
  );
}

/** Barra di ricerca di una lista: filtra mentre si scrive; la croce svuota il campo. */
export function Cerca({ valore, onChange, placeholder }: { valore: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="cerca" role="search">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M16.5 16.5L21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      <input type="search" value={valore} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
      {valore && <button type="button" className="cerca-x" aria-label="Svuota la ricerca" onClick={() => onChange('')}>×</button>}
    </div>
  );
}

/** Selettore a segmenti (schede). `uguali` = segmenti di larghezza uguale; `nav` = variante che sul sito largo si nasconde perché c'è la barra laterale. */
export function Seg<T extends string>({ voci, attivo, onChange, nav, uguali, compatto }: { voci: { id: T; nome: string }[]; attivo: T; onChange: (v: T) => void; nav?: boolean; uguali?: boolean; compatto?: boolean }) {
  return (
    <div className={clsx('seg', nav && 'nav-seg', uguali && 'uguali', compatto && 'compatto')} role="tablist">
      {voci.map((v) => <button key={v.id} role="tab" aria-selected={v.id === attivo} className={clsx(v.id === attivo && 'on')} onClick={() => onChange(v.id)}>{v.nome}</button>)}
    </div>
  );
}

/** Riga di un modulo: etichetta a sinistra e controllo (`children`) a destra. Con `onClick` diventa un pulsante-collegamento. */
export function Field({ label, children, onClick }: { label: string; children?: ReactNode; onClick?: () => void }) {
  const inner = <><span>{label}</span><span style={{ display: 'contents' }}>{children}</span></>;
  return onClick ? <button className="field link" onClick={onClick}>{inner}</button> : <label className="field">{inner}</label>;
}

/**
 * Etichetta della data di una riga. Per una nota già completata il riferimento non è oggi ma il giorno del completamento («scaduta da
 * 3 gg» = finita 3 giorni dopo la scadenza; finita in tempo: solo la data, non rossa); completata «in passato»: nessuna data.
 */
function etichettaRiga(item: Item, oggi: string) {
  const chiusa = item.stato === 'fatto' || item.stato === 'saltato';
  if (chiusa && item.completatoInPassato) return undefined;
  const rif = chiusa && item.completatoIl ? item.completatoIl : oggi;
  const e = etichettaData(item, rif, (iso) => formatShortYear(iso, oggi));
  if (chiusa && e && e.testo === 'oggi') return { ...e, ritardo: false, testo: e.tipo === 'fissa' ? formatShortYear(dueDate(item)!, oggi) : `entro ${formatShortYear(dueDate(item)!, oggi)}` };
  return e;
}

/**
 * Data di una voce nelle liste: bandierina per la scadenza («entro 6 nov»), lucchetto per la data fissa («5 nov»); in arancio da oggi in poi
 * («oggi», «scaduta ieri», «era per ieri»). Senza data non mostra nulla.
 */
export function DataRiga({ item, oggi }: { item: Item; oggi: string }) {
  const e = etichettaRiga(item, oggi);
  if (!e) return null;
  return (
    <span className={clsx('data-riga', e.ritardo && 'hard')}>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {e.tipo === 'fissa' ? <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></> : <path d="M5 21V4M5 4h11l-2 4 2 4H5" />}
      </svg>
      {e.testo}
    </span>
  );
}

/** Interruttore acceso/spento. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={clsx('toggle', !on && 'off')} onClick={() => onChange(!on)} />;
}

const NOMI_IMPORTANZA = ['', 'molto bassa', 'bassa', 'media', 'alta', 'molto alta'];

/**
 * Valore da 1 a 5 (importanza, interesse) con uno slider continuo a cuneo: si allarga verso destra e passa dal grigio al rosso
 * (come le priorità), o al verde con `verde`. Il cursore prende il colore del punto raggiunto; senza valore parte da 3.
 */
export function SliderImportanza({ valore, onChange, label, verde }: { valore?: number; onChange: (v: number) => void; label: string; verde?: boolean }) {
  const v = valore ?? 3;
  const p = Math.min(1, Math.max(0, (v - 1) / 4)) * 100;
  const stile = { '--p': `${p}%`, '--col': `color-mix(in srgb, var(--soft) ${100 - p}%, var(${verde ? '--accent' : '--warn'}) ${p}%)` } as React.CSSProperties;
  return (
    <div className={clsx('slider-c', verde && 'slider-verde')} style={stile}>
      <div className="slider-tr" aria-hidden="true"><i /></div>
      <input type="range" min={1} max={5} step={0.01} value={v} aria-label={label} aria-valuetext={NOMI_IMPORTANZA[Math.round(v)]}
        onChange={(e) => onChange(Math.round(Number(e.target.value) * 100) / 100)} />
    </div>
  );
}

/**
 * Importanza a doppio livello: prima il grado (1-5), poi lo slider a cuneo per rifinire dentro quel grado (il grado «4» copre da 3,5 a 4,5,
 * così il nome resta vero). Il valore salvato è un solo numero da 1 a 5, come con lo slider unico.
 */
export function ImportanzaDoppia({ valore, onChange, label }: { valore?: number; onChange: (v: number) => void; label: string }) {
  // Mentre si trascina lo slider il valore sta solo qui (fluido, passi di 0,01); si salva al rilascio o poco dopo l'ultimo movimento.
  const [locale, setLocale] = useState<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const salva = (x: number) => { window.clearTimeout(timer.current); timer.current = undefined; setLocale(undefined); onChange(x); };
  const muovi = (x: number) => { setLocale(x); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => salva(x), 250); };
  const v = Math.min(5, Math.max(1, locale ?? valore ?? 3));
  const k = Math.round(v);
  const lo = Math.max(1, k - 0.5), hi = Math.min(5, k + 0.5);
  const colore = (x: number) => `color-mix(in srgb, var(--warn) ${Math.round((x - 1) / 4 * 100)}%, var(--soft))`;
  const stile = { '--p': `${(v - lo) / (hi - lo) * 100}%`, '--col': colore(v) } as React.CSSProperties;
  return (
    <div className="imp-blocco" role="group" aria-label={label}>
      <div className="imp-t"><span>{label}</span></div>
      <div className="imp-gradi">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className={clsx(n === k && 'on')} style={{ '--c': colore(n) } as React.CSSProperties}
            aria-pressed={n === k} aria-label={`Grado ${n}: ${NOMI_IMPORTANZA[n]}`} onClick={() => salva(n)}>{n}</button>
        ))}
      </div>
      <div className="slider-c largo" style={stile}>
        <div className="slider-tr" aria-hidden="true"><i /></div>
        <input type="range" min={lo} max={hi} step={0.01} value={v} aria-label={`${label}: rifinitura dentro il grado ${NOMI_IMPORTANZA[k]}`}
          onChange={(e) => muovi(Math.round(Number(e.target.value) * 100) / 100)}
          onPointerUp={(e) => salva(Math.round(Number(e.currentTarget.value) * 100) / 100)} />
      </div>
    </div>
  );
}

/** Margine delle stime con segno: il colore dice quanto è giusta la stima, vicino a zero è bene (verde fino a ±15%, ambra fino a ±30%, rosso oltre). */
export function Margine({ valore, solo }: { valore: number; solo?: boolean }) {
  // `solo`: la sola cifra («20%»), senza segno, per le frasi «Aumenta/Riduci la stima del 20%»
  return <span className={clsx('mg', `mg-${livelloMargine(valore)}`)}>{solo ? percentuale(valore).replace(/^[+−]/, '') : percentuale(valore)}</span>;
}

/** Unisce i pezzi della riga grigia con « · » (accetta anche elementi, non solo testo). */
export function unisciMeta(pezzi: (ReactNode | false | undefined | null)[]): ReactNode {
  const vivi = pezzi.filter((p): p is ReactNode => p !== false && p !== undefined && p !== null && p !== '');
  return vivi.map((p, i) => <span key={i}>{i > 0 ? ' · ' : ''}{p}</span>);
}

export type NomeIcona = 'oggi' | 'fare' | 'scoprire' | 'curiosita' | 'routine' | 'inbox' | 'altro' | 'aspetto';

/** Icone delle sezioni principali (tratto semplice, prendono il colore del testo). */
export function Icona({ nome, size = 24 }: { nome: NomeIcona; size?: number }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {nome === 'oggi' && <g {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></g>}
      {nome === 'fare' && <g {...p}><rect x="3.5" y="4" width="17" height="16" rx="4.5" /><path d="M8 12.2l3 3 5-6" /></g>}
      {nome === 'scoprire' && <g {...p}><circle cx="12" cy="12" r="9" /><path d="M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z" /></g>}
      {nome === 'curiosita' && <g {...p}>{LAMPADINA}</g>}
      {nome === 'aspetto' && <g {...p}><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" /><circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7.2" r="1" fill="currentColor" /><circle cx="14.5" cy="7.2" r="1" fill="currentColor" /></g>}
      {nome === 'routine' && <g {...p}><path d="M17 2.5l3.5 3.5L17 9.5" /><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5" /><path d="M7 21.5L3.5 18 7 14.5" /><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5" /></g>}
      {nome === 'inbox' && <g {...p}><path d="M3.5 13.5L6.2 5.6A1.5 1.5 0 0 1 7.6 4.5h8.8a1.5 1.5 0 0 1 1.4 1.1l2.7 7.9" /><path d="M3.5 13.5v4.2a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4.2h-5.2l-1 2.2H9.7l-1-2.2z" /></g>}
      {nome === 'altro' && <g fill="currentColor"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></g>}
    </svg>
  );
}

/** Messaggio di lista vuota. */
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** Nomi delle cinque schede; `breve` è il nome che sta nella barra del telefono, se quello intero non entra. */
const TAB_NOMI: { id: Tab; nome: string; breve?: string }[] = ([
  { id: 'oggi', nome: 'Priorità' }, { id: 'fare', nome: 'Attività' }, { id: 'scoprire', nome: 'Svago' }, { id: 'curiosita', nome: 'Curiosità' }, { id: 'routine', nome: 'Routine' },
] as { id: Tab; nome: string; breve?: string }[]).filter((t) => ROUTINE_VISIBILI || t.id !== 'routine');

/** Barra delle cinque schede in basso (solo telefono, con le icone: sul sito la barra laterale è senza). Nessuna scheda risulta attiva mentre è aperta una schermata sopra la pila. */
export function TabBar() {
  const { tab, setTab, stack } = useNav();
  return (
    <nav className="tabs" aria-label="Sezioni">
      {TAB_NOMI.map((t) => (
        <button key={t.id} className={clsx(tab === t.id && stack.length === 0 && 'on')} onClick={() => setTab(t.id)} aria-label={t.nome} aria-current={tab === t.id && stack.length === 0 ? 'page' : undefined}>
          <span className="tab-in">
            <span className="ic"><Icona nome={t.id} size={22} /></span>
            <span className="tab-nome">{t.breve ?? t.nome}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}

/** Pulsante "+": da ogni schermata apre la cattura rapida ("Cosa ti è venuto in mente?"). */
export function Fab() {
  const nav = useNav();
  return <button className="fab" onClick={() => nav.openCapture(true)} aria-label="Cattura rapida"><svg width="30" height="30" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M13 3.5v19M3.5 13h19" /></svg></button>;
}

interface VoceScelta<T extends string> { id: T; nome: string; icona: ReactNode | null }

/**
 * Tendina con icona per ogni voce, al posto del select del browser. Il menu aperto è un livello della pila:
 * "indietro" lo chiude senza lasciare la schermata; chiude anche un tocco fuori o Esc.
 * `pillola`: senza riga di campo, come pillola sotto il titolo; `quadrato`: solo l'icona; `classe` ne tinge il pulsante.
 */
export function Scelta<T extends string>({ label, valore, voci, onChange, pillola, quadrato, classe }: { label: string; valore: T; voci: VoceScelta<T>[]; onChange: (v: T) => void; pillola?: boolean; quadrato?: boolean; classe?: string }) {
  const [aperto, setAperto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // un livello per ogni tendina: due tendine nella stessa scheda (Tipo e Sezione) non devono chiudersi a vicenda
  const idLayer = useId();
  useLayer(`scelta${idLayer}`, aperto, () => setAperto(false));
  useEffect(() => {
    if (!aperto) return;
    const chiudi = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setAperto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAperto(false); } };
    document.addEventListener('pointerdown', chiudi);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', chiudi); document.removeEventListener('keydown', esc, true); };
  }, [aperto]);
  const corrente = voci.find((v) => v.id === valore) ?? voci[0];
  return (
    <div className={quadrato ? 'scelta-quadrato' : pillola ? 'scelta-pillola' : 'field scelta-field'} ref={ref}>
      {!pillola && !quadrato && <span>{label}</span>}
      <div className="scelta">
        <button type="button" className={clsx('scelta-btn', pillola && 'pillola-btn', quadrato && 'quadrato-btn', classe)} aria-haspopup="listbox" aria-expanded={aperto} aria-label={`${label}: ${corrente?.nome}`} onClick={() => setAperto(!aperto)}>
          {corrente?.icona}<b>{corrente?.nome}</b>{!quadrato && <span className="scelta-freccia" aria-hidden="true">▾</span>}
        </button>
        {aperto && (
          <ul className="scelta-menu" role="listbox" aria-label={label}>
            {voci.map((v) => (
              <li key={v.id} role="option" aria-selected={v.id === valore}>
                <button type="button" className={clsx(v.id === valore && 'on')} onClick={() => { onChange(v.id); setAperto(false); }}>{v.icona}<span>{v.nome}</span></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Gruppo di campi di una scheda, con titolo e un dettaglio piccolo accanto al titolo. */
export function Gruppo({ titolo, dettaglio, children }: { titolo?: string; dettaglio?: ReactNode; children: ReactNode }) {
  return (
    <section className="gruppo">
      {titolo && <h3 className="gruppo-t">{titolo}{dettaglio !== undefined && <span className="gruppo-d">{dettaglio}</span>}</h3>}
      {children}
    </section>
  );
}

/**
 * Barra di avanzamento a tacchette: una per attività del progetto, piena per quelle fatte. Con `anima` le tacche si accendono
 * una dopo l'altra (animazione del pannello di avanzamento).
 */
export function Tacche({ fatti, totale, anima }: { fatti: number; totale: number; anima?: boolean }) {
  const n = Math.max(0, Math.round(totale));
  return (
    <div className={clsx('tacche', n > 40 && 'fitte')} role="img" aria-label={`${fatti} su ${n} fatte`}>
      {Array.from({ length: n }, (_, k) => <i key={k} className={k < fatti ? 'on' : undefined} style={anima ? { transitionDelay: `${k * 40}ms` } : undefined} />)}
    </div>
  );
}

/**
 * Testata di progetto con le sue attività sotto (`children`): il tocco sulla testata apre il progetto. Da sinistra la percentuale
 * di passi fatti, il nome e il tempo residuo (somma delle stime dei passi aperti); con `semplice` (pagina Priorità) solo il nome.
 */
export function GruppoProgetto({ progetto, fatti, totale, semplice, children }: { progetto: Item; fatti: number; totale: number; semplice?: boolean; children: ReactNode }) {
  const nav = useNav();
  const stima = stimaProgetto(progetto, useItems()); // la stima del progetto è la somma di quelle dei suoi passi ancora da fare
  return (
    <section className="gp">
      <button className="gp-h" onClick={() => nav.push({ k: 'item', id: progetto.id })} aria-label={`Apri il progetto ${progetto.titolo}`}>
        {!semplice && <DatiProgetto solo="pc" stima={stima} fatti={fatti} totale={totale} />}
        <b>{progetto.titolo}</b>
        {!semplice && <DatiProgetto solo="tt" stima={stima} fatti={fatti} totale={totale} />}
      </button>
      {children}
    </section>
  );
}

/** Dati della testata di un progetto, in due targhette senza sfondo pieno: la percentuale di note completate (`solo="pc"`, prima del nome del progetto) e il tempo residuo per completarlo, somma delle stime dei passi aperti (`solo="tt"`, in fondo, come le stime delle altre note). */
export function DatiProgetto({ solo, stima, fatti, totale }: { solo: 'pc' | 'tt'; stima: number; fatti: number; totale: number }) {
  const pct = totale > 0 ? Math.round((fatti / totale) * 100) : undefined;
  if (solo === 'pc') return pct === undefined ? null : <span className="gp-dx"><span className="gp-tg gp-pc" aria-label={`${fatti} note su ${totale} completate`}>{pct}%</span></span>;
  return stima > 0 ? <span className="gp-dx"><span className="gp-tg gp-tt">{tempoCompatto(stima)}</span></span> : null;
}

/** Sezione di una schermata: fascia con titolo grande tra due linee e, a destra, un dettaglio (di solito il conteggio); righe libere sotto, senza riquadro. */
export function Sezione({ titolo, dettaglio, senzaTitolo, children }: { titolo: string; dettaglio?: ReactNode; senzaTitolo?: boolean; children: ReactNode }) {
  const conDettaglio = dettaglio !== undefined && dettaglio !== null && dettaglio !== false;
  return (
    <section className={clsx('sezione', senzaTitolo && 'senza-titolo')} aria-label={senzaTitolo ? titolo : undefined}>
      {senzaTitolo
        ? conDettaglio && <div className="sz-t sz-solo-dettaglio"><b>{dettaglio}</b></div>
        : <h3 className="sz-t"><span>{titolo}</span>{conDettaglio && <b>{dettaglio}</b>}</h3>}
      <div className="sz-corpo">{children}</div>
    </section>
  );
}
