import { useEffect, useState, useSyncExternalStore } from 'react';
import { today } from '../../../shared/dates.ts';
import { completa } from '../../../shared/recurrence.ts';
import { NOMI_TIPO, PAROLA_FATTO } from '../../../shared/types.ts';
import { chiudiRecensione, getRecensione, subscribeRecensione } from '../lib/recensione.ts';
import { cambiaCompletamento, completatiCollezione } from '../../../shared/views.ts';
import { apriConfronto } from '../lib/confrontoClassifica.ts';
import { getItems, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { clsx } from '../lib/util.ts';
import { BadgeTipo } from './Icone.tsx';
import { useLayer } from './nav.tsx';

/** Si apre al segno di fatto su film, serie, giochi, libri e ricette: la data (di base oggi, si può cambiare) e un commento facoltativo, poi la voce risulta fatta in quel giorno e, se ci sono altre opere già completate dello stesso tipo, si apre il foglio «Meglio o peggio»
 * per metterla al suo posto in classifica. Niente voto: conta l'ordine delle preferite. */
export function RecensioneSheet() {
  const item = useSyncExternalStore(subscribeRecensione, getRecensione);
  const [commento, setCommento] = useState('');
  const [giorno, setGiorno] = useState(today);
  const [passato, setPassato] = useState(false);

  useEffect(() => {
    setCommento(item?.commento ?? '');
    setGiorno(today());
    setPassato(false);
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!item) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiRecensione(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [item]);

  useLayer('recensione', !!item, chiudiRecensione);

  if (!item) return null;

  // «visto», «vista», «giocato», «letto», «cucinata»: la parola e il genere seguono il tipo
  const parola = (PAROLA_FATTO[item.tipo] ?? 'Fatto').toLowerCase();
  const femminile = parola.endsWith('a');

  const conferma = () => {
    const prima = item;
    const fatta = completa(item, today(), Date.now());
    const dopo = { ...(passato ? cambiaCompletamento(fatta, 'passato') : giorno && giorno !== today() ? cambiaCompletamento(fatta, giorno) : fatta), commento: commento.trim() || undefined };
    saveItem(dopo);
    chiudiRecensione();
    mostraToast(`Segnat${femminile ? 'a' : 'o'} come ${parola}`, { label: 'Annulla', fn: () => saveItem(prima) });
    // le domande per metterla in classifica: aspetta che il foglio del commento si sia chiuso del tutto
    if (completatiCollezione(getItems(), [dopo.tipo]).filter((i) => !i.daSmistare).length >= 2) window.setTimeout(() => apriConfronto(dopo), 300);
  };

  return (
    <>
      <div className="dim" onClick={chiudiRecensione} />
      <div className="sheet" role="dialog" aria-label="Com'è andata?">
        <div className="grip" />
        <div className="rec-testa">
          <BadgeTipo tipo={item.tipo} size={32} />
          <div style={{ minWidth: 0 }}>
            <div className="t1" style={{ fontSize: 18 }}>{item.titolo}</div>
            <div className="t2">{NOMI_TIPO[item.tipo]}</div>
          </div>
        </div>
        <label className={clsx('rec-data', passato && 'spenta')}>
          <span>{parola.charAt(0).toUpperCase() + parola.slice(1)} il</span>
          <input type="date" max={today()} value={giorno} disabled={passato} onChange={(e) => setGiorno(e.target.value)} />
        </label>
        <button type="button" className={clsx('chip rec-passato', passato && 'on')} aria-pressed={passato} onClick={() => setPassato(!passato)}>In passato</button>
        <textarea className="textarea" style={{ marginTop: 10 }} value={commento} placeholder="Un commento (facoltativo)" onChange={(e) => setCommento(e.target.value)} />
        <div className="btns">
          <button className="btn" onClick={chiudiRecensione}>Annulla</button>
          <button className="btn solid" onClick={conferma}>Segna come {parola}</button>
        </div>
      </div>
    </>
  );
}
