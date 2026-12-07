import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Item } from './types.ts';
import { animeInSerie, checklistInPassi, eliminaArchiviate, eliminaTipiRimossi, nonAvviabileDaFare, senzaCampiSvago, senzaDataSvago } from './migrazioni.ts';
import { avviabile } from './sessione.ts';

const mk = (p: Partial<Item>): Item => ({ id: 'x', tipo: 'azione', titolo: 'T', stato: 'da_fare', creato: 1, aggiornato: 1, ...p });

test('migrazioni: le note dei tipi che non esistono più vengono eliminate, le altre restano', () => {
  for (const tipo of ['persona', 'routine', 'gamedesign']) assert.equal(eliminaTipiRimossi(mk({ tipo: tipo as Item['tipo'] }))?.eliminato, true, tipo);
  assert.equal(eliminaTipiRimossi(mk({ tipo: 'persona' as Item['tipo'], eliminato: true })), undefined, 'già eliminata');
  assert.equal(eliminaTipiRimossi(mk({ tipo: 'azione' })), undefined);
  assert.equal(eliminaTipiRimossi(mk({ tipo: 'nota' })), undefined);
});

test('migrazioni: le righe della checklist di un progetto diventano passi veri, prima dei passi esistenti', () => {
  const progetto: Item = { id: 'p', tipo: 'progetto', titolo: 'Annales', stato: 'da_fare', creato: 1, aggiornato: 1, checklist: [{ id: 'c1', testo: 'Trascrivere 2026', fatto: false }, { id: 'c2', testo: 'Rileggere', fatto: true }] };
  const esistente: Item = { id: 'e', tipo: 'azione', titolo: 'Già un passo', stato: 'da_fare', creato: 2, aggiornato: 2, padreId: 'p', ordine: 0 };
  let n = 0;
  const r = checklistInPassi(progetto, [progetto, esistente], () => `n${++n}`, '2026-10-24', 1000)!;
  const prog = r.find((x) => x.id === 'p')!;
  assert.equal(prog.checklist, undefined, 'il progetto non ha più la checklist');
  const nuovi = r.filter((x) => x.id.startsWith('n'));
  assert.deepEqual(nuovi.map((x) => [x.titolo, x.tipo, x.padreId, x.ordine, x.stato]), [['Trascrivere 2026', 'azione', 'p', 0, 'da_fare'], ['Rileggere', 'azione', 'p', 1, 'fatto']]);
  assert.equal(nuovi[1].completatoIl, '2026-10-24', 'la riga spuntata è un passo fatto');
  assert.equal(r.find((x) => x.id === 'e')!.ordine, 2, 'il passo già presente va dopo le righe convertite');
  // senza checklist non c'è niente da fare (la conversione non si ripete)
  assert.equal(checklistInPassi({ ...progetto, checklist: undefined }, [progetto], () => 'x', '2026-10-24', 1000), undefined);
  assert.equal(checklistInPassi({ ...esistente, checklist: [{ id: 'c', testo: 'x', fatto: false }] }, [esistente], () => 'x', '2026-10-24', 1000), undefined, 'solo i progetti');
});

test('migrazioni: film e ricette perdono data, scadenza e promemoria; le attività li tengono', () => {
  const base = { stato: 'fatto' as const, creato: 1, aggiornato: 1 };
  const film = senzaDataSvago({ ...base, id: 'f', tipo: 'film', titolo: 'Film', fine: '2026-01-01', inizio: '2025-12-01', promemoriaGiornaliero: { giorniPrima: 7, ora: '07:00' } });
  assert.equal(film?.fine, undefined);
  assert.equal(film?.inizio, undefined);
  assert.equal(film?.promemoriaGiornaliero, undefined);
  assert.equal(senzaDataSvago({ ...base, id: 'r', tipo: 'ricetta', titolo: 'Ricetta' }), undefined, 'niente da togliere');
  assert.equal(senzaDataSvago({ ...base, id: 'a', tipo: 'azione', titolo: 'Attività', fine: '2026-01-01' }), undefined);
});

test('migrazioni: le note dello svago perdono i campi che non hanno più', () => {
  const base = { stato: 'da_fare' as const, creato: 1, aggiornato: 1 };
  const film = senzaCampiSvago({ ...base, id: 'f', tipo: 'film', titolo: 'Film', note: 'trama', interesse: 4, piattaforma: 'Netflix', genere: 'Comico', mood: 'Intenso', energia: 'alta', durataMin: 120 })!;
  assert.equal(film.note, 'trama');
  for (const k of ['interesse', 'piattaforma', 'genere', 'mood', 'energia', 'durataMin'] as const) assert.equal(film[k], undefined, k);
  assert.ok(!('piattaforma' in film));
  assert.equal(senzaCampiSvago({ ...base, id: 'l', tipo: 'libro', titolo: 'Libro' }), undefined, 'niente da togliere');
  assert.equal(senzaCampiSvago({ ...base, id: 'e', tipo: 'esperienza', titolo: 'Concerto', interesse: 5 }), undefined, "le esperienze tengono l'interesse");
});

test("avvio: solo le attività si avviano; le altre note rimaste in corso o in pausa tornano da fare", () => {
  assert.equal(avviabile(mk({ tipo: 'azione' })), true);
  for (const tipo of ['curiosita', 'film', 'serie', 'gioco', 'libro', 'ricetta', 'progetto', 'esperienza'] as const) assert.equal(avviabile(mk({ tipo })), false, tipo);
  const c = nonAvviabileDaFare(mk({ tipo: 'curiosita', stato: 'in_corso', inCorsoTs: 5, lavoratoMs: 60000 }));
  assert.equal(c?.stato, 'da_fare');
  assert.equal(c?.inCorsoTs, undefined);
  assert.equal(c?.lavoratoMs, 60000, 'il tempo lavorato resta');
  assert.equal(nonAvviabileDaFare(mk({ tipo: 'film', stato: 'in_pausa' }))?.stato, 'da_fare');
  assert.equal(nonAvviabileDaFare(mk({ tipo: 'azione', stato: 'in_corso' })), undefined);
  assert.equal(nonAvviabileDaFare(mk({ tipo: 'film', stato: 'fatto' })), undefined);
});

test('migrazioni: gli anime diventano serie', () => {
  const base = { stato: 'fatto' as const, creato: 1, aggiornato: 1, titolo: 'Naruto', id: 'a' };
  assert.equal(animeInSerie({ ...base, tipo: 'anime' as never })?.tipo, 'serie');
  assert.equal(animeInSerie({ ...base, tipo: 'serie' }), undefined);
  assert.equal(animeInSerie({ ...base, tipo: 'film' }), undefined);
});

test('migrazioni: le note archiviate si eliminano', () => {
  const base = { stato: 'parcheggiato' as const, creato: 1, aggiornato: 1, titolo: 'X', id: 'x' };
  assert.equal(eliminaArchiviate({ ...base, tipo: 'azione' })?.eliminato, true);
  assert.equal(eliminaArchiviate({ ...base, tipo: 'azione', stato: 'da_fare' }), undefined);
  assert.equal(eliminaArchiviate({ ...base, tipo: 'film', eliminato: true }), undefined);
});
