// Le vibrazioni dell'orologio (scene del sensore VIBRATE di Zepp OS 1.0, dalla documentazione ufficiale), in un solo posto:
// le usano le impostazioni (elenco tra cui scegliere, con la prova) e la pagina dell'orologio (quanto dura ognuna).
// `ms` = dopo quanto fermarla: le scene 1 e 5 continuano finché non si fermano, le altre hanno una durata loro.

export const VIBRAZIONI = [
  { scena: 23, nome: 'Leggera e breve', descr: 'Un tocco lieve (20 ms).', ms: 200 },
  { scena: 24, nome: 'Media e breve', descr: 'Un tocco medio (20 ms).', ms: 200 },
  { scena: 25, nome: 'Forte e breve', descr: 'Un tocco forte (20 ms).', ms: 200 },
  { scena: 28, nome: 'Forte, 0,6 secondi', descr: 'Una vibrazione forte di 600 ms.', ms: 600 },
  { scena: 27, nome: 'Forte, 1 secondo', descr: 'Una vibrazione forte di 1000 ms.', ms: 1000 },
  { scena: 0, nome: 'Notifica', descr: 'Due impulsi brevi, come all\'arrivo di un messaggio.', ms: 600 },
  { scena: 9, nome: 'Promemoria forte', descr: 'Quattro impulsi forti in 1,2 secondi.', ms: 1200 },
  { scena: 1, nome: 'Chiamata', descr: 'Due colpi forti ripetuti, come una telefonata (qui per 2 secondi).', ms: 2000 },
  { scena: 5, nome: 'Sveglia', descr: 'Vibrazione lunga ripetuta, come la sveglia e il conto alla rovescia (qui per 2 secondi).', ms: 2000 },
]

/** La scena usata se non se ne è scelta una: forte, 0,6 secondi. */
export const SCENA_PREDEFINITA = 28

/** I dati di una scena (quella predefinita se il valore non è valido). */
export function vibrazione(scena) {
  const n = Number(scena)
  return VIBRAZIONI.find((v) => v.scena === n) || VIBRAZIONI.find((v) => v.scena === SCENA_PREDEFINITA)
}

// Regolazioni della vibrazione, scelte nelle impostazioni con i pulsanti − e + (di `passo` in `passo`; mai toccate = valore di base). Valgono per i pezzi della
// vibrazione composta, per le ripetizioni e per la sveglia. Sull'orologio si salvano nella memoria di sistema (interi > 0).
export const PARAMETRI = [
  { chiave: 'lungoMs', nome: 'Durata del «Lungo»', unita: 'ms', base: 600, min: 50, max: 1000, passo: 50 },
  { chiave: 'lunghissimoMs', nome: 'Durata del «Lunghissimo»', unita: 'ms', base: 1000, min: 500, max: 5000, passo: 250 },
  { chiave: 'pausaMs', nome: 'Durata della «Pausa»', unita: 'ms', base: 500, min: 50, max: 5000, passo: 100 },
  { chiave: 'spazioMs', nome: "Spazio tra un pezzo e l'altro", unita: 'ms', base: 150, min: 0, max: 2000, passo: 50 },
  { chiave: 'ripetizioni', nome: 'Ripetizioni a ogni intervallo', unita: 'volte', base: 1, min: 1, max: 10, passo: 1 },
  { chiave: 'ripetizioniSveglia', nome: 'Ripetizioni quando la sveglia riapre MyTask', unita: 'volte', base: 2, min: 1, max: 10, passo: 1 },
  { chiave: 'traRipetizioniMs', nome: "Pausa tra una ripetizione e l'altra", unita: 'ms', base: 600, min: 100, max: 5000, passo: 100 },
  { chiave: 'schermoSvegliaS', nome: 'Schermo acceso dopo la sveglia', unita: 's', base: 15, min: 3, max: 120, passo: 5 },
]

