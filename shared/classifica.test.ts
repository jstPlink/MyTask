import type { Item } from './types.ts';
import { confrontabili, daNumerare, progettoFinito } from './views.ts';
import { pianificaNotifiche } from './pianifica.ts';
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

test('«Meglio o peggio»: si confronta solo con le opere già sistemate', () => {
  const g = (id: string, p: Partial<Item>): Item => ({ id, tipo: 'gioco', titolo: id, stato: 'fatto', creato: 1, aggiornato: 1, ...p });
  const items = [g('a', { ordine: 0 }), g('b', { ordine: 1 }), g('nuovo', {}), g('dubbio', { daSmistare: true, ordine: 2 })];
  assert.deepEqual(confrontabili(items, 'gioco').map((i) => i.id), ['a', 'b']);
  assert.deepEqual(daNumerare(items, ['dubbio', 'b', 'a', 'nuovo']), ['b', 'a']);
  assert.deepEqual(daNumerare(items, ['b', 'nuovo', 'a']), ['b', 'nuovo', 'a']);
  assert.deepEqual(confrontabili([g('x', {}), g('y', { daSmistare: true })], 'gioco').map((i) => i.id), ['x']);
});

test('progetto finito: tutti i passi chiusi, e passi di un progetto chiuso', () => {
  const p: Item = { id: 'p', tipo: 'progetto', titolo: 'p', stato: 'da_fare', creato: 1, aggiornato: 1, inizio: '2026-12-01', insisti: { ogniMinuti: 1440 } };
  const passo = (stato: Item['stato']): Item => ({ id: 's', tipo: 'azione', titolo: 's', stato, padreId: 'p', creato: 1, aggiornato: 1 });
  assert.equal(progettoFinito(p, [p]), false);
  assert.equal(progettoFinito(p, [p, passo('da_fare')]), false);
  assert.equal(progettoFinito(p, [p, passo('fatto')]), true);
  assert.equal(progettoFinito(passo('da_fare'), [{ ...p, stato: 'fatto' }]), true);
  const ora = new Date(2026, 11, 16, 6, 0);
  assert.ok(pianificaNotifiche([p, passo('da_fare')], ora).length > 0);
  assert.equal(pianificaNotifiche([p, passo('fatto')], ora).length, 0);
});
