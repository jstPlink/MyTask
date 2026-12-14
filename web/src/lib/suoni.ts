// Suonerie dei promemoria delle routine (solo app Android): la scelta usa il selettore di sistema; ogni suono scelto ha il suo
// canale di notifica (da Android 8 il suono appartiene al canale). Nel browser non c'è.
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Item } from '../../../shared/types.ts';

type Suoneria = NonNullable<Item['suoneria']>;

const Suoni = registerPlugin<{
  scegli(o: { uri?: string }): Promise<{ annullato?: boolean; predefinita?: boolean; uri?: string; nome?: string }>;
  canale(o: { id: string; nome: string; uri: string }): Promise<void>;
}>('Suoni');

export const suoniDisponibili = () => Capacitor.getPlatform() === 'android';

/** Apre il selettore di sistema: `null` se si annulla, `undefined` per il suono predefinito. */
export async function scegliSuoneria(attuale?: Suoneria): Promise<Suoneria | undefined | null> {
  const r = await Suoni.scegli({ uri: attuale?.uri }).catch(() => undefined);
  if (!r || r.annullato) return null;
  return r.predefinita ? undefined : { uri: r.uri ?? '', nome: r.nome || 'Silenziosa' };
}

/** Crea (se serve) il canale della suoneria e ne restituisce l'id, da mettere sulla notifica. */
export async function canaleSuoneria(s: Suoneria): Promise<string | undefined> {
  let h = 0;
  for (const c of s.uri) h = (h * 31 + c.charCodeAt(0)) | 0;
  const id = `routine-${(h >>> 0).toString(36)}`;
  return Suoni.canale({ id, nome: `Routine · ${s.nome}`, uri: s.uri }).then(() => id, () => undefined);
}
