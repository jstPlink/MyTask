# MyTask: documentazione

Documento vivo: descrive **com'è l'app oggi**. Ogni modifica si riporta nelle sezioni giuste; lo storico versione per versione
sta in [REGISTRO.md](REGISTRO.md).

- **Versione documento:** 0.193.4
- **Stato progetto:** in uso. Il server gira sul NAS (immagine Docker da GitHub), il sito ha il layout per schermi larghi,
  l'app Android è installata sul telefono con notifiche locali e widget «Oggi»; c'è un'app per Windows e una mini-app per
  l'orologio Amazfit. Aperti: sezione 10.
- **Come avviarla, metterla sul NAS, installare l'app Android:** [README.md](../README.md).
- **Mockup:** `docs/mockup-*.html` (pubblici, con dati d'esempio) e `docs/mockups/` (locali, non pubblicati perché usano i dati
  reali). Scheda di stile: `docs/scheda-stile-morbido.html`.
- **Decisioni di dettaglio:** `docs/01-setup-decisioni.md` (registro locale, non pubblicato).

## Come si lavora sul progetto (regole dell'utente)

1. **Anteprima in locale:** sito e server in localhost, con il sito collegato al server vero (`MYTASK_SERVER`, vedi
   `web/vite.config.ts`), così l'utente vede le modifiche prima di pubblicarle.
2. **Commit e push solo su richiesta dell'utente,** mai da soli, nemmeno per aggiornare il telefono. A fine modifiche si dice che
   l'app sul telefono resta com'è finché non vengono chiesti. Quando l'utente li chiede si fanno e basta: **non si aspetta né si
   controlla la build su GitHub, lo verifica l'utente.**
3. **Telefono:** l'APK si costruisce **sempre in locale** (sezione 8.3) e si installa con il debug wireless e `adb install -r`, senza
   disinstallare per non perdere i dati locali. Se serve davvero disinstallare (per esempio cambia la chiave di firma) si
   sincronizzano prima i dati e dopo si controlla che le voci siano tornate. Se il telefono non è raggiungibile lo si dice e si
   riprova alla richiesta successiva.
4. **Versione e registro:** a ogni commit si aumenta la versione (`package.json` principale) e si aggiunge una riga a
   [REGISTRO.md](REGISTRO.md); se cambia il comportamento si aggiorna anche questo documento.
5. **Privacy:** niente screenshot del telefono (può mostrare notifiche private); per verificare si usano il browser o i test.
6. **Test:** `npm run typecheck` e `npm test`. Per il codice Android basta compilare (`./gradlew :app:compileReleaseJavaWithJavac` in
   `web/android`, con `JAVA_HOME` e `ANDROID_HOME` come nella sezione 8.3).
7. **Stile:** ogni modifica di stile va anche nella scheda `docs/scheda-stile-morbido.html`, che è il riferimento.

## 1. Mappa del codice

Dove mettere le mani, in breve. I commenti in testa ai file spiegano il resto.

| Cartella / file | Cosa c'è |
|---|---|
| `shared/` | Logica pura in TypeScript, con test (`*.test.ts`), usata da server, sito e widget (sezione 8.7) |
| `shared/types.ts` | Il modello `Item` e i nomi di tipi e stati |
| `shared/sezioni.ts`, `shared/routine.ts` | Sezioni attivabili; routine (orario, giorni della settimana, giorni fatti) |
| `shared/priority.ts` | Punteggio 0-100, livelli di colore, pesi e curve del bilanciatore |
| `shared/views.ts` | Le liste: `vistaOggi` (Priorità), classifica unica, Attività, Progetti, Esperienze, ricerche, curiosità del turno |
| `shared/scelta.ts` | «Cosa guardo stasera?»: duelli tra voci a caso |
| `shared/scopri.ts` | «Scopri»: note di catalogo, duelli tra i titoli, quote per anno e piattaforma |
| `shared/pezzi.ts` | Invio delle modifiche al server a pezzi |
| `shared/blocco.ts` | Modalità «Blocco app»: quali note bloccano le app e l’attesa di «Non adesso» |
| `shared/giornata.ts` | Riepilogo del giorno per il foglio delle note senza stima |
| `shared/classifica.ts` | «Meglio o peggio»: quali domande fare e dove finisce l'opera (quarti, terzi, metà; voto a maggioranza) |
| `shared/stima.ts` | Margine delle stime, storico, stima per titoli simili |
| `shared/sessione.ts` | Cronometro «in corso» (sessione di lavoro), blocco della stima, notifiche periodiche del timer |
| `shared/dataNota.ts` | Data a scadenza o fissa, etichette delle date, «In arrivo», testi dei promemoria |
| `shared/widget.ts` | Dati compatti che l'app manda al widget Android |
| `server/src/` | Fastify + SQLite: `app.ts` (rotte), `db.ts`, `auth.ts`, `config.ts`, `orologio.ts`, `index.ts` |
| `web/src/App.tsx` | Guscio: pila di navigazione, layout stretto (TabBar) o largo (Sidebar) |
| `web/src/ui/kit.tsx` | Componenti di base: `Row` (la riga di ogni lista), `Sezione`, `GruppoProgetto`, `Seg`, `Scelta`, `Field`… |
| `web/src/ui/nav.tsx` | Pila «indietro», livelli (`useLayer`) |
| `web/src/screens/` | Una schermata per file: `Oggi` (Priorità), `Fare` (Attività), `Scoprire` (Svago), `Curiosita`, `ItemDetail` (scheda), `Secondarie` (Altro, Aspetto, Account, Inbox, Completato…) |
| `web/src/lib/` | Archivio locale (`store`), `sync`, `actions` (cambiare stato, completare), `sessione` (cronometro), `theme`, `coloriPalette` (colori personali e temi colore), `widget`, notifiche (`native`, `reminders`, `promemoriaTimer`, `notificaTimerSito`), hook (`hooks`) |
| `web/src/styles.css` | Tutto lo stile; in fondo i blocchi per le righe a altezza fissa (`data-righe=piatte`) |
| `web/android/app/src/main/java/app/mytask/android/` | Codice nativo: plugin (`Haptica`, `Widget`, `Schermo`, `Blocco` con il servizio `BloccoServizio`), widget (`WidgetBase`, `WidgetService`, `RigaFlat`, `WidgetDati`), `NotaRapidaActivity`, `AzioneActivity` |
| `desktop/` | App Electron per Windows (finestra sul sito del server) |
| `orologio/` | Mini-app Zepp OS per Amazfit GTR 3 Pro (vedi `orologio/README.md`) |
| `server/scripts/` | Importazione una tantum da Notion |

## 2. Scopo e principi

Un'app personale, mirata e veloce, per raccogliere idee, cose da fare, cose da vedere, leggere, giocare, mangiare e visitare,
con priorità calcolate. Sostituisce Notion per questo scopo. Funziona sul web (PWA), sul telefono Android (APK) e su Windows,
anche offline, e gira in Docker sul NAS dell'utente.

1. **Mirata:** poche azioni chiare, niente interfaccia da strumento generico.
2. **Veloce:** si apre su «Priorità»; un'idea si salva in pochi secondi.
3. **Local-first:** funziona senza rete, sincronizza appena possibile.
4. **I dati sono dell'utente:** database sul NAS, nessun upload di documenti (solo collegamenti a Seafile).
5. **Niente IA:** tutto si fa a mano o con calcoli locali (i collegamenti a Gemini e Groq sono stati tolti nella 0.77.0).

## 3. Aree dell'app e navigazione

| Area | Contenuto |
|---|---|
| **Priorità** (codice `oggi`) | Targhetta del margine di stima, poi le attività più prioritarie, «In arrivo» e poche curiosità a caso (7.7) |
| **Attività** (codice `fare`) | Attività per priorità con i passi dei progetti |
| **Esperienze** | Le cose da vivere, ordinabili per data, luogo, interesse o «Per te» |
| **Svago** (codice `scoprire`) | Film, Serie (anche gli anime), Giochi, Libri, Ricette, con le opere già viste |
| **Curiosità** | Cose da approfondire |
| **Routine** | Abitudini da spuntare giorno per giorno (5.5) |
| **Inbox** | Note catturate al volo, ancora da smistare |
| **Impostazioni** (codice `altro`) | Completato, Sezioni, Pagina Priorità, Aspetto, Notifica del timer, Bilanciatore della priorità, Bilanciatore del margine (queste due righe per ora in giallo), Account, Versione |

### 3.1 Telefono (colonna singola)

- **Schede in basso** con icona e nome (Priorità, Attività, Esperienze, Svago, Curiosità, Routine; solo quelle delle sezioni accese: Priorità è una fiamma, le altre hanno la stessa icona del tipo di nota; le icone hanno tutte lo stesso tono), pillola dietro la scheda
  attiva, e il pulsante **«+»** per la cattura rapida (pieno nel colore del testo, senza contorno, con la croce nel colore
  dello sfondo). La barra è più alta per stare sopra i gesti
  di Android.
- Sul sito largo Attività, Esperienze, Svago e Curiosità non hanno testata (né titolo né tasto del tema: stanno nella barra
  laterale); in Svago resta solo «Scopri», quando c'è il catalogo.
- Sul telefono, in cima a ogni scheda, senza titolo grande, quattro pulsanti tondi: **Tema** (chiaro/scuro, `PulsanteTema`), **Cerca** (la lente: apre la
  ricerca fra tutte le note, `screens/Ricerca.tsx`), **Inbox** (con il numero di note da smistare) e **Impostazioni** (tre pallini).
