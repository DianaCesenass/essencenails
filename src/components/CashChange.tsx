'use client';
import { Field } from './ui';
import { money } from '@/lib/types';

const BILLS = [100, 200, 500, 1000];

/** Feria a entregar (en centavos exactos). null si todavía no se escribe con cuánto paga. */
export const cashChange = (due: number, paid: string) => (paid === '' ? null : Math.round((Number(paid) - due) * 100) / 100);

/** Efectivo: con cuánto paga y cuánta feria se le da */
export function CashChange({ due, paid, onPaid }: { due: number; paid: string; onPaid: (v: string) => void }) {
  if (!(due > 0)) return null;
  const change = cashChange(due, paid);
  // El siguiente billete que alcanza y los que siguen (para $380: 400, 500 y 1000)
  const quick = [...new Set([Math.ceil(due / 100) * 100, ...BILLS])].filter((b) => b > due).sort((a, b) => a - b).slice(0, 3);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Field label="¿Con cuánto paga? (opcional)">
        <span className="affix has-pre"><span className="pre">$</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={paid} onChange={(e) => onPaid(e.target.value)} /></span>
      </Field>
      <div className="chips" role="group" aria-label="Billetes">
        {[due, ...quick].map((b, i) => (
          <button type="button" key={b} className="chip" aria-pressed={paid !== '' && Number(paid) === b} onClick={() => onPaid(String(b))}>{i === 0 ? 'Exacto' : money(b)}</button>
        ))}
      </div>
      {change !== null && (
        <div className={`msg change ${change < 0 ? 'warn' : 'ok'}`} aria-live="polite">
          <span>{change < 0 ? 'Le falta' : 'Dale de feria'}</span><b>{money(Math.abs(change))}</b>
        </div>
      )}
    </div>
  );
}
