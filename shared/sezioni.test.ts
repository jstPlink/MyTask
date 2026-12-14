import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiSpente, svagoAttivo, tipiSpenti } from './sezioni.ts';

test('sezioni spente: si leggono solo gli id conosciuti', () => {
  assert.deepEqual(leggiSpente(['routine', 'boh', 'film', 'film']), ['routine', 'film']);
  assert.deepEqual(leggiSpente(null), []);
});

test('sezioni spente: attività comprende i progetti, lo svago resta con le sotto-sezioni accese', () => {
  const s = tipiSpenti(['attivita', 'film']);
  assert.ok(s.has('azione') && s.has('progetto') && s.has('film'));
  assert.ok(!s.has('nota'));
  assert.deepEqual(svagoAttivo(s), ['serie', 'gioco', 'libro', 'ricetta']);
});
