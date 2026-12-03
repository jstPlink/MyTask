import type { ReactNode } from 'react';
import type { Tipo } from '../../../shared/types.ts';

// Icone dei tipi di nota: il badge colorato (scheda, tendina del tipo, foglio di recensione) e il glifo semplice
// della riga grigia sotto il titolo. I colori vengono dalla tavolozza c1..c5 del tema.

/**
 * Disegni (24 × 24, solo tratto) delle icone dello svago, usati nei badge del tipo e come targhetta nelle righe di Svago. Un solo disegno
 * per tipo, uguale per le voci da fare e per quelle già fatte (che hanno il numero dentro): niente decori interni. `riemp` = corpo
 * riempito di grigio chiaro nelle righe; `centro` = dove va il numero, in percentuale del quadrato.
 */
export const DISEGNI_SVAGO = {
  /** Fotogramma di pellicola orizzontale: tacchette sopra e sotto, finestra larga al centro (ci stanno tre cifre). */
  pellicola: <><rect className="riemp" x="1.5" y="4" width="21" height="16" rx="2.5" /><rect className="finestra" x="3.5" y="7" width="17" height="10" rx="1" /><path className="segno" d="M4.5 5.5h1M8.5 5.5h1M12.5 5.5h1M16.5 5.5h1M4.5 18.5h1M8.5 18.5h1M12.5 18.5h1M16.5 18.5h1" /></>,
  /** Gamepad grande, solo il corpo con le due impugnature. */
  gamepad: <path className="riemp" d="M6.5 5.5h11a5 5 0 0 1 4.9 4l1 5.6a2.8 2.8 0 0 1-4.9 2.3L16.5 15.5h-9l-2 1.9a2.8 2.8 0 0 1-4.9-2.3l1-5.6a5 5 0 0 1 4.9-4z" />,
  /** Libro: due pagine sovrapposte, quella dietro un po' ruotata e spostata; la pagina davanti è vuota. */
  libro: <><path className="riemp" d="M9.2 4.6l.2-1a1.4 1.4 0 0 1 1.7-1.1l8.2 1.8a1.4 1.4 0 0 1 1.1 1.7l-3 13.5a1.4 1.4 0 0 1-1.7 1.1l-.6-.1" /><rect className="riemp" x="3" y="5" width="15" height="16.5" rx="1.4" /></>,
  /** Cappello da chef. */
  cappello: <><path className="riemp" d="M7 15v-1.6A3.6 3.6 0 0 1 8.3 6.6a4 4 0 0 1 7.4 0A3.6 3.6 0 0 1 17 13.4V15" /><path className="riemp" d="M7 15h10v4.5H7z" /></>,
};

/** Dove va il numero (centro, in percentuale del quadrato 24 × 24) in ciascuna icona dello svago. */
export const CENTRO_SVAGO: Record<keyof typeof DISEGNI_SVAGO, [number, number]> = {
  pellicola: [50, 50], gamepad: [50, 44], libro: [43.75, 55], cappello: [50, 42],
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
  ricetta: <g {...tratto}>{DISEGNI_SVAGO.cappello}</g>,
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
