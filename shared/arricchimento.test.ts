import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Item } from './types.ts';
import { accorciaDescrizione, campiDaDati, daArricchire, descrizioneCompatibile } from './arricchimento.ts';

let n = 0;
const mk = (p: Partial<Item>): Item => ({ id: `a${++n}`, tipo: 'film', titolo: `Titolo ${n}`, stato: 'da_fare', creato: 1, aggiornato: 1, ...p });

test('arricchimento: riconosce il tipo giusto dalla descrizione', () => {
  assert.ok(descrizioneCompatibile('film', 'film del 2010 diretto da Christopher Nolan'));
  assert.ok(!descrizioneCompatibile('film', 'album di McCoy Tyner del 1962'));
  assert.ok(!descrizioneCompatibile('film', 'serie televisiva statunitense'));
  assert.ok(descrizioneCompatibile('serie', 'serie televisiva statunitense (2008-2013)'));
  assert.ok(descrizioneCompatibile('serie', 'anime giapponese'), 'gli anime sono serie');
  assert.ok(descrizioneCompatibile('gioco', 'videogioco action/RPG a tema fantasy del 2015'));
  assert.ok(descrizioneCompatibile('libro', 'romanzo di Umberto Eco'));
});

test('arricchimento: scelta delle voci da cercare', () => {
  const NOW = 100 * 86400000;
  const nuova = mk({});
  const completa = mk({ descrittoIl: 1 });
  const giaCercata = mk({ arricchitoIl: NOW - 86400000 });
  const vecchiaRicerca = mk({ arricchitoIl: NOW - 40 * 86400000 });
  const azione = mk({ tipo: 'azione' });
  const ids = daArricchire([nuova, completa, giaCercata, vecchiaRicerca, azione], NOW).map((i) => i.id);
  assert.deepEqual(ids.sort(), [nuova.id, vecchiaRicerca.id].sort());
});

test('arricchimento: la descrizione va nelle note solo se sono vuote e si accorcia alle prime frasi', () => {
  const testo = 'Inception è un film del 2010 (uscito in Italia a settembre) scritto e diretto da Christopher Nolan. Il protagonista è un ladro di segreti. Una terza frase che non serve. E una quarta.';
  const d = accorciaDescrizione(testo)!;
  assert.ok(d.startsWith('Inception è un film del 2010 scritto e diretto da Christopher Nolan.'));
  assert.ok(!d.includes('terza'));
  assert.equal(accorciaDescrizione('breve'), undefined);
  assert.deepEqual(campiDaDati(mk({}), { descrizione: d }), { note: d });
  assert.deepEqual(campiDaDati(mk({ note: 'mia nota' }), { descrizione: d }), {});
  assert.ok(daArricchire([mk({})], 5).length === 1, 'senza descrizione va cercata');
  assert.ok(daArricchire([mk({ note: 'già scritta' })], 5).length === 0, 'con le note scritte non si cerca');
});
