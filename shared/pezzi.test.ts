import test from 'node:test';
import assert from 'node:assert/strict';
import { primoPezzo } from './pezzi.ts';

test('invio a pezzi: si ferma prima del limite ma manda sempre almeno una voce', () => {
  const voci = ['aaaa', 'bbbb', 'cccc'];
  assert.deepEqual(primoPezzo(voci, 12), ['aaaa', 'bbbb']);
  assert.deepEqual(primoPezzo(voci, 1), ['aaaa']);
  assert.deepEqual(primoPezzo(voci), voci);
  assert.deepEqual(primoPezzo([]), []);
});
