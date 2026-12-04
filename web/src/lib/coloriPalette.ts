// Colori personali delle palette del Flat e del Morbido (grafite, menta, panna, ghiaccio), nel tema chiaro e nello scuro: ogni colore
// cambiato in Impostazioni > Aspetto prende il posto di quello del foglio di stile (proprietà sul tag <html>). Salvati sul dispositivo e
// sincronizzati con il server (chiave `coloriPalette`, vince la modifica più recente), così telefono, sito e app per computer coincidono.
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import type { ImpostazioniSync } from '../../../shared/types.ts';
import { getAspetto, subscribeAspetto, TINTE, type Tinta } from './theme.ts';

export type ModoColori = 'chiaro' | 'scuro';
/** Per palette e tema: variabile CSS («--bg») → colore «#rrggbb». */
export type ColoriPersonali = Partial<Record<Tinta, Partial<Record<ModoColori, Record<string, string>>>>>;

/** I colori che si possono cambiare, nell'ordine in cui compaiono nell'app. */
export const VOCI_COLORE: { v: string; nome: string; desc: string }[] = [
  { v: '--bg', nome: 'Sfondo', desc: 'fondo delle pagine' },
  { v: '--surface', nome: 'Superficie', desc: 'schede, campi, barra di stato' },
  { v: '--surface2', nome: 'Superficie 2', desc: 'pulsanti, testate dei progetti' },
  { v: '--line', nome: 'Filetti', desc: 'linee di separazione' },
  { v: '--ink', nome: 'Testo', desc: 'titoli, testo, targhetta del tempo' },
  { v: '--mid', nome: 'Testo secondario', desc: 'dettagli e riepiloghi' },
  { v: '--soft', nome: 'Testo tenue', desc: 'etichette, icone spente' },
  { v: '--bordo-campo', nome: 'Bordo dei campi', desc: 'contorno di campi e caselle' },
  { v: '--accent', nome: 'Colore primario', desc: 'Fatta, +, scheda scelta, Inizia' },
  { v: '--accent-soft', nome: 'Primario tenue', desc: 'fondo della scheda scelta' },
  { v: '--p1', nome: 'Priorità bassa', desc: 'targhetta della posizione' },
  { v: '--p2', nome: 'Priorità media', desc: 'targhetta della posizione' },
  { v: '--p3', nome: 'Priorità alta', desc: 'targhetta della posizione' },
];

/** Tema colore creato dall'utente: parte da una palette («base», che dà anche gli stili delle regole) e ha tutti i colori, chiaro e scuro. */
export interface TemaColore { id: string; nome: string; base: Tinta; chiaro: Record<string, string>; scuro: Record<string, string> }

const KEY_TEMI = 'mytask.temiColore';
const KEY_TEMI_AGG = 'mytask.temiColore.agg';
const KEY_ATTIVO = 'mytask.temaColoreAttivo'; // scelta del dispositivo, come la palette
const CHIAVE_SYNC_TEMI = 'temiColore';
const KEY = 'mytask.coloriPalette';
const KEY_AGG = 'mytask.coloriPalette.agg';
const CHIAVE_SYNC = 'coloriPalette';
/** Variabili scritte sul tag <html>: quelle modificabili più le varianti chiara e scura dell'accento usate da alcune regole. */
const SCRITTE = [...VOCI_COLORE.map((x) => x.v), '--accent-l', '--accent-soft-l', '--accent-d', '--accent-soft-d'];
const HEX = /^#[0-9a-f]{6}$/i;

let salvati: ColoriPersonali = {};
let aggiornato = 0;
let temi: TemaColore[] = [];
let temiAggiornati = 0;
let attivo: string | undefined;
const listeners = new Set<() => void>();

/** Tiene solo palette, temi e colori validi. */
function pulisci(x: unknown): ColoriPersonali {
  const out: ColoriPersonali = {};
  if (!x || typeof x !== 'object') return out;
  for (const t of TINTE) {
    const pt = (x as Record<string, unknown>)[t];
    if (!pt || typeof pt !== 'object') continue;
    for (const m of ['chiaro', 'scuro'] as ModoColori[]) {
      const c = (pt as Record<string, unknown>)[m];
      if (!c || typeof c !== 'object') continue;
      const buoni = Object.entries(c as Record<string, unknown>).filter(([k, v]) => SCRITTE.includes(k) && typeof v === 'string' && HEX.test(v));
      if (buoni.length) (out[t] ??= {})[m] = Object.fromEntries(buoni) as Record<string, string>;
    }
  }
  return out;
}

