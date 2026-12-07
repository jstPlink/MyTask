import { useState, useSyncExternalStore } from 'react';
import { getConfronto, subscribeConfronto } from '../lib/confrontoClassifica.ts';
import { TargaSvago } from './kit.tsx';
import { Rullo } from './Rullo.tsx';

/** Mentre il foglio del riordino è aperto il posto mostrato nella scheda resta quello di prima; cambia alla chiusura. */
function usePostoVisto(n: number) {
  const aperto = !!useSyncExternalStore(subscribeConfronto, getConfronto);
  const [visto, setVisto] = useState(n);
  if (!aperto && visto !== n) setVisto(n);
  return visto;
}

/** Il posto in classifica scritto nella scheda dell'opera: alla chiusura del riordino scorre fino al nuovo. */
export function PostoRullo({ n }: { n: number }) {
  return <Rullo n={usePostoVisto(n)} />;
}

/** La targa con il posto, accanto alla scritta. */
export function TargaPosto({ n }: { n: number }) {
  return <TargaSvago n={usePostoVisto(n)} />;
}
