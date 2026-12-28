'use client';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { MonthSwitch } from '@/components/MonthSwitch';
import type { FinanceData } from '@/components/useFinance';
import { Group, Item, Lead } from '@/components/ui';
import { money0, type Month } from '@/lib/finance';
import { Count } from './partes';

const NAMES: Record<string, string> = { Insumo: 'Material', Fijo: 'Gastos fijos', Equipo: 'Equipo', Trámite: 'Trámites', Otro: 'Otros' };

/** Lo que salió este mes: total, contra lo apartado para material, y por tipo */
export function Gastos({ m, data, ym, setYm }: { m: Month; data: FinanceData; ym: string; setYm: (v: string) => void }) {
  const total = data.expenses.reduce((a, x) => a + Number(x.amount), 0);
  const by: Record<string, number> = {};
  for (const x of data.expenses) by[x.kind] = (by[x.kind] ?? 0) + Number(x.amount);
  const kinds = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const apart = (m.totalSales * Number(data.settings.supplies_pct)) / 100;
  const mat = by.Insumo ?? 0;
  return (
    <>
      <MonthSwitch ym={ym} onChange={setYm} />
      <section className="lift stack">
        <div>
          <p className="big"><Count value={total} format={money0} /></p>
          <p className="muted">{data.expenses.length ? 'gastaste este mes' : 'Anota lo que compras y aquí verás en qué se va.'}</p>
        </div>
        <ul className="meters">
          <li>
            <div className="row between"><b>Material</b><span>{apart === 0 ? 'Sin cobros aún' : mat > apart ? `${money0(mat - apart)} más de lo apartado` : `Te quedan ${money0(apart - mat)}`}</span></div>
            <div className="meter" aria-hidden><span className="mat" style={{ width: `${apart ? Math.min(100, (mat / apart) * 100) : 0}%` }} /></div>
            <small>Compraste {money0(mat)}. De tus cobros apartas {money0(apart)}, el {Number(data.settings.supplies_pct)}%.</small>
          </li>
        </ul>
        <Link className="btn" href="/admin/finanzas/movimientos?tab=gastos&nuevo=1"><Icon name="plus" />Anotar un gasto</Link>
      </section>
      {kinds.length > 0 && (
        <Group title="En qué se fue">
          <ul className="hours plain">
            {kinds.map(([k, v]) => (
              <li key={k}><div className="row between"><b>{NAMES[k] ?? k}</b><span className="v">{money0(v)}</span></div>
                <div className="bar2" aria-hidden><span style={{ width: `${(v / kinds[0][1]) * 100}%` }} /></div></li>
            ))}
          </ul>
        </Group>
      )}
      <Group flush>
        <ul className="rows">
          <li><Item lead={<Lead icon="doc" />} title="Todos los gastos" sub="Revisa, borra o carga los fijos" href="/admin/finanzas/movimientos?tab=gastos" /></li>
          <li><Item lead={<Lead icon="home" />} title="Gastos fijos" sub={`${money0(m.fixedBudget)} al mes`} href="/admin/finanzas/ajustes" /></li>
        </ul>
      </Group>
    </>
  );
}
