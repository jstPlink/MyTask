import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Item } from './types.ts';
import { diffDays, addDays, addMonths, startOfWeek, formatShort } from './dates.ts';
import { chiavePriorita, daysOverdue, livelloPriorita, impostaPesi, normalizzaPesi, PESI_PREDEFINITI, score } from './priority.ts';
import { completa, nextOccurrence } from './recurrence.ts';
import { curiositaDaSmaltire, esperienzeProposte, classificaPriorita, posizionePriorita, stimaProgetto, vistaOggi, avanzamento, listaProgetti, listaAzioni, cambiaCompletamento, completatiCollezione, posizioneCompletato, raggruppaPerProgetto, cercaSimili } from './views.ts';

const NOW = Date.UTC(2026, 9, 15, 10, 0, 0);
const OGGI = '2026-10-15';
let n = 0;
const mk = (p: Partial<Item>): Item => ({ id: `i${++n}`, tipo: 'azione', titolo: `Voce ${n}`, stato: 'da_fare', creato: NOW, aggiornato: NOW, ...p });

test('date: differenze, mesi e settimane', () => {
  assert.equal(diffDays('2026-10-15', '2026-10-01'), 14);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(startOfWeek('2026-10-15'), '2026-10-12'); // giovedì → lunedì
  assert.equal(formatShort('2026-10-21'), '21 ott');
});

test('punteggio: somma pesata di scadenza, importanza, tempo stimato ed età (45 / 35 / 10 / 10)', () => {
  assert.equal(score(mk({ importanza: 3, fine: OGGI, sforzoMin: 15 }), OGGI), 80); // la somma pesata fa 73, ma la scadenza al massimo spinge a 80
  assert.equal(score(mk({ importanza: 1 }), OGGI), 3); // senza data, importanza minima, tempo non indicato (30 → 3)
  assert.equal(score(mk({ importanza: 4, sforzoMin: 120 }), OGGI), 40); // somma 26, importanza 4 → spinta 40
  assert.equal(score(mk({ importanza: 3, fine: OGGI }), OGGI), 80); // somma 66, spinta della scadenza 80
});

test('punteggio: i pesi si portano a somma 1 e cambiano il risultato', () => {
  assert.deepEqual(normalizzaPesi({ scadenza: 2, importanza: 1, tempo: 1, eta: 0 }), { scadenza: 0.5, importanza: 0.25, tempo: 0.25, eta: 0 });
  assert.deepEqual(normalizzaPesi({ scadenza: 0, importanza: 0, tempo: 0, eta: 0 }), PESI_PREDEFINITI, 'tutti a zero: tornano quelli di base');
  const x = mk({ importanza: 5, fine: addDays(OGGI, 10), sforzoMin: 120 });
  impostaPesi({ scadenza: 1, importanza: 0, tempo: 0, eta: 0 });
  assert.equal(score(x, OGGI), 25); // solo la scadenza: a 10 giorni la curva esponenziale vale 25
  impostaPesi({ scadenza: 0, importanza: 1, tempo: 0, eta: 0 });
  assert.equal(score(x, OGGI), 100); // solo l'importanza
  impostaPesi(undefined);
});

test('priorità: importanza alta senza data batte importanza bassa', () => {
  assert.ok(chiavePriorita(mk({ importanza: 5 }), OGGI, NOW) > chiavePriorita(mk({ importanza: 1 }), OGGI, NOW));
});

test('livello del pallino: dal punteggio, da 60 rosso, da 35 ambra', () => {
  assert.equal(livelloPriorita(mk({ importanza: 3, fine: OGGI }), OGGI), 3); // 80
  assert.equal(livelloPriorita(mk({ importanza: 5 }), OGGI), 3); // importanza massima: 80
  assert.equal(livelloPriorita(mk({ importanza: 4 }), OGGI), 2); // 40
  assert.equal(livelloPriorita(mk({ importanza: 3, fine: addDays(OGGI, 5) }), OGGI), 2); // 43
  assert.equal(livelloPriorita(mk({ importanza: 3 }), OGGI), 1); // 21
  assert.equal(livelloPriorita(mk({ importanza: 1 }), OGGI), 1); // 3
});

test('scaduta: solo se la data è passata e la voce è aperta', () => {
  assert.equal(daysOverdue(mk({ fine: '2026-10-01' }), OGGI), 14);
  assert.equal(daysOverdue(mk({ fine: '2026-10-01', stato: 'fatto' }), OGGI), 0);
  assert.equal(daysOverdue(mk({}), OGGI), 0);
});

