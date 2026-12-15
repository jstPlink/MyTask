// «Prima si aggiornano i dati, poi il resto»: dice se questo dispositivo ha appena ricevuto i dati dal server. Finché non è così
// niente deve modificare le note da solo (migrazioni, descrizioni da Wikipedia, chiusura del timer): su un dispositivo fermo da
// settimane risalverebbe le copie vecchie con la data di adesso, che vincerebbero sul server cancellando il lavoro fatto altrove.

/** Per quanto vale una sincronizzazione riuscita (a pagina visibile se ne fa una al minuto). */
const VALIDITA_MS = 150_000;
/** Dopo quanto tempo senza sincronizzare la schermata «Aggiorno i dati» torna a coprire l'app. */
const COPRI_DOPO_MS = 10 * 60_000;

/** `attesa`: primo scaricamento non ancora finito; `ok`: riuscito; `errore`: non riuscito. */
type Fase = 'attesa' | 'ok' | 'errore';

let fase: Fase = 'attesa';
let ultima = 0;
let saltata = false;
const listeners = new Set<() => void>();
const avvisa = () => listeners.forEach((l) => l());

export const subscribeAggiornati = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** True se i dati sono arrivati dal server da poco: solo allora partono le modifiche automatiche. */
export const datiAggiornati = () => fase === 'ok' && Date.now() - ultima < VALIDITA_MS;

/** Una sincronizzazione è riuscita (i dati ricevuti sono già nell'archivio locale). */
export function segnaAggiornati() { fase = 'ok'; ultima = Date.now(); avvisa(); }

/** Una sincronizzazione non è riuscita. */
export function segnaNonAggiornati() { if (fase !== 'errore') { fase = 'errore'; avvisa(); } }

/** Al ritorno nell'app dopo molto tempo si riparte dall'attesa, come all'avvio. */
export function ricontrolla(now = Date.now()) {
  if (fase === 'ok' && now - ultima > COPRI_DOPO_MS) { fase = 'attesa'; saltata = false; avvisa(); }
}

/** L'utente ha scelto di usare l'app senza aspettare (le modifiche automatiche restano ferme). */
export function continuaSenza() { saltata = true; avvisa(); }

/** Cosa mostrare sopra l'app. Senza rete non si copre nulla: l'app funziona offline. */
export function copertura(): 'nessuna' | 'attesa' | 'errore' {
  if (fase === 'ok' || saltata || !navigator.onLine) return 'nessuna';
  return fase;
}

/** Si risolve quando il primo scaricamento è finito (bene o male), subito se si è offline, o comunque dopo `maxMs`. */
export function attendiDati(maxMs = 10_000): Promise<void> {
  if (fase !== 'attesa' || !navigator.onLine) return Promise.resolve();
  return new Promise((ok) => {
    const fine = () => { clearTimeout(t); smetti(); ok(); };
    const t = setTimeout(fine, maxMs);
    const smetti = subscribeAggiornati(() => { if (fase !== 'attesa') fine(); });
  });
}