- **Indietro (pila unica):** ogni spostamento è un livello della pila: cambio di scheda o sotto-sezione, apertura di una
  schermata o di una voce, di una finestra o di un menu a tendina. Il tasto indietro del telefono, quello del browser e il
  pulsante «Indietro» ripercorrono l'ordine inverso. Sul sito la pila è agganciata alla cronologia del browser; nell'app Android
  la gestisce l'app (tasto indietro dal plugin `@capacitor/app`; a pila vuota esce). Codice: `App.tsx`, `useLayer` in `ui/nav.tsx`.
- L'app Android resta sempre in verticale.

### 3.2 Sito per schermi larghi (da 900 px)

Sotto i 900 px il sito è identico al telefono.

- **Barra laterale** al posto delle schede: nome dell'app, campo **«Crea o cerca una nota»** (mentre si scrive compare la ricerca fra tutte le note; Invio salva in Inbox), Inbox con il contatore (separata da una linea), le sezioni principali con i conteggi (il gruppo
  Svago mostra le sotto-sezioni solo quando è attivo); in fondo «Tema scuro/chiaro», «Impostazioni» (attiva
  anche nelle sue sottopagine), la versione e, solo offline, lo stato di sincronizzazione.
- **Contenuto centrato:** colonna larga al massimo 760 px a destra della barra.
- **Dettaglio in finestra:** la voce si apre in una finestra al centro (fino al 96% dell'altezza); si chiude con «Indietro», Esc
  o toccando lo sfondo. Anche la cattura rapida si apre al centro.
- **Campo nuova nota** (`ui/CampoNuovaNota.tsx`): Invio salva il testo come nota non assegnata in Inbox e mostra «Salvata in
  Inbox · Apri»; Esc svuota; mentre si scrive compaiono le note con le stesse parole.
- **Ricerca** (`screens/Ricerca.tsx`): per parole, senza maiuscole né accenti, in titolo, note, «consigliato da», «con chi», zone
  e checklist; prima le voci aperte. Sul telefono è una schermata (si apre dalla lente; tornando da una nota il testo resta), sul sito largo
  si scrive nella barra laterale (risultati da 2 lettere). Le schede non hanno una ricerca propria. Ogni risultato ha a sinistra l'icona del tipo o la
  posizione (numero e colore di priorità per le attività, posto tra le preferite per le opere completate), sotto il titolo il tipo e lo
  stato (per esempio «data fissa», «da vedere», «scaduta da 2 gg»; una bozza dice solo «In Inbox»), a destra stima, data o
  percentuale; le completate hanno data di completamento e spunta (`Spunta` in `ui/Icone.tsx`, la stessa delle caselle completate). Dalla
  ricerca non si completa: si apre la nota.
- **Tastiera:** Esc svuota il campo, chiude finestra o ricerca (nessuna scorciatoia per scrivere o cercare).
- **Aggiornamento:** ogni 10 minuti, all'avvio e al ritorno sulla finestra il sito confronta la sua versione con `/api/health`;
  se il server è più nuovo compare «Nuova versione X disponibile» con «Aggiorna» (toglie service worker e cache e ricarica; i
  dati locali restano). Codice: `lib/aggiornamento.ts`; non nell'APK.

## 4. Aspetto

### 4.1 Aspetto: tema, palette e colori (Impostazioni › Aspetto)

Lo stile grafico è **uno solo** (quello che si chiamava «Morbido»): note e riquadri come schede chiare con ombra, angoli grandi (16 px,
8 per le targhette), testate grigie, righe a altezza fissa (`data-righe=piatte`). Si scelgono solo tema e palette; tutto si salva sul
dispositivo e si applica con attributi di `<html>` (`web/src/lib/theme.ts`):

| Scelta | Valori | Attributo |
|---|---|---|
| Tema | Sistema, **Chiaro** (predefinito), Scuro | `data-theme` (`light`/`dark`) |
| Palette | Grafite, **Menta** (predefinita), Panna, Ghiaccio | `data-tinta` |

- **Colori personali e temi colore** (`web/src/lib/coloriPalette.ts`): sotto la scelta della palette ci sono i colori in uso nel tema
  chiaro o scuro attuale, con selettore e codice: sfondo, schede, superficie 2, testo, testo secondario, priorità media e alta. Gli altri
  seguono questi (superficie = schede, filetti = sfondo, primario = testo, primario tenue = superficie 2, priorità bassa = testo
  secondario). Un colore cambiato ha «↺» e c'è «Ripristina i colori di base». «＋ Nuovo tema colore» crea un tema con un nome copiando i
  colori in uso (chiaro e scuro); i temi compaiono sotto le quattro palette, si scelgono, si rinominano e si eliminano. I colori vanno
  come proprietà sul tag `<html>` (vincono sul foglio di stile); testo e sfondo vanno anche al «+» del widget e le schede alla barra di
  stato. Colori personali (chiave `coloriPalette`) e temi (chiave `temiColore`) si sincronizzano col server; il tema scelto è del
  dispositivo.
- I **colori delle priorità** sono gli originali in tutte le palette: grigio, giallo, rosso (#8A93A0 / #D9A400 / #D32F2F; in scuro
  #7B8493 / #F4C542 / #FF6B6B); si possono cambiare per palette in Aspetto. Le proposte per palette restano in
  `docs/mockup-priorita-tinte.html`.
- Il vecchio `colore` d'accento (Verde, Petrolio, Indaco, `data-accent`) resta nel codice ma non si sceglie più: l'accento lo
  decide la palette.
- **Barra di stato** dell'app Android: icone chiare o scure secondo il tema, sfondo uguale alla superficie della palette.

### 4.2 Icona dell'app

Stile «Casella»: fondo grafite #4B5058 con la casella di spunta bianca e la spunta grafite; sempre uguale, non segue la palette.
File: `web/public/icon.svg` (grande), `web/public/favicon.svg` (semplificata), `ic_launcher_background.xml` e
`ic_launcher_foreground.xml` (icona adattiva Android), `desktop/build/icon.svg` e `icon.png` (Windows, 512 px).

### 4.3 Componenti comuni delle liste

- **Icone dei tipi** (`ui/Icone.tsx`): una **forma piena** nel colore del testo della palette, con l'ombra sfumata dei pannelli, con i
  particolari bucati: targhetta a punta con la spunta per l'attività (la stessa della targhetta di posizione), montagne tonde col sole
  per l'esperienza, schermo col triangolino per lo svago (film, serie, giochi, libri e ricette hanno tutti questo), lampadina col «?»
  per la curiosità; il progetto è la cartella a due toni. La scheda Priorità è una fiamma.
  Le stesse nel tasto e nel menu del tipo, nelle righe, nelle schede in basso e (targhetta e lampadina) nel widget. Nelle
  opere già viste lo schermo ha dentro il numero al posto del triangolino.
- **Freccia** (`Freccia` in `ui/Icone.tsx`): una sola in tutta l'app, un triangolo pieno grande come il «Riprendi» della nota in corso,
  girato secondo il caso: in basso per le tendine, a destra per le righe che si aprono, in alto per richiudere, a sinistra per «Indietro».
- **Riga di una nota** (`Row` con `voce` in `ui/kit.tsx`, regole `.riga-a` in `styles.css`): altezza fissa 56 px, nessuna casella
  di stato. Da sinistra: **targhetta di posizione** (targhetta a punta piena col numero in classifica dentro, colore del livello: tre toni della palette;
  per curiosità, esperienze e svago l'**icona del tipo**), il **titolo** su una riga e sotto la
  targhetta delle note (se c'è del testo; piena con l'ombra, come quella della data), la **data** (targhetta piena con l’ombra, senza contorno: «entro 6 nov» per la scadenza, «5
  nov» per la data fissa, rossa da oggi in poi; la stessa nei risultati di ricerca, nella schermata «In corso», in quella di blocco e nel widget; `DataRiga`, `etichettaData` in `shared/dataNota.ts`) ed eventuali dettagli. A destra, in una colonna
  fissa di 72 px: se la nota è cominciata (in corso o in pausa) la **targhetta del tempo** (piena, senza contorno, con l'ombra delle
  schedine: il tempo lavorato su un fondo che si riempie da sinistra in proporzione alla stima, con un colore leggero; raggiunta la
  stima diventa tutta del colore del testo, per risaltare; senza stima resta vuota), altrimenti la **stima** scritta sottile. Formato dei tempi (`tempoCompatto` in `lib/util.ts`, uguale in `RigaFlat.java`): «59 min», «9 h 59», «24 h»,
  «47 h 30», «2 g 4».
- **Scorrimento della riga** (`ui/scorri.ts`, solo attività da fare o in pausa, in tutte le liste): in **tutte e due le
  direzioni** mette la nota «In corso»; una nota già in corso non si scorre. Per sicurezza non completa mai: «Fatta» si dà dalla
  scheda o dalla schermata a tutto schermo. Scatta oltre circa 96 px; nelle liste riordinabili solo col dito. Sul sito largo, se è
  aperta la finestra di una nota, si chiude.
- **Riga semplice** (`Row` senza `voce`: anteprime, classifica del bilanciatore, elenchi in Impostazioni): titolo, riga grigia
  (`meta`), parte destra libera e casella comandata da `done`/`onCheck`.
- **Sezione** (`Sezione`): ogni lista ha il suo titolo e a destra il numero di elementi («Da fare», «Da vedere», «Da approfondire»…).
- **Cartella di progetto** (`GruppoProgetto`): testata che apre il progetto, con da sinistra la percentuale di passi fatti (solo il numero, senza contorno), il
  nome e il tempo residuo (somma delle stime dei passi aperti, `stimaProgetto`); in Priorità solo il nome (`semplice`). Sotto, i
  passi come righe normali.
- **Margine** (`Margine`): percentuale con segno colorata col livello (`livelloMargine` in `shared/stima.ts`): verde fino a ±15%,
  ambra fino a ±30%, rosso oltre.
- **Feedback aptico** (`lib/haptic.ts`): vibrazione leggera a ogni tocco di pulsante, più marcata per «fatto». Nell'app Android il
  plugin `Haptica`, nel browser del telefono `navigator.vibrate`, sul computer nulla.
- **Animazioni** solo CSS; con «Riduci animazioni» nel sistema sono disattivate.

## 5. Schermate

### 5.1 Priorità (`screens/Oggi.tsx`)

Non promette un orario né di finire tutto in giornata: mostra le cose più prioritarie. La targhetta del margine sta in cima; i
gruppi sotto si ordinano (tenendo premuto e trascinando, o dalla maniglia) e si dimensionano in **Impostazioni › Pagina Priorità** (`shared/pagina.ts`, `screens/PaginaPriorita.tsx`,
chiave sincronizzata `pagina`): Routine di oggi, Attività, In arrivo, Curiosità, Esperienze, Svago, ognuno con quante note mostrare
(0 = nascosto; di base tutte le routine, 3 per gli altri, Svago nascosto). **Svago** propone opere da fare a caso, alternando le
sotto-sezioni accese. Il widget mostra gli stessi gruppi, nello stesso ordine e con gli stessi numeri. Con i valori di base, dall'alto:

- **Targhetta del margine** (fissa): «Stima più tempo» / «Stima meno tempo» / «Le stime sono corrette» con il margine colorato;
  toccata apre lo **storico del margine** (5.1.2).
- **Attività** (titolo col numero): quelle di `vistaOggi().fare` (7.7), con le note di uno stesso progetto sotto la sua cartella. Il numero è la
  posizione nella classifica unica. Le attività già avviate (in corso o in pausa, compresi i passi di progetto che non sono il prossimo) che non rientrano stanno dietro «Mostra N già avviate».
- **In arrivo:** attività con data fissa nei prossimi giorni, senza numero (targhetta a punta tratteggiata).
- **Esperienze** (sotto le curiosità, `esperienzeProposte`): fino a tre, diverse tra loro: una a caso tra le 5 con la data più prossima, una a caso tra le
  5 più vicine (posizione del telefono, che resta sul dispositivo; senza posizione, come di solito sul computer, il posto va a un'altra delle interessanti: restano sempre tre) e una a caso tra le 5 più interessanti. Il
  caso cambia a ogni apertura dell'app.
- **Curiosità** (titolo col numero): poche, a caso, cambiate a ogni apertura dell'app (7.13).
- Un tocco su una riga apre la scheda della nota. Sul telefono, solo offline o con modifiche in attesa, lo stato di
  sincronizzazione in fondo.

#### 5.1.1 Nota «in corso» a tutto schermo (`ui/InCorso.tsx`, `lib/focus.ts`, `lib/schermo.ts`)

Solo le **attività** si avviano (`avviabile` in `shared/sessione.ts`): curiosità, opere dello svago, ricette, progetti ed
esperienze si possono solo segnare fatte (niente «Inizia», scorrimento, «In corso» o «In pausa» nel menu degli stati; quelle rimaste
in corso o in pausa da prima tornano «da fare», `nonAvviabileDaFare`). Appena un'attività passa «in corso» (dalla scheda, dallo scorrimento della riga, dal widget, dall'orologio o
da un altro dispositivo) una schermata riempie lo schermo, su telefono, sito e app per computer.

- **Contenuto:** stato in alto; al centro titolo, tipo, progetto e scadenza, il **timer** grande e la barra del tempo sul previsto
  (rossa oltre la stima); se la nota ha del testo, le note sotto (la parte centrale scorre); in basso **Pausa** e **Fatta**. Testi
  × 1,2 rispetto all'app (pensati per il Nothing Phone 4a); sul sito largo colonna di 560 px.
- **Solo timer e barra:** dopo 5 secondi senza tocchi resta solo il timer (grigio, ingrandito al centro) con la barra sotto; sul
  telefono le barre di sistema si nascondono (modalità immersiva, plugin `Schermo`). Un tocco fa tornare tutto, senza premere i
  pulsanti.
- **Schermo sempre acceso** finché la schermata è aperta: flag `FLAG_KEEP_SCREEN_ON` e `keepScreenOn` della WebView (plugin
  `Schermo`, log col tag `MyTaskSchermo`) più lo Screen Wake Lock del browser, richiesto di nuovo ogni 20 secondi.
- **Uscita solo da Pausa o Fatta** (il tasto indietro del telefono non esce). **Pausa:** la schermata scende via e la nota passa «in
  pausa» (se il cronometro è già in pausa il pulsante è **Riprendi**). **Fatta:** schermo verde con «Fatta!» per 1,5 s, poi la nota
  è completata e si apre al centro il foglio del margine di stima; quando si chiude (da solo dopo circa 8 secondi, toccando fuori o
  con «indietro») si torna sempre alla pagina **Priorità**, senza note aperte sopra. Nessun'altra nota parte da sola.

#### 5.1.2 Storico del margine (`screens/StoricoMargine.tsx`)

Margine attuale grande con il giudizio («Stime giuste», «Un po' fuori», «Molto fuori») e una frase; barra di quante note sono state
giuste, medie o sbagliate; intervallo «Ultime 10» (di base) / «Ultime 30» / «Tutte» (`mytask.storico.quante`); grafico a barre
dello scostamento di ogni nota (righe tratteggiate a ±15%, colore del giudizio `livelloNota`, più chiare le note che pesano meno);
elenco con «stimato → reale», scostamento e peso della nota nel margine. Dati: `storicoNote`, `pesoNota` in `shared/stima.ts`.

### 5.2 Attività (`screens/Fare.tsx`)

La lista delle aperte ha il titolo «Da fare» col numero di attività. Niente filtri, sotto-schede né tempo totale. In cima il gruppo collassabile
**«Già fatte»** (`ui/GiaFatte.tsx`, come «Già visti» dello svago; `mytask.attivita.fatte`): attività e progetti completati, i più
recenti prima (`completate`).
Tutti i gruppi delle già fatte (Attività, Esperienze, Svago, Curiosità) sono **una scheda sola**: chiusa mostra il numero, il nome e la freccia; aperta
ha sotto il nome come sono ordinate, il pulsante tondo per richiudere e le righe fitte separate da una linea. Le righe sono
**a blocchi di 30** (50 in Svago), con «Mostra altro (n)» in fondo;
le righe **non sono barrate**. In Attività, Esperienze e Curiosità hanno solo il titolo e a destra la **data di completamento** (vuota se
completata «In passato»), senza targhetta, stima né scadenza, tutte della stessa altezza (`fatta` di `Row` in `ui/kit.tsx`).

- Le attività aperte (scadute comprese) in ordine di priorità (`listaAzioni`), con i passi dei progetti sotto la loro cartella (con il
  colore della priorità ereditata dal progetto, come nella pagina del progetto). Dopo, senza numero (targhetta a punta tratteggiata), le note con
  **data fissa futura** («a partire da»), dalla più vicina.
- In fondo le cartelle dei **progetti senza passi aperti**, per poterli aprire.

### 5.2.1 Esperienze (`screens/Esperienze.tsx`)

Scheda a parte. In cima «Già fatte» (`mytask.esperienze.fatte`), poi le esperienze aperte con il selettore d'ordine (ricordato in
`mytask.esperienze.ordine`): **Data** (con data poi senza), **Luogo** (una sezione per luogo), **Interesse**, **Per te** (7.8).

### 5.3 Svago (`screens/Scoprire.tsx`)

In alto cinque sotto-schede della stessa larghezza (Film, Serie, Giochi, Libri, Ricette; gli anime stanno in Serie). Niente
filtro per piattaforma. Le voci da fare compaiono in **ordine casuale**, nuovo a ogni ingresso nella scheda o nella sezione;
ogni riga ha l'icona del suo tipo (4.3).

**Già visti** («Già letti», «Già giocati», «Già fatte»…): subito sotto la scelta tra film, serie, giochi, libri e ricette, un gruppo
collassabile con le voci completate del tipo; aperto o chiuso resta com'era (`mytask.intrattenimento.fatti`). Il numero
è scritto da solo, senza riquadro (come in tutti i gruppi delle già fatte); aperto, ogni riga ha a sinistra solo il numero del posto e a destra la data di completamento. Sotto, la lista
delle voci da fare ha il suo titolo («Da vedere», «Da giocare», «Da leggere», «Da cucinare»). La posizione è solo quella scelta dall'utente: tenendo premuta una riga (o trascinandola col mouse) la si
sposta (`ordinaCompletati`, campo `ordine`, 0 = la preferita). Le opere mai spostate vengono dopo, le più recenti prima (quelle «In passato» per ultime)
(`completatiCollezione`). **In testa, con un «?» rosso al posto del numero**, ci sono le opere segnate «già viste» durante «Scopri»
(campo `daSmistare`, la più recente prima): non contano nella numerazione; aprendole dalla lista il «?» sparisce e l'opera va in fondo,
da mettere al suo posto con «Riordina». Il confronto «Meglio o peggio» usa come paragone solo le opere che hanno già un posto
(`confrontabili`): né quelle col «?» né quelle ancora da sistemare, che restano senza posizione finché non le si riordina (`daNumerare`).
La scheda aperta, salvando le altre modifiche, non tocca posizione e «?»: valgono quelli salvati.
Nella scheda di un'opera già vista (barra grigia «Nª preferita su N») c'è il pulsante **«Riordina»** (con almeno due opere
completate): apre il foglio «Meglio o peggio» (`ui/ConfrontoClassifica.tsx`, stato in `lib/confrontoClassifica.ts`). In alto c'è la
classifica, in basso la domanda «X è meglio o peggio di Y?». Per un secondo e mezzo si vede il posto di partenza dell'opera; poi la sua riga va a metà e a ogni risposta scorre nel posto
più probabile (la lista scorre con lei e i numeri cambiano); la barra verde segna i posti ancora possibili, gli altri si spengono e
l'opera del confronto è riquadrata (se è fuori dalla parte di classifica a schermo,
compare fissa sul bordo in alto o in basso, con una freccia). Le domande (`shared/classifica.ts`, con test), con 8 o più opere: le prime 3 sono ai
quarti della classifica (l'opera al 25%, al 50% e al 75%), le 2 dopo ai terzi di quello che resta, poi solo a metà, di metà in metà,
finché il posto è uno solo (con 100 opere circa 8 domande, con 169 circa 9). Ogni risposta è un voto e vince il posto che ne contraddice
meno, così una risposta data male al primo quarto viene smentita dalle altre. Si può tornare al confronto precedente. Alla fine l'ordine
si salva (`ordinaCompletati`), compare «N° su N» con di quanti posti è salita o scesa, dopo 2 secondi il foglio si chiude, il numero
nella scheda scorre fino al nuovo (`ui/Rullo.tsx`) e un avviso permette di annullare. Il foglio si apre da solo anche appena si segna
come fatta una ricetta, un film, un gioco, un libro o una serie (dopo il commento, se ci sono già altre opere completate dello stesso
tipo): «Annulla» la lascia in fondo alla classifica. In Svago, dentro il gruppo aperto (con almeno due opere), il pulsante
**«Riordina un film a caso»** (o «una serie», «un gioco»…) apre lo stesso foglio per un'opera già vista scelta a caso.

**«Cosa guardo stasera?»** (`ui/SceltaStasera.tsx`, regole in `shared/scelta.ts`): in Svago, sopra le voci da fare, quando sono almeno
due («Cosa gioco stasera?», «Cosa leggo?», «Cosa cucino?» nelle altre sezioni). Fino a **10** voci a caso si sfidano a duelli: si tocca
quella che si preferisce, che resta e affronta la successiva (10 voci = 9 duelli). «Questo no» la scarta e, se ce ne sono altre, ne
entra una nuova. Alla fine la scelta si può aprire, oppure «Rifai». Non salva niente e non tocca la classifica.

**«Scopri»** (in prova; `ui/Scopri.tsx`, regole in `shared/scopri.ts`): il pulsante in alto a sinistra di Svago, la stessa scelta a
duelli ma tra titoli presi da internet, di una categoria a caso (film, serie TV con gli anime, videogiochi; «Cambia categoria» passa
alla successiva). Ogni scheda ha locandina, anno, genere (per i giochi la piattaforma) e descrizione. In un giro da 10: film e serie 9
dal 1996 in poi e 1 di prima; giochi 5 PC, 2 Switch, 1 PS2, 1 3DS, 1 di un'altra console. «L'ho già visto» (vista, giocato) aggiunge il
titolo alle già fatte, in passato e senza data; «Questo no» lo scarta; in tutti e due i casi al suo posto ne arriva un altro dello
stesso gruppo. Il vincitore si può aggiungere alle cose da fare. I titoli già presenti nelle liste non si propongono.

**Catalogo di «Scopri»:** sono **note dell'account**, una per titolo (film, serie o videogioco), con il campo `catalogo`: la
descrizione è nelle note e la copertina tra gli allegati. Si sincronizzano come le altre su tutti i dispositivi, ma **non compaiono in
nessuna lista, ricerca, conteggio, widget o esportazione fatta dalle liste**: l'archivio locale le tiene a parte (`getCatalogo`,
`getItems` non le dà). Quando si segna un titolo («L'ho già visto», «Aggiungi») la sua nota diventa una nota normale, con **data di
creazione in quel momento**; «Annulla» la fa tornare di catalogo. Senza note di catalogo il pulsante «Scopri» non compare.
**Per riempirlo:** 1) `npm run catalogo` scarica 500 film, 250 serie, 100 anime e 500 videogiochi con le copertine in
`data/catalogo.json` (non va su GitHub), dopo aver scritto in `.env.catalogo` alla radice (ignorato da git) due righe: `TMDB_KEY=…`
(chiave o token di themoviedb.org) e `RAWG_KEY=…` (rawg.io/apidocs); 2) dalla console del sito in localhost, con l'accesso fatto, si
leggono il file e `caricaCatalogo` (`lib/catalogo.ts`). I titoli già caricati si saltano. Film e serie hanno le descrizioni in italiano
di TMDB; i giochi quella di Wikipedia italiana, se c'è, altrimenti quella inglese di RAWG. **Server, sito e app devono essere
aggiornati prima del caricamento**: una versione vecchia mostrerebbe le note di catalogo come normali. L'invio al server è a pezzi di
circa 4 MB (`shared/pezzi.ts`).

### 5.4 Curiosità (`screens/Curiosita.tsx`)

In cima il gruppo collassabile **«Già approfondite»** (`mytask.curiosita.fatte`) con le curiosità completate, le più recenti prima.
Poi le aperte, in ordine casuale nuovo a ogni ingresso nella pagina; targhetta con la lampadina e il «?», uguale per tutte. Le curiosità **non hanno stima né interesse** (dalla
0.128.0; i valori vecchi restano nei dati ma non si vedono).

### 5.5 Routine (`screens/Routine.tsx`, `shared/routine.ts`)

Le routine attive divise in **Oggi** e **Altri giorni**, in ordine di orario. La riga (`ui/RigaRoutine.tsx`) ha icona, titolo, orario in targhetta
(«07:30 – 08:00») e la casella di oggi; qui sotto ci sono anche i sette giorni (pieni quelli attivi, spuntati quelli fatti, contornato oggi); sul sito largo anche la griglia della settimana, dove si spunta qualsiasi
giorno. Quelle spente stanno in «Parcheggiate». In Priorità il gruppo **«Routine di oggi»** le mostra con la stessa riga, nei
loro giorni. Nella scheda: Attiva, **Dalle** e **Alle** (orario di inizio e di fine), **Giorni** (sette pulsanti; di base tutti) e, con un orario, **Promemoria**:
all'orario (di base), 5, 10, 15 o 30 minuti prima, 1, 2 o 3 ore prima, oppure nessuno. Sul telefono, con il promemoria acceso,
**Suoneria** apre il selettore di sistema (predefinita, silenziosa o un suono del telefono; `lib/suoni.ts`, `SuoniPlugin.java`, un canale
di notifica per suono). Con inizio e fine c'è **Blocco app** (7.15): nell'intervallo dei giorni scelti le app restano bloccate
finché non è spuntata, anche oltre la mezzanotte (`bloccaOra` in `shared/routine.ts`); la riga lo dice con una targhetta. Non hanno priorità, stato, cronometro né
posizione, e non sono nel widget.

### 5.6 Inbox, Completato (`screens/Secondarie.tsx`)

- **Inbox:** note da smistare, la più recente prima; si smistano aprendole e scegliendo il tipo.
- **Completato:** note fatte o saltate (non routine né passi), con filtro per tipo e sezioni per mese; in fondo «In passato» per quelle completate senza data.

### 5.7 Impostazioni

Voci in un elenco unico, senza intestazioni di gruppo; in fondo la versione.

- **Pagina Priorità:** sezione 5.1.
- **Sezioni** (`screens/Sezioni.tsx`, `lib/sezioni.ts`): un interruttore per Attività e progetti, Esperienze, Curiosità, Routine e, per
  lo Svago, Film, Serie TV e anime, Giochi, Libri, Ricette. Una sezione spenta sparisce da scheda, liste, Priorità, ricerca, conteggi,
  widget, notifiche e «Scopri», e non si può assegnare a una nota; le sue note restano salvate (l'interruttore dice quante sono
  nascoste) e tornano riaccendendola. Priorità c'è sempre; Svago sparisce se sono spente tutte le sue sotto-sezioni. La scelta si
  sincronizza (chiave `sezioni`).
- **Aspetto:** sezione 4.1.
- **Notifica del timer:** 7.12.
- **Account:** email, ultima sincronizzazione (lo stato compare solo se si è offline, si sincronizza o ci sono modifiche da
  inviare), riepilogo delle voci locali (totali, per tipo, possibili doppioni), versione dell'app e del server (con avviso se
  diverse), «Cambia password» (attuale, nuova, ripeti; minimo 5 caratteri), codice per l'orologio (crea, sostituisci, revoca), «Scarica MyTask per Windows» (solo sul sito), esci.