test('ricorrenza: completare sposta la scadenza, non chiude la voce', () => {
  const i = mk({ fine: '2026-10-10', ricorrenza: { ogni: 1, unita: 'anni' } });
  const c = completa(i, OGGI, NOW);
  assert.equal(c.stato, 'da_fare');
  assert.equal(c.fine, '2027-10-10');
  assert.deepEqual(c.log, [OGGI]);
  assert.equal(nextOccurrence('2026-10-01', { ogni: 1, unita: 'settimane' }, OGGI), '2026-10-22');
  const semplice = completa(mk({}), OGGI, NOW);
  assert.equal(semplice.stato, 'fatto');
  assert.equal(semplice.completatoIl, OGGI);
});

test('Oggi: un progetto compare con il solo prossimo passo', () => {
  const p = mk({ tipo: 'progetto', titolo: 'Progetto', importanza: 4 });
  const a = mk({ padreId: p.id, titolo: 'Passo 1' });
  const b = mk({ padreId: p.id, titolo: 'Passo 2' });
  const v = vistaOggi([p, a, b], OGGI, NOW);
  const titoli = v.fare.map((e) => e.item.titolo);
  assert.deepEqual(titoli, ['Passo 1']);
  assert.equal(v.fare[0].padre?.titolo, 'Progetto');
  assert.deepEqual(avanzamento(p, [p, a, b]), { fatti: 0, totale: 2 });
  assert.equal(listaProgetti([p, a, b], OGGI, NOW)[0].prossimo?.titolo, 'Passo 1');
});

test('Attività: i task di un progetto stanno insieme sotto di esso, gli altri restano singoli', () => {
  const p = mk({ tipo: 'progetto', titolo: 'Bagno' });
  const a = mk({ titolo: 'A', padreId: p.id, importanza: 5, fine: '2026-10-16' });
  const libera = mk({ titolo: 'Libera', importanza: 3 });
  const b = mk({ titolo: 'B', padreId: p.id, importanza: 1 });
  const tutte = [p, a, libera, b];
  const g = raggruppaPerProgetto(listaAzioni(tutte, OGGI, NOW), tutte);
  assert.equal(g.length, 2);
  assert.equal(g[0].progetto?.titolo, 'Bagno');
  assert.deepEqual(g[0].voci.map((e) => e.item.titolo), ['A', 'B']);
  assert.deepEqual({ fatti: g[0].fatti, totale: g[0].totale }, { fatti: 0, totale: 2 });
  assert.equal(g[1].progetto, undefined);
  assert.equal(g[1].voci[0].item.titolo, 'Libera');
});

test('Stima del progetto: somma dei passi ancora da fare, senza quelli chiusi o archiviati', () => {
  const p = mk({ tipo: 'progetto', titolo: 'Trasloco' });
  const a = mk({ padreId: p.id, sforzoMin: 90 });
  const b = mk({ padreId: p.id, sforzoMin: 30, stato: 'in_corso' });
  const fatto = mk({ padreId: p.id, sforzoMin: 60, stato: 'fatto' });
  const senza = mk({ padreId: p.id });
  assert.equal(stimaProgetto(p, [p, a, b, fatto, senza]), 120);
  assert.equal(stimaProgetto(p, [p, senza]), 0);
});

test('Classifica unica: la stessa posizione in Oggi, in Attività, nel progetto e nella scheda', () => {
  const p = mk({ tipo: 'progetto', titolo: 'Bagno', importanza: 2 });
  const a = mk({ titolo: 'Passo A', padreId: p.id });
  const b = mk({ titolo: 'Passo B', padreId: p.id });
  const x = mk({ titolo: 'Libera alta', importanza: 5 });
  const y = mk({ titolo: 'Libera bassa', importanza: 1 });
  const tutte = [p, a, b, x, y];
  const classifica = classificaPriorita(tutte, OGGI, NOW);
  // la classifica segue la lista delle attività, passi dei progetti compresi
  assert.deepEqual(listaAzioni(tutte, OGGI, NOW).map((e) => classifica.get(e.item.id)), [1, 2, 3, 4]);
  // il progetto ha la posizione del suo passo più avanti
  assert.equal(classifica.get(p.id), classifica.get(a.id));
  // Oggi mostra le stesse posizioni (non un conteggio proprio)
  for (const e of vistaOggi(tutte, OGGI, NOW).fare) assert.equal(classifica.get(e.item.id), classificaPriorita(tutte, OGGI, NOW).get(e.item.id));
  // la scheda della nota dice lo stesso numero
  assert.equal(posizionePriorita(tutte, a, OGGI, NOW).pos, classifica.get(a.id));
  assert.equal(posizionePriorita(tutte, p, OGGI, NOW).pos, classifica.get(p.id));
  assert.equal(posizionePriorita(tutte, x, OGGI, NOW).tot, 4);
});

