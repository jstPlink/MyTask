import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bloccaOra } from './routine.ts';
import { righeWidget } from './widget.ts';
import { impostaPagina } from './pagina.ts';
import type { Item } from './types.ts';

const mk = (p: Partial<Item>): Item => ({ id: 'r', tipo: 'routine', titolo: 'r', stato: 'da_fare', creato: 0, aggiornato: 0, costringimi: true, ...p });
const alle = (s: string) => new Date(`2026-12-${s}:00`); // il 14 è un lunedì

test('routine: blocca solo nel suo intervallo, nei suoi giorni e finché non è spuntata', () => {
  const r = mk({ orario: '18:00', orarioFine: '19:00', giorni: [0] });
  assert.ok(bloccaOra(r, alle('14T18:30')));
  assert.ok(!bloccaOra(r, alle('14T19:00')));
  assert.ok(!bloccaOra(r, alle('15T18:30')));
  assert.ok(!bloccaOra({ ...r, log: ['2026-12-14'] }, alle('14T18:30')));
});

test('routine: intervallo oltre la mezzanotte', () => {
  const r = mk({ orario: '23:00', orarioFine: '01:00', giorni: [0] });
  assert.ok(bloccaOra(r, alle('14T23:30')));
  assert.ok(bloccaOra(r, alle('15T00:30')));
  assert.ok(!bloccaOra(r, alle('14T00:30')));
});

test('widget: stessi gruppi e ordine della pagina Priorità', () => {
  const items = [mk({ orario: '07:00' }), mk({ id: 'a', tipo: 'azione', titolo: 'a', costringimi: undefined })];
  impostaPagina([{ id: 'attivita', n: 3 }, { id: 'routine', n: 20 }]);
  assert.deepEqual(righeWidget(items, '2026-12-14').map((x) => x.g), ['Attività', 'Routine di oggi']);
  impostaPagina([{ id: 'attivita', n: 0 }]);
  assert.deepEqual(righeWidget(items, '2026-12-14').map((x) => x.g), ['Routine di oggi']);
  impostaPagina(undefined);
});
