import { useEffect, useSyncExternalStore } from 'react';
import { continuaSenza, copertura, subscribeAggiornati } from '../lib/aggiornati.ts';
import { sync } from '../lib/sync.ts';

const ascolta = (fn: () => void) => {
  window.addEventListener('online', fn);
  window.addEventListener('offline', fn);
  const smetti = subscribeAggiornati(fn);
  return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); smetti(); };
};

/** Copre l'app finché non sono arrivati i dati dal server, così non si lavora sopra una copia vecchia. */
export function PrimaAggiorna() {
  const stato = useSyncExternalStore(ascolta, copertura);
  // finché copre, niente tastiera né tocchi su quello che c'è sotto
  useEffect(() => {
    if (stato === 'nessuna') return;
    const sotto = Array.from(document.getElementById('root')?.firstElementChild?.children ?? []).filter((e) => !e.classList.contains('prima-aggiorna'));
    sotto.forEach((e) => e.setAttribute('inert', ''));
    return () => sotto.forEach((e) => e.removeAttribute('inert'));
  }, [stato]);
  if (stato === 'nessuna') return null;
  return (
    <div className="prima-aggiorna" role="alertdialog" aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28, textAlign: 'center', background: 'var(--bg)', color: 'var(--ink)' }}>
      {stato === 'attesa' ? <b>Aggiorno i dati…</b> : (
        <>
          <b>Non riesco ad aggiornare i dati</b>
          <span className="t2">Se continui, potresti vedere note non aggiornate.</span>
          <button className="btn solid" onClick={() => { void sync(); }}>Riprova</button>
        </>
      )}
      <button className="btn sobrio" onClick={continuaSenza}>Continua senza aggiornare</button>
    </div>
  );
}
