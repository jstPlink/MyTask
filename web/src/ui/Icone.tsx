import type { ReactNode } from 'react';
import type { Tipo } from '../../../shared/types.ts';

// Icone dei tipi di nota: il badge colorato (scheda, tendina del tipo, foglio di recensione) e il glifo semplice
// della riga grigia sotto il titolo. I colori vengono dalla tavolozza c1..c5 del tema.

/** Disegni (24 × 24, solo tratto) delle icone dello svago, usati sia nei badge del tipo sia come targhetta nelle righe di Svago. */
export const DISEGNI_SVAGO = {
  /** Diapositiva di pellicola: quadrata, con le tacchette ai lati e la finestra al centro (lì va il numero delle opere già viste). */
  pellicola: <><rect x="2.5" y="2.5" width="19" height="19" rx="2.5" /><rect x="7" y="5.5" width="10" height="13" rx="1" /><path d="M4.3 5.5h.8M4.3 9.8h.8M4.3 14.2h.8M4.3 18.5h.8M18.9 5.5h.8M18.9 9.8h.8M18.9 14.2h.8M18.9 18.5h.8" /></>,
  /** Gamepad: corpo con le due impugnature, croce direzionale a sinistra e due tasti a destra. */
  gamepad: <><path d="M7.2 7h9.6a4.4 4.4 0 0 1 4.3 3.5l1 5a2.5 2.5 0 0 1-4.4 2.1L16 16H8l-1.7 1.6a2.5 2.5 0 0 1-4.4-2.1l1-5A4.4 4.4 0 0 1 7.2 7z" /><path d="M7.5 10.3v3.4M5.8 12h3.4" /><path d="M15.6 11h.1M17.8 13.2h.1" /></>,
  /** Libro: due pagine sovrapposte, quella dietro un po' ruotata e spostata. */
  libro: <><path d="M9.2 4.6l.2-1a1.4 1.4 0 0 1 1.7-1.1l8.2 1.8a1.4 1.4 0 0 1 1.1 1.7l-3 13.5a1.4 1.4 0 0 1-1.7 1.1l-.6-.1" /><rect x="3.5" y="5.5" width="12" height="16" rx="1.4" /><path d="M6.5 10h6M6.5 13.5h6M6.5 17h3.5" /></>,
};

const tratto = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const GLIFI: Record<Tipo, ReactNode> = {
  azione: <g {...tratto}><rect x="3.5" y="4" width="17" height="16" rx="4.5" /><path d="M8 12.2l3 3 5-6" /></g>,
  progetto: <g {...tratto}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></g>,
  esperienza: <g {...tratto}><path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></g>,
  routine: <g {...tratto}><path d="M17 2.5l3.5 3.5L17 9.5" /><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5" /><path d="M7 21.5L3.5 18 7 14.5" /><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5" /></g>,
  film: <g {...tratto}>{DISEGNI_SVAGO.pellicola}</g>,
  serie: <g {...tratto}><rect x="3" y="7" width="18" height="12" rx="2" /><path d="M9 3l3 4 3-4M8 21h8" /></g>,
  anime: <g {...tratto}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></g>,
  gioco: <g {...tratto}>{DISEGNI_SVAGO.gamepad}</g>,
  libro: <g {...tratto}>{DISEGNI_SVAGO.libro}</g>,
  ricetta: <g {...tratto}><path d="M7 15v-1.6A3.6 3.6 0 0 1 8.3 6.6a4 4 0 0 1 7.4 0A3.6 3.6 0 0 1 17 13.4V15" /><path d="M7 15h10v4.5H7z" /></g>,
  curiosita: <g {...tratto}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" /><path d="M10.3 7.9a1.8 1.8 0 0 1 3.5.6c0 1.2-1.8 1.4-1.8 2.7" /><path d="M12 13.4v.1" /></g>,
  gamedesign: <g {...tratto}><path d='M4 20l1.2-4.2L16 5l3 3L8.2 18.8z' /><path d='M14 7l3 3' /><path d='M5.2 15.8l3 3' /></g>,
  persona: <g {...tratto}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></g>,
  nota: <g {...tratto}><rect x="4" y="4" width="16" height="16" rx="4" strokeDasharray="3 3" /></g>,
};

/** Tinta (da 1 a 5) per ogni tipo. */
const TINTA_TIPO: Record<Tipo, number> = {
  azione: 1, progetto: 3, esperienza: 4, routine: 5, film: 2, serie: 3, anime: 4, gioco: 1, libro: 2, ricetta: 5, curiosita: 3, gamedesign: 2, persona: 4, nota: 1,
};

const badge = (n: number, size: number) => ({ width: size, height: size, borderRadius: Math.round(size * 0.32), background: `var(--c${n}s)`, color: `var(--c${n})` });

/** Icona del tipo in un quadrato arrotondato tinto (`size` in px). */
/** Icona del tipo in un quadrato arrotondato tinto; `size` è il lato in px. */
export function BadgeTipo({ tipo, size = 24 }: { tipo: Tipo; size?: number }) {
  return (
    <span className="badge-icona" style={badge(TINTA_TIPO[tipo] ?? 1, size)} aria-hidden="true">
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" focusable="false">{GLIFI[tipo]}</svg>
    </span>
  );
}

/** Piccola icona del tipo di nota, senza sfondo: prende il colore del testo (per la riga grigia sotto il titolo). */
export function GlifoTipo({ tipo, size = 14 }: { tipo: Tipo; size?: number }) {
  return <svg className="glifo-tipo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{GLIFI[tipo]}</svg>;
}