- **Bilanciatore della priorità** (`PesiPriorita`): quattro cursori (data di scadenza, importanza, tempo stimato, età; riportati a
  somma 100%, di base 45/35/10/10), due curve (scadenza ed età) con il punto da trascinare per la curvatura, «Ripristina» e
  l'anteprima delle prime 15 attività. Si sincronizza (chiave `bilanciatore`, `lib/pesi.ts`) e cambia subito ordine, colori e
  widget.
- **Bilanciatore del margine** (`PesiMargine`, `ParametriMargine` in `shared/stima.ts`): tre grafici con i punti da trascinare
  (`ui/CurvaModificabile.tsx`). **Età:** giorni a metà peso (3-100, di base 21) e peso a 120 giorni. **Lunghezza:** fino al primo
  punto (di base 22 min) le note contano 0,6×, dal secondo (118 min) 1,4×. **Errore:** peso di una nota giusta (70%) e di una molto
  sbagliata (15%) e l'errore attorno a cui avviene la discesa (25%). Si sincronizza con la chiave `bilanciatoreMargine`
  (`lib/pesiMargine.ts`). Sotto, il margine risultante e il peso delle ultime 15 note.
  In cima, l’interruttore **«Nascondi il margine di stima»** (`lib/margineNascosto.ts`, chiave sincronizzata `margineNascosto`): acceso,
  il margine non compare da nessuna parte (targhetta di Priorità e quindi lo storico, percentuali nella scheda e nella scelta del
  tempo, pulsante di correzione della stima, foglio di fine lavoro) e la pagina mostra solo l’interruttore. Il calcolo resta.
  Il foglio di fine lavoro si apre solo dalla schermata «in corso», con il solo tempo impiegato.
