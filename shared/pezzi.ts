// Invio a pezzi delle modifiche al server.

/** Peso massimo (caratteri) di un invio: ben sotto il limite del server. */
export const MAX_INVIO = 4_000_000;

/** Le prime voci di `lista` che stanno in un invio; sempre almeno una. */
export function primoPezzo<T>(lista: T[], max = MAX_INVIO): T[] {
  let peso = 0;
  let n = 0;
  while (n < lista.length) {
    peso += JSON.stringify(lista[n]).length;
    if (n > 0 && peso > max) break;
    n++;
  }
  return lista.slice(0, n);
}