test('Priorità: le 3 note con la posizione migliore in assoluto, anche con scadenza futura, e i numeri partono da 1', () => {
  const futura = mk({ titolo: 'Futura', importanza: 5, fine: addDays(OGGI, 10) });
  const libere = [1, 2, 3, 4, 5, 6].map((k) => mk({ titolo: `Libera ${k}`, importanza: 2 }));
  const tutte = [...libere, futura];
  const classifica = classificaPriorita(tutte, OGGI, NOW);
  const fare = vistaOggi(tutte, OGGI, NOW).fare;
  assert.equal(fare.length, 3);
  assert.equal(fare[0].item.titolo, 'Futura', 'la nota con scadenza futura è la prima');
  assert.deepEqual(fare.map((e) => classifica.get(e.item.id)), [1, 2, 3]);
});

test('Oggi: prossimi 7 giorni e voci parcheggiate', () => {
  const tra3 = mk({ fine: addDays(OGGI, 3) });
  const tra20 = mk({ fine: addDays(OGGI, 20) });
  const park = mk({ stato: 'parcheggiato' });
  const v = vistaOggi([tra3, tra20, park], OGGI, NOW);
  assert.deepEqual(v.prossimi.map((e) => e.item.id), [tra3.id]);
  assert.ok(!v.fare.some((e) => e.item.id === park.id));
});

test('Priorità: il gruppo «Curiosità» propone tre curiosità, separate dalle attività', () => {
  const tutte = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((titolo) => mk({ tipo: 'curiosita', titolo }));
  const v = vistaOggi(tutte, OGGI, NOW);
  assert.equal(v.curiosita.length, 3);
  // le curiosità non entrano nelle attività né nella loro classifica
  assert.ok(!v.fare.some((e) => e.item.tipo === 'curiosita'));
  assert.deepEqual(vistaOggi([], OGGI, NOW).curiosita, []);
});

test('titoli: maiuscole, accenti e apostrofi non contano', async () => {
  const { chiaveTitolo } = await import('./testo.ts');
  assert.equal(chiaveTitolo("L’Èrba  del Vicino!"), "l'erba del vicino");
  assert.equal(chiaveTitolo('Sensi  e sensibilità'), chiaveTitolo('sensi e sensibilita'));
  assert.notEqual(chiaveTitolo('Serie s1'), chiaveTitolo('Serie s2'));
});

test('notifiche native: promemoria e insistenza', async () => {
  const { pianificaNotifiche } = await import('./pianifica.ts');
  const ora = new Date(2026, 9, 15, 10, 0, 0); // giovedì 15 ottobre 2026, 10:00
  const scad = mk({ titolo: 'Scadenza', fine: '2026-10-20', promemoria: [{ giorniPrima: 1, ora: '09:00' }, { giorniPrima: 7, ora: '09:00' }] });
  const n = pianificaNotifiche([scad], ora);
  assert.equal(n.length, 1); // quello a 7 giorni (8 ottobre) è già passato
  assert.equal(new Date(n[0].quando).getDate(), 19);
  assert.equal(new Date(n[0].quando).getHours(), 9);
  assert.equal(n[0].corpo, 'Scade domani');
  assert.equal(n[0].id, pianificaNotifiche([scad], ora)[0].id); // stabile

  // «Ripeti finché non spunto»: una notifica al giorno (alle 9:00) dalla data in poi, senza promemoria quotidiano anche il giorno stesso
  const insiste = mk({ titolo: 'Urgente', fine: '2026-10-15', insisti: { ogniMinuti: 1440 } });
  const ins = pianificaNotifiche([insiste], ora);
  assert.equal(ins.length, 14); // dal 16 ottobre, 14 giorni
  assert.equal(new Date(ins[0].quando).getDate(), 16);
  assert.equal(ins[0].corpo, 'Scaduta ieri, ancora da fare. Se è troppo grande, dividila in passi più piccoli: trasformala in progetto.');
  assert.equal(new Set(ins.map((x) => x.id)).size, 14);
  assert.equal(pianificaNotifiche([{ ...insiste, stato: 'fatto' }], ora).length, 0);

});

test('ricerca: tutte le parole, anche nelle note, senza accenti né maiuscole', async () => {
  const { cercaVoci } = await import('./views.ts');
  const a = mk({ titolo: 'Rinnovare la carta d’identità', note: 'portare le foto' });
  const b = mk({ titolo: 'Comprare le foto stampate', stato: 'fatto' });
  const c = mk({ titolo: 'Altro', eliminato: true });
  assert.deepEqual(cercaVoci([a, b, c], 'IDENTITA').map((x) => x.id), [a.id]);
  assert.deepEqual(cercaVoci([a, b, c], 'foto').map((x) => x.id), [a.id, b.id]); // aperte prima delle chiuse
  assert.deepEqual(cercaVoci([a, b, c], 'foto stampate').map((x) => x.id), [b.id]);
  assert.deepEqual(cercaVoci([a, b, c], '   '), []);
  assert.deepEqual(cercaVoci([a, b, c], 'altro'), []); // le voci eliminate non compaiono
});

