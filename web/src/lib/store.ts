// Archivio locale (IndexedDB, libreria `idb`) con copia in memoria. È la fonte di verità per l'interfaccia:
// l'app funziona senza rete e invia le modifiche al server appena possibile (vedi sync.ts).
// Contiene tre archivi: `items` (le voci), `dirty` (gli id delle voci modificate e non ancora inviate: la coda
// di invio) e `meta` (sessione `auth` e `since`, l'ultimo numero di sequenza ricevuto dal server).
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Item, Tipo } from '../../../shared/types.ts';

interface Schema extends DBSchema {
  items: { key: string; value: Item };
  dirty: { key: string; value: { id: string } };
  meta: { key: string; value: unknown };
}

export interface Auth { token?: string; email?: string }

let db: IDBPDatabase<Schema> | undefined;
/** Copia in memoria di tutte le voci (comprese quelle eliminate, che servono alla sincronizzazione). */
const map = new Map<string, Item>();
/** Id delle voci da inviare al server. */
const dirty = new Set<string>();
/** Elenco delle voci, ricreato a ogni modifica: la nuova identità fa aggiornare React. */
let snapshot: Item[] = [];
/** Come `snapshot`, ma anche con le note delle sezioni spente (migrazioni, doppioni del catalogo). */
let tutteLeVoci: Item[] = [];
/** Tipi delle sezioni spente (lib/sezioni.ts): le loro note restano salvate ma non compaiono. */
let nascosti: Set<Tipo> = new Set();
/** Le note di catalogo di «Scopri»: stanno a parte, così nessuna lista, ricerca, conteggio o widget le vede. */
let catalogo: Item[] = [];
let auth: Auth = {};
/** Numero di sequenza dell'ultimo cambiamento ricevuto: alla prossima sincronizzazione il server manda solo il seguito. */
let since = 0;
const listeners = new Set<() => void>();
const authListeners = new Set<() => void>();
/** Chiamata a ogni modifica locale (la imposta sync.ts per avviare l'invio). */
let onLocalChange: (() => void) | undefined;

/** Rifà l'elenco `snapshot` e avvisa gli ascoltatori. */
function rebuild() {
  const tutte = Array.from(map.values());
  tutteLeVoci = tutte.filter((i) => !i.catalogo);
  snapshot = nascosti.size ? tutteLeVoci.filter((i) => !nascosti.has(i.tipo)) : tutteLeVoci;
  catalogo = tutte.filter((i) => i.catalogo && !i.eliminato);
  listeners.forEach((l) => l());
}

/** Rifà le liste con gli stessi dati (per esempio dopo aver cambiato i pesi della priorità). */
export const rinfrescaListe = () => rebuild();

export function nascondiTipi(t: Set<Tipo>) { nascosti = t; rebuild(); }

/** Apre IndexedDB e carica voci, coda di invio, sessione e `since` in memoria. Da chiamare prima di mostrare l'interfaccia. */
export async function initStore(): Promise<void> {
  db = await openDB<Schema>('mytask', 1, {
    upgrade(d) {
      d.createObjectStore('items', { keyPath: 'id' });
      d.createObjectStore('dirty', { keyPath: 'id' });
      d.createObjectStore('meta');
    },
  });
  for (const i of await db.getAll('items')) map.set(i.id, i);
  for (const d of await db.getAll('dirty')) dirty.add(d.id);
  auth = ((await db.get('meta', 'auth')) as Auth | undefined) ?? {};
  since = ((await db.get('meta', 'since')) as number | undefined) ?? 0;
  rebuild();
}

/** Tutte le voci dell'utente (anche quelle eliminate logicamente), senza le note di catalogo e quelle delle sezioni spente. */
export const getItems = () => snapshot;
export const getTutte = () => tutteLeVoci;
export const getCatalogo = () => catalogo;
export const getItem = (id: string) => map.get(id);
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const subscribeAuth = (fn: () => void) => { authListeners.add(fn); return () => { authListeners.delete(fn); }; };
export const setOnLocalChange = (fn: () => void) => { onLocalChange = fn; };

/** Sessione corrente: senza `token` serve l'accesso. */
export const getAuth = () => auth;
/** Salva la sessione (o, senza token, la cancella ma lascia i dati). */
export async function setAuth(a: Auth) {
  auth = a;
  await db?.put('meta', a, 'auth');
  authListeners.forEach((l) => l());
}

/**
 * Toglie da questo dispositivo le voci e la coda di invio (non la sessione): serve quando entra un altro account, perché i dati
 * rimasti sul dispositivo sono dell'account precedente e non devono finire in quello nuovo. Sul server restano all'account di prima.
 */
export async function azzeraDatiLocali() {
  map.clear();
  dirty.clear();
  since = 0;
  await db?.clear('items');
  await db?.clear('dirty');
  await db?.put('meta', 0, 'since');
  rebuild();
}

export const getSince = () => since;
export async function setSince(n: number) { since = n; await db?.put('meta', n, 'since'); }

/** Quante voci attendono di essere inviate. */
export const pendingCount = () => dirty.size;

/**
 * Salva una voce nuova o modificata. Aggiorna il timestamp `aggiornato` (sempre crescente per quella voce: il server
 * lo usa per decidere quale versione vince) e la mette in coda per il server.
 */
export function saveItem(item: Item): Item {
  const prev = map.get(item.id);
  const saved: Item = { ...item, aggiornato: Math.max(Date.now(), (prev?.aggiornato ?? 0) + 1) };
  map.set(saved.id, saved);
  dirty.add(saved.id);
  void db?.put('items', saved);
  void db?.put('dirty', { id: saved.id });
  rebuild();
  onLocalChange?.();
  return saved;
}

/** Salva molte note insieme (il caricamento del catalogo): una sola scrittura e un solo aggiornamento dell'interfaccia. */
export async function saveInBlocco(items: Item[]) {
  const tx = db?.transaction(['items', 'dirty'], 'readwrite');
  for (const i of items) {
    map.set(i.id, i);
    dirty.add(i.id);
    void tx?.objectStore('items').put(i);
    void tx?.objectStore('dirty').put({ id: i.id });
  }
  await tx?.done;
  rebuild();
  onLocalChange?.();
}

/** Salva più voci, una alla volta (ognuna notifica l'interfaccia). */
export function saveMany(items: Item[]) { items.forEach(saveItem); }


/** Cancellazione logica: la voce resta come "eliminata" così la cancellazione arriva anche agli altri dispositivi. */
export function removeItem(id: string) {
  const i = map.get(id);
  if (i) saveItem({ ...i, eliminato: true });
}

/** Voci da inviare al server. */
export function takeDirty(): Item[] {
  return [...dirty].map((id) => map.get(id)).filter((i): i is Item => !!i);
}

/** Segna come inviate le voci che il server ha accettato (se non sono cambiate nel frattempo). */
export async function markSent(sent: Item[]) {
  for (const s of sent) {
    const cur = map.get(s.id);
    if (cur && cur.aggiornato === s.aggiornato) {
      dirty.delete(s.id);
      await db?.delete('dirty', s.id);
    }
  }
}

/** Applica le voci arrivate dal server, senza sovrascrivere modifiche locali più recenti non ancora inviate. */
export async function applyRemote(remote: Item[]) {
  const tx = db?.transaction('items', 'readwrite');
  for (const r of remote) {
    const local = map.get(r.id);
    if (local && local.aggiornato >= r.aggiornato) continue;
    map.set(r.id, r);
    await tx?.store.put(r);
  }
  await tx?.done;
  rebuild();
}