function pulisciTemi(x: unknown): TemaColore[] {
  if (!Array.isArray(x)) return [];
  const colori = (c: unknown) => Object.fromEntries(Object.entries(c && typeof c === 'object' ? c as Record<string, unknown> : {})
    .filter(([k, v]) => SCRITTE.includes(k) && typeof v === 'string' && HEX.test(v))) as Record<string, string>;
  return x.filter((t): t is TemaColore => !!t && typeof t === 'object' && typeof (t as TemaColore).id === 'string' && typeof (t as TemaColore).nome === 'string'
    && TINTE.includes((t as TemaColore).base))
    .slice(0, 20)
    .map((t) => ({ id: t.id.slice(0, 40), nome: t.nome.slice(0, 40), base: t.base, chiaro: colori(t.chiaro), scuro: colori(t.scuro) }));
}

/** Il tema creato dall'utente in uso su questo dispositivo, se c'è (e se esiste ancora). */
export const temaAttivo = (): TemaColore | undefined => temi.find((t) => t.id === attivo);

const modoAttuale = (): ModoColori => (document.documentElement.dataset.theme === 'dark' ? 'scuro' : 'chiaro');

/** Scrive sul tag <html> i colori personali della palette e del tema attuali (nessuno con lo stile Vetro, che ha le sue palette). */
function applicaColori() {
  const el = document.documentElement;
  SCRITTE.forEach((p) => el.style.removeProperty(p));
  const a = getAspetto();
  if (a.stile === 'vetro') return;
  const modo = modoAttuale();
  const ta = temaAttivo();
  const c = ta ? ta[modo] : salvati[a.tinta]?.[modo];
  if (!c) return;
  for (const [k, v] of Object.entries(c)) {
    el.style.setProperty(k, v);
    if (k === '--accent') el.style.setProperty(modo === 'scuro' ? '--accent-d' : '--accent-l', v);
    if (k === '--accent-soft') el.style.setProperty(modo === 'scuro' ? '--accent-soft-d' : '--accent-soft-l', v);
  }
  if (c['--surface'] && Capacitor.isNativePlatform()) void StatusBar.setBackgroundColor({ color: c['--surface'] }).catch(() => undefined);
}

/** Legge i colori salvati e li applica, poi li riapplica a ogni cambio di stile, palette o tema. Da chiamare dopo avviaTema. */
export function avviaColoriPalette() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) salvati = pulisci(JSON.parse(raw));
    aggiornato = Number(localStorage.getItem(KEY_AGG)) || 0;
    const rt = localStorage.getItem(KEY_TEMI);
    if (rt) temi = pulisciTemi(JSON.parse(rt));
    temiAggiornati = Number(localStorage.getItem(KEY_TEMI_AGG)) || 0;
    attivo = localStorage.getItem(KEY_ATTIVO) ?? undefined;
  } catch { /* ignora */ }
  applicaColori();
  subscribeAspetto(applicaColori);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(applicaColori, 0));
}

function salva(c: ColoriPersonali, quando: number = Date.now()) {
  salvati = pulisci(c);
  aggiornato = quando;
  try {
    localStorage.setItem(KEY, JSON.stringify(salvati));
    localStorage.setItem(KEY_AGG, String(aggiornato));
  } catch { /* ignora */ }
  applicaColori();
  listeners.forEach((l) => l());
}

function salvaTemi(t: TemaColore[], quando: number = Date.now()) {
  temi = pulisciTemi(t);
  temiAggiornati = quando;
  try {
    localStorage.setItem(KEY_TEMI, JSON.stringify(temi));
    localStorage.setItem(KEY_TEMI_AGG, String(temiAggiornati));
  } catch { /* ignora */ }
  applicaColori();
  listeners.forEach((l) => l());
}

/** Sceglie un tema creato dall'utente (undefined = nessuno, si usa la palette). La palette di base la imposta chi chiama. */
export function scegliTema(id: string | undefined) {
  attivo = id;
  try { if (id) localStorage.setItem(KEY_ATTIVO, id); else localStorage.removeItem(KEY_ATTIVO); } catch { /* ignora */ }
  applicaColori();
  listeners.forEach((l) => l());
}

/** Tutti i colori di una palette nel tema chiaro e nello scuro, come si vedono adesso (con i colori personali della palette). */
function istantanea(t: Tinta): Pick<TemaColore, 'chiaro' | 'scuro'> {
  const el = document.documentElement;
  const prima = { theme: el.dataset.theme, tinta: el.dataset.tinta };
  const out = { chiaro: {} as Record<string, string>, scuro: {} as Record<string, string> };
  el.dataset.tinta = t;
  for (const m of ['chiaro', 'scuro'] as ModoColori[]) {
    el.dataset.theme = m === 'scuro' ? 'dark' : 'light';
    SCRITTE.forEach((p) => el.style.removeProperty(p));
    const cs = getComputedStyle(el);
    for (const { v } of VOCI_COLORE) out[m][v] = salvati[t]?.[m]?.[v] ?? inHex(cs.getPropertyValue(v).trim());
  }
  el.dataset.theme = prima.theme;
  el.dataset.tinta = prima.tinta;
  applicaColori();
  return out;
}

