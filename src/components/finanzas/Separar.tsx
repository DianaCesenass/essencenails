'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Num } from '@/components/ui';
import { money0, split, type FinanceSettings, type Month } from '@/lib/finance';
import { money, type Service } from '@/lib/types';
import { Count } from './partes';
import { Parts } from './Inicio';

/** Escribe un cobro o toca un servicio y mira cuánto guardar en cada lugar */
export function Separar({ m, cfg, services, citas }: { m: Month; cfg: FinanceSettings; services: Service[]; citas: (v: number) => number }) {
  const [amount, setAmount] = useState(Number(cfg.target_ticket));
  const part = split(amount, cfg, m.margin, m.fixedNet, m.goals.gain);
  const rows = [
    ['mat', 'Material', <>{Number(cfg.supplies_pct)}%, estimado. <Link href="/admin/finanzas/ajustes">Cambiar</Link></>, part.supplies],
    ...(part.reserve > 0 ? [['fon', 'Fondo de equipo', `${Number(cfg.reserve_pct)}%`, part.reserve] as const] : []),
    ['loc', 'Local', `Para juntar ${money0(m.fixedNet)} al mes`, part.local],
    ['you', 'Tú', 'Tu sueldo', part.you],
  ] as const;
  return (
    <>
      <section className="lift stack">
        <Field label="Si cobras"><span className="amount-num"><Num pre="$" value={amount} onChange={setAmount} /></span></Field>
        <Parts part={part} />
        <ul className="split">
          {rows.map(([k, name, note, v]) => <li key={k}><i className={k} /><span>{name}<small>{note}</small></span><b><Count value={v} format={money0} /></b></li>)}
        </ul>
        <p className="msg">{m.totalSales < m.goals.keep ? `Esto alcanza si llegas a ${citas(m.goals.gain)} citas. Mientras no cubras el local, guarda también tu parte.` : 'El local de este mes ya está cubierto: lo que separas para él queda para ti.'}</p>
      </section>
      {services.length > 0 && (
        <section className="group">
          <h2>Prueba con un servicio</h2>
          <div className="chips" role="group" aria-label="Servicios">
            {services.map((s) => <button type="button" key={s.id} className="chip" aria-pressed={amount === Number(s.price)} onClick={() => setAmount(Number(s.price))}>{s.name} {money(s.price)}</button>)}
          </div>
        </section>
      )}
    </>
  );
}
