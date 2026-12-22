'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch, useMonth } from '@/components/MonthSwitch';
import { AdminTabs } from '@/components/Tabs';
import { GoalTrack, Verdict } from '@/components/Goals';
import { Icon } from '@/components/Icon';
import { FINANCE_TABS, Group, PageHead, PageSkeleton, SegLinks, Skeleton } from '@/components/ui';
import { mxToday, fmtDay } from '@/lib/types';
import { LIGHT_LABEL, buildMonth, lightFor, money0, weekday, type Light } from '@/lib/finance';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const LEGEND: [Light, string][] = [['red', 'No cubre'], ['yellow', 'Mínimo'], ['green', 'Con sueldo'], ['top', 'Lo ideal']];
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)));

export default function Metas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [ym, setYm] = useMonth();
  const [picked, setPicked] = useState<string | null>(null);
  const { data, error } = useFinance(ym, !!profile);
  const m = useMemo(() => data && buildMonth(ym, today, data.settings, data.fixed, data.rentals, data.sales), [data, ym, today]);

  if (loading || !profile) return <PageSkeleton />;

  const ticket = Number(data?.settings.target_ticket || 1);
  const citas = (v: number) => Math.max(0, Math.ceil(v / ticket));
  const sel = m?.rows.find((r) => r.date === picked);
  const t = m?.today;
  const tLight = t && lightFor(t.row.sales, t.adjusted);
  const missing = t ? t.adjusted.keep - t.row.sales : 0;

  return (
    <main className="wrap">
      <PageHead title="Finanzas">
        <Link className="btn sm" href="/admin/finanzas/movimientos?tab=cobros&nuevo=1"><Icon name="plus" />Cobro</Link>
        <Link className="icon-btn" href="/admin/finanzas/ajustes" aria-label="Metas y gastos fijos"><Icon name="gear" /></Link>
      </PageHead>
      <SegLinks label="Secciones de finanzas" links={FINANCE_TABS} />
      <MonthSwitch ym={ym} onChange={(v) => { setYm(v); setPicked(null); }} />
      {error && <div className="msg err" role="alert">{error}</div>}
      {!m && !error && <Skeleton heights={[220, 260, 320]} />}
      {m && (
        <div className="cols">
          <div>
            {t && tLight && (t.row.slots > 0 ? (
              <Group title="Hoy" action={<span className="muted">{t.row.count} {t.row.count === 1 ? 'cobro' : 'cobros'}</span>}>
                <div className="stack">
                  <div className="big">{money0(t.row.sales)}</div>
                  <Verdict light={tLight}>{missing > 0 ? `Faltan ${money0(missing)} para sostener el local` : LIGHT_LABEL[tLight]}</Verdict>
                  <GoalTrack have={t.row.sales} goals={t.adjusted} light={tLight} citas={citas} />
                  {t.adjusted.keep > t.row.goals.keep + 1 && <p className="muted">La meta de hoy subió porque el mes va atrasado.</p>}
                </div>
              </Group>
            ) : <Group title="Hoy"><p className="muted">Hoy no abres. La meta se repartió entre los días con citas.</p></Group>)}

            <Group title={m.isPast ? 'Cierre del mes' : 'El mes hasta hoy'}>
              <div className="stack">
                <div className="big">{money0(m.totalSales)}</div>
                <Verdict light={m.toDateLight} />
                <GoalTrack have={m.totalSales} goals={m.goals} light={m.toDateLight} citas={citas} />
                {!m.isPast && <p className="muted">A esta fecha necesitas {money0(m.toDate.keep)} para sostener el local y {money0(m.toDate.gain)} para cubrir tu sueldo.</p>}
                {m.isCurrent && m.projection > 0 && <p className="muted">A este ritmo cierras en <b style={{ color: 'var(--ink)' }}>{money0(m.projection)}</b>.</p>}
              </div>
            </Group>
          </div>

          <div>
            <Group title="Día por día">
              <div className="stack">
                <div className="cal">
                  {WEEK.map((d, i) => <div key={i} className="h">{d}</div>)}
                  {Array.from({ length: (weekday(m.rows[0].date) + 6) % 7 }, (_, i) => <div key={`e${i}`} />)}
                  {m.rows.map((r) => {
                    const closed = r.slots === 0 && r.sales === 0;
                    return (
                      <button type="button" key={r.date} className={closed ? 'closed' : r.future ? 'future' : r.light} aria-pressed={picked === r.date}
                              onClick={() => setPicked(picked === r.date ? null : r.date)}
                              aria-label={`${fmtDay(`${r.date}T12:00:00-06:00`)}: ${closed ? 'cerrado' : r.future ? `meta mínima ${money0(r.goals.keep)}` : `${money0(r.sales)}, ${LIGHT_LABEL[r.light]}`}`}>
                        <b>{Number(r.date.slice(8))}</b>
                        <small>{closed ? '' : r.future ? short(r.goals.keep) : short(r.sales)}</small>
                      </button>
                    );
                  })}
                </div>
                {sel && (
                  <div className="msg">
                    <b>{fmtDay(`${sel.date}T12:00:00-06:00`)}</b>
                    <p>{money0(sel.sales)} en {sel.count} {sel.count === 1 ? 'cobro' : 'cobros'}, de {sel.slots} citas posibles</p>
                    <p>Metas: {money0(sel.goals.keep)} mínimo, {money0(sel.goals.gain)} con sueldo, {money0(sel.goals.strong)} ideal</p>
                  </div>
                )}
                <div className="legend-row">{LEGEND.map(([l, name]) => <span key={l}><span className={`light ${l}`} />{name}</span>)}</div>
                {!m.isPast && <p className="muted">Los días por venir muestran su meta mínima.</p>}
              </div>
            </Group>

            <Group title="Qué necesitas al mes" flush>
              <div className="kpis">
                <div>Para sostener el local<b>{citas(m.goals.keep)} citas</b>de {money0(ticket)}</div>
                <div>Para tu sueldo<b>{citas(m.goals.gain)} citas</b>{Math.round((citas(m.goals.gain) / m.totalSlots) * 100)}% de ocupación</div>
                <div>Ticket para tu sueldo<b>{money0(m.goals.gain / (m.totalSlots * 0.8))}</b>si llenas el 80%</div>
                <div>Citas posibles<b>{m.totalSlots}</b>en el mes</div>
              </div>
            </Group>
          </div>
        </div>
      )}
      <AdminTabs />
    </main>
  );
}
