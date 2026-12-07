import { useState } from 'react';
import { nuovaVoce } from '../lib/actions.ts';
import { saveItem } from '../lib/store.ts';
import { mostraToast } from '../lib/toast.ts';
import { useNav } from './nav.tsx';

/**
 * Il campo «Crea o cerca una nota», in cima alla barra laterale del sito. Mentre si scrive (da due lettere) l'area principale mostra la
 * ricerca fra tutte le note (`screens/Ricerca.tsx`), così ci si accorge se esiste già; Invio salva il testo così com'è come nota non
 * assegnata in Inbox (senza finestre) e mostra «Apri» per smistarla; Esc svuota il campo.
 */
export function CampoNuovaNota() {
  const nav = useNav();
  const [attivo, setAttivo] = useState(false);

  const salva = () => {
    const titolo = nav.query.trim();
    if (!titolo) return;
    const item = nuovaVoce({ tipo: 'nota', titolo, inbox: true });
    saveItem(item);
    nav.setQuery('');
    mostraToast('Salvata in Inbox', { label: 'Apri', fn: () => nav.push({ k: 'item', id: item.id }) });
  };

  return (
    <form className={`sb-nota${attivo ? ' f' : ''}`} onSubmit={(e) => { e.preventDefault(); salva(); }}>
      <input
        id="nota-rapida" value={nav.query} autoComplete="off"
        placeholder="Crea o cerca una nota" aria-label="Crea o cerca una nota"
        onChange={(e) => nav.setQuery(e.target.value)}
        onFocus={() => setAttivo(true)} onBlur={() => setAttivo(false)}
        onKeyDown={(e) => { if (e.key === 'Escape' && nav.query) { e.stopPropagation(); nav.setQuery(''); } }}
      />
    </form>
  );
}
