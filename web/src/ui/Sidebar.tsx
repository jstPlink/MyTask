import { useMemo } from 'react';
import type { Tipo } from '../../../shared/types.ts';
import { collezione, curiosita, inbox, listaAzioni, listaEsperienze, listaProgetti, vistaOggi } from '../../../shared/views.ts';
import { useAspetto, useItems, useOggi, useSyncStatus } from '../lib/hooks.ts';
import { impostaAspetto } from '../lib/theme.ts';
import { clsx } from '../lib/util.ts';
import { VERSIONE } from '../version.ts';
import { CampoNuovaNota } from './CampoNuovaNota.tsx';
import { ROUTINE_VISIBILI, useNav, type Screen, type SubFare, type SubScoprire, type Tab } from './nav.tsx';

/** Voce della barra laterale: `main` = categoria principale (senza icona), `sub` = sotto-voce rientrata, `n` = conteggio (in arancio con `warn`). */
function Link({ nome, on, sub, main, n, warn, onClick }: { nome: string; on?: boolean; sub?: boolean; main?: boolean; n?: number; warn?: boolean; onClick: () => void }) {
  return (
    <button className={clsx('sb-link', on && 'on', sub && 'sub', main && 'princ')} onClick={onClick} aria-current={on ? 'page' : undefined}>
      <b>{nome}</b>
      {n !== undefined && <span className={clsx('sb-n', warn && n > 0 && 'warn')}>{n}</span>}
    </button>
  );
}

