'use client';
import { monthName, shiftMonth } from '@/lib/finance';
import { mxToday } from '@/lib/types';

export function MonthSwitch({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  const current = mxToday().slice(0, 7);
  return (
    <div className="row between" style={{ marginBottom: 16 }}>
      <button className="btn ghost small" aria-label="Mes anterior" onClick={() => onChange(shiftMonth(ym, -1))}>‹</button>
      <div className="center">
        <strong>{monthName(ym)}</strong>
        {ym !== current && <div><button className="btn ghost small" style={{ marginTop: 4, minHeight: 28, padding: '2px 10px', fontSize: 12 }} onClick={() => onChange(current)}>Volver a este mes</button></div>}
      </div>
      <button className="btn ghost small" aria-label="Mes siguiente" disabled={ym >= current} onClick={() => onChange(shiftMonth(ym, 1))}>›</button>
    </div>
  );
}
