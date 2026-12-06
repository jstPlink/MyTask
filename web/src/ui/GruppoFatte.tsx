import { useState, type ReactNode } from 'react';
import { clsx } from '../lib/util.ts';

/** Quante note già completate si mostrano a ogni blocco. */
export const BLOCCO_FATTE = 30;

/**
 * Gruppo collassabile delle note già completate, in cima alle liste (Svago, Attività, Curiosità): chiuso è una targhetta con il nome, il
 * numero e «Mostra ›»; aperto è un riquadro tinto nel colore primario con «Nascondi» e le righe, a blocchi di 30 righe con «Mostra altro» in
 * fondo. Aperto o chiuso resta com'era (salvato sul dispositivo con la chiave `chiave`). `children` riceve quante righe disegnare.
 */
export function GruppoFatte({ nome, n, chiave, children }: { nome: string; n: number; chiave: string; children: (quante: number) => ReactNode }) {
  const [aperto, setAperto] = useState(() => { try { return localStorage.getItem(chiave) === '1'; } catch { return false; } });
  const [quante, setQuante] = useState(BLOCCO_FATTE);
  if (n === 0) return null;
  const alterna = () => { try { localStorage.setItem(chiave, aperto ? '0' : '1'); } catch { /* ignora */ } setAperto(!aperto); setQuante(BLOCCO_FATTE); };
  return (
    <section className={clsx('sezione gia-fatti', aperto && 'aperta')} aria-label={nome}>
      <button className="acc" aria-expanded={aperto} onClick={alterna}>
        <span className="acc-t">{nome} <span className="acc-n">{n}</span></span>
        <span className="acc-dx"><span className="acc-azione">{aperto ? 'Nascondi' : 'Mostra'}</span><span className={clsx('acc-freccia', aperto && 'aperta')} aria-hidden="true">›</span></span>
      </button>
      {aperto && children(quante)}
      {aperto && n > quante && (
        <button type="button" className="mostra-altro" onClick={() => setQuante((q) => q + BLOCCO_FATTE)}>
          Mostra altro <span>({n - quante})</span>
        </button>
      )}
    </section>
  );
}
