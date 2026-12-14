import { useEffect, useState } from 'react';
import { scegliBlocco, statoBlocco, type StatoBlocco } from './blocco.ts';

/** Le impostazioni del blocco di questo telefono; si rileggono anche tornando dalle impostazioni di Android (permesso appena attivato). */
export function useStatoBlocco(attivo: boolean) {
  const [stato, setStato] = useState<StatoBlocco>();
  useEffect(() => {
    if (!attivo) return;
    const leggi = () => { if (document.visibilityState === 'visible') void statoBlocco().then(setStato); };
    leggi();
    document.addEventListener('visibilitychange', leggi);
    return () => document.removeEventListener('visibilitychange', leggi);
  }, [attivo]);
  const cambia = (o: { app?: string[]; minuti?: number }) => { setStato((s) => (s ? { ...s, ...o } : s)); void scegliBlocco(o); };
  return [stato, cambia] as const;
}
