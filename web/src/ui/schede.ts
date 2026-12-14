// Quali schede si vedono, in base alle sezioni accese.
import { svagoAttivo } from '../../../shared/sezioni.ts';
import type { Tipo } from '../../../shared/types.ts';
import type { Tab } from './nav.tsx';

export function schedaVisibile(tab: Tab, spenti: Set<Tipo>): boolean {
  if (tab === 'oggi') return true;
  if (tab === 'scoprire') return svagoAttivo(spenti).length > 0;
  return !spenti.has(tab === 'fare' ? 'azione' : tab === 'esperienze' ? 'esperienza' : tab);
}
