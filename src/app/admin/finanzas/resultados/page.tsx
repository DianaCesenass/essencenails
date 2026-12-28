'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch, useMonth } from '@/components/MonthSwitch';
import { AdminTabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Empty, FINANCE_TABS, Group, Item, PageHead, PageSkeleton, SegLinks, Skeleton } from '@/components/ui';
import { mxToday } from '@/lib/types';
import { buildMonth, money0, statement } from '@/lib/finance';

export default function Resultados() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [ym, setYm] = useMonth();
  const { data, error } = useFinance(ym, !!profile);
  const m = useMemo(() => data && buildMonth(ym, today, data.settings, data.fixed, data.rentals, data.sales), [data, ym, today]);
  const st = useMemo(() => data && m && statement(data.settings, m.fixedBudget, m.totalSales, data.rentals, data.expenses, data.redeemed), [data, m]);

  if (loading || !profile) return <PageSkeleton />;

  const group = (key: 'source' | 'payment_method' | 'service') => {
    const g: Record<string, number> = {};
    for (const x of data?.sales ?? []) g[x[key]] = (g[x[key]] ?? 0) + Number(x.amount);
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  };
  const supplies = Number(data?.settings.supplies_pct);

  return (
    <main className="wrap">
      <PageHead title="Finanzas">
        <Link className="icon-btn" href="/admin/finanzas/ajustes" aria-label="Metas y gastos fijos"><Icon name="gear" /></Link>
      </PageHead>
      <SegLinks label="Secciones de finanzas" links={FINANCE_TABS} />
      <MonthSwitch ym={ym} onChange={setYm} />
      {error && <div className="msg err" role="alert">{error}</div>}
      {!st && !error && <Skeleton heights={[90, 320, 200]} />}
      {data && m && st && (
        <>
          <Group title="Citas del mes" flush>
            <div className="kpis three">
              <div>Cobradas<b>{m.totalCount}</b></div>
              <div>Ticket medio<b>{money0(m.totalCount ? m.totalSales / m.totalCount : 0)}</b></div>
              <div>Ocupación<b>{m.totalSlots ? Math.round((m.totalCount / m.totalSlots) * 100) : 0}%</b></div>
            </div>
          </Group>
          <div className="cols">
            <div>
              <Group title="Cuánto te queda" flush>
                <ul className="rows">
                  <Line label="Cobros de servicios" v={st.sales} />
                  {st.rentalIncome > 0 && <Line label="Renta de estaciones" sub={st.rentalPaid < st.rentalIncome ? `Pagado ${money0(st.rentalPaid)}` : undefined} v={st.rentalIncome} />}
                  {st.redeemed > 0 && <Line label="Saldo que usaron clientas" v={-st.redeemed} />}
                  <Line label="Material" sub={`${supplies}%, estimado`} v={-st.supplies} />
                  <Line label="Gastos fijos" v={-st.fixedBudget} />
                  {st.other > 0 && <Line label="Otros gastos" v={-st.other} />}
                  <Line label="Libre para ti" v={st.free} total />
                  <Line label="Fondo de equipo y trámites" sub={`${data.settings.reserve_pct}% por apartar`} v={-st.reserve} />
                  <Line label="Libre después del fondo" v={st.profit} total />
                </ul>
              </Group>
            </div>
            <div>
              <Group title="Lo que gastaste de verdad" flush>
                <ul className="rows">
                  <Line label="Material comprado" sub={`Apartaste ${money0(st.supplies)}`} v={st.suppliesReal} />
                  <Line label="Gastos fijos pagados" sub={`Presupuesto ${money0(st.fixedBudget)}`} v={st.fixedReal} />
                  <Line label="Equipo y trámites" sub={`Fondo del mes ${money0(st.reserve)}`} v={st.reserveUsed} />
                </ul>
                {st.sales > 0 && st.suppliesReal > 0 && Math.abs(st.suppliesRealPct - supplies) >= 3 && (
                  <p className="msg" style={{ margin: 16 }}>
                    Tu material va en {st.suppliesRealPct.toFixed(0)}% de las ventas, no {supplies}%. Si se repite al cierre, <Link href="/admin/finanzas/ajustes">ajusta tus metas</Link>.
                  </p>
                )}
              </Group>
              {data.sales.length === 0 ? <div className="box"><Empty icon="chart" title="Sin cobros este mes" /></div> : (
                <>
                  <Breakdown title="Servicios que más venden" rows={group('service').slice(0, 6)} />
                  <Breakdown title="De dónde llegan" rows={group('source')} />
                  <Breakdown title="Cómo te pagan" rows={group('payment_method')} />
                </>
              )}
            </div>
          </div>
        </>
      )}
      <AdminTabs />
    </main>
  );
}

function Line({ label, sub, v, total }: { label: string; sub?: string; v: number; total?: boolean }) {
  return (
    <li><Item className={total ? 'sum' : ''} title={label} sub={sub}
      end={<span className="num" style={total ? { color: v >= 0 ? 'var(--ok)' : 'var(--err)' } : undefined}>{v < 0 ? '−' : ''}{money0(Math.abs(v))}</span>} /></li>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = rows[0]?.[1] || 1;
  return (
    <Group title={title}>
      <div className="stack" style={{ gap: 14 }}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <div className="row between" style={{ fontSize: 15 }}><span>{k}</span><span className="num">{money0(v)}</span></div>
            <div className="hbar" style={{ width: `${(v / max) * 100}%` }} />
          </div>
        ))}
      </div>
    </Group>
  );
}
