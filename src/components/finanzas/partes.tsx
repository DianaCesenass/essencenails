'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { money0, plural, type Goals } from '@/lib/finance';

/** Número que corre hasta su nuevo valor. Con "Reducir movimiento" cambia de golpe; los lectores de pantalla oyen solo el final. */
export function Count({ value, format = String }: { value: number; format?: (v: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return; }
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 450);
      const v = start + (value - start) * (1 - (1 - k) ** 3);
      from.current = v; setShown(v);
      if (k < 1) id = requestAnimationFrame(step); else { from.current = value; setShown(value); }
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <><span aria-hidden>{format(Math.round(shown))}</span><span className="sr">{format(Math.round(value))}</span></>;
}

const STEPS = [['keep', 'El local', 'loc'], ['gain', 'El local y tu sueldo', 'you'], ['strong', 'Lo ideal', 'top']] as const;

/** Avance contra las metas, una por renglón. "Lo ideal" aparece cuando el sueldo ya está cubierto. */
export function Meters({ have, goals, citas }: { have: number; goals: Goals; citas: (v: number) => number }) {
  return (
    <ul className="meters">
      {STEPS.filter(([k]) => k !== 'strong' || have >= goals.gain).map(([k, label, tone]) => {
        const left = goals[k] - have;
        return (
          <li key={k}>
            <div className="row between"><b>{label}</b><span>{left <= 0 ? <><Icon name="check" />Cubierto</> : `Falta${citas(left) === 1 ? '' : 'n'} ${plural(citas(left), 'cita')}`}</span></div>
            <div className="meter" aria-hidden><span className={tone} style={{ width: `${goals[k] > 0 ? Math.min(100, (have / goals[k]) * 100) : 100}%` }} /></div>
            <small>{money0(have)} de {money0(goals[k])}</small>
          </li>
        );
      })}
    </ul>
  );
}

export type Bar = { key: string; label: string; name: string; sales: number; goal: number; future: boolean; closed: boolean };

/** Barras que se tocan: la elegida se pinta de vino y abajo se ve su detalle. La raya de cada barra es lo que cubre el local. */
export function Bars({ bars, value, onChange, label }: { bars: Bar[]; value: string; onChange: (k: string) => void; label: string }) {
  const max = Math.max(...bars.map((b) => Math.max(b.sales, b.goal)), 1);
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="bars" role="group" aria-label={label}>
      {bars.map((b) => (
        <button type="button" key={b.key} aria-pressed={b.key === value} className={b.future ? 'future' : ''} onClick={() => onChange(b.key)}
                aria-label={`${b.name}: ${b.closed && !b.sales ? 'cerrado' : b.future ? 'por venir' : `${money0(b.sales)} vendidos`}${b.goal ? `, el local pide ${money0(b.goal)}` : ''}`}>
          <span className="plot" aria-hidden>
            <i style={{ height: b.sales ? `max(6px, ${pct(b.sales)})` : 0 }} />
            {b.goal > 0 && <em style={{ bottom: pct(b.goal) }} />}
          </span>
          <span className="lab" aria-hidden>{b.label}</span>
        </button>
      ))}
    </div>
  );
}
