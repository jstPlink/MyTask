// Com'è fatta la pagina Priorità (Impostazioni › Pagina Priorità): quali gruppi mostrare, in che ordine e quante note per gruppo.
// Funzioni pure più la configurazione in uso, come i pesi della priorità (shared/priority.ts).

export type IdGruppo = 'routine' | 'attivita' | 'arrivo' | 'curiosita' | 'esperienze' | 'svago';
export interface Gruppo { id: IdGruppo; /** Quante note mostrare; 0 = gruppo nascosto. */ n: number }

/** Il massimo di ogni gruppo; per le routine il massimo vuol dire «tutte». */
export const MAX_GRUPPO: Record<IdGruppo, number> = { routine: 20, attivita: 10, arrivo: 10, curiosita: 10, esperienze: 10, svago: 10 };

export const PAGINA_PREDEFINITA: readonly Gruppo[] = [
  { id: 'routine', n: 20 }, { id: 'attivita', n: 3 }, { id: 'arrivo', n: 3 }, { id: 'curiosita', n: 3 }, { id: 'esperienze', n: 3 }, { id: 'svago', n: 0 },
];

const copia = (l: readonly Gruppo[]) => l.map((g) => ({ ...g }));

/** Porta un valore salvato nella forma completa: solo gruppi conosciuti, senza doppioni, numeri nei limiti; quelli mancanti in fondo. */
export function normalizzaPagina(v: unknown): Gruppo[] {
  const out: Gruppo[] = [];
  for (const g of Array.isArray(v) ? (v as Partial<Gruppo>[]) : []) {
    const base = PAGINA_PREDEFINITA.find((x) => x.id === g?.id);
    if (!base || out.some((x) => x.id === base.id)) continue;
    const n = typeof g.n === 'number' && Number.isFinite(g.n) ? Math.min(MAX_GRUPPO[base.id], Math.max(0, Math.round(g.n))) : base.n;
    out.push({ id: base.id, n });
  }
  return [...out, ...copia(PAGINA_PREDEFINITA.filter((x) => !out.some((g) => g.id === x.id)))];
}

let attiva: Gruppo[] = copia(PAGINA_PREDEFINITA);
export const getPagina = (): Gruppo[] => attiva;
export function impostaPagina(v: unknown) { attiva = normalizzaPagina(v); }
export const quante = (id: IdGruppo): number => attiva.find((g) => g.id === id)!.n;

/** Sposta un gruppo di un posto (-1 su, +1 giù) tra quelli `visibili`. */
export function spostaGruppo(l: Gruppo[], id: IdGruppo, verso: -1 | 1, visibili: IdGruppo[] = l.map((g) => g.id)): Gruppo[] {
  const altro = visibili[visibili.indexOf(id) + verso];
  if (!visibili.includes(id) || altro === undefined) return l;
  const x = l.find((g) => g.id === id)!;
  const y = l.find((g) => g.id === altro)!;
  return l.map((g) => (g === x ? y : g === y ? x : g));
}
