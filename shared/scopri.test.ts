import test from 'node:test';
import assert from 'node:assert/strict';
import { faiMia, gruppo, iniziaScopri, notaDiCatalogo, proponibili, propostaDi, rimpiazza, QUOTE, type Proposta } from './scopri.ts';
import type { Item } from './types.ts';

const film = (n: number, anno: number) => Array.from({ length: n }, (_, k): Proposta => ({ id: `f${anno}${k}`, c: 'film', titolo: `Film ${anno} ${k}`, anno, descrizione: '' }));
const giochi = (n: number, piattaforma: string) => Array.from({ length: n }, (_, k): Proposta => ({ id: `${piattaforma}${k}`, c: 'gioco', titolo: `${piattaforma} ${k}`, piattaforma, descrizione: '' }));
const conta = (l: Proposta[]) => l.reduce<Record<string, number>>((m, p) => ({ ...m, [gruppo(p)]: (m[gruppo(p)] ?? 0) + 1 }), {});

test('scopri: 9 film dal 1996 e 1 di prima; i giochi seguono le piattaforme', () => {
  const d = iniziaScopri([...film(20, 2010), ...film(20, 1995)])!;
  assert.deepEqual(conta([d.inTesta, d.sfidante, ...d.coda]), QUOTE.film);
  const g = iniziaScopri([...giochi(8, 'PC'), ...giochi(8, 'PS2'), ...giochi(8, '3DS'), ...giochi(8, 'Switch'), ...giochi(8, 'PS4')])!;
  assert.deepEqual(conta([g.inTesta, g.sfidante, ...g.coda]), { PC: 5, Switch: 2, PS2: 1, '3DS': 1, altro: 1 });
});

test('scopri: chi esce è rimpiazzato nello stesso posto da uno dello stesso gruppo', () => {
  const d = iniziaScopri([...film(12, 2010), ...film(3, 1980)])!;
  const libere = [...film(1, 1970), ...film(1, 2020)];
  const p = rimpiazza(d, 'sfidante', libere);
  assert.ok('duello' in p);
  assert.equal(p.duello.inTesta, d.inTesta);
  assert.equal(gruppo(p.duello.sfidante), gruppo(d.sfidante));
  assert.equal(p.duello.coda.length, d.coda.length);
});

test('scopri: i titoli già in lista non si propongono', () => {
  const catalogo = film(3, 2000);
  const mio = { id: 'x', tipo: 'film', titolo: 'FILM 2000 1', stato: 'fatto', creato: 0, aggiornato: 0 } as Item;
  assert.equal(proponibili(catalogo, [mio], 'film').length, 2);
  assert.equal(proponibili(catalogo, [{ ...mio, eliminato: true }], 'film').length, 3);
});

test('scopri: la nota di catalogo ha sempre lo stesso id e, quando diventa mia, è creata in quel momento', () => {
  const t = { c: 'film' as const, titolo: 'Moon', anno: 2009, descrizione: 'Sulla Luna.', immagine: 'data:image/jpeg;base64,AA' };
  const n = notaDiCatalogo(t, 100);
  assert.equal(n.id, notaDiCatalogo({ ...t, descrizione: 'altro' }, 200).id);
  assert.ok(n.id.length <= 64);
  assert.equal(n.catalogo, true);
  assert.deepEqual(n.immagini, [t.immagine]);
  assert.equal(propostaDi(n).descrizione, 'Sulla Luna.');
  const vista = faiMia(n, true, 500);
  assert.deepEqual([vista.catalogo, vista.creato, vista.stato, vista.completatoInPassato, vista.daSmistare], [undefined, 500, 'fatto', true, true]);
  assert.equal(faiMia(n, false, 500).stato, 'da_fare');
});
