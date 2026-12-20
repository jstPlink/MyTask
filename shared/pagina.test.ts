import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impostaPagina, normalizzaPagina, riordinaGruppi, PAGINA_PREDEFINITA } from './pagina.ts';
import { vistaOggi } from './views.ts';
import { puntiEta, score, withInheritance } from './priority.ts';
import { avanzamentoProgetti } from './migrazioni.ts';
import type { Item } from './types.ts';

const OGGI = '2026-12-14';
const giorniFa = (n: number) => Date.parse(`${OGGI}T12:00:00`) - n * 86400000;
const mk = (p: Partial<Item>): Item => ({ id: Math.random().toString(36).slice(2), tipo: 'azione', titolo: 't', stato: 'da_fare', creato: giorniFa(0), aggiornato: 0, ...p });

test('pagina: valori mancanti o strani tornano validi', () => {
  const p = normalizzaPagina([{ id: 'svago', n: 99 }, { id: 'boh', n: 1 }, { id: 'svago', n: 2 }]);
  assert.deepEqual(p[0], { id: 'svago', n: 10 });
  assert.equal(p.length, PAGINA_PREDEFINITA.length);
  assert.deepEqual(riordinaGruppi(p, ['routine', 'svago']).map((g) => g.id).slice(0, 2), ['routine', 'svago']);
});

test('pagina: il numero di attività scelto vale per Priorità, 0 le nasconde', () => {
  const tutte = [1, 2, 3, 4, 5].map((n) => mk({ id: `a${n}` }));
  impostaPagina([{ id: 'attivita', n: 5 }]);
  assert.equal(vistaOggi(tutte, OGGI).fare.length, 5);
  impostaPagina([{ id: 'attivita', n: 0 }]);
  assert.equal(vistaOggi([mk({ fine: OGGI })], OGGI).fare.length, 0);
  impostaPagina(undefined);
});

test('età: da sola non fa diventare rossa una nota, e una cosa breve invecchia prima', () => {
  const vecchia = mk({ creato: giorniFa(90), importanza: 2, sforzoMin: 600 });
  assert.ok(score(vecchia, OGGI) < 35);
  assert.equal(puntiEta(mk({ creato: giorniFa(21), sforzoMin: 30 }), OGGI), 100);
  assert.ok(puntiEta(mk({ creato: giorniFa(21), sforzoMin: 600 }), OGGI) < 20);
});

test('età: in un progetto conta da quanto è fermo', () => {
  const progetto = mk({ id: 'p', tipo: 'progetto', creato: giorniFa(90) });
  const fatto = mk({ padreId: 'p', stato: 'fatto', completatoTs: giorniFa(1) });
  const passo = mk({ padreId: 'p', creato: giorniFa(90) });
  const avanzato = avanzamentoProgetti(progetto, [progetto, fatto, passo])!;
  assert.equal(avanzato.avanzatoTs, giorniFa(1));
  assert.equal(avanzamentoProgetti(avanzato, [avanzato, fatto, passo]), undefined);
  assert.equal(puntiEta(withInheritance(passo, progetto), OGGI), 100);
  assert.ok(puntiEta(withInheritance(passo, avanzato), OGGI) < 5);
});

test('già avviate: anche un passo che non è il prossimo del suo progetto', () => {
  const voci = [
    mk({ id: 'p', tipo: 'progetto' }),
    mk({ id: 's1', padreId: 'p', ordine: 0, importanza: 1 }),
    mk({ id: 's2', padreId: 'p', ordine: 1, stato: 'in_pausa' }),
    ...[1, 2, 3].map((n) => mk({ id: `a${n}`, importanza: 5 })),
  ];
  assert.deepEqual(vistaOggi(voci, OGGI).avviate.map((e) => e.item.id), ['s2']);
});