/** Tasto rapido sopra «Impostazioni»: passa dal tema chiaro a quello scuro e viceversa. */
function CambiaTema() {
  const a = useAspetto();
  const scuro = a.tema === 'scuro' || (a.tema === 'sistema' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return (
    <button className="sb-link princ sb-tema" onClick={() => impostaAspetto({ tema: scuro ? 'chiaro' : 'scuro' })} aria-pressed={scuro}>
      <b>{scuro ? 'Tema chiaro' : 'Tema scuro'}</b>
    </button>
  );
}

const SUB_FARE: { id: SubFare; nome: string }[] = [{ id: 'azioni', nome: 'Tutte le attività' }, { id: 'progetti', nome: 'Progetti' }, { id: 'esperienze', nome: 'Esperienze' }];
const SUB_SCOPRIRE: { id: SubScoprire; nome: string }[] = [
  { id: 'film', nome: 'Film' }, { id: 'serie', nome: 'Serie' }, { id: 'anime', nome: 'Anime' }, { id: 'gioco', nome: 'Giochi' },
  { id: 'libro', nome: 'Libri' }, { id: 'ricetta', nome: 'Ricette' },
];

/** Le schermate che stanno sotto «Impostazioni»: con una di queste aperta la voce resta accesa. */
const IN_IMPOSTAZIONI: Screen['k'][] = ['altro', 'daparte', 'archivio', 'aspetto', 'timer', 'account', 'pesi', 'pesimargine', 'storicomargine'];

/**
 * Barra laterale per schermi larghi (≥900px): sostituisce le schede in basso e il menu «Altro». Contiene il campo «Nuova nota» (tasto N),
 * la ricerca (tasto /), le cinque sezioni con i conteggi (le sotto-sezioni di Attività e Intrattenimento si aprono sotto la sezione attiva),
 * Inbox (voce principale come le altre, sopra le cinque sezioni e subito sotto il campo nota), in fondo «Impostazioni» (la stessa pagina del pallino con i tre puntini sul telefono), la versione e lo stato offline.
 */
export function Sidebar() {
  const nav = useNav();
  const items = useItems();
  const oggi = useOggi();
  const sync = useSyncStatus();

  const n = useMemo(() => {
    const per = (t: Tipo) => collezione(items, [t]).length;
    const esp = listaEsperienze(items);
    return {
      oggi: vistaOggi(items, oggi).fare.length,
      azioni: listaAzioni(items, oggi).length,
      progetti: listaProgetti(items, oggi).length,
      esperienze: esp.conData.length + esp.perZona.reduce((s, [, l]) => s + l.length, 0),
      film: per('film'), serie: per('serie'), anime: per('anime'), gioco: per('gioco'), libro: per('libro'), ricetta: per('ricetta'),
      intrattenimento: collezione(items, ['film', 'serie', 'anime', 'gioco', 'libro', 'ricetta']).length,
      curiosita: curiosita(items).length,
      inbox: inbox(items).length,
    } as Record<string, number>;
  }, [items, oggi]);

  const top = nav.stack[nav.stack.length - 1];
  const schermata = top && top.k !== 'item' ? top.k : undefined;
  const inTab = (t: Tab) => nav.tab === t && !schermata && !nav.query;
  const apriTab = (t: Tab) => { nav.setQuery(''); nav.setTab(t); };
  const apriFare = (s: SubFare) => { nav.setQuery(''); nav.vaTab('fare', { fare: s }); };
  const apriScoprire = (s: SubScoprire) => { nav.setQuery(''); nav.vaTab('scoprire', { scoprire: s }); };
  const vai = (s: Screen) => { nav.setQuery(''); nav.vai(s); };
  // con le sotto-sezioni aperte è la sotto-sezione a risultare attiva, non la categoria
  const subVisibili = (t: Tab) => nav.tab === t && !schermata && (t === 'fare' || t === 'scoprire');
  const scr = (k: Screen['k']) => schermata === k && !nav.query;

  return (
    <aside className="side" aria-label="Navigazione">
      <div className="sb-brand"><img src="/icon.svg" alt="" aria-hidden="true" />MyTask</div>

      <div className="sb-top">
        <CampoNuovaNota />
        <div className="sb-cerca">
          <input id="ricerca" type="search" value={nav.query} onChange={(e) => nav.setQuery(e.target.value)} placeholder="Cerca…" aria-label="Cerca" />
          <kbd aria-hidden="true">/</kbd>
        </div>
      </div>

      <Link main nome="Inbox" n={n.inbox} warn on={scr('inbox')} onClick={() => vai({ k: 'inbox' })} />
      <div className="sb-sep" aria-hidden="true" />

      <Link main nome="Priorità" on={inTab('oggi')} onClick={() => apriTab('oggi')} />

      <Link main nome="Attività" n={n.azioni + n.progetti + n.esperienze} on={inTab('fare') && !subVisibili('fare')} onClick={() => apriTab('fare')} />
      {nav.tab === 'fare' && !schermata && (
        <div className="sb-subs">
          {SUB_FARE.map((s) => <Link key={s.id} sub nome={s.nome} n={n[s.id]} on={inTab('fare') && nav.fareSub === s.id} onClick={() => apriFare(s.id)} />)}
        </div>
      )}

      <Link main nome="Intrattenimento" n={n.intrattenimento} on={inTab('scoprire') && !subVisibili('scoprire')} onClick={() => apriTab('scoprire')} />
      {nav.tab === 'scoprire' && !schermata && (
        <div className="sb-subs">
          {SUB_SCOPRIRE.map((s) => <Link key={s.id} sub nome={s.nome} n={n[s.id]} on={inTab('scoprire') && nav.scoprireSub === s.id} onClick={() => apriScoprire(s.id)} />)}
        </div>
      )}

      <Link main nome="Curiosità" on={inTab('curiosita')} n={n.curiosita} onClick={() => apriTab('curiosita')} />

      {ROUTINE_VISIBILI && <Link main nome="Routine" on={inTab('routine')} onClick={() => apriTab('routine')} />}

      <div className="sb-spacer" />
      <div className="sb-group">
        <CambiaTema />
        <Link main nome="Impostazioni" on={!nav.query && !!schermata && IN_IMPOSTAZIONI.includes(schermata)} onClick={() => vai({ k: 'altro' })} />
      </div>
      <div className="sb-foot">
        {!sync.online && <span className="pill-sync off">Offline</span>}
        <div>MyTask · versione {VERSIONE}</div>
      </div>
    </aside>
  );
}
