import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postiPossibili, postoScelto, prossimaDomanda, type Risposta } from './classifica.ts';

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

test('classifica: le prime tre domande sono ai quarti, poi i terzi, poi a metà', () => {
  const n = 99; // 100 opere con quella da collocare
  const r: Risposta[] = [];
  const chiesti: number[] = [];
  for (let i = prossimaDomanda(n, r); i !== undefined; i = prossimaDomanda(n, r)) { chiesti.push(i); r.push({ indice: i, meglio: 60 <= i }); }
  assert.deepEqual(chiesti.slice(0, 3), [24, 49, 74], '25%, 50%, 75%');
  assert.equal(postoScelto(n, r), 60);
  assert.ok(chiesti.length >= 7 && chiesti.length <= 10, `domande: ${chiesti.length}`);
});

test('classifica: con 169 opere circa 9 domande, sempre poche', () => {
  for (let vero = 0; vero <= 168; vero++) { const d = simula(168, vero).domande; assert.ok(d >= 7 && d <= 11, `vero=${vero} domande=${d}`); }
  assert.equal(simula(0, 0).domande, 0);
});

test('classifica: una risposta data male al primo quarto viene smentita dalle altre', () => {
  for (const sbaglia of [[24], [10], [90]]) assert.equal(simula(99, 60, sbaglia).posto, 60, `sbaglia ${sbaglia}`);
});

test('classifica: all’inizio ogni posto è possibile', () => {
  assert.equal(postiPossibili(4, []).length, 5);
});
