'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch } from '@/components/MonthSwitch';
import { Tabs } from '@/components/Tabs';
import { mxToday, fmtDay } from '@/lib/types';
import { LIGHT_LABEL, buildMonth, money0, statement, weekday, type Goals, type Light } from '@/lib/finance';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)));

export default function Finanzas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const { data, error } = useFinance(ym, !!profile);

  const m = useMemo(() => data && buildMonth(ym, today, data.settings, data.fixed, data.rentals, data.sales), [data, ym, today]);
  const st = useMemo(() => data && m && statement(data.settings, m.fixedBudget, m.totalSales, data.rentals, data.expenses, data.redeemed), [data, m]);

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;
  if (error) return <main className="wrap"><div className="msg err">{error}</div><Tabs admin /></main>;
  if (!data || !m || !st) return <main className="wrap"><p className="muted">Cargando finanzas…</p><Tabs admin /></main>;

  const ticket = Number(data.settings.target_ticket);
  const citas = (v: number) => Math.max(0, Math.ceil(v / ticket));
  const first = m.rows[0].date;
  const offset = (weekday(first) + 6) % 7; // semana empieza en lunes
  const sel = m.rows.find((r) => r.date === picked);
  const scaleMax = Math.max(m.goals.strong, m.totalSales) * 1.05 || 1;
  const pct = (v: number) => `${Math.min(100, (v / scaleMax) * 100)}%`;
  const occupancy = m.totalSlots ? Math.round((m.totalCount / m.totalSlots) * 100) : 0;
  const avgTicket = m.totalCount ? m.totalSales / m.totalCount : 0;

  const group = (key: 'source' | 'payment_method' | 'service') => {
    const g: Record<string, number> = {};
    for (const x of data.sales) g[x[key]] = (g[x[key]] ?? 0) + Number(x.amount);
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  };

  return (
    <main className="wrap">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h1>Finanzas</h1>
        <Link className="btn ghost small" href="/admin/finanzas/ajustes">Ajustes</Link>
      </div>
      <MonthSwitch ym={ym} onChange={(v) => { setYm(v); setPicked(null); }} />

      {/* ---------- Hoy ---------- */}
      {m.today && (m.today.row.slots > 0 ? (
        <TodayCard sales={m.today.row.sales} count={m.today.row.count} adjusted={m.today.adjusted} raised={m.today.adjusted.keep > m.today.row.goals.keep + 1}
                   light={lightNow(m.today.row.sales, m.today.adjusted)} citas={citas} />
      ) : (
        <section className="card"><h3>Hoy no abres</h3><p className="muted" style={{ margin: '4px 0 0' }}>Descansa: la meta de hoy se repartió entre los días con citas.</p></section>
      ))}

      {/* ---------- El mes ---------- */}
      <section className={`card tl-card ${m.toDateLight}`}>
        <div className="row between">
          <div>
            <div className="muted">{m.isPast ? 'Cierre del mes' : 'El mes hasta hoy'}</div>
            <div className="big" style={{ fontSize: 38 }}>{money0(m.totalSales)}</div>
          </div>
          <div className="center"><span className={`light lg ${m.toDateLight}`} /></div>
        </div>
        <p style={{ margin: '8px 0 0', fontWeight: 600 }}>{LIGHT_LABEL[m.toDateLight]}</p>
        {!m.isPast && <p className="muted" style={{ margin: '2px 0 0' }}>Para ir en amarillo deberías llevar {money0(m.toDate.keep)} a esta fecha; para cubrir tu sueldo, {money0(m.toDate.gain)}.</p>}
        <div className="track" aria-hidden>
          <div className="fill" style={{ width: pct(m.totalSales), background: `var(--l-${m.toDateLight === 'off' ? 'red' : m.toDateLight})` }} />
          <div className="mark" style={{ left: pct(m.goals.keep) }}><span>Mínimo</span></div>
          <div className="mark" style={{ left: pct(m.goals.gain) }}><span style={{ transform: 'translateX(-90%)' }}>Sueldo</span></div>
          <div className="mark" style={{ left: pct(m.goals.strong) }}><span style={{ transform: 'translateX(-20%)' }}>Ideal</span></div>
        </div>
        <ul className="list">
          <GoalRow label="1 · Sostener el local" goal={m.goals.keep} have={m.totalSales} light="yellow" citas={citas} />
          <GoalRow label="2 · Local + tu sueldo" goal={m.goals.gain} have={m.totalSales} light="green" citas={citas} />
          <GoalRow label="3 · Lo ideal" goal={m.goals.strong} have={m.totalSales} light="top" citas={citas} />
        </ul>
        {m.isCurrent && m.projection > 0 && (
          <p className="muted" style={{ margin: '10px 0 0' }}>
            A este ritmo cierras el mes en <b style={{ color: 'var(--ink)' }}>{money0(m.projection)}</b>: {LIGHT_LABEL[lightNow(m.projection, m.goals)].toLowerCase()}.
          </p>
        )}
      </section>

      {/* ---------- Calendario ---------- */}
      <section className="card">
        <h3 style={{ marginBottom: 10 }}>Día por día</h3>
        <div className="cal">
          {WEEK.map((d, i) => <div key={i} className="h">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
          {m.rows.map((r) => {
            const cls = r.slots === 0 && r.sales === 0 ? 'closed' : r.future ? 'future' : r.light;
            return (
              <button key={r.date} className={cls} aria-pressed={picked === r.date} onClick={() => setPicked(picked === r.date ? null : r.date)}
                      aria-label={`${r.date}: ${money0(r.sales)}`}>
                <b>{Number(r.date.slice(8))}</b>
                <small>{r.slots === 0 && r.sales === 0 ? '' : r.future ? short(r.goals.keep) : r.sales ? short(r.sales) : '0'}</small>
              </button>
            );
          })}
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 12, marginTop: 12, fontSize: 12.5 }}>
          {(['red', 'yellow', 'green', 'top'] as Light[]).map((l) => (
            <span key={l} className="row" style={{ gap: 6 }}><span className={`light ${l}`} style={{ width: 10, height: 10 }} />{LIGHT_LABEL[l]}</span>
          ))}
        </div>
        <p className="muted" style={{ margin: '8px 0 0' }}>Los días por venir muestran cuánto necesitas para sostener el local.</p>
        {sel && (
          <div className="perk" style={{ marginTop: 12, display: 'block' }}>
            <strong>{fmtDay(`${sel.date}T12:00:00-06:00`)}</strong>
            <div className="muted">{sel.slots} citas posibles · {sel.count} cobros · {money0(sel.sales)}</div>
            <div style={{ fontSize: 14, marginTop: 4 }}>
              Mínimo {money0(sel.goals.keep)} · Con sueldo {money0(sel.goals.gain)} · Ideal {money0(sel.goals.strong)}
            </div>
          </div>
        )}
      </section>

      {/* ---------- Indicadores ---------- */}
      <div className="kpis" style={{ marginBottom: 12 }}>
        <div className="kpi"><span className="muted">Citas cobradas</span><b>{m.totalCount}</b></div>
        <div className="kpi"><span className="muted">Ticket promedio</span><b>{money0(avgTicket)}</b></div>
        <div className="kpi"><span className="muted">Ocupación</span><b>{occupancy}%</b><span className="muted">de {m.totalSlots} citas posibles</span></div>
        <div className="kpi"><span className="muted">Para sostener</span><b>{citas(m.goals.keep)} citas</b><span className="muted">a {money0(ticket)} c/u</span></div>
        <div className="kpi"><span className="muted">Para tu sueldo</span><b>{citas(m.goals.gain)} citas</b><span className="muted">{Math.round((citas(m.goals.gain) / m.totalSlots) * 100)}% de ocupación</span></div>
        <div className="kpi"><span className="muted">Ticket para tu sueldo</span><b>{money0(m.goals.gain / (m.totalSlots * 0.8))}</b><span className="muted">si llenas el 80%</span></div>
      </div>

      {/* ---------- Estado de resultados ---------- */}
      <section className="card lines">
        <h3 style={{ marginBottom: 6 }}>Cómo va el dinero</h3>
        <ul className="list">
          <Line label="Cobros de servicios" v={st.sales} />
          {st.rentalIncome > 0 && <Line label={`Renta de estaciones${st.rentalPaid < st.rentalIncome ? ` (pagado ${money0(st.rentalPaid)})` : ''}`} v={st.rentalIncome} />}
          {st.redeemed > 0 && <Line label="Saldo canjeado por clientas" v={-st.redeemed} />}
          <Line label={`Insumos (${data.settings.supplies_pct}% apartado)`} v={-st.supplies} />
          <Line label="Gastos fijos" v={-st.fixedBudget} />
          {st.other > 0 && <Line label="Otros gastos" v={-st.other} />}
          <li className="total"><span>Libre para ti</span><span style={{ color: st.free >= 0 ? 'var(--ok)' : 'var(--err)' }}>{money0(st.free)}</span></li>
          <Line label={`Aparta para equipo y trámites (${data.settings.reserve_pct}%)`} v={-st.reserve} />
          <li className="total"><span>Libre después del fondo</span><span style={{ color: st.profit >= 0 ? 'var(--ok)' : 'var(--err)' }}>{money0(st.profit)}</span></li>
        </ul>
      </section>

      <section className="card">
        <h3>Compras reales contra lo apartado</h3>
        <ul className="list" style={{ marginTop: 6 }}>
          <li><span>Insumos comprados<br /><span className="muted">Apartaste {money0(st.supplies)}</span></span>
            <span style={{ textAlign: 'right' }}>{money0(st.suppliesReal)}<br /><span className="muted">{st.sales ? `${st.suppliesRealPct.toFixed(0)}% de ventas` : '—'}</span></span></li>
          <li><span>Gastos fijos pagados<br /><span className="muted">Presupuesto {money0(st.fixedBudget)}</span></span><span>{money0(st.fixedReal)}</span></li>
          <li><span>Equipo y trámites<br /><span className="muted">Fondo del mes {money0(st.reserve)}</span></span><span>{money0(st.reserveUsed)}</span></li>
        </ul>
        {st.sales > 0 && st.suppliesReal > 0 && Math.abs(st.suppliesRealPct - Number(data.settings.supplies_pct)) >= 3 && (
          <p className="msg" style={{ background: 'var(--blush)', marginTop: 10 }}>
            Tus insumos reales van en {st.suppliesRealPct.toFixed(0)}% de las ventas, no {data.settings.supplies_pct}%. Si se repite al cierre, ajústalo en Ajustes para que las metas sean reales.
          </p>
        )}
      </section>

      {data.sales.length > 0 && (
        <section className="card">
          <Breakdown title="¿De dónde llegan?" rows={group('source')} />
          <Breakdown title="Servicios que más venden" rows={group('service').slice(0, 6)} />
          <Breakdown title="Cómo te pagan" rows={group('payment_method')} />
        </section>
      )}

      <div className="row" style={{ marginBottom: 12 }}>
        <Link className="btn rose" href="/admin/finanzas/movimientos?tab=cobros">Registrar cobro</Link>
        <Link className="btn ghost" href="/admin/finanzas/movimientos?tab=gastos">Registrar gasto</Link>
      </div>
      <Link className="btn ghost" href="/admin/finanzas/movimientos?tab=rentas">Rentas de estación</Link>
      <Tabs admin />
    </main>
  );
}