test('cattura: trova le note con le stesse parole anche in forme diverse', () => {
  const a = mk({ titolo: 'Pagare il bollo auto' });
  const b = mk({ titolo: 'Pagamento bollo della moto' });
  const c = mk({ titolo: 'Chiamare il dentista' });
  const trovate = cercaSimili([a, b, c], 'pagare bollo').map((i) => i.id);
  assert.ok(trovate.includes(a.id) && trovate.includes(b.id));
  assert.ok(!trovate.includes(c.id));
  assert.deepEqual(cercaSimili([a, b, c], ''), []);
  // le parole contano solo nel titolo, non nelle note o nel genere
  const d = mk({ tipo: 'film', titolo: 'Berlin Calling', note: 'Un film tedesco', genere: 'film musicale' });
  assert.ok(!cercaSimili([d], 'scaricare film').includes(d));
  // articoli e preposizioni non contano e le radici valgono solo a inizio parola
  const lago = mk({ titolo: 'Lago del Predil' });
  const fabbrica = mk({ tipo: 'film', titolo: 'La fabbrica di cioccolato' });
  const cioccolatini = mk({ titolo: "Comprare dell'ottimo cioccolatino" });
  assert.deepEqual(cercaSimili([lago, fabbrica, cioccolatini], 'la fabbrica di cioccolato').map((i) => i.id), [fabbrica.id, cioccolatini.id]);
  assert.deepEqual(cercaSimili([cioccolatini], 'ottimo').map((i) => i.id), [cioccolatini.id], "la parola dopo l'apostrofo si trova");
});

test('ordine: segue il punteggio della formula e cambia con i pesi', () => {
  impostaPesi(undefined);
  const scadeOggi = mk({ importanza: 3, fine: OGGI }); // 80
  const importante = mk({ importanza: 5 }); // 80, a parità vince la scadenza più vicina
  const k = (i: Item) => chiavePriorita(i, OGGI, NOW);
  assert.ok(k(scadeOggi) > k(importante));
  impostaPesi({ scadenza: 0, importanza: 1, tempo: 0, eta: 0 });
  assert.ok(k(importante) > k(scadeOggi));
  impostaPesi(undefined);
});

test("curiosità: la scelta cambia col seme e non dipende dall'ordine dei dati", () => {
  const tutte = Array.from({ length: 30 }, (_, k) => mk({ tipo: 'curiosita', titolo: `C ${k}` }));
  const scelta = (seme: number) => curiositaDaSmaltire(tutte, seme).map((c) => c.id);
  assert.deepEqual(scelta(7), scelta(7));
  assert.deepEqual(curiositaDaSmaltire([...tutte].reverse(), 7).map((c) => c.id), scelta(7));
  assert.notDeepEqual(scelta(8), scelta(7));
});

test('curiosità: quelle iniziate restano sempre, le archiviate mai', () => {
  const tutte = Array.from({ length: 20 }, (_, k) => mk({ tipo: 'curiosita', titolo: `C ${k}` }));
  const avviata = mk({ tipo: 'curiosita', titolo: 'Avviata', stato: 'in_pausa' });
  const archiviata = mk({ tipo: 'curiosita', titolo: 'Archiviata', stato: 'parcheggiato' });
  for (let turno = 0; turno < 8; turno++) {
    const scelta = curiositaDaSmaltire([...tutte, avviata, archiviata], turno);
    assert.equal(scelta[0].id, avviata.id);
    assert.ok(!scelta.some((c) => c.id === archiviata.id));
  }
});

test('Priorità: sempre al massimo tre attività, con o senza scadute', () => {
  const scadute = Array.from({ length: 8 }, (_, k) => mk({ titolo: `Scaduta ${k}`, fine: '2000-01-01', sforzoMin: 20 }));
  const inPausa = mk({ titolo: 'In pausa', stato: 'in_pausa', importanza: 1 });
  assert.equal(vistaOggi([...scadute, inPausa], OGGI, NOW).fare.length, 3);
  const senza = Array.from({ length: 8 }, (_, k) => mk({ titolo: `Libera ${k}`, sforzoMin: 20 }));
  assert.equal(vistaOggi(senza, OGGI, NOW).fare.length, 3);
});

