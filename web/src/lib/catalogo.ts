// Il catalogo di «Scopri»: un file a parte (non è su GitHub). Dove manca, il pulsante non compare.
import { useEffect, useState } from 'react';
import type { Proposta } from '../../../shared/scopri.ts';

let letto: Promise<Proposta[]> | undefined;

const leggi = () => (letto ??= fetch('/catalogo.json')
  .then((r) => (r.ok ? r.json() : undefined))
  .then((x: { voci?: Proposta[] } | undefined) => x?.voci ?? [])
  .catch(() => []));

export function useCatalogo(): Proposta[] {
  const [voci, setVoci] = useState<Proposta[]>([]);
  useEffect(() => { void leggi().then(setVoci); }, []);
  return voci;
}