function lightNow(v: number, g: Goals): Light {
  if (v >= g.strong && g.strong > 0) return 'top';
  if (v >= g.gain && g.gain > 0) return 'green';
  if (v >= g.keep) return 'yellow';
  return 'red';
}

function TodayCard({ sales, count, adjusted, light, citas, raised }: { sales: number; count: number; adjusted: Goals; light: Light; citas: (v: number) => number; raised: boolean }) {
  const missingKeep = adjusted.keep - sales;
  return (
    <section className={`card tl-card ${light}`}>
      <div className="row between">
        <div>
          <div className="muted">Hoy llevas</div>
          <div className="big" style={{ fontSize: 44 }}>{money0(sales)}</div>
          <div className="muted">{count} {count === 1 ? 'cobro' : 'cobros'}</div>
        </div>
        <span className={`light lg ${light}`} />
      </div>
      <p style={{ margin: '10px 0 4px', fontWeight: 600 }}>
        {missingKeep > 0 ? `Te faltan ${money0(missingKeep)} para sostener el local hoy` : LIGHT_LABEL[light]}
      </p>
      <ul className="list">
        <GoalRow label="Sostener el local" goal={adjusted.keep} have={sales} light="yellow" citas={citas} />
        <GoalRow label="Local + tu sueldo" goal={adjusted.gain} have={sales} light="green" citas={citas} />
        <GoalRow label="Lo ideal" goal={adjusted.strong} have={sales} light="top" citas={citas} />
      </ul>
      {raised && <p className="muted" style={{ margin: '8px 0 0' }}>La meta de hoy subió porque el mes va atrasado: incluye lo que faltó en días anteriores.</p>}
    </section>
  );
}