test("Priorità: un'attività in scadenza entro 7 giorni c'è sempre tra le tre; oltre 7 giorni no", () => {
  const importanti = Array.from({ length: 6 }, (_, k) => mk({ titolo: `Importante ${k}`, importanza: 5, sforzoMin: 10 }));
  const tra7 = mk({ titolo: 'Tra 7 giorni', importanza: 1, fine: addDays(OGGI, 7) });
  const v = vistaOggi([...importanti, tra7], OGGI, NOW);
  assert.equal(v.fare.length, 3);
  assert.ok(v.fare.some((e) => e.item.id === tra7.id), 'la nota in scadenza è tra le tre');
  const tra8 = mk({ titolo: 'Tra 8 giorni', importanza: 1, fine: addDays(OGGI, 8) });
  assert.ok(!vistaOggi([...importanti, tra8], OGGI, NOW).fare.some((e) => e.item.id === tra8.id));
});

test("Attività: le note con la data fissa futura sono in fondo all'elenco, senza posizione", () => {
  const normale = mk({ titolo: 'Normale', importanza: 3 });
  const dal = mk({ titolo: 'Dal giorno', importanza: 5, fine: addDays(OGGI, 20), tipoData: 'fissa' });
  const lista = listaAzioni([dal, normale], OGGI, NOW);
  assert.deepEqual(lista.map((e) => e.item.titolo), ['Normale', 'Dal giorno']);
  assert.equal(classificaPriorita([dal, normale], OGGI, NOW).get(dal.id), undefined);
});

test('Priorità: un progetto è solo un contenitore, senza passi non compare; con passi compare il suo prossimo passo', () => {
  const vuoto = mk({ tipo: 'progetto', titolo: 'Progetto senza passi', importanza: 5 });
  const conPassi = mk({ tipo: 'progetto', titolo: 'Progetto con passi' });
  const passo = mk({ titolo: 'Primo passo', padreId: conPassi.id, ordine: 0 });
  const nota = mk({ titolo: 'Nota libera' });
  const fare = vistaOggi([vuoto, conPassi, passo, nota], OGGI, NOW).fare.map((e) => e.item.titolo);
  assert.ok(!fare.includes('Progetto senza passi'), 'il progetto vuoto non è una nota da fare');
  assert.ok(!fare.includes('Progetto con passi'), 'nemmeno il progetto con passi: compare il suo passo');
  assert.deepEqual([...fare].sort(), ['Nota libera', 'Primo passo']);
});

test('date fisse: la priorità non sale con la distanza, il giorno stesso è al massimo', async () => {
  const { urgency } = await import('./priority.ts');
  const f = (data: string) => mk({ inizio: data, tipoData: 'fissa' });
  assert.equal(urgency(f('2026-12-15'), OGGI), 0);
  assert.equal(urgency(f('2026-10-20'), OGGI), 20);
  assert.equal(urgency(f('2026-10-17'), OGGI), 40);
  assert.equal(urgency(f('2026-10-16'), OGGI), 60);
  assert.equal(urgency(f(OGGI), OGGI), 100);
  assert.equal(urgency(f('2026-10-10'), OGGI), 100);
  assert.equal(urgency(mk({ inizio: '2026-10-20' }), OGGI), 50); // a scadenza: curva esponenziale (5 giorni → 50)
});

test('notifiche: una al giorno, a scadenza da N giorni prima e con la data fissa dal giorno stesso, finché non è spuntata', async () => {
  const { pianificaNotifiche } = await import('./pianifica.ts');
  const ora = new Date(2026, 9, 15, 10, 0, 0); // giovedì 15 ottobre 2026, 10:00
  const scad = mk({ titolo: 'Relazione', inizio: '2026-10-17', promemoriaGiornaliero: { giorniPrima: 3, ora: '09:00' } });
  assert.deepEqual(pianificaNotifiche([scad], ora, 5).map((x) => x.corpo), ['Scade domani', 'Scade oggi']); // senza «Ripeti» si ferma alla data
  const n1 = pianificaNotifiche([{ ...scad, insisti: { ogniMinuti: 1440 } }], ora, 5);
  assert.deepEqual(n1.slice(0, 4).map((x) => x.corpo), ['Scade domani', 'Scade oggi', 'Scaduta ieri, ancora da fare. Se è troppo grande, dividila in passi più piccoli: trasformala in progetto.', 'Scaduta da 2 giorni, ancora da fare. Se è troppo grande, dividila in passi più piccoli: trasformala in progetto.']);
  assert.equal(new Date(n1[0].quando).getDate(), 16); // quella di oggi alle 9 è già passata
  assert.equal(new Set(n1.map((x) => x.id)).size, n1.length);
  const fissa = mk({ titolo: 'Dentista', inizio: '2026-10-17', oraInizio: '16:30', tipoData: 'fissa', promemoriaGiornaliero: { giorniPrima: 0, ora: '09:00' }, insisti: { ogniMinuti: 1440 } });
  const n2 = pianificaNotifiche([fissa], ora, 5);
  assert.deepEqual(n2.map((x) => x.corpo).slice(0, 3), ['Da fare oggi · 16:30', 'Era per ieri, ancora da fare', 'Era per sabato (2 giorni fa)']);
  assert.equal(new Date(n2[0].quando).getDate(), 17); // nessuna notifica prima del giorno
  assert.equal(pianificaNotifiche([{ ...fissa, stato: 'fatto' }], ora, 5).length, 0);
});

