// Parte che gira nell'app Zepp sul telefono: riceve le richieste dell'orologio e le gira al server di MyTask
// con il codice dedicato (Altro › Account › Orologio), scritto nelle impostazioni dell'app.
import { MessageBuilder } from '../shared/message'
import { regolazioni } from '../shared/vibrazioni'

const messageBuilder = new MessageBuilder()

function leggi(chiave) {
  return (settings.settingsStorage.getItem(chiave) || '').trim()
}

/** Indirizzo del server senza barre finali, con https:// se manca. */
function server() {
  let u = leggi('server').replace(/\/+$/, '')
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u
  return u
}

/**
 * Le scelte delle impostazioni da passare all'orologio con ogni risposta: intervallo, tipo di vibrazione e vibrazione composta, più la prova di una
 * vibrazione chiesta da «Prova» negli ultimi 30 secondi (una volta sola: poi si cancella).
 */
function scelte() {
  const min = parseInt(leggi('intervallo'), 10)
  const r = { intervalloMin: min > 0 ? min : 5 }
  const scena = leggi('vibrazione')
  if (scena !== '') r.vibrazione = Number(scena)
  r.regolazioni = regolazioni(leggi) // durate, intensità del breve, ripetizioni, schermo dopo la sveglia
  r.sequenza = leggi('sequenza') // composta dall'utente ('' = nessuna: si usa il tipo scelto)
  try {
    const p = JSON.parse(leggi('prova') || 'null')
    if (p && Date.now() - p.ts < 30000) {
      if (typeof p.sequenza === 'string') r.provaSequenza = p.sequenza
      else r.prova = p.scena
    }
    if (p) settings.settingsStorage.removeItem('prova')
  } catch (e) { /* niente */ }
  return r
}

/** Chiama una rotta /api/orologio/* e restituisce lo stato, con le scelte delle impostazioni (intervallo, vibrazione, prova). */
async function chiama(percorso, metodo, corpo) {
  const base = server()
  const codice = leggi('codice')
  if (!base || !codice) return Object.assign({ errore: 'Imposta server e codice nell\'app Zepp' }, scelte())
  try {
    const res = await fetch({
      url: base + '/api/orologio/' + percorso,
      method: metodo,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + codice },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
    const dati = typeof res.body === 'string' ? JSON.parse(res.body) : res.body
    if (dati && dati.error === 'non_autenticato') return Object.assign({ errore: 'Codice non valido' }, scelte())
    return Object.assign({}, dati, scelte())
  } catch (e) {
    return Object.assign({ errore: 'Server non raggiungibile' }, scelte())
  }
}

AppSideService({
  onInit() {
    messageBuilder.listen(() => {})
    messageBuilder.on('request', (ctx) => {
      const r = messageBuilder.buf2Json(ctx.request.payload)
      if (r.method === 'STATO') {
        return chiama('stato', 'GET').then((result) => ctx.response({ data: { result } }))
      }
      if (r.method === 'COMANDO') {
        return chiama('comando', 'POST', { comando: r.comando, id: r.id }).then((result) => ctx.response({ data: { result } }))
      }
    })
  },
  onRun() {},
  onDestroy() {},
})