// Intensità del «Breve» (le tre scene brevi del sensore).
export const INTENSITA = [
  { scena: 23, nome: 'Leggera' },
  { scena: 24, nome: 'Media' },
  { scena: 25, nome: 'Forte' },
]
export const INTENSITA_BASE = 25

/** Un valore numerico dentro i limiti del parametro; il valore di base se vuoto o non valido. */
export function valoreParametro(p, grezzo) {
  const n = parseInt(String(grezzo === undefined || grezzo === null ? '' : grezzo).trim(), 10)
  if (isNaN(n)) return p.base
  return Math.min(p.max, Math.max(p.min, n))
}

/** Tutte le regolazioni, lette con `leggi(chiave)` (stringa o numero; vuoto = base), più l'intensità del breve. */
export function regolazioni(leggi) {
  const r = {}
  for (const p of PARAMETRI) r[p.chiave] = valoreParametro(p, leggi(p.chiave))
  const s = Number(leggi('breveScena'))
  r.breveScena = INTENSITA.some((x) => x.scena === s) ? s : INTENSITA_BASE
  return r
}

// Vibrazione composta dall'utente nelle impostazioni (es. «un lungo e due brevi»): una sequenza di pezzi, una lettera ciascuno.
// Se c'è, vale al posto del tipo scelto nell'elenco. `ms` = quanto dura il pezzo prima del successivo.
// Le durate qui sono quelle di base: quelle vere vengono dalle regolazioni (vedi passi()).
export const PEZZI = {
  B: { nome: 'Breve', scena: 25, ms: 200 },
  L: { nome: 'Lungo', scena: 27, ms: 600 },
  X: { nome: 'Lunghissimo', scena: 27, ms: 1000 },
  P: { nome: 'Pausa', ms: 500 },
}
export const LETTERE = ['B', 'L', 'X', 'P']
export const MAX_PEZZI = 10

/** Solo le lettere valide, al massimo MAX_PEZZI. */
export function pulisci(sequenza) {
  return String(sequenza || '').toUpperCase().split('').filter((c) => PEZZI[c]).slice(0, MAX_PEZZI).join('')
}

/** «Lungo · Breve · Breve». */
export function descriviSequenza(sequenza) {
  return pulisci(sequenza).split('').map((c) => PEZZI[c].nome).join(' · ')
}

// Sull'orologio la sequenza si salva come numero (memoria di sistema a interi): cifre in base 5, B=1 L=2 X=3 P=4; 0 = nessuna.
export function codifica(sequenza) {
  return pulisci(sequenza).split('').reduce((n, c) => n * 5 + LETTERE.indexOf(c) + 1, 0)
}
export function decodifica(n) {
  let s = ''
  let x = Math.floor(Number(n) || 0)
  while (x > 0 && s.length < MAX_PEZZI) { const d = x % 5; if (d === 0) return ''; s = LETTERE[d - 1] + s; x = Math.floor(x / 5) }
  return s
}

/**
 * I passi da suonare: la sequenza composta se c'è, altrimenti la sola scena scelta. Con le regolazioni `reg`: intensità del breve,
 * durata di lungo, lunghissimo e pausa (lungo e lunghissimo usano la vibrazione forte da 1 s, fermata prima o ripresa per durare di
 * più), spazio tra i pezzi.
 */
export function passi(sequenza, scena, reg) {
  const g = reg || regolazioni(() => '')
  const s = pulisci(sequenza)
  if (!s) {
    const v = vibrazione(scena)
    return [{ scena: v.scena, ms: v.ms, spazio: g.spazioMs }]
  }
  return s.split('').map((c) => {
    if (c === 'B') return { scena: g.breveScena, ms: 200, spazio: g.spazioMs }
    if (c === 'L') return { scena: 27, ms: g.lungoMs, spazio: g.spazioMs }
    if (c === 'X') return { scena: 27, ms: g.lunghissimoMs, spazio: g.spazioMs }
    return { ms: g.pausaMs, spazio: 0 }
  })
}