test('date nelle liste: scadenza con bandierina, data fissa con lucchetto, in ritardo dal giorno stesso', async () => {
  const { etichettaData } = await import('./dataNota.ts');
  const fm = (iso: string) => formatShort(iso);
  assert.deepEqual(etichettaData(mk({ inizio: '2026-11-06' }), OGGI, fm), { tipo: 'scadenza', ritardo: false, testo: 'entro 6 nov' });
  assert.deepEqual(etichettaData(mk({ inizio: '2026-11-05', tipoData: 'fissa' }), OGGI, fm), { tipo: 'fissa', ritardo: false, testo: '5 nov' });
  assert.equal(etichettaData(mk({ inizio: '2026-10-13' }), OGGI, fm)?.testo, 'scaduta da 2 gg');
  assert.equal(etichettaData(mk({ inizio: '2026-10-14', tipoData: 'fissa' }), OGGI, fm)?.testo, 'era per ieri');
  assert.equal(etichettaData(mk({}), OGGI, fm), undefined);
});

test('in arrivo: una data fissa futura sta fuori dalla classifica e compare solo nella sezione «In arrivo» (entro 7 giorni)', () => {
  const normale = mk({ titolo: 'Normale', importanza: 1 });
  const vicina = mk({ titolo: 'Dentista', inizio: '2026-10-20', tipoData: 'fissa', importanza: 5 }); // tra 5 giorni
  const lontana = mk({ titolo: 'Visita', inizio: '2026-10-30', tipoData: 'fissa', importanza: 5 }); // tra 15 giorni
  const items = [normale, vicina, lontana];
  const cl = classificaPriorita(items, OGGI, NOW);
  assert.equal(cl.get(normale.id), 1);
  assert.equal(cl.has(vicina.id), false);
  assert.equal(cl.has(lontana.id), false);
  const v = vistaOggi(items, OGGI, NOW);
  assert.deepEqual(v.fare.map((e) => e.item.titolo), ['Normale']);
  assert.deepEqual(v.inArrivo.map((e) => e.item.titolo), ['Dentista']); // la lontana non compare ancora
  // dal giorno stesso è una nota normale; una a scadenza (anche futura) resta in classifica
  const stesso = vistaOggi(items, '2026-10-20', NOW);
  assert.ok(stesso.fare.some((e) => e.item.titolo === 'Dentista'));
  assert.equal(stesso.inArrivo.length, 0);
  assert.ok(classificaPriorita([mk({ titolo: 'Scade', inizio: '2026-10-20' })], OGGI, NOW).size === 1);
});

test('curve esponenziali: la scadenza sale piano e poi di colpo, l’età pesa di più con le note vecchie', async () => {
  const { urgency, puntiEta, curvaEsponenziale, impostaCurve, CURVE_PREDEFINITE } = await import('./priority.ts');
  impostaCurve(undefined);
  const s = (g: number) => urgency(mk({ fine: addDays(OGGI, g) }), OGGI);
  assert.equal(s(0), 100);
  assert.equal(s(31), 0, 'oltre 30 giorni non fa fretta');
  assert.ok(s(1) > s(3) && s(3) > s(7) && s(7) > s(15) && s(15) > s(29));
  assert.ok(s(1) - s(3) < s(15) - s(29) + 40 && s(15) < 15, 'a metà strada vale poco: la curva è esponenziale, non una retta');
  impostaCurve({ scadenza: 0, eta: 0 });
  assert.equal(s(15), 50, 'curvatura 0: retta');
  impostaCurve(undefined);
  const nata = (giorni: number) => mk({ creato: NOW - giorni * 86400000 });
  assert.equal(puntiEta(nata(0), OGGI), 0);
  assert.equal(puntiEta(nata(60), OGGI), 100);
  assert.ok(puntiEta(nata(30), OGGI) < 30 && puntiEta(nata(45), OGGI) > puntiEta(nata(30), OGGI), 'esponenziale: a 30 giorni vale poco');
  assert.equal(Math.round(curvaEsponenziale(0.5, CURVE_PREDEFINITE.scadenza) * 100), 12);
  // una nota vecchia sale in classifica a parità del resto
  assert.ok(score(nata(60), OGGI) > score(nata(0), OGGI));
});

