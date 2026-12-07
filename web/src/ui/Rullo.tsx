import { useState, type CSSProperties } from 'react';

const PASSO = 22; // altezza di un numero (px), come in .rullo

/** Un numero che, quando cambia, scorre dal vecchio al nuovo passando per quelli in mezzo. Alla prima comparsa sta fermo. */
export function Rullo({ n }: { n: number }) {
  const [giro, setGiro] = useState({ da: n, a: n });
  if (giro.a !== n) setGiro({ da: giro.a, a: n });
  const verso = giro.a >= giro.da ? 1 : -1;
  const numeri = Array.from({ length: Math.abs(giro.a - giro.da) + 1 }, (_, k) => giro.da + k * verso);
  return (
    <span className="rullo">
      <span key={`${giro.da}-${giro.a}`} className={numeri.length > 1 ? 'gira' : undefined} onAnimationEnd={() => setGiro({ da: giro.a, a: giro.a })} style={{ '--fine': `${-(numeri.length - 1) * PASSO}px` } as CSSProperties}>
        {numeri.map((x) => <span key={x}>{x}</span>)}
      </span>
    </span>
  );
}
