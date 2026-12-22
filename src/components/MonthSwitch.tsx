'use client';
import { useState } from 'react';
import { monthName, shiftMonth } from '@/lib/finance';
import { mxToday } from '@/lib/types';
import { Icon } from './Icon';

let last: string | null = null;
/** Mes elegido en Finanzas: se conserva al pasar entre Metas, Movimientos y Resultados */
export function useMonth() {
  const [ym, set] = useState(() => last ?? mxToday().slice(0, 7));
  return [ym, (v: string) => { last = v; set(v); }] as const;
}

export function MonthSwitch({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  const current = mxToday().slice(0, 7);
  return (
    <div className="month">
      <button type="button" className="icon-btn" aria-label="Mes anterior" onClick={() => onChange(shiftMonth(ym, -1))}><Icon name="left" /></button>
      <div className="center">
        <strong>{monthName(ym)}</strong>
        {ym !== current && <div><button type="button" className="link" onClick={() => onChange(current)}>Volver a este mes</button></div>}
      </div>
      <button type="button" className="icon-btn" aria-label="Mes siguiente" disabled={ym >= current} onClick={() => onChange(shiftMonth(ym, 1))}><Icon name="right" /></button>
    </div>
  );
}
