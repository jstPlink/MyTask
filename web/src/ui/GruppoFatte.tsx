import { useState, type ReactNode } from 'react';
import { clsx } from '../lib/util.ts';
import { Freccia } from './Icone.tsx';

/** Quante note già completate si mostrano a ogni blocco. */
export const BLOCCO_FATTE = 30;

/**
 * Gruppo collassabile delle note già completate, in cima alle liste (Svago, Attività, Curiosità): una scheda sola. Chiusa mostra il numero
 * (da solo, senza riquadro), il nome e la freccia; aperta ha la stessa testata con la riga
 * `sottoAperto` (come sono ordinate) e il pulsante per richiudere, l'eventuale `azione` e le righe fitte, a blocchi di 30 con «Mostra altro» in fondo. Con
 * `classifica` le righe sono una classifica (a sinistra solo il numero del posto). Aperta o chiusa resta com'era (salvato sul
 * dispositivo con la chiave `chiave`). `children` riceve quante righe disegnare; `blocco` è quante se ne aggiungono a ogni «Mostra altro».
 */
export function GruppoFatte({ nome, n, chiave, sottoAperto, classifica, azione, blocco = BLOCCO_FATTE, children }: {
  nome: string; n: number; chiave: string; sottoAperto: string; classifica?: boolean; azione?: ReactNode; blocco?: number; children: (quante: number) => ReactNode;
}) {
  const [aperto, setAperto] = useState(() => { try { return localStorage.getItem(chiave) === '1'; } catch { return false; } });
  const [quante, setQuante] = useState(blocco);
  if (n === 0) return null;
  const alterna = () => { try { localStorage.setItem(chiave, aperto ? '0' : '1'); } catch { /* ignora */ } setAperto(!aperto); setQuante(blocco); };
  return (
    <section className={clsx('sezione gia-fatti', aperto && 'aperta', classifica && 'gf-classifica')} aria-label={nome}>
      <button type="button" className="gf-testa" aria-expanded={aperto} onClick={alterna}>
        <span className="gf-conta">{n}</span>
        <span className="gf-due"><b>{nome}</b>{aperto && <small>{sottoAperto}</small>}</span>
        <span className={aperto ? 'gf-chiudi' : 'gf-apri'} aria-hidden="true"><Freccia verso={aperto ? 'su' : 'destra'} /></span>
      </button>
      {aperto && azione}
      {aperto && children(quante)}
      {aperto && n > quante && (
        <button type="button" className="mostra-altro" onClick={() => setQuante((q) => q + blocco)}>
          Mostra altro <span>({n - quante})</span>
        </button>
      )}
    </section>
  );
}