- **Versione:** toccandola si aggiorna se il server ne ha una più nuova.

### 5.8 Cattura rapida (`screens/Capture.tsx`)

Il «+» del telefono apre «Cosa ti è venuto in mente?» (sul sito si scrive nel campo della barra laterale). Il testo **non viene
interpretato**: «Salva in Inbox» (o Invio) crea una nota **non assegnata** (tipo `nota`, `inbox: true`); «Salva e apri» la salva e
apre la sua scheda. Mentre si scrive compaiono le note con le stesse parole **nel titolo** (non in note, genere o altri campi),
anche in forme diverse (`cercaSimili` in `shared/views.ts`: la radice vale solo all'inizio di una parola, articoli e
preposizioni non contano); le righe sono le stesse della ricerca (`ui/RigaNota.tsx`). Dettatura dove il browser la offre. Funziona offline. La stessa cattura c'è nel widget (8.5).

## 6. Scheda di una voce (`screens/ItemDetail.tsx`)

Salva da sola 500 ms dopo l'ultima modifica e all'uscita; non salva senza titolo. Dall'alto:

1. **Blocco della priorità** (collassabile, chiuso di base, `mytask.prio.aperta`): fascia piena nel colore del livello, con
   l'ombra, senza contorno e con il testo nero nei due temi (in chiaro la priorità bassa ha un grigio più chiaro): posizione
   grande («3°»), «su 28» e il livello (sul sito largo allineata alle schede sotto, 22 px dai bordi della finestra); aperta,
   sotto ci sono le quattro barre (scadenza, importanza, tempo, età) e il punteggio su 100.
   **Opera già vista** (svago o ricetta completata): al posto della priorità una barra grigia con lo schermo e dentro la
   posizione tra le preferite del tipo («2ª preferita su 14 film già visti», `posizioneCompletato`); sotto solo titolo, note e
   cronologia.
