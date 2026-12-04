// Impostazioni nell'app Zepp (telefono): un riquadro con titolo e spiegazione per ogni dato, poi l'elenco delle vibrazioni tra cui
// scegliere, ognuna con «Prova», e il riquadro per comporne una propria (lunghi, brevi, pause).
// Il codice dell'orologio si crea in MyTask, Altro › Account › Orologio. I valori si salvano da soli.
import { VIBRAZIONI, SCENA_PREDEFINITA, PEZZI, LETTERE, MAX_PEZZI, PARAMETRI, INTENSITA, INTENSITA_BASE, valoreParametro, pulisci, descriviSequenza } from '../shared/vibrazioni'

const COLORE = '#2F7D5B'

const riquadro = {
  background: '#FFFFFF',
  borderRadius: '14px',
  padding: '14px 16px',
  marginBottom: '14px',
  border: '1px solid #E4E4E7',
}

/** Un riquadro: titolo, spiegazione, campo. */
function campo(titolo, spiegazione, input) {
  return View({ style: riquadro }, [
    Text({ bold: true, paragraph: true, style: { fontSize: '15px', color: '#18181B', marginBottom: '2px' } }, titolo),
    Text({ paragraph: true, style: { fontSize: '12px', lineHeight: '17px', color: '#71717A', marginBottom: '8px' } }, spiegazione),
    input,
  ])
}

/** Stato in alto: dice cosa manca, oppure che è tutto pronto. */
function riepilogo(store) {
  const get = (k) => ((store && store.getItem(k)) || '').trim()
  const manca = []
  if (!get('server')) manca.push('indirizzo del server')
  if (!get('codice')) manca.push('codice dell\'orologio')
  const pronto = manca.length === 0
  return View({
    style: {
      background: pronto ? '#E8F3EE' : '#FFF4E5',
      color: pronto ? COLORE : '#B45309',
      borderRadius: '12px',
      padding: '10px 14px',
      marginBottom: '16px',
      fontSize: '13px',
      lineHeight: '18px',
    },
  }, [Text({ bold: true }, pronto ? 'Tutto pronto: apri MyTask sull\'orologio.' : 'Manca: ' + manca.join(' e '))])
}

/** Pulsante tondo piccolo; `pieno` = verde (azione principale). */
function pulsante(label, onClick, pieno) {
  return Button({
    label,
    style: { fontSize: '13px', padding: '6px 12px', borderRadius: '16px', margin: '0 6px 6px 0', background: pieno ? COLORE : '#E8F3EE', color: pieno ? '#FFFFFF' : COLORE },
    onClick,
  })
}

// Esempi pronti per comporre (si possono poi modificare con i pulsanti).
const ESEMPI = [
  { nome: 'Lungo + 2 brevi', seq: 'LBB' },
  { nome: '3 brevi', seq: 'BBB' },
  { nome: '2 lunghi', seq: 'LL' },
  { nome: 'Breve, pausa, lungo', seq: 'BPL' },
]

/**
 * Vibrazione composta: una sequenza di pezzi (breve, lungo, lunghissimo, pausa) aggiunti uno alla volta. Se c'è, l'orologio usa
 * questa al posto del tipo scelto nell'elenco; «Svuota» torna al tipo scelto.
 */
