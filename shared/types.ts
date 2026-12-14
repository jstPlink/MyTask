// Modello dati condiviso tra server e web: una sola tabella di «voci» (`Item`) con un campo `tipo`.
// Sul server ogni voce è un documento JSON con un numero di sequenza (sincronizzazione); sul dispositivo sta in IndexedDB.
// Solo sintassi cancellabile (niente enum), così Node può eseguire questi file direttamente.

export type Tipo =
  | 'azione' | 'progetto' | 'esperienza' | 'routine'
  | 'film' | 'serie' | 'gioco' | 'libro' | 'ricetta'
  | 'curiosita'
  /** Nota non ancora smistata: il tipo lo sceglie l'utente quando la smista dall'Inbox. */
  | 'nota';

/** I tipi dello Svago: nella scelta del tipo sono un solo gruppo «Svago», con la sezione sotto. */
export const TIPI_INTRATTENIMENTO: Tipo[] = ['film', 'serie', 'gioco', 'libro', 'ricetta'];
/** Tipi che si guardano: sono quelli proposti da «Cosa guardo stasera». */
export const TIPI_VIDEO: Tipo[] = ['film', 'serie'];

/** Come si dice «fatto» per le opere di Svago (e le ricette); per gli altri tipi resta «Fatta». */
export const PAROLA_FATTO: Partial<Record<Tipo, string>> = { film: 'Visto', serie: 'Vista', gioco: 'Giocato', libro: 'Letto', ricetta: 'Cucinata' };

export const NOMI_TIPO: Record<Tipo, string> = {
  azione: 'Attività', progetto: 'Progetto', esperienza: 'Esperienza', routine: 'Routine',
  film: 'Film', serie: 'Serie', gioco: 'Gioco', libro: 'Libro', ricetta: 'Ricetta',
  curiosita: 'Curiosità', nota: 'Non assegnata',
};

/**
 * Stato salvato di una voce. «Scaduto» non è uno stato: si calcola da data e stato (vedi `isOverdue`).
 * `saltato` è trattato come `fatto`; `parcheggiato` è la «Archiviata» mostrata all'utente; `in_pausa` è una nota già avviata
 * e messa da parte (lo diventa da sola quando un'altra nota passa «in corso»).
 */
export type Stato = 'da_fare' | 'in_corso' | 'in_pausa' | 'fatto' | 'saltato' | 'parcheggiato';

/** Momento della giornata di una routine. */
export type Fascia = 'mattina' | 'pomeriggio' | 'sera' | 'prima_di_dormire';
export const NOMI_FASCIA: Record<Fascia, string> = {
  mattina: 'Mattina', pomeriggio: 'Pomeriggio', sera: 'Sera', prima_di_dormire: 'Prima di dormire',
};

/** Ricorrenza: la voce si ripete ogni `ogni` giorni, settimane, mesi o anni. */
export interface Ricorrenza { ogni: number; unita: 'giorni' | 'settimane' | 'mesi' | 'anni' }
/** Promemoria a "giorniPrima" giorni dalla scadenza, all'ora indicata (HH:MM). */
export interface Promemoria { giorniPrima: number; ora: string }
/** Tipo di una data: «scadenza» (va finita entro quel giorno) o «fissa» (si fa da quel giorno in poi). Senza valore: scadenza (per le esperienze fissa). */
export type TipoData = 'scadenza' | 'fissa';
/** «Ripeti finché non spunto»: dopo la data una notifica al giorno finché la voce non viene spuntata (`ogniMinuti` vale 1440; non si sceglie più). */
export interface Insistenza { ogniMinuti: number }
export interface VoceChecklist { id: string; testo: string; fatto: boolean }

export interface Item {
  id: string;
  tipo: Tipo;
  titolo: string;
  stato: Stato;
  /** millisecondi dall'epoca */
  creato: number;
  /** Ultima modifica: nella sincronizzazione vince, voce per voce, la versione con `aggiornato` più alto. */
  aggiornato: number;
  /** Cancellazione logica: la voce resta, così la cancellazione arriva agli altri dispositivi. */
  eliminato?: boolean;

  /** Catturata ma non ancora smistata. */
  inbox?: boolean;

  note?: string;
  link?: string[];
  /** Immagini allegate alle note (JPEG ridotti, come testo `data:`). */
  immagini?: string[];
  /** Modalità «Senza distrazioni»: da scaduta (o il giorno prima) blocca le app che distraggono sul telefono (shared/blocco.ts). */
  costringimi?: boolean;
  /** Nota di catalogo di «Scopri» (titolo preso da internet, non ancora dell'utente): è nell'account ma non compare in nessuna lista. */
  catalogo?: boolean;
  /** Segnata «già vista» durante «Scopri»: sta in cima alle già fatte con un «?» rosso finché non la si apre per metterla al suo posto. */
  daSmistare?: boolean;
  /** Anno di uscita (opere del catalogo). */
  anno?: number;

