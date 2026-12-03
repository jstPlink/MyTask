// Seme della scelta casuale delle curiosità proposte in Priorità (e nel widget): ne nasce uno nuovo a ogni apertura dell'app, cioè
// all'avvio e ogni volta che l'app torna visibile (dal telefono: riaperta dalla Home o dalle app recenti).

let seme = Math.floor(Math.random() * 1e9);
const ascoltatori = new Set<() => void>();

/** Il seme corrente. */
export const getSemeCuriosita = () => seme;

/** Avvisa quando il seme cambia; restituisce la funzione per smettere. */
export function subscribeSemeCuriosita(fn: () => void): () => void {
  ascoltatori.add(fn);
  return () => { ascoltatori.delete(fn); };
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    seme = Math.floor(Math.random() * 1e9);
    ascoltatori.forEach((f) => f());
  });
}
