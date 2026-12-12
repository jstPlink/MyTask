import test from 'node:test';
import assert from 'node:assert/strict';
import { giornata, rispettoMedia } from './giornata.ts';
import type { Item } from './types.ts';

const nota = (id: string, x: Partial<Item>) => ({ id, tipo: 'azione', titolo: id, stato: 'fatto', creato: 1, aggiornato: 1, ...x }) as Item;

test('giornata: oggi, ieri, settimana e media delle note completate', () => {
  const oggi = '2026-12-11'; // venerdì
  const g = giornata([
    nota('a', { completatoIl: oggi }),
    nota('b', { completatoIl: oggi, tipo: 'curiosita' }),
    nota('c', { completatoIl: '2026-12-10' }),
    nota('r', { stato: 'da_fare', ricorrenza: { tipo: 'intervallo', ogni: 1, unita: 'giorni' } as unknown as Item['ricorrenza'], log: ['2026-12-07', oggi] }),
    nota('f', { completatoIl: oggi, tipo: 'film' }),
    nota('p', { completatoInPassato: true }),
    nota('x', { completatoIl: oggi, eliminato: true }),
    nota('v', { completatoIl: '2026-11-20' }),
  ], oggi);
  assert.equal(g.oggi, 3);
  assert.equal(g.ieri, 1);
  assert.equal(g.giorno, 4);
  assert.deepEqual(g.settimana, [true, false, false, true, true, false, false]);
  assert.equal(g.media, 3 / 28);
});

test('giornata: il confronto con la media', () => {
  assert.equal(rispettoMedia(3, 2.5), '+20%');
  assert.equal(rispettoMedia(2, 2.5), 'sotto la media');
  assert.equal(rispettoMedia(2, 2), 'in media');
  assert.equal(rispettoMedia(1, 0), 'sopra la media');
});