2. **Titolo** (va a capo da solo, al centro in altezza) con a destra un **tasto quadrato del tipo** (icona e nome; apre il menu dei
   tipi). Per lo svago la sezione (Film, Serie, Gioco, Libro, Ricetta) è una pillola sotto il tasto. Tipi: Attività, Progetto,
   Esperienza, Routine, Svago, Curiosità (solo quelli delle sezioni accese). Una nota non assegnata dell'Inbox, aperta, diventa di base un'attività.
3. **Campi per tipo:**
   - **Attività** e **Progetto:** Progetto (solo attività; tendina, «Nessuno»), Importanza (a doppio livello, `ImportanzaDoppia`; non per un passo, che eredita quella del progetto),
     **Tempo stimato** (solo attività; rotelle di `CampoTempo`) con margine e suggerimento «Usa». In fondo, su una riga sola, **Data**: il selettore «Entro il» / «Dal» (`tipoData`, solo con una data) e la data. Con una data compare il gruppo
     **Promemoria** (7.11), con «Da» (i giorni prima) e «Alle» affiancati.
   - **Correzione e blocco della stima:** sotto il tempo stimato un pulsante applica la correzione proposta dal margine («Aumenta
     la stima del 20%»); applicata sparisce (`stimaCorretta`) finché la stima non cambia a mano. Quando il tempo lavorato arriva a
     metà della stima il campo si blocca col lucchetto (a due toni, `Lucchetto` in `ui/Icone.tsx`) (`stimaBloccata` in `shared/sessione.ts`).
   - **Progetto:** i **passi** («Passi · X su Y»), note vere riordinabili trascinando (dalla maniglia; pressione lunga di 380 ms
     col dito; trascinamento col mouse); «Aggiungi un passo» crea una nota in fondo (7.5).
   - **Esperienza:** Data, Interesse, **Luogo** (`zona`, con i luoghi già usati come chip) e «Apri in Google Maps».
   - **Curiosità:** nessun campo proprio.
   - **Svago** (film, serie, giochi, libri, ricette): nessun campo proprio, solo titolo, note e cronologia.
4. **Note** con «Link» e «Immagine» nella riga del titolo: link apribili e rimovibili; immagini ridotte (lato 960 px, JPEG,
   circa 70 KB ciascuna e 130 KB per voce, perché sul server una voce pesa al massimo 200 KB), salvate in `immagini`.
5. **Cronologia:** Creata, **Tempo lavorato** («42 min su 1 h 20 min», con barra; per un progetto è la somma del tempo lavorato sui suoi passi), In corso dal e, per una nota fatta, **Completata**
   (toccandola si sceglie un altro giorno o **«In passato»**, per esempio un film visto anni fa: `cambiaCompletamento`, campo
   `completatoInPassato`, senza giorno né ora; un nuovo completamento o la riapertura lo azzerano),
   Tempo trascorso (dalla creazione al completamento, con una sola unità: «12 min», «18 ore», «33 giorni»), Tempo impiegato
   (con la stima) e commento.
6. **Elimina** (cancellazione logica).
7. **Barra in fondo:** «Fatta» pieno nel colore primario a sinistra; a destra, solo per le attività, «▶ Inizia» (nota mai partita)
   o «↻ Riprendi» (già iniziata), a contorno. Tenendo premuto «Fatta» si apre il menu di tutti gli stati (`StatoMenu`). Una nota fatta ha
   solo «Riapri». I progetti non hanno stato proprio (dipende dai passi). «Inizia», «Riprendi» e «Fatta»
   chiudono anche la nota, su telefono e computer: si passa alla schermata «in corso» o al foglio di fine lavoro (restano aperte
   le opere dello Svago, per il voto). Lo stesso vale mettendo in corso un passo di un progetto scorrendo la sua riga. Lo stato
   nuovo non viene riscritto dal salvataggio all'uscita.

**Tempo stimato** (`ui/CampoTempo.tsx`): non si scrive a mano; un foglio con tre rotelle (giorni 0-30, ore 0-23, minuti a passi di
5). Oltre 24 ore compare l'avviso «Più di un giorno di lavoro» con il collegamento «Passa a progetto».

**Commento:** segnando fatto un film, un libro, un gioco o simili si apre «Com'è andata?» con la data (di base oggi, si può cambiare, oppure il tasto **«In passato»** per una cosa fatta tempo fa senza data) e un commento facoltativo. Niente voto:
conta l'ordine delle preferite in «Già visti» (i voti vecchi restano nei dati ma non si vedono).

**Avanzamento del progetto** (`ui/AvanzamentoProgetto.tsx`): completando un passo si apre per circa 4 secondi il pannello del
progetto con la barra che avanza, poi si richiude.

## 7. Regole

### 7.1 Modello dati (`Item` in `shared/types.ts`)

Un'unica tabella con un campo `tipo`. Sul server ogni voce è un documento JSON con un numero di sequenza; sul dispositivo sta in
IndexedDB. Obbligatori: `id`, `tipo`, `titolo`, `stato`, `creato`, `aggiornato`.

| Campo | Note |
|---|---|
| `tipo` | azione, progetto, esperienza, routine, film, serie, gioco, libro, ricetta, curiosita; `nota` = non assegnata (Inbox). I tipi che non esistono più (persona, game design) si eliminano all'avvio (`eliminaTipiRimossi`); «anime» diventa serie (`animeInSerie`) |
| `stato` | `da_fare`, `in_corso`, `in_pausa`, `fatto`, `saltato` (conta come fatta), `parcheggiato` (solo nei dati vecchi: l'archiviazione non esiste più e le note rimaste archiviate si eliminano all'avvio, `eliminaArchiviate`). «Scaduto» non è uno stato |
| `creato`, `aggiornato` | millisecondi; `aggiornato` decide chi vince nella sincronizzazione |
| `eliminato` | cancellazione logica, così arriva agli altri dispositivi |
| `inbox` | catturata ma non smistata |
| `note`, `link[]`, `immagini[]` | link anche a Seafile; immagini come testo `data:` ridotte |
| `inizio`, `fine`, `oraInizio`, `oraFine`, `tipoData` | date YYYY-MM-DD e orari HH:MM; la data è `fine`, altrimenti `inizio`; `tipoData` = `scadenza` (di base) o `fissa` |
| `promemoriaGiornaliero`, `oraPromemoria`, `insisti`, `promemoria[]`, `ricorrenza` | notifiche (7.11) e ricorrenza ogni N giorni/settimane/mesi/anni |
| `importanza` (1-5, anche decimali), `sforzoMin`, `durataRealeMin`, `stimaCorretta` | stima in minuti e tempo reale misurato |
| `interesse` (1-5) | esperienze |
| `padreId`, `ordine` | un passo ha il progetto come padre e una posizione (0 = il primo); un'opera già vista ha in `ordine` la posizione tra le preferite |
| `checklist[]` | solo obiettivi dei giochi (le checklist dei progetti diventano passi) |
| `zona`, `linkMaps` | esperienze: luogo e link Google Maps |
| `piattaforma`, `consigliatoDa`, `conChi`, `durataMin`, `genere`, `mood`, `energia`, `pagine` | non più usati: la migrazione `senzaCampiSvago` li svuota nelle note dello svago |
| `arricchitoIl`, `descrittoIl` | quando si è cercato su internet |
| `voto`, `commento`, `completatoIl`, `completatoTs`, `completatoInPassato` | completamento (`completatoInPassato`: completata in un momento passato senza data; il voto non si chiede né si mostra più) |
| `lavoratoMs`, `inCorsoTs` | tempo lavorato col cronometro; quando è passata «in corso» |
| `log[]` | giorni in cui una routine è stata fatta o una voce ricorrente completata |
| `suoneria` | routine: suono del promemoria sul telefono (assente = predefinito, `uri` vuoto = silenzioso) |
| `orario`, `orarioFine`, `giorni[]`, `anticipoMin` | routine: ora di inizio e di fine, giorni della settimana (0 = lunedì; assente = tutti), minuti di anticipo del promemoria (-1 = nessuno) |
| `rigida`, `persone[]`, `area`, `luogo` | non più usati: restano nei dati vecchi senza effetto |

