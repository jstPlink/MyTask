import { useRef, useState } from 'react';
import { MAX_IMMAGINI_VOCE, pesoImmagini, riduciImmagine } from '../lib/immagini.ts';
import { mostraToast } from '../lib/toast.ts';

/**
 * Gruppo «Note»: nella riga del titolo i pulsanti piccoli per aggiungere un link o un'immagine; sotto il campo delle note (`children`)
 * e l'elenco di link e immagini già allegati.
 * Le immagini sono ridotte prima di essere salvate nella voce (con un tetto di spazio per voce); un tocco sull'immagine la ingrandisce.
 * `onChange` riceve solo il campo cambiato; un elenco rimasto vuoto diventa `undefined`.
 */
export function AllegatiNote({ link, immagini, onChange, children }: {
  children?: React.ReactNode;
  link: string[] | undefined;
  immagini: string[] | undefined;
  onChange: (p: { link?: string[]; immagini?: string[] }) => void;
}) {
  const [inserendo, setInserendo] = useState(false);
  const [testo, setTesto] = useState('');
  const [grande, setGrande] = useState<number | undefined>();
  const file = useRef<HTMLInputElement>(null);
  const elenco = link ?? [];
  const foto = immagini ?? [];

  const aggiungiLink = () => {
    const u = testo.trim();
    if (!u) return;
    const url = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    onChange({ link: [...elenco, url] });
    setTesto('');
    setInserendo(false);
  };

  const aggiungiImmagine = async (f: File | undefined) => {
    if (!f) return;
    const url = await riduciImmagine(f);
    if (!url) { mostraToast('Non riesco a usare questa immagine'); return; }
    if (pesoImmagini(foto) + url.length > MAX_IMMAGINI_VOCE) { mostraToast('Spazio finito: togli un\'immagine per aggiungerne un\'altra'); return; }
    onChange({ immagini: [...foto, url] });
  };

  return (
    <section className="gruppo allegati">
      <h3 className="gruppo-t note-t">
        Note
        <span className="note-pulsanti">
          <button type="button" className="btn sobrio piccolo" onClick={() => setInserendo(true)}>＋ Link</button>
          <button type="button" className="btn sobrio piccolo" onClick={() => file.current?.click()}>＋ Immagine</button>
        </span>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void aggiungiImmagine(e.target.files?.[0]); e.target.value = ''; }} />
      </h3>
      {inserendo && (
        <form className="field" onSubmit={(e) => { e.preventDefault(); aggiungiLink(); }}>
          <input value={testo} autoFocus inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="Incolla un link" style={{ textAlign: 'left' }} onChange={(e) => setTesto(e.target.value)} aria-label="Link da aggiungere" />
          <button type="submit" className="chip" disabled={!testo.trim()}>Aggiungi</button>
        </form>
      )}
      {children}
      {elenco.map((l, i) => (
        <div key={`${l}-${i}`} className="field">
          <a href={l} target="_blank" rel="noreferrer" style={{ overflowWrap: 'anywhere', flex: 1 }}>{l.replace(/^https?:\/\//, '').slice(0, 60)}</a>
          <button type="button" aria-label="Togli il link" className="chip" onClick={() => onChange({ link: elenco.filter((_, j) => j !== i).length ? elenco.filter((_, j) => j !== i) : undefined })}>✕</button>
        </div>
      ))}
      {foto.length > 0 && (
        <div className="allegati-foto">
          {foto.map((src, i) => (
            <div key={i} className={grande === i ? 'allegato grande' : 'allegato'}>
              <img src={src} alt={`Immagine ${i + 1}`} onClick={() => setGrande(grande === i ? undefined : i)} />
              <button type="button" className="allegato-x" aria-label={`Togli l'immagine ${i + 1}`} onClick={() => { onChange({ immagini: foto.filter((_, j) => j !== i).length ? foto.filter((_, j) => j !== i) : undefined }); setGrande(undefined); }}>✕</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
