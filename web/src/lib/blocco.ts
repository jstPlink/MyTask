// Modalità «Senza distrazioni» (solo app Android): passa al servizio di blocco le note che bloccano e tiene la richiesta della
// schermata di blocco (ui/Blocco.tsx), aperta quando si tocca un'app bloccata. Le app bloccate e i minuti richiesti
// sono impostazioni di questo telefono, salvate dal plugin nativo `Blocco`. Nel browser non fa nulla.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { vociBlocco, vociRoutine } from '../../../shared/blocco.ts';
import { getSessione, subscribeSessione } from './sessione.ts';
import { getItems, subscribe } from './store.ts';
import { debounce } from './util.ts';

export interface StatoBlocco {
  /** Il permesso di accessibilità è attivo. */
  permesso: boolean;
  /** Pacchetti delle app bloccate e minuti di lavoro che le sbloccano. */
  app: string[];
  minuti: number;
  /** Tempo lavorato (ms) da cui si conta, per nota, e fino a quando le app sono libere. */
  basi: Record<string, number>;
  liberoFino: number;
}
export interface AppTelefono { id: string; nome: string; /** Icona (data URL), vuota se non letta. */ icona?: string }

const Blocco = registerPlugin<{
  aggiorna(o: { voci: string }): Promise<void>;
  stato(): Promise<StatoBlocco>;
  apps(): Promise<{ apps: AppTelefono[] }>;
  scegli(o: { app?: string[]; minuti?: number }): Promise<void>;
  permetti(o: { minuti: number; apri?: string }): Promise<void>;
  apriPermesso(): Promise<void>;
}>('Blocco');

export const bloccoDisponibile = () => Capacitor.getPlatform() === 'android';
export const statoBlocco = async (): Promise<StatoBlocco | undefined> => (bloccoDisponibile() ? Blocco.stato().catch(() => undefined) : undefined);
export const appTelefono = async (): Promise<AppTelefono[]> => (await Blocco.apps()).apps;
export const scegliBlocco = (o: { app?: string[]; minuti?: number }) => Blocco.scegli(o);
export const apriPermessoBlocco = () => Blocco.apriPermesso();
/** Lascia libere le app per `minuti` e riapre quella richiesta. */
export const permettiApp = async (minuti: number, apri?: string) => { if (bloccoDisponibile()) await Blocco.permetti({ minuti, apri }); };

/** La schermata di blocco chiesta: `app` è il pacchetto che si voleva aprire. */
let richiesta: { app?: string } | undefined;
const ascolti = new Set<() => void>();
export const getRichiestaBlocco = () => richiesta;
export const subscribeBlocco = (fn: () => void) => { ascolti.add(fn); return () => { ascolti.delete(fn); }; };
export function mostraBlocco(app?: string) { richiesta = { app }; ascolti.forEach((f) => f()); }
export function chiudiBlocco() { if (!richiesta) return; richiesta = undefined; ascolti.forEach((f) => f()); }

/** Tiene aggiornate le note del servizio di blocco (dopo ogni modifica alle note o al cronometro). */
export function avviaBlocco() {
  if (!bloccoDisponibile()) return;
  const spingi = debounce(() => { void Blocco.aggiorna({ voci: JSON.stringify([...vociRoutine(getItems()), ...vociBlocco(getItems(), getSessione())]) }).catch(() => undefined); }, 400);
  subscribe(spingi);
  subscribeSessione(spingi);
  spingi();
}
