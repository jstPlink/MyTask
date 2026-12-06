// «Meglio o peggio»: come si sceglie la prossima domanda e dove finisce l'opera. Funzioni pure (con test); il foglio sta in web/src/ui/ConfrontoClassifica.tsx.
//
// Le altre opere sono `n`, in ordine di classifica (indice 0 = la preferita). L'opera da collocare può finire in uno dei `n + 1` posti
// (il posto `s` vuol dire «sopra l'opera `s` e sotto la `s - 1`»). Ogni risposta è un voto: «meglio di quella all'indice `i`» vale per i posti
// `s <= i`, «peggio» per i posti `s > i`. Il posto scelto è quello con meno risposte contraddette, quindi una risposta data male
// non rovina il risultato se le altre domande la smentiscono.

/** Una risposta: l'opera è meglio (o peggio) di quella all'indice `indice` delle altre. */
export interface Risposta { indice: number; meglio: boolean }

/** Quante risposte ognuno dei `n + 1` posti contraddice. */
function contraddizioni(n: number, risposte: Risposta[]): number[] {
  const v = new Array<number>(n + 1).fill(0);
  for (let s = 0; s <= n; s++) for (const r of risposte) if (r.meglio ? s > r.indice : s <= r.indice) v[s]++;
  return v;
}

/** I posti che contraddicono meno risposte (tutti, all'inizio; uno solo quando la posizione è chiara). */
export function postiPossibili(n: number, risposte: Risposta[]): number[] {
  const v = contraddizioni(n, risposte);
  const min = Math.min(...v);
  return v.flatMap((x, s) => (x === min ? [s] : []));
}

/** Quante domande di controllo si fanno dopo aver trovato il posto: crescono con le opere (circa quante servono a cercare il posto). */
export function controlli(n: number): number { return Math.ceil(Math.log2(n + 1)); }

/** Quante risposte servono per restringere i posti a uno solo (la ricerca a metà); le successive sono controlli. */
function fineRicerca(n: number, risposte: Risposta[]): number {
  for (let k = 0; k <= risposte.length; k++) if (postiPossibili(n, risposte.slice(0, k)).length === 1) return k;
  return risposte.length;
}

/**
 * Indice dell'opera con cui fare il prossimo confronto, o undefined se si è finito.
 * 1. Finché i posti possibili sono più d'uno si chiede dell'opera a metà (ricerca a metà).
 * 2. Trovato il posto si fanno altrettante domande di controllo (`controlli(n)`, quindi sempre di più con più opere): prima le due
 *    opere vicine (sopra e sotto), poi opere sparse in tutta la classifica, le più lontane per prime.
 * 3. Se una risposta smentisce il posto, il posto cambia e si riparte dai passi 1 e 2.
 */
export function prossimaDomanda(n: number, risposte: Risposta[]): number | undefined {
  if (n === 0) return undefined;
  const fatte = new Set(risposte.map((r) => r.indice));
  const posti = postiPossibili(n, risposte);
  if (posti.length > 1) {
    const meta = posti[Math.floor((posti.length - 1) / 2)];
    if (!fatte.has(meta)) return meta;
    const libera = posti.find((s) => s < n && !fatte.has(s));
    if (libera !== undefined) return libera;
  }
  if (risposte.length - fineRicerca(n, risposte) >= controlli(n)) return undefined;
  const s = posti[Math.floor((posti.length - 1) / 2)];
  for (const i of [s - 1, s]) if (i >= 0 && i < n && !fatte.has(i)) return i;
  const sparsi = Array.from({ length: n }, (_, i) => i).filter((i) => !fatte.has(i));
  if (!sparsi.length) return undefined;
  // sparse: tra le opere non ancora chieste, quella più lontana dal posto trovato, ma a salti larghi (non una dopo l'altra)
  const passo = Math.max(1, Math.floor(n / controlli(n)));
  const scelte = sparsi.filter((i) => i % passo === Math.floor(passo / 2) % passo);
  const da = (scelte.length ? scelte : sparsi).sort((x, y) => Math.abs(y - s) - Math.abs(x - s));
  return da[0];
}

/** Il posto in cui mettere l'opera (0 = la preferita): quello che contraddice meno risposte; a parità, il più vicino al centro. */
export function postoScelto(n: number, risposte: Risposta[]): number {
  const posti = postiPossibili(n, risposte);
  return posti[Math.floor((posti.length - 1) / 2)];
}