### 7.2 Priorità (`shared/priority.ts`)

Un **punteggio da 0 a 100** (`score`) decide **ordine e colore**. È la somma pesata di quattro componenti da 0 a 100; i pesi
(`PesiPunteggio`, di base **45% scadenza, 35% importanza, 10% tempo stimato, 10% età**) e le curve si regolano nel bilanciatore.

- **Data** (`urgency`): con la **scadenza** l'urgenza è esponenziale: scaduta o oggi 100; da 30 giorni prima sale secondo
  `(e^(k·x) − 1) / (e^k − 1)` con x = 1 − giorni/30 e k la curvatura (di base 4: 7 giorni 38, 3 giorni 66, domani 87); oltre 30
  giorni o senza data 0. Con la **data fissa**: oggi e oltre 100, domani 60, entro 3 giorni 40, entro 7 giorni 20, oltre 0.
- **Importanza** da 1 a 5 (di base 3) riportata su 0-100; un passo eredita quella del progetto.
- **Tempo stimato:** fino a 15 min 100, fino a 30 min 60, fino a 60 min 30, oltre 0; senza stima 30.
- **Età** (`puntiEta`): stessa curva con x = giorni/60 e la curvatura dell'età (di base 3: 30 giorni 18, da 60 giorni 100). Per le
  cose brevi (stima fino a 30 min) x = giorni/21. Per un passo di progetto i giorni si contano dall'ultimo passo chiuso del progetto
  (`avanzatoTs`, scritto dalla migrazione `avanzamentoProgetti`), se è più recente della creazione: conta da quanto è fermo.
- **Un parametro forte basta per il rosso** (`spintaComponente`): il punteggio è il più alto tra la somma pesata e la spinta della
  componente più forte (0 sotto 50, poi in linea retta fino a 80 punti a 100). Un parametro con peso 0 non spinge. **L'età non
  spinge:** conta solo nella somma, quindi da sola non fa diventare rossa una nota.
- **Colore** (`livelloPriorita`, `livelloDaPunteggio`): rosso da 60, ambra da 35, grigio sotto.
- **Ordine** (`chiavePriorita`): punteggio, poi scadenza più vicina, importanza più alta, nota più vecchia.
- **Classifica unica** (`classificaPriorita`, `posizionePriorita` in `shared/views.ts`): sempre sull'insieme completo, con ogni
  attività aperta e i passi uno per uno; dentro un progetto i passi restano nell'ordine scelto. Il numero di una nota è lo stesso
  ovunque (Priorità, Attività, passi, scheda, widget). Esperienze, curiosità, Inbox e progetti senza passi non hanno posizione.
- Lo svago non ha punteggio: le voci da fare sono in ordine casuale, le già viste nell'ordine scelto dall'utente.

Esempi con i valori di base (nota creata oggi): scade oggi e importanza 3 → 80; importanza 5 senza data → 80; importanza 4 → 40;
importanza 3 → 21; importanza 3 e scadenza tra 5 giorni → 43.

### 7.3 Stati di una nota (`cambiaStato` in `web/src/lib/actions.ts`)

- «Fatta» passa sempre da `completaVoce` (commento dello svago, durata misurata, ricorrenze, avanzamento dei progetti, messaggio con «Annulla»);
  riaprire usa `riapri`.
- Passando «in corso» si salva `inCorsoTs`. **Una sola nota «in corso» alla volta:** la precedente passa «in pausa»
  (`lasciaInCorsoSolo`) tenendo il tempo lavorato.
- Le scadute restano nelle liste con la data rossa.

### 7.4 Stima e margine (`shared/stima.ts`)

- **Margine:** il tempo da aggiungere alle tue stime, con segno (tra −50% e +150%; senza note 0%). È la **media pesata** degli
  scostamenti (reale − stimato, in proporzione alla stima) delle note completate con stima e tempo reale; peso = **età ×
  lunghezza × errore**, con le curve del bilanciatore del margine. `livelloNota` giudica la singola nota anche dai minuti.
- **Stima per titoli simili:** per una nuova nota si cercano fino a 5 attività simili già fatte e si propone la mediana dei loro
  tempi reali («Usa»).
- **Tempo misurato dall'app:** il tempo reale (`durataRealeMin`) è quello del cronometro (`lavoratoMs`, almeno 30 secondi). Senza
  cronometro non si registra nulla. Dopo il completamento: «Fatto in 1 h 30 (stimati 2 ore)» e il foglio del margine
  (`ui/CompletamentoSheet.tsx`).
- **Note senza stima** (attività, curiosità, esperienze): completandole si apre un foglio con tre blocchi che compaiono uno alla
  volta, ognuno animato: **completate oggi** (il numero scatta di uno, «una in più di ieri», «+1»), **questa settimana** (sette
  pallini, quello di oggi si riempie) e **rispetto alla tua media** (barre di oggi e della media delle ultime 4 settimane, con
  l'etichetta «sotto la media», «in media» o «+20%»). Si contano attività, progetti, curiosità ed esperienze completate, non le opere
  dello Svago né quelle «in passato» (`shared/giornata.ts`, con test). Dura 8 secondi, si chiude anche toccandolo; si resta dove si
  era, tranne dalla schermata «in corso», che torna a Priorità.

### 7.5 Progetti e passi

1. Un solo livello: un passo non ha figli.
2. In Priorità non compare il progetto ma i suoi passi, con importanza e data ereditate (`withInheritance`; la data del progetto vale anche se è salvata come data d'inizio); un progetto senza
   passi aperti non compare.
3. Avanzamento («3 su 8») sempre calcolato dai passi.
4. **Ordine = priorità e dipendenza:** un passo non ha priorità più bassa dei successivi (`punteggioEffettivo`).
5. Ogni passo è una nota vera (`padreId`). Le vecchie righe di checklist dei progetti diventano passi all'avvio e a ogni
   sincronizzazione (`checklistInPassi`).
6. Completare l'ultimo passo non chiude il progetto.

### 7.7 Cosa compare in Priorità (`vistaOggi` in `shared/views.ts`)

1. **Attività:** sempre le prime **3** (`MAX_OGGI`) della classifica unica, anche con scadenza futura, mai di più; se c'è
   un'attività in scadenza entro 7 giorni (`GIORNI_SCADENZA_VICINA`) o già scaduta è sempre tra le tre (prende il posto della
   terza), tranne una nota con la **data fissa** ancora futura («dal giorno»), che oggi non si può fare. Le già avviate che restano fuori finiscono in `avviate` (mostrate a richiesta).
2. **In arrivo** (`inArrivo` in `shared/dataNota.ts`): attività con **data fissa** nel futuro entro 7 giorni e non iniziate, al
   massimo 3, fuori dalla classifica (nessun numero, anche nel widget). In Attività compaiono tutte, in fondo, a qualsiasi distanza. Dal giorno della data rientrano.
3. **Curiosità:** **3** (`MAX_CURIOSITA_OGGI`), a caso (7.13).
4. Non compaiono: progetti (solo i loro passi), esperienze senza data, note in Inbox.

Il widget usa lo stesso elenco.

### 7.8 Esperienze «Per te» (`shared/esperienze.ts`)

Punteggio: **interesse** 40%, **data più vicina** 35%, **distanza** 25% (100% sul posto, circa metà a 20 km); senza posizione o
luogo interesse e data pesano metà ciascuno. **Posizione:** chiesta al telefono, resta sul dispositivo, vale 10 minuti.
**Luoghi:** coordinate dal link Google Maps o cercate per nome su OpenStreetMap (Nominatim, una richiesta al secondo), ricordate in
`mytask.luoghi` (i «non trovato» si riprovano dopo 7 giorni).

### 7.10 Arricchimento da internet (`shared/arricchimento.ts`, `web/src/lib/arricchimento.ts`)

Per film, serie, giochi e libri con le note vuote l'app cerca in background una breve descrizione (le prime frasi di
Wikipedia, trovata tramite Wikidata; solo il titolo va su internet) e la mette nelle note. Nessun altro campo: le note dello svago
hanno solo titolo, note e cronologia, e la migrazione `senzaCampiSvago` svuota interesse, piattaforma, genere, mood, energia, durata e
pagine rimasti nei dati. Una voce alla volta con una pausa; `descrittoIl` ricorda la ricerca.

### 7.11 Promemoria e notifiche

