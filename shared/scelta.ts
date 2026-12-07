// «Cosa guardo stasera?»: una scelta a duelli tra poche voci estratte a caso. Chi vince resta e affronta la successiva; l'ultima
// rimasta è la scelta. Non salva niente.

/** Quante voci entrano in una scelta. */
export const MAX_SCELTA = 10;

export interface Duello<T> {
  /** La voce in testa e quella che la sfida. */
  inTesta: T;
  sfidante: T;
  /** Le sfidanti che devono ancora entrare e le voci rimaste fuori, che rimpiazzano quelle scartate. */
  coda: T[];
  riserve: T[];
  /** Duelli vinti di fila da quella in testa. */
  vinti: number;
  /** Duelli già fatti. */
  fatti: number;
}

export type Passo<T> = { duello: Duello<T> } | { vincitore: T };

export const quantiDuelli = (d: Duello<unknown>) => d.fatti + 1 + d.coda.length;

/** `voci` già mescolate: le prime `MAX_SCELTA` partecipano, le altre restano di riserva. Con meno di due non c'è niente da scegliere. */
export function iniziaScelta<T>(voci: T[]): Duello<T> | undefined {
  if (voci.length < 2) return undefined;
  const [inTesta, sfidante, ...coda] = voci.slice(0, MAX_SCELTA);
  return { inTesta, sfidante, coda, riserve: voci.slice(MAX_SCELTA), vinti: 0, fatti: 0 };
}

export function scegli<T>(d: Duello<T>, quale: 'inTesta' | 'sfidante'): Passo<T> {
  const vince = d[quale];
  const [prossima, ...coda] = d.coda;
  if (prossima === undefined) return { vincitore: vince };
  return { duello: { ...d, inTesta: vince, sfidante: prossima, coda, vinti: quale === 'inTesta' ? d.vinti + 1 : 1, fatti: d.fatti + 1 } };
}

/** «Questo no»: la voce esce senza contare come duello e, se c'è una riserva, ne entra un'altra in fondo alla coda. */
export function scarta<T>(d: Duello<T>, quale: 'inTesta' | 'sfidante'): Passo<T> {
  const [riserva, ...riserve] = d.riserve;
  const [prossima, ...coda] = riserva === undefined ? d.coda : [...d.coda, riserva];
  const resta = quale === 'inTesta' ? d.sfidante : d.inTesta;
  if (prossima === undefined) return { vincitore: resta };
  return { duello: { ...d, inTesta: resta, sfidante: prossima, coda, riserve, vinti: quale === 'inTesta' ? 0 : d.vinti } };
}
