// «Meglio o peggio»: come si sceglie la prossima domanda e dove finisce l'opera. Funzioni pure (con test); il foglio sta in web/src/ui/ConfrontoClassifica.tsx.
//
// Le altre opere sono `n`, in ordine di classifica (indice 0 = la preferita). L'opera da collocare può finire in uno dei `n + 1` posti
// (il posto `s` vuol dire «sopra l'opera `s` e sotto la `s - 1`»). Ogni risposta è un voto: «meglio di quella all'indice `i`» vale per i posti
// `s <= i`, «peggio» per i posti `s > i`. Il posto scelto è quello con meno risposte contraddette, quindi una risposta data male lontano dal posto finale non rovina il risultato.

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

/** Sotto questo numero di opere si dimezza e basta (i quarti e i terzi non servirebbero). */
const MIN_PER_QUARTI = 8;

/**
 * Indice dell'opera con cui fare il prossimo confronto, o undefined se si è finito. Il metodo, per esempio con 100 opere:
 * 1. Le prime 3 domande sono sui quarti della classifica: l'opera al 25%, al 50% e al 75% (la 25ª, la 50ª, la 75ª). Tre risposte per
 *    capire in quale quarto sta, e se due si contraddicono se ne accorge.
 * 2. Le due domande dopo dividono in tre parti quello che resta: a un terzo e a due terzi.
 * 3. Poi solo a metà, di metà in metà, finché il posto è uno solo.
 * Con `soloMeta` (il riordino da zero dei film, dove si fanno centinaia di confronti) si dimezza e basta, sempre; con `fermaA` ci si ferma
 * quando restano pochi posti possibili e si sceglie quello in mezzo (un ordine meno preciso, ma con meno domande).
 * Con poche opere (meno di ${MIN_PER_QUARTI}) si dimezza e basta. Con 100 opere sono circa 8 domande, con 169 circa 9.
 */
/** Come cambiano le domande: `soloMeta` = si dimezza e basta; `fermaA` = ci si ferma quando restano al massimo tanti posti possibili (si sceglie quello in mezzo). */
export interface OpzioniDomande { soloMeta?: boolean; fermaA?: number }

export function prossimaDomanda(n: number, risposte: Risposta[], opz: OpzioniDomande = {}): number | undefined {
  const soloMeta = opz.soloMeta ?? false, fermaA = Math.max(1, opz.fermaA ?? 1);
  if (n === 0) return undefined;
  const fatte = new Set(risposte.map((r) => r.indice));
  const k = risposte.length;
  if (n >= MIN_PER_QUARTI && !soloMeta) {
    if (k < 3) {
      const i = Math.floor((n * (k + 1)) / 4);
      if (!fatte.has(i)) return i;
    } else if (k < 5) {
      // i terzi di quello che restava dopo i tre quarti (stessi due per qualunque risposta intermedia)
      const rimasti = postiPossibili(n, risposte.slice(0, 3));
      if (rimasti.length >= 6) {
        const i = rimasti[Math.floor((rimasti.length * (k - 2)) / 3)];
        if (i < n && !fatte.has(i)) return i;
      }
    }
  }
  const posti = postiPossibili(n, risposte);
  if (posti.length <= fermaA) return undefined;
  const meta = posti[Math.floor((posti.length - 1) / 2)];
  if (!fatte.has(meta)) return meta;
  return posti.find((s) => s < n && !fatte.has(s));
}

/** Il posto in cui mettere l'opera (0 = la preferita): quello che contraddice meno risposte; a parità, il più vicino al centro. */
export function postoScelto(n: number, risposte: Risposta[]): number {
  const posti = postiPossibili(n, risposte);
  return posti[Math.floor((posti.length - 1) / 2)];
}

/** Quante domande servono in tutto, circa, per il riordino da zero con le fasce: ogni film si confronta solo con quelli della sua fascia e si ferma a 3 posti. */
export function stimaDomandeRiordino(nFilm: number, fasce = 5): number {
  const perFascia = Math.ceil(nFilm / fasce);
  let tot = 0;
  for (let altri = 1; altri < perFascia; altri++) if (altri + 1 > 3) tot += Math.ceil(Math.log2((altri + 1) / 3));
  return Math.round(tot * fasce);
}
