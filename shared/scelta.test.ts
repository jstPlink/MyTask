import test from 'node:test';
import assert from 'node:assert/strict';
import { iniziaScelta, quantiDuelli, scarta, scegli, MAX_SCELTA, type Duello, type Passo } from './scelta.ts';

const voci = (n: number) => Array.from({ length: n }, (_, i) => i);
const avanti = <T>(p: Passo<T>): Duello<T> => { assert.ok('duello' in p); return p.duello; };

test('scelta: 10 voci sono 9 duelli e vince quella che resta', () => {
  let d = iniziaScelta(voci(25))!;
  assert.equal(quantiDuelli(d), MAX_SCELTA - 1);
  for (let k = 0; k < 8; k++) d = avanti(scegli(d, 'sfidante'));
  assert.equal(d.vinti, 1);
  assert.deepEqual(scegli(d, 'inTesta'), { vincitore: d.inTesta });
});

test('scelta: con meno di due voci non parte', () => {
  assert.equal(iniziaScelta(voci(1)), undefined);
  assert.equal(quantiDuelli(iniziaScelta(voci(2))!), 1);
});

test('scelta: «Questo no» fa entrare una riserva senza accorciare i duelli', () => {
  const d = iniziaScelta(voci(11))!;
  const senzaSfidante = avanti(scarta(d, 'sfidante'));
  assert.equal(senzaSfidante.inTesta, 0);
  assert.equal(senzaSfidante.sfidante, 2);
  assert.equal(senzaSfidante.coda.at(-1), 10);
  assert.equal(quantiDuelli(senzaSfidante), 9);
  const senzaTesta = avanti(scarta(d, 'inTesta'));
  assert.equal(senzaTesta.inTesta, 1);
  assert.equal(senzaTesta.vinti, 0);
});

test('scelta: senza riserve «Questo no» accorcia, e rimasta una sola voce è la scelta', () => {
  const d = iniziaScelta(voci(3))!;
  const dopo = avanti(scarta(d, 'sfidante'));
  assert.equal(quantiDuelli(dopo), 1);
  assert.deepEqual(scarta(dopo, 'inTesta'), { vincitore: 2 });
});
