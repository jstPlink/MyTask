// Aspetto: tema (sistema/chiaro/scuro) e palette. Salvato sul dispositivo (localStorage).
// Si applica con gli attributi di <html> usati dal CSS: `data-theme`, `data-tinta` (la palette), `data-righe=piatte` (sempre: righe a
// altezza fissa) e `data-accent` (colore d'accento storico, senza più una scelta nell'interfaccia).
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type Tema = 'sistema' | 'chiaro' | 'scuro';
export type Colore = 'verde' | 'petrolio' | 'indaco';
/** Palette dei colori (tema chiaro e scuro): grafite (scala di grigi), menta (predefinita), panna, ghiaccio. */
export type Tinta = 'grafite' | 'menta' | 'panna' | 'ghiaccio';
export const TINTE: Tinta[] = ['grafite', 'menta', 'panna', 'ghiaccio'];
const SUPERFICI: Record<Tinta, string> = { grafite: '#FAFAFA', menta: '#F7FBF8', panna: '#FBF8F1', ghiaccio: '#F7FAFD' };
const SUPERFICI_SCURE: Record<Tinta, string> = { grafite: '#1E1E20', menta: '#1A211E', panna: '#221E18', ghiaccio: '#19212A' };

export interface Aspetto { tema: Tema; colore: Colore; tinta: Tinta }

const KEY = 'mytask.aspetto';
let corrente: Aspetto = { tema: 'chiaro', colore: 'verde', tinta: 'menta' };
const listeners = new Set<() => void>();

/** Legge l'aspetto salvato (valori sconosciuti tornano ai predefiniti). */
function leggiAspetto(): Aspetto {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Aspetto>;
      return {
        tema: p.tema === 'sistema' || p.tema === 'chiaro' || p.tema === 'scuro' ? p.tema : 'chiaro',
        colore: p.colore === 'petrolio' || p.colore === 'indaco' ? p.colore : 'verde',
        tinta: TINTE.includes(p.tinta as Tinta) ? (p.tinta as Tinta) : 'menta',
      };
    }
  } catch { /* spazio di archiviazione non disponibile */ }
  return { tema: 'chiaro', colore: 'verde', tinta: 'menta' };
}

/** Colore della barra del browser (meta theme-color) per ogni colore d'accento. */
const COLORI_BARRA: Record<Colore, string> = { verde: '#2F7D5B', petrolio: '#0E7490', indaco: '#4F46E5' };

/** App Android: le icone della barra di stato (ora, batteria, rete) devono contrastare con lo sfondo dell'app, non con il tema del telefono. */
function aggiornaBarraStato(scuro: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  // Style.Dark = icone chiare (per sfondi scuri), Style.Light = icone scure (per sfondi chiari)
  void StatusBar.setStyle({ style: scuro ? Style.Dark : Style.Light }).catch(() => undefined);
  void StatusBar.setBackgroundColor({ color: (scuro ? SUPERFICI_SCURE : SUPERFICI)[corrente.tinta] }).catch(() => undefined);
}

/** Applica l'aspetto al documento (e alla barra di stato nell'app). */
function applica() {
  const scuro = corrente.tema === 'scuro' || (corrente.tema === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const el = document.documentElement;
  el.dataset.theme = scuro ? 'dark' : 'light';
  el.dataset.accent = corrente.colore;
  // righe a altezza fissa, testate dei progetti con percentuale e stima, targhette di data e tempo
  el.dataset.righe = 'piatte';
  el.dataset.tinta = corrente.tinta;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', COLORI_BARRA[corrente.colore]);
  aggiornaBarraStato(scuro);
}

/** Legge l'aspetto salvato e lo applica; col tema «sistema» segue i cambi del telefono. Da chiamare subito all'avvio. */
export function avviaTema() {
  corrente = leggiAspetto();
  applica();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (corrente.tema === 'sistema') applica(); });
}

/** Cambia una o più scelte dell'aspetto, salvandole. */
export function impostaAspetto(p: Partial<Aspetto>) {
  corrente = { ...corrente, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(corrente)); } catch { /* ignora */ }
  applica();
  listeners.forEach((l) => l());
}

export const getAspetto = () => corrente;
export const subscribeAspetto = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