- **Tipo di data** (`shared/dataNota.ts`): la **notifica quotidiana** (`promemoriaGiornaliero`, all'ora scelta, di base 7:00) è
  accesa di base per attività e progetti. **A scadenza** parte N giorni prima (di base 7) fino alla data («Scade tra 3 giorni»,
  «Scade oggi»); **con la data fissa** dal giorno stesso («Da fare oggi · 16:30»). Dopo la scadenza (non con la data fissa) il testo
  propone di dividere l'attività in un progetto (`testoPromemoria`). `haNotificaIl` decide i giorni con notifica.
- **«Ripeti finché non spunto»** (`insisti`, acceso di base con una data): dopo la data una notifica al giorno finché la nota non è
  fatta. I vecchi promemoria «N giorni prima» (`promemoria[]`) restano attivi ma non si impostano più.
- **Progetti finiti:** un progetto con tutti i passi chiusi non manda più notifiche di data, anche se non è stato chiuso a mano;
  nemmeno i passi di un progetto chiuso o eliminato (`progettoFinito`).
- **App Android:** notifiche locali programmate nel telefono per i prossimi 14 giorni (`shared/pianifica.ts`; `lib/native.ts`),
  anche ad app chiusa e senza rete; si riprogrammano a ogni modifica (2 s di attesa) e al ritorno nell'app.
  Di ogni nota resta a schermo **una sola notifica**: la nuova toglie la precedente (gruppo `voce:<id>`; la rimozione è aggiunta al
  plugin da `web/scripts/patch-notifiche.mjs`, che gira da solo prima di `npx cap sync`).
- **Sito e app per computer:** `Notification` del browser finché la pagina è aperta (`lib/reminders.ts`, controllo ogni 30 s).

### 7.12 Sessione di lavoro (`shared/sessione.ts`, `web/src/lib/sessione.ts`)

Un solo cronometro alla volta. Stati: **ferma**, **lavoro**, **pausa**. Il tempo si accumula in `lavoratoMs` e alla fine diventa il
tempo reale che affina stima e margine.

- **Avvio:** parte da solo quando una nota passa «in corso»; una nota «in corso» arrivata da un altro dispositivo lo fa partire
  all'apertura della schermata a tutto schermo. Dal widget «Inizia» parte sulla nota in corso o sulla prima della lista.
- **Completare** la nota del cronometro chiude la sessione: nessun'altra nota parte da sola. Mettere a mano «in pausa» la nota del
  cronometro chiude la sessione (`fermaSessioneSe`).
- **Controllo periodico:** dopo 45 minuti senza conferme «Stai ancora lavorando?» (anche come notifica su Android): «Sì», «Ho smesso
  15/30/60 minuti fa» (il tempo conta fino a lì e la sessione va in pausa) o «Ho finito di lavorare» (`ui/ControlloSessione.tsx`).
- **Notifica periodica del timer** (Impostazioni › Notifica del timer): attiva di base, ogni 1, 2, **5**, 10, 15 o 30 minuti
  dall'inizio del tratto in corso. Su Android notifiche locali programmate in anticipo fino a tre ore (canale `timer`,
  `istantiPromemoriaTimer`, `lib/promemoriaTimer.ts`); su sito e app per computer solo a pagina aperta (`lib/notificaTimerSito.ts`).
- **Coerenza:** se la nota viene eliminata o completata altrove la sessione si chiude.
- **Sincronizzazione:** la sessione viaggia come impostazione (`sessione`, vince la più recente); `lavoratoMs` con le voci.

### 7.13 Curiosità a caso (`curiositaDaSmaltire` in `shared/views.ts`)

Le curiosità non hanno punteggio. In Priorità **3 a caso**, scelte di nuovo **a ogni apertura dell'app** (anche al ritorno
dallo sfondo): un seme casuale (`web/src/lib/semeCuriosita.ts`, `useSemeCuriosita`) che vale per la pagina e per il widget finché
l'app resta aperta; completandone una subentra un'altra senza rimescolare. Quelle già iniziate restano sempre.

### 7.15 Modalità «Blocco app» (`shared/blocco.ts`, solo Android)

Per un'**attività** con una data passata, di oggi o di domani, la scheda ha l'interruttore **Blocco app** (campo `costringimi`,
`ui/SenzaDistrazioni.tsx`). Sul telefono, in **Impostazioni › Blocco app** (`screens/Distrazioni.tsx`), si scelgono le **app bloccate** (con la loro icona; una per una o «Tutte le app»), il permesso e dopo quanti **minuti di lavoro** (5, 10, 15, 25;
di base 10) si sbloccano: sono impostazioni di quel telefono. Sito e app per computer salvano solo l'interruttore.

- **Routine:** la schermata di blocco di una routine ha «✓ Fatta», «Apri la routine» e «Non adesso»; non ci sono minuti di lavoro da fare,
  e l'ora libera guadagnata con un'attività non la sblocca. Ha la precedenza sulle attività.
- **Permesso:** il blocco è un servizio di accessibilità (`BloccoServizio.java`) che l'utente attiva a mano; vede solo quale app
  passa in primo piano. MyTask, impostazioni, telefono e messaggi non si bloccano mai.
- **Schermata di blocco** (`ui/Blocco.tsx`): aprendo un'app scelta si apre MyTask con la nota (quella sotto il cronometro,
  altrimenti la più scaduta), «Faccio N minuti» (va «in corso» e parte il cronometro), «Sposta la data», «Spezza in passi»
  (diventa un progetto) e «Lascia perdere» (toglie la data).
- **Anche a app già aperta:** finché un'app scelta resta davanti il servizio la ricontrolla ogni 5 secondi, quindi il blocco
  torna appena finisce il tempo libero.
- **Sblocco:** lavorati i minuti richiesti le app sono libere per un'ora; poi servono altri minuti. Completare la nota toglie il
  blocco.
- **«Non adesso»:** chiede il motivo (aggiunto alle note della voce), fa aspettare 30 secondi, il doppio a ogni rimando dello
  stesso giorno fino a 5 minuti, poi libera le app per 10 minuti.

### 7.14 Sincronizzazione e offline

- I dati vivono nel dispositivo (IndexedDB: voci, coda delle modifiche, `auth`, `since`); l'interfaccia legge l'archivio locale.
- `POST /api/sync` con `since`, le modifiche in coda e le impostazioni; il server risponde con le voci cambiate, `seq` e le
  impostazioni. Parte 1,2 s dopo una modifica, al ritorno della rete o in primo piano e ogni 60 s. Un 401 cancella il token ma
  lascia i dati.
- Conflitti risolti **per voce** con la modifica più recente (`aggiornato`). Cancellazioni logiche.
- Il database sul NAS è il riferimento; il server ne salva una copia al giorno (ultime 14). Niente esportazione JSON dall'app.
- **Prima si aggiornano i dati, poi il resto** (`web/src/lib/aggiornati.ts`, `ui/PrimaAggiorna.tsx`): all'avvio, e tornando nell'app dopo
  più di 10 minuti, la schermata «Aggiorno i dati…» copre l'app finché non sono arrivati i dati dal server; se non arrivano c'è «Riprova»
  o «Continua senza aggiornare», e senza rete l'app si usa subito. Senza una sincronizzazione riuscita negli ultimi 150 secondi nessuna
  modifica automatica parte (migrazioni, descrizioni da Wikipedia, chiusura del timer): altrimenti un dispositivo fermo da tempo
  risalverebbe le sue copie vecchie come nuove. Le azioni in coda dal widget aspettano il primo scaricamento (al massimo 10 secondi).
- **Migrazioni** dopo ogni sincronizzazione riuscita (`web/src/lib/migrazioni.ts`, `shared/migrazioni.ts`): le note dei tipi che non esistono più si eliminano, persone e checklist
  non dei progetti passano nelle note, le checklist dei progetti diventano passi, le note in Inbox create come attività e mai
  toccate tornano «non assegnate», le opere dello svago e le ricette perdono data, scadenza e promemoria (`senzaDataSvago`: non
  hanno date e risultavano scadute).

## 8. Architettura

| Parte | Scelta |
|---|---|
| Hosting | Container Docker sul NAS; immagine costruita da GitHub Actions (`ghcr.io/jstplink/mytask`), il NAS la scarica |
| Backend | Node.js 24, Fastify, SQLite integrato (`node:sqlite`); TypeScript eseguito direttamente, senza compilazione |
| Frontend | React + Vite, PWA con IndexedDB e service worker |
| App Android | Capacitor (la web app impacchettata) con notifiche locali e widget |
| App Windows | Electron (`desktop/`) |
| Orologio | Mini-app Zepp OS (`orologio/`) |
| Accesso | Email e password (almeno 5 caratteri; si cambia da Impostazioni > Account con `POST /api/auth/password`, che chiude le altre sessioni); HTTPS e accesso da fuori tramite **Cloudflare Tunnel** |

### 8.1 Server (`server/src`)

- **Multiutente** (dalla 0.125.0): voci e impostazioni hanno un proprietario (`user_id`). Un account nuovo si crea dalla pagina di
  accesso (`POST /api/auth/registra`) solo se `MYTASK_REGISTRAZIONE=true` (di base spento; `/api/health` lo dice); se si entra con
  un account diverso da quello sul dispositivo, i dati locali vengono tolti (con conferma) e restano sul server.
- `config.ts`: variabili d'ambiente (`MYTASK_EMAIL`, `MYTASK_PASSWORD`, `MYTASK_REGISTRAZIONE`, `MYTASK_PORT`, `DATA_DIR`,
  `CORS_ORIGINS`…). `index.ts`: apre il database, ne fa una copia subito e ogni 24 ore (ultime 14). `db.ts`: documenti JSON con
  numero di sequenza, tabelle utenti, sessioni e `settings`. `auth.ts`: scrypt, token salvati come hash SHA-256, al massimo 8
  tentativi sbagliati ogni 15 minuti.
- `app.ts`: `GET /api/health` (versione), `POST /api/auth/login`, `/logout`, `/registra`, `GET /api/me`, `POST /api/sync`, le rotte
  dell'orologio (`/api/orologio/stato`, `/api/orologio/comando`, codice dedicato) e l'interfaccia web compilata. Sessioni di 180
  giorni; una voce pesa al massimo 200 KB; intestazioni di sicurezza su ogni risposta. CORS per `https://localhost`,
  `http://localhost`, `capacitor://localhost` e `CORS_ORIGINS`.