/** Crea un tema con i colori attuali (del tema in uso, o della palette) e lo restituisce; chi chiama lo sceglie. */
export function creaTema(nome: string, base: Tinta): TemaColore {
  const ta = temaAttivo();
  const colori = ta ? { chiaro: { ...ta.chiaro }, scuro: { ...ta.scuro } } : istantanea(base);
  const t: TemaColore = { id: `t${Date.now().toString(36)}`, nome: nome.trim().slice(0, 40) || 'Tema', base: ta?.base ?? base, ...colori };
  salvaTemi([...temi, t]);
  return t;
}

export function cambiaColoreTema(id: string, m: ModoColori, v: string, colore: string) {
  if (!HEX.test(colore)) return;
  salvaTemi(temi.map((t) => (t.id === id ? { ...t, [m]: { ...t[m], [v]: colore.toLowerCase() } } : t)));
}

export function rinominaTema(id: string, nome: string) {
  salvaTemi(temi.map((t) => (t.id === id ? { ...t, nome: nome.slice(0, 40) } : t)));
}

export function eliminaTema(id: string) {
  if (attivo === id) scegliTema(undefined);
  salvaTemi(temi.filter((t) => t.id !== id));
}

export const getTemi = () => temi;
export const getColoriPersonali = () => salvati;
/** Cambia a ogni modifica di colori, temi o tema scelto (per useSyncExternalStore). */
let versione = 0;
listeners.add(() => { versione++; }); // aggiunto per primo: la versione cambia prima che gli altri ascoltatori rileggano
export const getVersioneColori = () => versione;
export const subscribeColori = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Colore personale (o undefined se è quello di base). */
export const colorePersonale = (t: Tinta, m: ModoColori, v: string): string | undefined => salvati[t]?.[m]?.[v];

/** Cambia un colore della palette e del tema dati; `undefined` lo riporta a quello di base. */
export function impostaColore(t: Tinta, m: ModoColori, v: string, colore: string | undefined) {
  const c: ColoriPersonali = JSON.parse(JSON.stringify(salvati)) as ColoriPersonali;
  const voce = { ...(c[t]?.[m] ?? {}) };
  if (colore && HEX.test(colore)) voce[v] = colore.toLowerCase(); else delete voce[v];
  (c[t] ??= {})[m] = voce;
  salva(c);
}

/** Riporta ai colori di base una palette in un tema. */
export function ripristinaColori(t: Tinta, m: ModoColori) {
  const c: ColoriPersonali = JSON.parse(JSON.stringify(salvati)) as ColoriPersonali;
  if (c[t]) delete c[t]![m];
  salva(c);
}

/** I colori di base (del foglio di stile) della palette e del tema attuali, letti togliendo per un attimo quelli personali. */
export function coloriDiBase(): Record<string, string> {
  const el = document.documentElement;
  SCRITTE.forEach((p) => el.style.removeProperty(p));
  const cs = getComputedStyle(el);
  const out: Record<string, string> = {};
  for (const { v } of VOCI_COLORE) out[v] = inHex(cs.getPropertyValue(v).trim());
  applicaColori();
  return out;
}

/** «#ABC», «#AABBCC» o «rgb(…)» → «#aabbcc» (quello che vuole il selettore del colore). */
function inHex(s: string): string {
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${s.slice(1).split('').map((c) => c + c).join('')}`.toLowerCase();
  if (HEX.test(s)) return s.toLowerCase();
  const m = s.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (m) return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  return '#808080';
}

export function impostazioniColoriDaInviare(): ImpostazioniSync | undefined {
  return {
    ...(aggiornato > 0 ? { [CHIAVE_SYNC]: { valore: salvati, aggiornato } } : {}),
    ...(temiAggiornati > 0 ? { [CHIAVE_SYNC_TEMI]: { valore: temi, aggiornato: temiAggiornati } } : {}),
  };
}

export function applicaColoriDaServer(imp: ImpostazioniSync | undefined): boolean {
  let cambiato = false;
  const r = imp?.[CHIAVE_SYNC];
  if (r && typeof r.aggiornato === 'number' && r.aggiornato > aggiornato) { salva(pulisci(r.valore), r.aggiornato); cambiato = true; }
  const rt = imp?.[CHIAVE_SYNC_TEMI];
  if (rt && typeof rt.aggiornato === 'number' && rt.aggiornato > temiAggiornati) { salvaTemi(pulisciTemi(rt.valore), rt.aggiornato); cambiato = true; }
  return cambiato;
}
