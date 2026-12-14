// Routine: abitudini che non scadono e non finiscono. Compaiono in Oggi nei giorni utili e si spuntano giorno per giorno
// (le date fatte stanno in `log`). Hanno un orario e i giorni della settimana in cui si fanno.
import type { Item } from './types.ts';
import { addDays, parseISO, startOfWeek, toISO, weekDays } from './dates.ts';

/** Routine in uso: le parcheggiate (archiviate) e quelle chiuse non compaiono. */
const attiva = (i: Item) => i.tipo === 'routine' && !i.eliminato && i.stato !== 'parcheggiato' && i.stato !== 'fatto' && i.stato !== 'saltato';

/** Quante volte la routine è stata fatta nella settimana (lunedì-domenica) che contiene `day`. */
export function weekCount(i: Item, day: string): number {
  const start = startOfWeek(day);
  const days = new Set(weekDays(start));
  return (i.log ?? []).filter((d) => days.has(d)).length;
}

/** La routine è stata spuntata nel giorno indicato. */
export function fattaOggi(i: Item, day: string): boolean {
  return (i.log ?? []).includes(day);
}

/** Il giorno della settimana di `day` è tra quelli della routine. */
export function giornoUtile(i: Item, day: string): boolean {
  return !i.giorni?.length || i.giorni.includes((parseISO(day).getDay() + 6) % 7);
}

/** La routine va mostrata nel giorno: nei suoi giorni, oppure se è stata spuntata comunque. */
export function dueToday(i: Item, day: string): boolean {
  return attiva(i) && (giornoUtile(i, day) || fattaOggi(i, day));
}

/** Quando avvisare (millisecondi) per la routine del giorno `day`; niente senza orario, fuori dai suoi giorni o con «Nessuno». */
export function istantePromemoria(i: Item, day: string): number | undefined {
  const anticipo = i.anticipoMin ?? 0;
  if (!i.orario || anticipo < 0 || !giornoUtile(i, day)) return undefined;
  return new Date(`${day}T${i.orario}:00`).getTime() - anticipo * 60_000;
}

/** L'orario in parole: «07:30 – 08:00», solo l'inizio se non c'è la fine, niente senza orario. */
export const orarioRoutine = (i: Item) => (!i.orario ? undefined : i.orarioFine ? `${i.orario} – ${i.orarioFine}` : i.orario);

/** La routine ha «Senza distrazioni» ed è il suo momento: in un suo giorno, tra inizio e fine (anche oltre la mezzanotte), non ancora spuntata. */
export function bloccaOra(i: Item, now: Date): boolean {
  if (!i.costringimi || !attiva(i) || !i.orario || !i.orarioFine) return false;
  const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const oggi = toISO(now);
  const oltre = i.orarioFine <= i.orario;
  if (oltre ? t < i.orario && t >= i.orarioFine : t < i.orario || t >= i.orarioFine) return false;
  // oltre la mezzanotte, dopo le 00:00 vale il giorno in cui è cominciata
  const giorno = oltre && t < i.orarioFine ? addDays(oggi, -1) : oggi;
  return giornoUtile(i, giorno) && !fattaOggi(i, giorno) && !fattaOggi(i, oggi);
}

/** Per ordinare le routine: prima chi ha l'orario più presto, in fondo quelle senza. */
export const perOrario = (a: Item, b: Item) => (a.orario ?? '99').localeCompare(b.orario ?? '99');

const SIGLE = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
/** I giorni in parole: «ogni giorno» o «lun, mer, ven». */
export const descriviGiorni = (i: Item) => (!i.giorni?.length || i.giorni.length === 7 ? 'ogni giorno' : i.giorni.map((g) => SIGLE[g]).join(', '));

/** Le routine da mostrare nel giorno indicato. */
export function routineDueToday(items: Item[], day: string): Item[] {
  return items.filter((i) => dueToday(i, day));
}

/** Spunta o toglie la spunta del giorno (il log resta ordinato). */
export function toggleOggi(i: Item, day: string, now: number): Item {
  const log = i.log ?? [];
  const nuovo = log.includes(day) ? log.filter((d) => d !== day) : [...log, day].sort();
  return { ...i, log: nuovo, aggiornato: now };
}

/** Un giorno della riga lunedì-domenica mostrata nella scheda della routine. */
export interface GiornoSettimana { day: string; fatto: boolean; oggi: boolean }

/** I sette giorni della settimana del giorno indicato, con quelli in cui la routine è stata fatta. */
export function rigaSettimana(i: Item, day: string): GiornoSettimana[] {
  const log = new Set(i.log ?? []);
  return weekDays(day).map((d) => ({ day: d, fatto: log.has(d), oggi: d === day }));
}

/** Etichetta del conteggio: volte fatte nella settimana su quelle previste. */
export function conteggio(i: Item, day: string): string {
  const n = weekCount(i, day);
  return `${n}/${i.giorni?.length || 7}`;
}
