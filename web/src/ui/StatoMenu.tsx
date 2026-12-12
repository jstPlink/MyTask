import { useEffect, useSyncExternalStore } from 'react';
import { STATI_NOTA, cambiaStato, cambiaStatoDaNota, statoVisto } from '../lib/actions.ts';
import { chiudiStatoMenu, getStatoMenu, subscribeStatoMenu } from '../lib/statoMenu.ts';
import { clsx } from '../lib/util.ts';
import { ClasseCasella } from './kit.tsx';
import { useLayer, useNav } from './nav.tsx';
import { avviabile } from '../../../shared/sessione.ts';
import { PAROLA_FATTO } from '../../../shared/types.ts';

/** Foglio con gli stati di una nota: da fare, in corso, in pausa, fatta, archiviata («in corso» e «in pausa» solo per le attività). */
export function StatoMenu() {
  const item = useSyncExternalStore(subscribeStatoMenu, getStatoMenu);

  useEffect(() => {
    if (!item) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudiStatoMenu(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [item]);

  useLayer('stato', !!item, chiudiStatoMenu);
  const nav = useNav();

  if (!item) return null;
  const attuale = statoVisto(item.stato);

  return (
    <>
      <div className="dim" onClick={chiudiStatoMenu} />
      <div className="sheet stato-menu" role="dialog" aria-label="Stato della nota">
        <div className="grip" />
        <div className="t1" style={{ fontSize: 18, marginBottom: 2 }}>{item.titolo}</div>
        <div className="t2" style={{ marginBottom: 8 }}>Scegli lo stato</div>
        {STATI_NOTA.filter((s) => avviabile(item) || (s.id !== 'in_corso' && s.id !== 'in_pausa')).map((s) => (
          <button key={s.id} className={clsx('stato-voce', attuale === s.id && 'on')} onClick={() => { chiudiStatoMenu(); if (nav.openId === item.id) cambiaStatoDaNota(item, s.id, nav.chiudiNotaPoi); else cambiaStato(item, s.id); }}>
            <span className={clsx('cb', ClasseCasella(s.id))} aria-hidden="true" />
            <span><b>{(s.id === 'fatto' && PAROLA_FATTO[item.tipo]) || s.nome}</b><small>{s.descr}</small></span>
          </button>
        ))}
      </div>
    </>
  );
}