  // date (YYYY-MM-DD) e orari (HH:MM)
  inizio?: string;
  fine?: string;
  oraInizio?: string;
  oraFine?: string;
  /** Non più usata (la «scadenza fissa» è stata tolta dalla priorità): resta nei dati vecchi, senza effetto. */
  rigida?: boolean;
  ricorrenza?: Ricorrenza;
  promemoria?: Promemoria[];
  /** Tipo della data della voce (`inizio` / `fine`). Cambia la priorità (shared/priority.ts) e i promemoria (shared/dataNota.ts). */
  tipoData?: TipoData;
  /** Una notifica al giorno all'ora indicata, finché la voce non è spuntata: a scadenza parte `giorniPrima` giorni prima, con la data fissa dal giorno stesso (0). */
  promemoriaGiornaliero?: Promemoria;
  insisti?: Insistenza;

  // priorità e collezioni
  importanza?: number; // 1-5, azioni e progetti
  /** Tempo stimato in minuti (con il margine d'errore atteso: shared/stima.ts). */
  sforzoMin?: number;
  /** La stima (minuti) ottenuta applicando la correzione proposta: finché `sforzoMin` è questa, la proposta non si ripresenta. */
  stimaCorretta?: number;
  /** Minuti che l'attività ha richiesto davvero, misurati dall'app dal passaggio a «in corso» al completamento; affina stime e margine d'errore. */
  durataRealeMin?: number;
  interesse?: number; // 1-5, esperienze (nei dati vecchi anche collezioni e curiosità)
  /**
   * Area dell'attività (Casa, Burocrazia, Digitale, Salute, Lavoro...): campo non più usato dalle schermate,
   * resta nei dati già salvati (assegnato dall'importazione da Notion) e nella ricerca.
   */
  area?: string;

  // gerarchia
  /** Di un progetto: quando è stato chiuso l'ultimo passo. L'età dei suoi passi si conta da lì (da quanto è fermo). */
  avanzatoTs?: number;
  /** Solo in memoria (`withInheritance`): da quando contare l'età di un passo. */
  etaDa?: number;
  /** Progetto di cui la voce è un passo (un solo livello). */
  padreId?: string;
  checklist?: VoceChecklist[];

  // persone e luoghi
  /** Campo non più usato dalle schermate, resta nei dati già salvati (la migrazione `spostaInNote` lo porta nelle note). */
  persone?: string[];
  /** Luogo di un'esperienza («Luogo» nell'editor): raggruppa le esperienze e, se non c'è il link, si cerca per ottenere le coordinate. */
  zona?: string;
  /** Campo non più usato dalle schermate, resta nei dati già salvati: se contiene un link di Google Maps ne vengono lette le coordinate. */
  linkMaps?: string;

  // collezioni: campi non più usati (le note di svago hanno solo titolo, note e cronologia); la migrazione `senzaCampiSvago` li svuota
  piattaforma?: string;
  consigliatoDa?: string;
  conChi?: string;
  /** Durata in minuti (non più usata dallo svago). */
  durataMin?: number;
  mood?: string;
  /** Quando si sono cercati su internet i vecchi dati di genere, mood, energia, durata e pagine (millisecondi). */
  arricchitoIl?: number;
  energia?: 'bassa' | 'media' | 'alta';
  pagine?: number;
  genere?: string;
  voto?: number;
  /** Commento lasciato quando si segna come fatto un film, un libro, un gioco… */
  commento?: string;
  completatoIl?: string;
  /** Quando è stata completata (millisecondi), oltre al giorno: serve per mostrare l'ora. */
  completatoTs?: number;
  /** Completata in un momento passato che non si ricorda (es. un film visto anni fa): niente giorno né ora. */
  completatoInPassato?: boolean;
  /** Quando la nota è passata allo stato «in corso» (millisecondi). */
  inCorsoTs?: number;
  /** Millisecondi realmente lavorati sul task con il cronometro «Inizia» (shared/sessione.ts): diventano il tempo reale al completamento. */
  lavoratoMs?: number;
  /** Quando si è cercata una descrizione su internet (millisecondi). */
  descrittoIl?: number;
  /** Posizione di un passo dentro il suo progetto (0 = il primo, il più prioritario) o di un'opera già vista tra le preferite del suo tipo (0 = la preferita). */
  ordine?: number;

  // routine
  fascia?: Fascia;
  /** Quota settimanale: la routine compare in Priorità finché non è stata fatta questo numero di volte nella settimana. */
  volteSettimana?: number;
  obiettivo?: string;
  /** Ora (HH:MM) del promemoria giornaliero della routine. */
  oraPromemoria?: string;
  /** date (YYYY-MM-DD) in cui una routine è stata fatta o una voce ricorrente completata */
  log?: string[];
}

/** Impostazione dell'utente sincronizzata tra i dispositivi (per ora la sessione di lavoro): vince la più recente. */
export interface ImpostazioneSync { valore: unknown; aggiornato: number }
export type ImpostazioniSync = Record<string, ImpostazioneSync>;

/** Richiesta di `POST /api/sync`: le modifiche locali dopo l'ultimo giro e, se cambiate, le impostazioni. */
export interface SyncRequest { since: number; changes: Item[]; impostazioni?: ImpostazioniSync }
/** Risposta: le voci cambiate sul server dopo `since`, il nuovo numero di sequenza da usare la volta dopo e le impostazioni. */
export interface SyncResponse { items: Item[]; seq: number; impostazioni?: ImpostazioniSync }
