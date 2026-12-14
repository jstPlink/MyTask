import test from 'node:test';
import assert from 'node:assert/strict';
import { attesaSecondi, bloccabile, vociBlocco } from './blocco.ts';
import type { Item } from './types.ts';

const nota = (id: string, x: Partial<Item>) => ({ id, tipo: 'azione', titolo: id, stato: 'da_fare', creato: 1, aggiornato: 1, ...x }) as Item;

test('blocco: solo attività aperte con «Senza distrazioni», dalla vigilia; prima quella sotto il cronometro', () => {
  const items = [
    nota('a', { costringimi: true, inizio: '2026-12-06', lavoratoMs: 1000 }),
    nota('b', { costringimi: true, inizio: '2026-12-20' }),
    nota('c', { costringimi: true, inizio: '2026-12-01', stato: 'fatto' }),
    nota('d', { inizio: '2026-12-01' }),
    nota('e', { costringimi: true }),
  ];
  const ferma = vociBlocco(items, { stato: 'ferma', aggiornato: 0 });
  assert.deepEqual(ferma.map((v) => v.id), ['a', 'b']);
  assert.equal(ferma[0].dal, '2026-12-05');
  assert.equal(ferma[0].fatto, 1000);
  const corre = vociBlocco(items, { stato: 'lavoro', taskId: 'b', inizio: 500, base: 200, aggiornato: 0 });
  assert.deepEqual([corre[0].id, corre[0].fatto, corre[0].ref], ['b', 200, 500]);
  assert.equal(bloccabile(items[0], '2026-12-13'), true);
  assert.equal(bloccabile(items[1], '2026-12-13'), false);
  assert.equal(bloccabile(items[1], '2026-12-19'), true);
});

test('blocco: l’attesa di «Non adesso» raddoppia fino a 5 minuti', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(attesaSecondi), [30, 60, 120, 240, 300, 300]);
});