function GoalRow({ label, goal, have, light, citas }: { label: string; goal: number; have: number; light: Light; citas: (v: number) => number }) {
  const done = have >= goal;
  const left = goal - have;
  return (
    <li>
      <span className="row" style={{ gap: 10 }}><span className={`light ${done ? light : ''}`} style={{ width: 12, height: 12 }} />{label}</span>
      <span style={{ textAlign: 'right' }}>
        {money0(goal)}<br />
        <span className="muted">{done ? 'Lograda' : `Faltan ${money0(left)} · ${citas(left)} ${citas(left) === 1 ? 'cita' : 'citas'}`}</span>
      </span>
    </li>
  );
}

function Line({ label, v }: { label: string; v: number }) {
  return <li><span>{label}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v < 0 ? '−' : ''}{money0(Math.abs(v))}</span></li>;
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = rows[0]?.[1] || 1;
  return (
    <div style={{ marginBottom: 16 }}>
      <h3 style={{ marginBottom: 8 }}>{title}</h3>
      {rows.map(([k, v]) => (
        <div key={k} style={{ marginBottom: 8 }}>
          <div className="row between" style={{ fontSize: 14 }}><span>{k}</span><span>{money0(v)}</span></div>
          <div className="hbar" style={{ width: `${(v / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}
