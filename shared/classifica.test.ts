import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlli, postiPossibili, postoScelto, prossimaDomanda, type Risposta } from './classifica.ts';

/** Simula l'utente: `vero` è il posto giusto (0 = in cima); `sbaglia` sono gli indici a cui risponde al contrario. */
function simula(n: number, vero: number, sbaglia: number[] = []): { posto: number; domande: number } {
  const r: Risposta[] = [];
  for (let i = prossimaDomanda(n, r); i !== undefined; i = prossimaDomanda(n, r)) {
    const meglio = vero <= i;
    r.push({ indice: i, meglio: sbaglia.includes(i) ? !meglio : meglio });
  }
  return { posto: postoScelto(n, r), domande: r.length };
}

test('classifica: trova il posto giusto, ovunque sia', () => {
  for (const n of [1, 2, 5, 17, 100]) for (let vero = 0; vero <= n; vero++) assert.equal(simula(n, vero).posto, vero, `n=${n} vero=${vero}`);
});

test('classifica: le domande crescono con le opere (più della sola ricerca a metà)', () => {
  const d = (n: number) => simula(n, Math.floor(n / 2)).domande;
  assert.ok(d(10) < d(40) && d(40) < d(150), `${d(10)} < ${d(40)} < ${d(150)}`);
  assert.ok(d(99) >= 2 * controlli(99) - 1, 'ricerca a metà + altrettanti controlli');
  assert.ok(d(99) <= 25, `non esagera: ${d(99)}`);
  assert.equal(simula(0, 0).domande, 0);
});

test('classifica: una risposta data male viene smentita dalle altre', () => {
  for (const sbaglia of [[24], [74], [10], [90], [3]]) assert.equal(simula(99, 50, sbaglia).posto, 50, `sbaglia ${sbaglia}`);
});

test('classifica: all’inizio ogni posto è possibile', () => {
  assert.equal(postiPossibili(4, []).length, 5);
});