test('priorità: un solo parametro molto alto basta per il rosso, anche con i pesi divisi', async () => {
  const { spintaComponente } = await import('./priority.ts');
  impostaPesi({ scadenza: 35, importanza: 35, tempo: 10, eta: 10 });
  const rossa = (i: Item) => livelloPriorita(i, OGGI) === 3;
  assert.ok(rossa(mk({ importanza: 5 })), 'importanza massima');
  assert.ok(rossa(mk({ importanza: 1, fine: OGGI })), 'scade oggi');
  assert.ok(rossa(mk({ importanza: 1, creato: NOW - 70 * 86400000 })), 'nota vecchia di oltre 60 giorni');
  assert.ok(rossa(mk({ importanza: 1, sforzoMin: 10 })), 'lavoro brevissimo');
  assert.ok(!rossa(mk({ importanza: 3 })), 'tutto nella media: non è rossa');
  assert.ok(!rossa(mk({ importanza: 3, sforzoMin: 30 })), 'mezz’ora non basta');
  assert.equal(spintaComponente(50), 0);
  assert.equal(spintaComponente(100), 80);
  impostaPesi({ scadenza: 0, importanza: 1, tempo: 0, eta: 0 });
  assert.ok(!rossa(mk({ importanza: 1, fine: OGGI })), 'un parametro con peso 0 è spento e non spinge');
  impostaPesi(undefined);
});

test('notifiche: dopo la scadenza un attività propone di dividerla, prima no', async () => {
  const { testoPromemoria, CONSIGLIO_DIVIDI } = await import('./dataNota.ts');
  const n = mk({ titolo: 'Grande', fine: '2026-10-10' });
  assert.ok(testoPromemoria(n, '2026-10-12').startsWith('Scaduta da 2 giorni'));
  assert.ok(testoPromemoria(n, '2026-10-12').endsWith(CONSIGLIO_DIVIDI));
  assert.ok(!testoPromemoria(n, '2026-10-10').includes(CONSIGLIO_DIVIDI), 'il giorno stesso non ancora');
  assert.ok(!testoPromemoria({ ...n, tipo: 'esperienza' }, '2026-10-12').includes(CONSIGLIO_DIVIDI), 'solo le attività');
  assert.ok(!testoPromemoria({ ...n, tipoData: 'fissa' }, '2026-10-12').includes(CONSIGLIO_DIVIDI), 'non con una data fissa (un appuntamento)');
});

test("Svago: il gruppo «Già visti» ha solo le voci completate del tipo, nell'ordine scelto e poi le più recenti", () => {
  const base = { creato: 1, aggiornato: 1 };
  const vecchio: Item = { ...base, id: 'f1', tipo: 'film', titolo: 'Vecchio', stato: 'fatto', completatoTs: 100 };
  const recente: Item = { ...base, id: 'f2', tipo: 'film', titolo: 'Recente', stato: 'saltato', completatoTs: 200 };
  const daVedere: Item = { ...base, id: 'f3', tipo: 'film', titolo: 'Da vedere', stato: 'da_fare' };
  const serie: Item = { ...base, id: 's1', tipo: 'serie', titolo: 'Serie vista', stato: 'fatto', completatoTs: 300 };
  const tolto: Item = { ...base, id: 'f4', tipo: 'film', titolo: 'Eliminato', stato: 'fatto', eliminato: true };
  assert.deepEqual(completatiCollezione([vecchio, recente, daVedere, serie, tolto], ['film']).map((i) => i.id), ['f2', 'f1']);
  // l'ordine scelto dall'utente vince sulla data; le opere mai spostate vengono dopo
  const spostato = { ...vecchio, ordine: 0 };
  assert.deepEqual(completatiCollezione([spostato, recente], ['film']).map((i) => i.id), ['f1', 'f2']);
  assert.deepEqual(posizioneCompletato([spostato, recente, daVedere], recente), { pos: 2, tot: 2 });
  assert.equal(posizioneCompletato([spostato, recente, daVedere], daVedere), undefined);
});

test("Completamento: si può spostare a un altro giorno o «in passato», e riaprendo o completando di nuovo si azzera", () => {
  const f: Item = { id: 'c1', tipo: 'film', titolo: 'Visto anni fa', stato: 'fatto', creato: 1, aggiornato: 1, completatoIl: '2026-12-03', completatoTs: 5 };
  const passato = cambiaCompletamento(f, 'passato');
  assert.equal(passato.completatoInPassato, true);
  assert.equal(passato.completatoIl, undefined);
  assert.equal(passato.completatoTs, undefined);
  const giorno = cambiaCompletamento(passato, '2019-05-10');
  assert.equal(giorno.completatoIl, '2019-05-10');
  assert.equal(giorno.completatoInPassato, undefined);
  const altro: Item = { ...f, id: 'c2', titolo: 'Visto ieri', completatoTs: 10 };
  assert.deepEqual(completatiCollezione([passato, altro], ['film']).map((i) => i.id), ['c2', 'c1'], 'le opere «in passato» vengono dopo le altre');
});