- `orologio.ts`: stato del timer e comandi (pausa, riprendi, completa) eseguiti sul server con le regole di `shared/sessione.ts`;
  il telefono li riceve alla sincronizzazione successiva.

### 8.2 Web (`web/src`)

Vedi la mappa (sezione 1). `App.tsx` tiene la pila di «istantanee» (scheda, schermate, finestre) e sceglie il layout stretto o
largo a 900 px. Gli store a eventi (`toast`, `avanzamento`, `completamento`, `recensione`, `statoMenu`) si leggono con gli hook
`use…` di `lib/hooks.ts`. L'indirizzo del server sta in `localStorage` (vuoto sul sito, assoluto nell'APK; `lib/api.ts`). La
versione (`web/src/version.ts`) arriva dal `package.json` principale.

### 8.3 App Android e costruzione

- **Capacitor:** la web app impacchettata in `web/android`; al primo accesso chiede l'indirizzo del server (`shared/indirizzo.ts`).
- **Codice nativo** (`web/android/app/src/main/java/app/mytask/android`): `MainActivity` registra i plugin `Haptica`, `Widget` e
  `Schermo`; poi i widget (8.5), `NotaRapidaActivity` e `AzioneActivity`. Manifest: `INTERNET` e posizione (per «Per te»).
- **Costruzione (sempre in locale):** Java 21 in `C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot`, SDK in
  `C:\Users\plink\AppData\Local\Android\Sdk` (`adb` in `platform-tools`). Passi:
  1. `JAVA_HOME` al JDK 21, `ANDROID_HOME` all'SDK, `MYTASK_VERSION_NAME=x.y.z` e
     `MYTASK_VERSION_CODE=900000 + x*10000 + y*100 + z` (il codice non può scendere: il telefono rifiuta il «downgrade»).
  2. In `web`: `npm run build`, poi `npx cap sync android`.
  3. In `web/android`: `./gradlew --no-daemon assembleRelease` (circa 2 minuti). L'APK è in
     `web/android/app/build/outputs/apk/release/app-release.apk`, firmato con la chiave pubblica del repository.
  4. `cap sync` modifica `web/android/app/capacitor.build.gradle` e `web/android/capacitor.settings.gradle`: dopo la build si
     ripristinano con `git checkout`.
  5. `adb devices` (il nome del telefono cambia), poi `adb install -r app-release.apk`. Se il debug wireless non si collega
     (errore 10013, «protocol fault», codice scaduto) si usa il cavo USB o si copia l'APK sul telefono.
- **Firma:** chiave pubblica nel repository (`web/android/app/public-signing.keystore`) per aggiornare sopra la versione
  precedente.
- **Da sapere:** se il telefono chiude l'app in background, togliere il risparmio batteria per MyTask; il tocco dal widget
  (`AzioneActivity`, `taskAffinity=""`) non toglie l'app dai recenti.

### 8.4 App per computer (`desktop/`)

App Electron che apre una finestra sul sito del server: al primo avvio chiede l'indirizzo (poi menu «Cambia indirizzo del
server»), controlla `/api/health`, apre i link esterni nel browser, una sola finestra. L'installer `MyTask-v<versione>.exe` (NSIS,
non firmato) lo costruisce il job `windows` del workflow e lo aggiunge alla release; in Account il sito ha «Scarica MyTask per
Windows». Il sito dentro la finestra segue il server.

### 8.5 Widget «Oggi» (Android)

- Due widget, **«MyTask · chiaro»** e **«MyTask · scuro»** (4×3, ridimensionabili), che estendono `WidgetBase` e scelgono solo il
  layout (`widget_chiaro.xml`, `widget_scuro.xml`).
- **Immagini del widget** (targhette, note, tempo, «+»): si passano come `Icon` (`RigaFlat.immagine`), mai con
  `setImageViewBitmap`. Da Android 15 il sistema copia le righe della lista dentro il widget e le bitmap finiscono in un archivio
  numerato comune che, dopo un ridisegno (per esempio all'apertura dell'app), non corrisponde più: le immagini comparivano nei posti
  sbagliati. Dopo un aggiornamento dell'app (`MY_PACKAGE_REPLACED`) i widget si ricostruiscono comunque da capo.
- **Lista scorrevole** (`WidgetService`, dati da `righeWidget` in `shared/widget.ts`): i gruppi della pagina Priorità, ognuno con la sua
  intestazione (le esperienze senza la distanza; per le routine l'orario, barrate se fatte, con ↻ nella targhetta; ▲ per le esperienze, ▶ per lo svago). Ogni riga è come quella dell'app (`riga_flat.xml`, disegni a runtime in
  `RigaFlat.java`): targhetta di posizione (per le curiosità la lampadina col «?»), titolo, targhetta delle note e data sotto, a destra la stima sottile o la targhetta del tempo
  lavorato (come nell'app, `RigaFlat.targhettaTempo`). Colori fissi grigio grafite; il «+» (70 dp, `RigaFlat.piu`) è come nell'app, pieno nel colore del testo della palette con la croce nel colore dello sfondo (l'app li manda in `accento`),
  le targhette i colori originali delle priorità, grigio, giallo, rosso (l'app manda `priorita` vuoto; il campo «basso,medio,alto|scuri» resta per il futuro).
- **Tocchi:** qualsiasi tocco (riga, intestazione, «Tutto fatto», sfondo) apre l'app sulla pagina Priorità (`AzioneActivity` accoda
  `priorita`, `consumaRichiestaPriorita` in `web/src/lib/widget.ts`). Il **+** apre la nota veloce.
- **Nota veloce** (`NotaRapidaActivity`): barra sopra la tastiera che mostra le note con parole simili (su un archivio compatto); **↑**
  mette la nota in coda come non assegnata in Inbox, **↗** la salva e apre l'app sulla sua scheda.
- **Dati:** il widget non usa la rete. L'app invia righe, sessione, archivio e accento (plugin `Widget`, `aggiorna`) a ogni modifica
  (1,5 s), ogni 5 minuti e al ritorno in primo piano; il widget li tiene in `WidgetDati` (SharedPreferences). Le azioni del widget
  vanno in una **coda locale** che l'app svuota (`coda`) e applica alla prima apertura. Nella coda restano anche i comandi di
  sessione (`avvia`, `pausa`, `riprendi`, `fine`, `fatto`) di versioni precedenti del widget.

### 8.6 Versione, build e aggiornamenti

La versione sta solo nel `package.json` principale e da lì arriva ovunque: app (accesso, Impostazioni, Account), server
(`/api/health`), APK (`versionName`; `versionCode` come in 8.3), immagine Docker e installer Windows. A ogni push su `main` GitHub
Actions (`.github/workflows/docker.yml`) esegue typecheck e test, pubblica l'immagine `ghcr.io/jstplink/mytask` e l'installer
Windows; **l'APK non lo costruisce più**. Il NAS si aggiorna con `docker compose pull && docker compose up -d`.

### 8.7 Codice condiviso (`shared/`)

Funzioni pure provate con `npm test`: `types` (modello), `dates`, `priority`, `recurrence` (completare una voce ricorrente la
sposta all'occorrenza successiva e registra il giorno in `log`), `views` (liste e ricerche), `dataNota` (date e
promemoria), `pianifica` (notifiche dei prossimi 14 giorni), `stima`, `sessione`, `esperienze`, `arricchimento`,
`widget`, `migrazioni`, `tempo` (scrivere date e durate), `indirizzo` (indirizzo del server), `testo`
(normalizzazione per le ricerche).

## 9. Importazione da Notion (una tantum)

Fatta una volta dal CSV esportato con `server/scripts/import-notion.ts`: unione dei duplicati, smistamento dei tipi con regole
esplicite, estrazione da note (piattaforma, consigliato da, con chi, genere, link), conversione di priorità (Very high → 5 … Very
low → 1), stati e date, ricostruzione di padri e figli, report finale. Le regole personali stanno in `regole.locale.ts` (ignorato da
git); nel repository c'è `regole.esempio.ts`. Il file si prepara sul computer (`--json`) e si carica nel container con
`--from-json`. Nessun identificativo di Notion viene conservato.

## 10. Stato e cose aperte

| Parte | Stato |
|---|---|
| Server, sincronizzazione, multiutente, orologio | Fatto, con test; in funzione sul NAS |
| Sito (telefono e schermi larghi) | Fatto |
| App Android e widget | Costruita in locale e installata sul telefono |
| App Windows | Installer dal workflow di GitHub |
| Notifiche locali sul telefono | Scritte e provate con i test del pianificatore; **da verificare sul telefono** |
| Service worker (apertura senza rete) | Generato dalla build, **non verificato** in un browser reale |
| Google Calendar | Solo i dati sono pronti; il modulo non è scritto |

**Aperto:** verificare sul telefono notifiche e service worker; collegamento a Google Calendar; eventuali funzioni IA (da
rivalutare); decidere se mettere Cloudflare Access davanti al sito (l'app Android dovrebbe gestirlo); chiave di firma privata per
l'APK, se si vuole.

## 11. Lavorare da un altro computer

- **Sviluppare:** Git, Node.js 24, `npm ci`. Anteprima: `cd web && MYTASK_SERVER=https://<server> npx vite` per il sito con i dati
  veri, oppure un server di prova (`node server/src/index.ts` con `DATA_DIR`, `MYTASK_EMAIL` e `MYTASK_PASSWORD` d'esempio). Controlli:
  `npm run typecheck` e `npm test`.
- **APK:** servono Java 21 e l'SDK Android (piattaforma 36, `platform-tools`, `build-tools`); passi nella sezione 8.3.
- **Dati:** non stanno nel repository; telefono e sito li prendono dal server con email e password.