function componi(store) {
  const seq = pulisci(store.getItem('sequenza'))
  const salva = (nuova) => store.setItem('sequenza', pulisci(nuova))
  const aggiungi = LETTERE.map((c) => pulsante('+ ' + PEZZI[c].nome, () => { if (seq.length < MAX_PEZZI) salva(seq + c) }))
  return View({ style: riquadro }, [
    Text({ bold: true, paragraph: true, style: { fontSize: '15px', color: '#18181B', marginBottom: '2px' } }, 'Componi la tua vibrazione'),
    Text({ paragraph: true, style: { fontSize: '12px', lineHeight: '17px', color: '#71717A', marginBottom: '8px' } }, 'Aggiungi i pezzi in ordine (al massimo ' + MAX_PEZZI + '). Se ne hai composta una, l\'orologio usa questa al posto del tipo scelto sotto.'),
    View({ style: { background: seq ? '#E8F3EE' : '#F4F4F5', borderRadius: '10px', padding: '10px 12px', marginBottom: '10px' } }, [
      Text({ bold: !!seq, paragraph: true, style: { fontSize: '14px', lineHeight: '20px', color: seq ? COLORE : '#71717A' } }, seq ? '✓ In uso: ' + descriviSequenza(seq) : 'Nessuna: si usa il tipo scelto sotto.'),
    ]),
    View({ style: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap' } }, aggiungi),
    View({ style: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap' } }, [
      pulsante('Prova', () => { if (seq) store.setItem('prova', JSON.stringify({ sequenza: seq, ts: Date.now() })) }, true),
      pulsante('Togli l\'ultimo', () => salva(seq.slice(0, -1))),
      pulsante('Svuota', () => salva('')),
    ]),
    Text({ paragraph: true, style: { fontSize: '12px', color: '#71717A', margin: '6px 0 4px' } }, 'Esempi da cui partire:'),
    View({ style: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap' } }, ESEMPI.map((e) => pulsante(e.nome, () => salva(e.seq)))),
  ])
}

/**
 * Elenco delle vibrazioni: ognuna con nome, descrizione, «Usa» (diventa quella del timer e della sveglia) e «Prova» (l'orologio vibra
 * così entro 5 secondi, se MyTask è aperto sull'orologio: la prova passa con la richiesta di stato che fa ogni 5 secondi).
 */
function vibrazioni(store) {
  const scelta = Number((store.getItem('vibrazione') || '').trim() || SCENA_PREDEFINITA)
  const composta = !!pulisci(store.getItem('sequenza'))
  const righe = VIBRAZIONI.map((v) => {
    const usata = !composta && v.scena === scelta
    return View({
      style: { padding: '10px 0', borderTop: '1px solid #F0F0F2', display: 'flex', flexDirection: 'row', alignItems: 'center' },
    }, [
      View({ style: { flex: 1, paddingRight: '8px' } }, [
        Text({ bold: true, paragraph: true, style: { fontSize: '14px', color: usata ? COLORE : '#18181B' } }, (usata ? '✓ ' : '') + v.nome),
        Text({ paragraph: true, style: { fontSize: '12px', lineHeight: '16px', color: '#71717A' } }, v.descr),
      ]),
      Button({
        label: 'Prova',
        style: { fontSize: '13px', padding: '6px 12px', borderRadius: '16px', marginRight: '6px', background: '#F4F4F5', color: '#18181B' },
        onClick: () => store.setItem('prova', JSON.stringify({ scena: v.scena, ts: Date.now() })),
      }),
      Button({
        label: usata ? 'In uso' : 'Usa',
        style: { fontSize: '13px', padding: '6px 12px', borderRadius: '16px', background: usata ? COLORE : '#E8F3EE', color: usata ? '#FFFFFF' : COLORE },
        onClick: () => { store.setItem('vibrazione', String(v.scena)); store.setItem('sequenza', '') },
      }),
    ])
  })
  return View({ style: riquadro }, [
    Text({ bold: true, paragraph: true, style: { fontSize: '15px', color: '#18181B', marginBottom: '2px' } }, 'Tipi pronti'),
    Text({ paragraph: true, style: { fontSize: '12px', lineHeight: '17px', color: '#71717A', marginBottom: '6px' } }, 'Quella che l\'orologio usa a ogni intervallo e quando la sveglia riapre MyTask (lì due volte), se non ne hai composta una. «Usa» toglie quella composta. «Prova» la fa sentire entro 5 secondi: tieni MyTask aperto sull\'orologio.'),
    ...righe,
  ])
}

/** «1,5 s», «600 ms», «2 volte», «15 s». */
function mostra(p, n) {
  if (p.unita === 'ms') return n >= 1000 ? String(n / 1000).replace('.', ',') + ' s' : n + ' ms'
  if (p.unita === 'volte') return n === 1 ? '1 volta' : n + ' volte'
  return n + ' ' + p.unita
}

/**
 * Regolazioni: intensità del «Breve» (tre pulsanti) e, per ogni parametro (durate, spazi, ripetizioni, schermo dopo la sveglia),
 * il valore attuale tra i pulsanti − e +, più «Base» per tornare al valore di partenza. Arrivano all'orologio entro 5 secondi.
 */
function regolazioni(store) {
  const breve = Number((store.getItem('breveScena') || '').trim() || INTENSITA_BASE)
  const righe = PARAMETRI.map((p) => {
    const n = valoreParametro(p, store.getItem(p.chiave))
    const metti = (x) => store.setItem(p.chiave, String(valoreParametro(p, x)))
    return View({ style: { padding: '10px 0', borderTop: '1px solid #F0F0F2' } }, [
      Text({ bold: true, paragraph: true, style: { fontSize: '14px', color: '#18181B', marginBottom: '6px' } }, p.nome),
      View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center' } }, [
        pulsante('−', () => metti(n - p.passo)),
        Text({ bold: true, style: { fontSize: '16px', color: COLORE, minWidth: '80px', textAlign: 'center', marginRight: '6px' } }, mostra(p, n)),
        pulsante('+', () => metti(n + p.passo)),
        n !== p.base ? pulsante('Base (' + mostra(p, p.base) + ')', () => store.setItem(p.chiave, '')) : null,
      ].filter(Boolean)),
    ])
  })
  return View({ style: riquadro }, [
    Text({ bold: true, paragraph: true, style: { fontSize: '15px', color: '#18181B', marginBottom: '2px' } }, 'Regolazioni'),
    Text({ paragraph: true, style: { fontSize: '12px', lineHeight: '17px', color: '#71717A', marginBottom: '8px' } }, 'Cambia i valori con − e +. Valgono per i pezzi della vibrazione composta, le ripetizioni e la sveglia; le ripetizioni anche per i tipi pronti e per «Prova».'),
    Text({ bold: true, paragraph: true, style: { fontSize: '14px', color: '#18181B', marginBottom: '6px' } }, 'Intensità del «Breve»'),
    View({ style: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap' } },
      INTENSITA.map((x) => pulsante(x.nome, () => store.setItem('breveScena', String(x.scena)), x.scena === breve))),
    ...righe,
  ])
}

AppSettingsPage({
  build(props) {
    return View({ style: { padding: '16px', background: '#F4F4F5' } }, [
      Text({ bold: true, paragraph: true, style: { fontSize: '22px', color: '#18181B', marginBottom: '4px' } }, 'MyTask'),
      Text({ paragraph: true, style: { fontSize: '13px', lineHeight: '18px', color: '#71717A', marginBottom: '14px' } }, 'Collega l\'orologio al tuo server. Il codice si crea in MyTask: Altro › Account › Orologio › Crea codice.'),
      riepilogo(props.settingsStorage),
      campo(
        'Indirizzo del server',
        'Quello che usi nel browser, senza https://.',
        TextInput({ placeholder: 'mytask.tuodominio.it', settingsKey: 'server', subStyle: { fontSize: '15px' } }),
      ),
      campo(
        'Codice dell\'orologio',
        'Si vede una sola volta alla creazione: incollalo qui. Se lo perdi, creane uno nuovo.',
        TextInput({ placeholder: 'incolla il codice', settingsKey: 'codice', subStyle: { fontSize: '15px' } }),
      ),
      campo(
        'Vibra ogni (minuti)',
        'Mentre il timer corre l\'orologio vibra a questo intervallo, come la notifica del telefono. Vuoto = 5.',
        TextInput({ placeholder: '5', settingsKey: 'intervallo', subStyle: { fontSize: '15px' } }),
      ),
      componi(props.settingsStorage),
      regolazioni(props.settingsStorage),
      vibrazioni(props.settingsStorage),
    ])
  },
})
