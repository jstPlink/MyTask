import { useId, type ReactNode } from 'react';
import type { Tipo } from '../../../shared/types.ts';

// Icone dei tipi di nota e delle schede: una forma piena nel colore del testo, con l’ombra sfumata dei pannelli; i particolari sono bucati
// (si vede il fondo). Le stesse nelle schede in basso, nel tasto e nel menu del tipo, nelle righe e nel foglio di recensione.

/** La targhetta a punta (24 × 24): l'icona di «Attività» e il numero di posizione delle attività. */
const TARGHETTA = 'M5 2h10l6 7.5c1.1 1.5 1.1 3.5 0 5L15 22H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z';
/** Lo schermo (24 × 24): l'icona dello Svago e il numero di posizione tra le preferite. */
const SCHERMO = 'M7 4h10a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z';
const FIAMMA = 'M12.5 1.8c.6 3.6 7.5 6.6 7.5 12.7a8 8 0 0 1-16 0c0-3 1.6-5 3.2-6.3 0 2 .8 3.2 2 3.6-.6-3.8.7-7.4 3.3-10z';
const MONTI = 'M3 19.5L8.8 9.5l3.7 6 2.5-3.5 6 7.5z';
const BULBO = 'M12 1.8a7.8 7.8 0 0 1 7.8 7.8c0 3.2-2.1 4.9-3.3 6.8-.8 1.2-.8 2.5-1.1 3.7-.4 1.4-1.7 2.1-3.4 2.1s-3-.7-3.4-2.1c-.3-1.2-.3-2.5-1.1-3.7-1.2-1.9-3.3-3.6-3.3-6.8A7.8 7.8 0 0 1 12 1.8z';

/**
 * La forma piena. `buco` è il disegno (nero) che si toglie, per far vedere il fondo. L'ombra sfumata la mette il foglio di stile
 * sull'`svg` che contiene una forma (`.dt:has(.forma)`).
 */
function Forma({ corpo, buco }: { corpo: ReactNode; buco?: ReactNode }) {
  const id = `buco${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <>
      {buco && (
        <mask id={id} maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
          <rect x="-4" y="-4" width="32" height="32" fill="#fff" stroke="none" />
          <g fill="#000" stroke="none">{buco}</g>
        </mask>
      )}
      <g className="forma pieno" mask={buco ? `url(#${id})` : undefined}>{corpo}</g>
    </>
  );
}

const SVAGO = <Forma corpo={<path d={SCHERMO} />} buco={<path d="M9.6 8.3v7.4l6.4-3.7z" />} />;

export const GLIFI: Record<Tipo, ReactNode> = {
  azione: <Forma corpo={<path d={TARGHETTA} />} buco={<path d="M6.5 12.2l2.8 2.8 4.9-5.3" fill="none" stroke="#000" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />} />,
  progetto: <><path className="tono" d="M2.5 9h19v9a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18z" /><path className="pieno" d="M2.5 9V6A2.5 2.5 0 0 1 5 3.5h4L11.4 6H19a2.5 2.5 0 0 1 2.5 3z" /><path className="segno sottile" d="M7 13.5h10M7 16.8h6" /></>,
  esperienza: <Forma corpo={<><path className="tondo" d={MONTI} /><circle cx="17" cy="6" r="3" /></>} />,
  routine: <><path className="segno" d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3M19.5 12a7.5 7.5 0 0 1-12.8 5.3" /><path className="pieno" d="M20.5 3.5v7h-7zM3.5 20.5v-7h7z" /></>,
  film: SVAGO, serie: SVAGO, gioco: SVAGO, libro: SVAGO, ricetta: SVAGO,
  curiosita: <Forma corpo={<path d={BULBO} />} buco={<><path d="M9.6 8.2a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 1.9-2.4 3.5" fill="none" stroke="#000" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="16" r="1.4" /></>} />,
  // bozza dell’Inbox, ancora senza tipo: semplice contorno
  nota: <rect className="segno sottile" x="4" y="4" width="16" height="16" rx="4" strokeDasharray="3 3" />,
};

/** L'icona della scheda «Priorità»: la fiamma. */
export function Fiamma({ size = 24 }: { size?: number }) {
  return (
    <svg className="glifo-tipo dt" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <Forma corpo={<path d={FIAMMA} />} buco={<path d="M12 12.5c2 2 3.3 3.5 3.3 5.2a3.3 3.3 0 0 1-6.6 0c0-1.7 1.3-3.2 3.3-5.2z" />} />
    </svg>
  );
}

/** Il numero scritto dentro una forma: più cifre, più piccolo. */
function Numero({ n, x }: { n: number | string; x: number }) {
  const cifre = String(n).length;
  return <text className={n === '?' ? 'numero domanda' : 'numero'} x={x} y="12.3" fontSize={cifre > 2 ? 8 : cifre > 1 ? 9.8 : 12} textAnchor="middle" dominantBaseline="central">{n}</text>;
}

/**
 * La targhetta di posizione delle attività, nel colore della priorità (`currentColor`), con dentro il numero. Senza numero è solo
 * tratteggiata: il posto di una nota con data futura, che non è ancora in classifica.
 */
export function Targhetta({ n }: { n?: number }) {
  return (
    <svg className="dt targhetta" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {n === undefined ? <path className="tratto" d={TARGHETTA} /> : <><Forma corpo={<path d={TARGHETTA} />} /><Numero n={n} x={11} /></>}
    </svg>
  );
}

/** La spunta delle note completate: un tondo pieno con il segno bucato. */
export function Spunta({ size = 24 }: { size?: number }) {
  return (
    <svg className="dt spunta" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <Forma corpo={<circle cx="12" cy="12" r="10" />} buco={<path d="M7 12.4l3.4 3.4L17 8.8" fill="none" stroke="#000" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />} />
    </svg>
  );
}

/** Lo schermo dello Svago con dentro la posizione tra le preferite. */
export function Schermo({ n }: { n: number | '?' }) {
  return (
    <svg className="dt targhetta" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <Forma corpo={<path d={SCHERMO} />} />
      <Numero n={n} x={12} />
    </svg>
  );
}

/**
 * La freccia dell'app (tendine, righe che si aprono, richiudi, indietro): un triangolo pieno, grande come il «riprendi» della nota in corso.
 */
export function Freccia({ verso = 'destra' }: { verso?: 'destra' | 'giu' | 'sinistra' | 'su' }) {
  return <svg className={`freccia ${verso}`} width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 5l11 7-11 7z" /></svg>;
}

/** Il lucchetto del tempo stimato che non si può più cambiare, a due toni come le icone dei tipi. */
export function Lucchetto({ size = 22 }: { size?: number }) {
  return (
    <svg className="dt" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path className="segno" d="M8 10V7.5a4 4 0 0 1 8 0V10" /><rect className="tono" x="4" y="10" width="16" height="11.5" rx="3.5" /><circle className="pieno" cx="12" cy="15.8" r="2" />
    </svg>
  );
}

/** Icona del tipo; `size` è il lato in px. */
export function BadgeTipo({ tipo, size = 24 }: { tipo: Tipo; size?: number }) {
  return (
    <span className="badge-icona" style={{ width: size, height: size }} aria-hidden="true">
      <svg className="dt" width={size} height={size} viewBox="0 0 24 24" focusable="false">{GLIFI[tipo]}</svg>
    </span>
  );
}

/** La stessa icona più piccola (per esempio nella schermata della nota in corso). */
export function GlifoTipo({ tipo, size = 14 }: { tipo: Tipo; size?: number }) {
  return <svg className="glifo-tipo dt" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{GLIFI[tipo]}</svg>;
}
