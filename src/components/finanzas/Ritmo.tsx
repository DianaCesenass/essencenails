'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import type { FinanceData } from '@/components/useFinance';
import { Group, Item, Lead, Seg } from '@/components/ui';
import { fmtDay, addDays, dayChip } from '@/lib/types';
import { money0, monthDays, monthName, monthWord, plural, shiftMonth, sumDays, weeksOf, ymOf, type DayRow, type Goals, type Month } from '@/lib/finance';
import { Bars, Count, Meters, type Bar } from './partes';

export type Periodo = 'dia' | 'semana' | 'mes';
const longDay = (d: string) => fmtDay(`${d}T12:00:00-06:00`).replace(',', '');
const span = (w: DayRow[]) => (w.length === 1 ? `${Number(w[0].date.slice(8))}` : `${Number(w[0].date.slice(8))} al ${Number(w[w.length - 1].date.slice(8))}`);

/** Un día, una semana o el mes completo: mismo número grande, mismas metas, y barras que se tocan para entrar al detalle */
export function Ritmo({ m, data, ym, today, per, setPer, setYm, citas }: {
  m: Month; data: FinanceData; ym: string; today: string; per: Periodo; setPer: (p: Periodo) => void; setYm: (v: string) => void; citas: (v: number) => number;
}) {
  const [picked, setPicked] = useState(today);
  const last = monthDays(ym).at(-1)!;
  const day = picked.startsWith(ym) ? picked : ym === ymOf(today) ? today : last; // al cambiar de mes, el día elegido sigue dentro del mes
  const weeks = weeksOf(m.rows);
  const week = weeks.find((w) => w.some((r) => r.date === day))!;
  const row = week.find((r) => r.date === day)!;
  const isToday = day === today;

  const pick = (d: string) => { setPicked(d); if (!d.startsWith(ym)) setYm(ymOf(d)); };
  const step = (dir: 1 | -1) => {
    if (per === 'mes') { const to = shiftMonth(ym, dir); setYm(to); setPicked(to === ymOf(today) ? today : monthDays(to).at(-1)!); return; }
    if (per === 'dia') return pick(addDays(day, dir));
    const to = addDays(dir < 0 ? week[0].date : week[week.length - 1].date, dir);
    pick(to > today ? today : to);
  };
  const noNext = per === 'mes' ? ym >= ymOf(today) : per === 'dia' ? day >= today : week[week.length - 1].date >= today;

  const total = per === 'mes' ? { sales: m.totalSales, count: m.totalCount, slots: m.totalSlots, goals: m.goals } : per === 'semana' ? sumDays(week) : row;
  const goals: Goals = per === 'dia' && isToday && m.today ? m.today.adjusted : total.goals;
  const closed = per === 'dia' && row.slots === 0 && !row.sales;
  const title = per === 'mes' ? monthName(ym) : per === 'dia' ? (isToday ? `Hoy, ${longDay(day).toLowerCase()}` : longDay(day)) : `${span(week)} de ${monthWord(ym)}`;
  const raised = per === 'dia' && isToday && m.today && m.today.adjusted.keep > row.goals.keep + 1;

  const bars: Bar[] = per === 'mes'
    ? weeks.map((w) => { const s = sumDays(w); return { key: w[0].date, label: w.length === 1 ? span(w) : `${Number(w[0].date.slice(8))}-${Number(w[w.length - 1].date.slice(8))}`, name: `Del ${span(w)}`, sales: s.sales, goal: s.goals.keep, future: w[0].date > today, closed: !s.slots }; })
    : week.map((r) => { const c = dayChip(r.date); return { key: r.date, label: `${c.dow.slice(0, 2)} ${c.day}`, name: longDay(r.date), sales: r.sales, goal: r.goals.keep, future: r.future, closed: !r.slots }; });
  const list = data.sales.filter((s) => s.sold_on === day);

  return (
    <>
      <Seg label="Periodo" value={per} onChange={setPer} options={[{ k: 'dia', label: 'Día' }, { k: 'semana', label: 'Semana' }, { k: 'mes', label: 'Mes' }]} />
      <div className="month">
        <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => step(-1)}><Icon name="left" /></button>
        <strong className="center" aria-live="polite">{title}</strong>
        <button type="button" className="icon-btn" aria-label="Siguiente" disabled={noNext} onClick={() => step(1)}><Icon name="right" /></button>
      </div>

      <section className="lift stack">
        <div>
          <p className="big"><Count value={total.sales} format={money0} /></p>
          <p className="muted">{total.count ? plural(total.count, 'cita cobrada', 'citas cobradas') : closed ? 'Cerrado' : 'Sin cobros todavía'}</p>
        </div>
        {closed ? <p className="muted">Este día no abres. Su meta se repartió entre los días con citas.</p> : <Meters have={total.sales} goals={goals} citas={citas} />}
        {raised && <p className="msg">La meta de hoy subió un poco para ponerte al corriente con el mes.</p>}
        {per === 'mes' && m.isCurrent && m.totalCount >= 3 && <p className="msg">Si sigues como vas, cierras {monthWord(ym)} con <b>{money0(m.projection)}</b>.</p>}
      </section>

      {per !== 'dia' && (
        <Group title={per === 'mes' ? 'Semana por semana' : 'Día por día'} note="La raya es lo que cubre el local. Toca una barra.">
          <Bars label={per === 'mes' ? 'Semanas del mes' : 'Días de la semana'} bars={bars} value={per === 'mes' ? week[0].date : day}
                onChange={(k) => setPicked(per === 'mes' ? (weeks.find((w) => w[0].date === k)!.some((r) => r.date === today) ? today : k) : k)} />
          <Detail key={per === 'mes' ? week[0].date : day} name={per === 'mes' ? `${span(week)} de ${monthWord(ym)}` : longDay(day)} s={per === 'mes' ? sumDays(week) : row}
                  future={per === 'mes' ? week[0].date > today : row.future} citas={citas}
                  go={per === 'mes' ? { label: 'Ver la semana', on: () => setPer('semana') } : row.future ? undefined : { label: 'Ver el día', on: () => setPer('dia') }} />
        </Group>
      )}

      {per === 'dia' && list.length > 0 && (
        <Group title="Cobros" flush>
          <ul className="rows">{list.map((s) => <li key={s.id}><Item title={s.client_name} sub={`${s.service}${s.extras ? `, ${s.extras}` : ''} · ${s.payment_method}`} end={<b className="num">{money0(Number(s.amount))}</b>} /></li>)}</ul>
        </Group>
      )}
      {per === 'dia' && list.length === 0 && !row.future && <Link className="btn soft" href="/admin/finanzas/movimientos?tab=cobros&nuevo=1"><Icon name="plus" />Registrar un cobro</Link>}
      {per === 'mes' && (
        <Group flush>
          <ul className="rows">
            <li><Item lead={<Lead icon="chart" />} title="Lo que te quedó" sub="Ya sin material, local ni gastos" href="/admin/finanzas/resultados" /></li>
            <li><Item lead={<Lead icon="wallet" />} title="Todos los cobros" sub="Revisa o borra uno" href="/admin/finanzas/movimientos?tab=cobros" /></li>
          </ul>
        </Group>
      )}
    </>
  );
}

function Detail({ name, s, future, citas, go }: { name: string; s: { sales: number; count: number; slots: number; goals: Goals }; future: boolean; citas: (v: number) => number; go?: { label: string; on: () => void } }) {
  const left = s.goals.keep - s.sales;
  return (
    <div className="detail" aria-live="polite">
      <div><b>{name}</b>
        <p>{!s.slots && !s.sales ? 'Cerrado' : future ? `Caben ${plural(s.slots, 'cita')}. Con ${citas(s.goals.keep)} cubres su parte del local.`
          : `${s.count ? `${money0(s.sales)} en ${plural(s.count, 'cita')}.` : 'Sin cobros.'} ${left > 0 ? `Con ${plural(citas(left), 'cita')}${s.count ? ' más' : ''} cubre su parte del local.` : 'Cubre su parte del local.'}`}</p></div>
      {go && <button type="button" className="btn soft sm" onClick={go.on}>{go.label}</button>}
    </div>
  );
}