test('priorità: un passo eredita la data del progetto anche se è salvata come data d\'inizio', async () => {
  const { withInheritance, dueDate } = await import('./priority.ts');
  const progetto = mk({ tipo: 'progetto', inizio: '2026-10-20' });
  const passo = mk({ padreId: progetto.id });
  assert.equal(dueDate(withInheritance(passo, progetto)), '2026-10-20');
  assert.equal(dueDate(withInheritance(mk({ padreId: progetto.id, inizio: '2026-11-01' }), progetto)), '2026-11-01', 'la data propria vince');
});

test('priorità: una nota con la data fissa futura non scavalca le prime tre', () => {
  const alte = [1, 2, 3, 4].map((k) => mk({ titolo: `Alta ${k}`, importanza: 5, creato: NOW - k }));
  const domani = mk({ titolo: 'Da domani', importanza: 1, inizio: '2026-10-16', tipoData: 'fissa', stato: 'in_pausa' });
  const v = vistaOggi([...alte, domani], OGGI, NOW);
  assert.ok(!v.fare.some((e) => e.item.id === domani.id));
  assert.equal(v.fare.length, 3);
  // una scadenza vicina («entro») invece entra al posto della terza, come prima
  const entro = mk({ titolo: 'Entro domani', importanza: 1, inizio: '2026-10-16' });
  assert.ok(vistaOggi([...alte, entro], OGGI, NOW).fare.some((e) => e.item.id === entro.id));
});

test('priorità: tre esperienze diverse, una tra le prime per data, una vicina e una interessante', () => {
  const es = (p: Partial<Item>) => mk({ tipo: 'esperienza', ...p });
  const passata = es({ inizio: '2026-10-01', fine: '2026-10-01', interesse: 1 });
  const prossima = es({ inizio: '2026-10-20', fine: '2026-10-20', interesse: 1 });
  const seguenti = [21, 22, 23, 24].map((g) => es({ inizio: `2026-10-${g}`, fine: `2026-10-${g}`, interesse: 1 }));
  const lontana = es({ inizio: '2026-12-01', fine: '2026-12-01', interesse: 1 });
  const vicine = Array.from({ length: 12 }, () => es({ interesse: 1 }));
  const belle = Array.from({ length: 3 }, () => es({ interesse: 5 }));
  const tutte = [passata, prossima, ...seguenti, lontana, ...vicine, ...belle];
  const luogo = (i: Item) => (vicine.includes(i) ? { lat: 45 + vicine.indexOf(i) / 100, lon: 7 } : undefined);
  for (let seme = 1; seme <= 20; seme++) {
    const r = esperienzeProposte(tutte, OGGI, seme, { lat: 45, lon: 7 }, luogo);
    assert.equal(r.length, 3);
    assert.ok([prossima, ...seguenti].includes(r[0].item), 'tra le 5 più vicine di data');
    assert.ok(vicine.slice(0, 5).includes(r[1].item), 'tra le 5 più vicine');
    assert.ok(r[1].km !== undefined);
    assert.ok(belle.includes(r[2].item) || r[2].item.interesse === 1, 'tra le 5 più interessanti');
    assert.equal(new Set(r.map((e) => e.item.id)).size, 3);
  }
  assert.equal(new Set(esperienzeProposte(tutte, OGGI, 1).map((e) => e.item.id)).size, 3, 'senza posizione il posto va a un’altra tra le interessanti');
});

test('già fatte: le voci da smistare stanno in testa, più recente prima, e non contano nella classifica', () => {
  const base = { tipo: 'film', stato: 'fatto', aggiornato: 1 } as const;
  const a = { ...base, id: 'a', titolo: 'A', creato: 1, ordine: 0 } as Item;
  const b = { ...base, id: 'b', titolo: 'B', creato: 1, ordine: 1 } as Item;
  const x = { ...base, id: 'x', titolo: 'X', creato: 5, daSmistare: true, completatoInPassato: true } as Item;
  const y = { ...base, id: 'y', titolo: 'Y', creato: 9, daSmistare: true, completatoInPassato: true } as Item;
  assert.deepEqual(completatiCollezione([a, b, x, y], ['film']).map((i) => i.id), ['y', 'x', 'a', 'b']);
  assert.equal(posizioneCompletato([a, b, x, y], x), undefined);
  assert.deepEqual(posizioneCompletato([a, b, x, y], b), { pos: 2, tot: 2 });
});
