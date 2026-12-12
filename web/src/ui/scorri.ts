/**
 * Scorrimento di una riga in orizzontale, la via rapida per lo stato di una nota: verso **destra** parte («In corso»; se è già in
 * corso, «Pausa»), verso **sinistra** si completa («Fatta», con «Annulla» come sempre). La riga segue il dito e nello spazio che si
 * apre compare l'azione: diventa piena quando si è oltre la soglia, e solo allora il rilascio la esegue.
 *
 * Il gesto parte solo se il movimento è più orizzontale che verticale (la pagina continua a scorrere in su e in giù). Nelle liste
 * riordinabili vale solo con il dito: con il mouse il trascinamento sposta la riga. Lo spazio colorato è un elemento a parte sopra la
 * pagina, così la struttura delle liste (e il loro stile) resta quella di sempre.
 */
import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';

export interface AzioneScorrimento { testo: string; tipo: 'corso' | 'pausa' | 'fatta'; esegui: () => void }
export interface AzioniScorrimento { destra?: AzioneScorrimento; sinistra?: AzioneScorrimento }

/** Di quanto bisogna muoversi prima di decidere se è uno scorrimento orizzontale (px). */
const AVVIO_PX = 10;
/** Oltre questa distanza (px, o il 30% della riga se la riga è stretta) il rilascio esegue l'azione. */
const SOGLIA_PX = 96;
const IGNORA = '.cb, [data-grip], input, textarea, select, a';
const SIMBOLO = { corso: '▶', pausa: '❚❚', fatta: '✓' } as const;

interface Gesto { pid: number; x: number; y: number; el: HTMLElement; dx: number; attivo: boolean; pronto: boolean; vista?: HTMLDivElement }

export function useScorri(azioni: AzioniScorrimento | undefined, soloDito: boolean) {
  const g = useRef<Gesto | null>(null);
  const appena = useRef(false);
  const correnti = useRef(azioni);
  correnti.current = azioni;

  const pulisci = (animato: boolean) => {
    const s = g.current;
    if (!s) return;
    g.current = null;
    s.vista?.remove();
    s.el.style.transition = animato ? 'transform .18s ease-out' : '';
    s.el.style.transform = '';
    if (animato) window.setTimeout(() => { s.el.style.transition = ''; }, 200);
  };
  // se la riga sparisce a metà gesto (la lista si aggiorna) non resta niente sullo schermo
  useEffect(() => () => pulisci(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const muovi = (e: ReactPointerEvent<HTMLElement>) => {
    const s = g.current;
    if (!s || e.pointerId !== s.pid) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.attivo) {
      if (Math.hypot(dx, dy) < AVVIO_PX) return;
      const azione = dx > 0 ? correnti.current?.destra : correnti.current?.sinistra;
      if (Math.abs(dx) < Math.abs(dy) * 1.3 || !azione) { g.current = null; return; } // sta scorrendo la pagina
      s.attivo = true;
      try { s.el.setPointerCapture(s.pid); } catch { /* puntatore già rilasciato */ }
      s.vista = document.createElement('div');
      document.body.appendChild(s.vista);
    }
    const azione = dx > 0 ? correnti.current?.destra : correnti.current?.sinistra;
    s.el.style.transform = '';
    const r = s.el.getBoundingClientRect();
    s.dx = azione ? Math.max(-r.width * 0.75, Math.min(r.width * 0.75, dx)) : 0;
    s.el.style.transition = 'none';
    s.el.style.transform = `translateX(${s.dx}px)`;
    const pronto = !!azione && Math.abs(s.dx) >= Math.min(SOGLIA_PX, r.width * 0.3);
    if (pronto && !s.pronto) navigator.vibrate?.(12);
    s.pronto = pronto;
    if (s.vista && azione) {
      const largo = Math.abs(s.dx);
      s.vista.className = `scorri-azione ${azione.tipo} ${s.dx > 0 ? 'a-destra' : 'a-sinistra'}${pronto ? ' pronta' : ''}`;
      s.vista.style.top = `${r.top}px`;
      s.vista.style.height = `${r.height}px`;
      s.vista.style.width = `${largo}px`;
      s.vista.style.left = `${s.dx > 0 ? r.left : r.right - largo}px`;
      s.vista.innerHTML = `<span><i>${SIMBOLO[azione.tipo]}</i>${azione.testo}</span>`;
    }
  };

  const rilascia = (e: ReactPointerEvent<HTMLElement>, annullato: boolean) => {
    const s = g.current;
    if (!s || e.pointerId !== s.pid) return;
    if (!s.attivo) { g.current = null; return; }
    // dopo uno scorrimento il rilascio non conta come tocco sulla riga
    appena.current = true;
    window.setTimeout(() => { appena.current = false; }, 80);
    const azione = !annullato && s.pronto ? (s.dx > 0 ? correnti.current?.destra : correnti.current?.sinistra) : undefined;
    pulisci(true);
    azione?.esegui();
  };

  // il clic che segue uno scorrimento va ignorato anche se intanto la riga ha perso le sue azioni (è passata «in corso»):
  // altrimenti aprirebbe la nota sopra la schermata del timer
  if (!azioni && !appena.current) return undefined;
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (!correnti.current || e.button !== 0 || (soloDito && e.pointerType === 'mouse')) return;
      if ((e.target as HTMLElement).closest(IGNORA)) return;
      g.current = { pid: e.pointerId, x: e.clientX, y: e.clientY, el: e.currentTarget, dx: 0, attivo: false, pronto: false };
    },
    onPointerMove: muovi,
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => rilascia(e, false),
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => rilascia(e, true),
    onClickCapture: (e: ReactMouseEvent) => { if (appena.current) { e.preventDefault(); e.stopPropagation(); } },
  };
}
