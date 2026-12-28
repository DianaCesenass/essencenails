'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch, useMonth } from '@/components/MonthSwitch';
import { AdminTabs } from '@/components/Tabs';
import { GoalTrack, Verdict } from '@/components/Goals';
import { Icon } from '@/components/Icon';
import { FINANCE_TABS, Field, Group, Num, PageHead, PageSkeleton, SegLinks, Skeleton } from '@/components/ui';
import { mxToday, fmtDay, fmtDur, money, type Service } from '@/lib/types';
import { LIGHT_LABEL, buildMonth, hourGoal, lightFor, money0, perHour, split, weekday, workHours, type Light } from '@/lib/finance';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const LEGEND: [Light, string][] = [['red', 'No cubre'], ['yellow', 'Mínimo'], ['green', 'Con sueldo'], ['top', 'Lo ideal']];
const PACE: Partial<Record<Light, string>> = { red: 'Vas abajo de lo que pide el local', yellow: 'Vas al ritmo de cubrir el local', green: 'Vas al ritmo de tu sueldo', top: 'Vas al ritmo de lo ideal' };
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)));

export default function Metas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [ym, setYm] = useMonth();
  const [picked, setPicked] = useState<string | null>(null);
  const { data, error } = useFinance(ym, !!profile);
  const m = useMemo(() => data && buildMonth(ym, today, data.settings, data.fixed, data.rentals, data.sales), [data, ym, today]);

  const [services, setServices] = useState<Service[]>([]);
  const [amount, setAmount] = useState<number | null>(null);
  useEffect(() => {
    if (profile) supabase().from('services').select('*').eq('active', true).in('category', ['manos', 'pies']).then(({ data }) => setServices((data as Service[]) ?? []));
  }, [profile]);

  if (loading || !profile) return <PageSkeleton />;

  const ticket = Number(data?.settings.target_ticket || 1);
  const citas = (v: number) => Math.max(0, Math.ceil(v / ticket));
  const sel = m?.rows.find((r) => r.date === picked);
  const t = m?.today;
  const tLight = t && lightFor(t.row.sales, t.adjusted);
  const cfg = data?.settings;
  const cobro = amount ?? ticket;
  const part = m && cfg ? split(cobro, cfg, m.margin, m.fixedNet, m.goals.gain) : null;
  const need = m ? citas(m.goals.keep) : 0;
  const leftKeep = m ? citas(m.goals.keep - m.totalSales) : 0;
  const leftGain = m ? citas(m.goals.gain - m.totalSales) : 0;
  const goalHour = cfg ? hourGoal(cfg) : 0;
  const hourly = m && cfg ? services.map((s) => ({ s, v: perHour(s.price, s.duration_min, cfg, m.margin, m.fixedNet) })).sort((a, b) => b.v - a.v) : [];
  const top = Math.max(goalHour, ...hourly.map((h) => h.v), 1);
  const plural = (v: number) => `${v} ${v === 1 ? 'cita' : 'citas'}`;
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

            <Group title="Citas para cubrir el local" note={`Cada gota es una cita de ${money0(ticket)}.`}>
              <div className="stack">
                {need <= 60 && <ul className="drops mini lv2" aria-hidden>{Array.from({ length: need }, (_, i) => <li key={i} className={i < need - leftKeep ? '' : 'off'} />)}</ul>}
                <p style={{ fontSize: 17 }}><b>{leftKeep > 0 ? `Te ${leftKeep === 1 ? 'falta' : 'faltan'} ${plural(leftKeep)}` : 'El local ya está cubierto'}</b>{leftKeep > 0 ? ` de ${need} para cubrir el local.` : '.'}</p>
                <p className="muted" style={{ fontSize: 15 }}>{leftGain > 0 ? `Para tu sueldo de ${money0(Number(cfg!.profit_goal))} son ${citas(m.goals.gain)} en total: te faltan ${leftGain}.` : `Tu sueldo de ${money0(Number(cfg!.profit_goal))} también está cubierto.`} En este mes caben {m.totalSlots}.</p>
              </div>
            </Group>

            <Group title={m.isPast ? 'Cierre del mes' : 'El mes hasta hoy'}>
              <div className="stack">
                <div className="big">{money0(m.totalSales)}</div>
                <Verdict light={m.toDateLight}>{m.isPast ? undefined : PACE[m.toDateLight]}</Verdict>
                <GoalTrack have={m.totalSales} goals={m.goals} light={m.toDateLight} citas={citas} />
                {!m.isPast && <p className="muted">A esta fecha necesitas {money0(m.toDate.keep)} para sostener el local y {money0(m.toDate.gain)} para cubrir tu sueldo.</p>}
                {m.isCurrent && m.projection > 0 && <p className="muted">A este ritmo cierras en <b style={{ color: 'var(--ink)' }}>{money0(m.projection)}</b>.</p>}
              </div>
            </Group>
          </div>

          <div>
            {part && cfg && (
              <Group title="De cada cobro" note="Cuánto separar para que alcance para todo.">
                <div className="stack">
                  <Field label="Si cobras"><Num pre="$" value={cobro} onChange={setAmount} /></Field>
                  <div className="parts" aria-hidden>
                    <i className="mat" style={{ flexGrow: part.supplies }} />{part.reserve > 0 && <i className="fon" style={{ flexGrow: part.reserve }} />}<i className="loc" style={{ flexGrow: part.local }} /><i className="you" style={{ flexGrow: part.you }} />
                  </div>
                  <ul className="split">
                    <li><i className="mat" /><span>Material<small>{Number(cfg.supplies_pct)}%, estimado. <Link href="/admin/finanzas/ajustes">Cambiar</Link></small></span><b>{money0(part.supplies)}</b></li>
                    {part.reserve > 0 && <li><i className="fon" /><span>Fondo de equipo<small>{Number(cfg.reserve_pct)}%</small></span><b>{money0(part.reserve)}</b></li>}
                    <li><i className="loc" /><span>Local<small>Para juntar {money0(m.fixedNet)} al mes</small></span><b>{money0(part.local)}</b></li>
                    <li><i className="you" /><span>Tú<small>Tu sueldo</small></span><b>{money0(part.you)}</b></li>
                  </ul>
                  <p className="msg">{leftKeep > 0 ? `Esto alcanza si llegas a ${citas(m.goals.gain)} citas. Mientras no cubras el local, guarda también tu parte.` : 'El local de este mes ya está cubierto: lo que separas para él queda para ti.'}</p>
                </div>
              </Group>
            )}

            {hourly.length > 0 && cfg && (
              <Group title="Lo que te deja cada hora" note={`Tu meta es ${money0(goalHour)}: tu sueldo entre ${workHours(cfg)} horas al mes.`}>
                <ul className="hours">
                  {hourly.map(({ s, v }) => (
                    <li key={s.id} className={v >= goalHour ? '' : 'low'}>
                      <div className="row between"><span><b>{s.name}</b><small>{money(s.price)}, {fmtDur(s.duration_min)}</small></span><span className="v">{money0(v)}</span></div>
                      <div className="bar2" aria-hidden><span style={{ width: `${Math.max(2, (v / top) * 100)}%` }} /><i style={{ left: `${(goalHour / top) * 100}%` }} /></div>
                    </li>
                  ))}
                </ul>
                <p className="muted" style={{ marginTop: 14 }}>Ya sin material ni local. La raya marca tu meta; en tono claro, lo que queda abajo.</p>
              </Group>
            )}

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
          </div>
        </div>
      )}
      <AdminTabs />
    </main>
  );
}
