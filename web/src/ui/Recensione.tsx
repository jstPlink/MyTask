import { useEffect, useState, useSyncExternalStore } from 'react';
import { today } from '../../../shared/dates.ts';
import { completa } from '../../../shared/recurrence.ts';
import { NOMI_TIPO } from '../../../shared/types.ts';
import { chiudiRecensione, getRecensione, subscribeRecensione } from '../lib/recensione.ts';
import { completatiCollezione } from '../../../shared/views.ts';
import { apriConfronto } from '../lib/confrontoClassifica.ts';
import { getItems, saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { BadgeTipo } from './Icone.tsx';
import { useLayer } from './nav.tsx';

/** Si apre al segno di fatto su film, serie, giochi, libri e ricette: un commento facoltativo, poi la voce risulta fatta oggi e, se ci sono altre opere già completate dello stesso tipo, si apre il foglio «Meglio o peggio»
 * per metterla al suo posto in classifica. Niente voto: conta l'ordine delle preferite. */
export function RecensioneSheet() {
  const item = useSyncExternalStore(subscribeRecensione, getRecensione);
  const [commento, setCommento] = useState('');

  useEffect(() => {
    setCommento(item?.commento ?? '');
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!item) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiRecensione(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [item]);

  useLayer('recensione', !!item, chiudiRecensione);

  if (!item) return null;

  const conferma = () => {
    const prima = item;
    const dopo = { ...completa(item, today(), Date.now()), commento: commento.trim() || undefined };
    saveItem(dopo);
    chiudiRecensione();
    mostraToast('Segnato come fatto', { label: 'Annulla', fn: () => saveItem(prima) });
    // le domande per metterla in classifica: aspetta che il foglio del commento si sia chiuso del tutto
    if (completatiCollezione(getItems(), [dopo.tipo]).length >= 2) window.setTimeout(() => apriConfronto(dopo), 300);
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
            <div className="t2">{NOMI_TIPO[item.tipo]} · lo segno come fatto oggi</div>
          </div>
        </div>
        <textarea className="textarea" style={{ marginTop: 14 }} value={commento} placeholder="Un commento (facoltativo)" onChange={(e) => setCommento(e.target.value)} />
        <div className="btns">
          <button className="btn" onClick={chiudiRecensione}>Annulla</button>
          <button className="btn solid" onClick={conferma}>Segna come fatto</button>
        </div>
      </div>
    </>
  );
}
