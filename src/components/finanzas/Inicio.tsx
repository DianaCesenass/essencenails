'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { MonthSwitch } from '@/components/MonthSwitch';
import type { FinanceData } from '@/components/useFinance';
import { Seg } from '@/components/ui';
import { hourGoal, money0, monthWord, perHour, plural, slotsLeft, split, sumDays, weeksOf, type Month } from '@/lib/finance';
import type { Service } from '@/lib/types';
import { Count } from './partes';

export type Ver = 'dia' | 'semana' | 'mes' | 'separar' | 'servicios' | 'gastos';
type Props = { m: Month; data: FinanceData; services: Service[]; ym: string; today: string; citas: (v: number) => number; setYm: (v: string) => void; open: (v: Ver) => void };

/** Una sola respuesta arriba (cuántas citas faltan) y, debajo, una pieza por cada cosa que se puede hacer */
export function Inicio({ m, data, services, ym, today, citas, setYm, open }: Props) {
  const cfg = data.settings;
  const ticket = Number(cfg.target_ticket);
  const [goal, setGoal] = useState<'keep' | 'gain'>(m.totalSales >= m.goals.keep ? 'gain' : 'keep');
  const month = monthWord(ym);
  const need = citas(m.goals[goal]);
  const left = citas(m.goals[goal] - m.totalSales);
  const local = citas(m.goals.keep);
  const what = goal === 'keep' ? `el local de ${month}` : 'el local y tu sueldo';
  const room = m.isCurrent ? slotsLeft(m.rows, today) : 0;

  const part = split(ticket, cfg, m.margin, m.fixedNet, m.goals.gain);
  const weeks = weeksOf(m.rows).map((w) => sumDays(w).sales);
  const weekMax = Math.max(...weeks, 1);
  const spent = data.expenses.reduce((a, x) => a + Number(x.amount), 0);
  const hourly = services.map((s) => ({ s, v: perHour(s.price, s.duration_min, cfg, m.margin, m.fixedNet) })).sort((a, b) => b.v - a.v);
  const good = hourly.filter((h) => h.v >= hourGoal(cfg)).length;
  const t = m.today;

  return (
    <>
      <MonthSwitch ym={ym} onChange={setYm} />
      <section className={`gel ${goal}`} aria-live="polite">
        <img src={`/img/tarjeta-${goal === 'keep' ? 'clasica' : 'glam'}.webp`} alt="" width={1080} height={612} />
        {left > 0 ? (
          <>
            <p className="n"><Count value={left} /></p>
            <p className="what">{m.totalSales === 0 && !m.isPast ? `${need === 1 ? 'cita cubre' : 'citas cubren'} ${what}`
              : m.isPast ? `${left === 1 ? 'cita faltó' : 'citas faltaron'} para ${what}` : `${left === 1 ? 'cita te falta' : 'citas te faltan'} para ${what}`}</p>
          </>
        ) : (
          <>
            <p className="n word">Cubierto</p>
            <p className="what">{goal === 'keep' ? `El local de ${month} ya está pagado con tus citas` : `El local y tu sueldo de ${month} ya salieron de tus citas`}</p>
          </>
        )}
      </section>

      <Seg label="Qué quieres cubrir" value={goal} onChange={setGoal} options={[{ k: 'keep', label: 'El local' }, { k: 'gain', label: 'Local y mi sueldo' }]} />
      <div className="advance">
        <p><b><Count value={m.totalSales} format={money0} /></b> de {money0(m.goals[goal])}</p>
        {need > 0 && need <= 80 && (
          <ul key={goal} className={`drops ${need > 40 ? 'xs' : 'mini'}`} aria-hidden>
            {Array.from({ length: need }, (_, i) => <li key={i} className={i < need - left ? (i < local ? '' : 'you') : 'off'} style={{ animationDelay: `${Math.min(i, need - left) * 18}ms` }} />)}
          </ul>
        )}
        <p className="muted">{m.totalSales === 0 && m.isCurrent ? 'Se pinta una gota' : 'Cada gota es una cita'} {m.totalSales === 0 && m.isCurrent ? `por cada ${money0(ticket)} que cobres.` : `de ${money0(ticket)}.`}{m.isCurrent && left > 0 && ` En lo que queda de ${month} ${room === 1 ? 'cabe 1 cita' : `caben ${room}`}.`}</p>
      </div>
      <section className="group">
        <h2>Cada cobro</h2>
        <div className="pieces">
          {t && (
            <Piece ver="dia" open={open} tone="vino" icon="calendar" name="Hoy" value={money0(t.row.sales)}
                   sub={t.row.slots === 0 && !t.row.sales ? 'Hoy no abres' : t.adjusted.keep > t.row.sales ? `${plural(citas(t.adjusted.keep - t.row.sales), 'cita')} para el local` : 'Local de hoy cubierto'}>
              <span className="meter"><span className="loc" style={{ width: `${Math.min(100, (t.row.sales / Math.max(1, t.adjusted.keep)) * 100)}%` }} /></span>
            </Piece>
          )}
          <Piece ver="separar" open={open} tone="malva" icon="wallet" name="Separar un cobro" value={money0(part.you)} sub={`para ti, de cada ${money0(ticket)}`} wide={!t}>
            <Parts part={part} />
          </Piece>
        </div>
      </section>

      <section className="group">
        <h2>Tu mes</h2>
        <div className="pieces">
          <Piece ver="mes" open={open} tone="ciruela" icon="chart" name="Mi mes" value={money0(m.totalSales)} sub={m.totalCount ? plural(m.totalCount, 'cita cobrada', 'citas cobradas') : 'Aún sin cobros'}>
            <span className="spark">{weeks.map((v, i) => <i key={i} style={{ height: `${Math.max(12, (v / weekMax) * 100)}%` }} className={v ? '' : 'off'} />)}</span>
          </Piece>
          <Piece ver="gastos" open={open} tone="cacao" icon="doc" name="Gastos" value={money0(spent)} sub={data.expenses.length ? plural(data.expenses.length, 'gasto anotado', 'gastos anotados') : 'Nada anotado aún'}>
            <span className="meter"><span className="mat" style={{ width: `${m.totalSales ? Math.min(100, (spent / m.totalSales) * 100) : 0}%` }} /></span>
          </Piece>
          {hourly.length > 0 && (
            <Piece ver="servicios" open={open} tone="noche" icon="polish" name="Mis servicios" value={hourly[0].s.name} text wide
                   sub={`Es el que más te deja: ${money0(hourly[0].v)} la hora. ${good} de ${hourly.length} llegan a tu meta.`} />
          )}
        </div>
      </section>
      <Link className="soon" href="/admin/finanzas/ajustes"><Icon name="gear" /><span><b>Mis metas</b>Sueldo, material y gastos fijos</span><Icon name="right" /></Link>
    </>
  );
}

export function Parts({ part }: { part: ReturnType<typeof split> }) {
  return (
    <span className="parts" aria-hidden>
      <i className="mat" style={{ flexGrow: part.supplies }} />
      {part.reserve > 0 && <i className="fon" style={{ flexGrow: part.reserve }} />}
      <i className="loc" style={{ flexGrow: part.local }} />
      <i className="you" style={{ flexGrow: part.you }} />
    </span>
  );
}

function Piece({ ver, open, tone, icon, name, value, sub, wide, text, children }: {
  ver: Ver; open: (v: Ver) => void; tone: string; icon: string; name: string; value: string; sub: string; wide?: boolean; text?: boolean; children?: React.ReactNode;
}) {
  return (
    <button type="button" className={`piece${wide ? ' wide' : ''}`} data-ver={ver} onClick={() => open(ver)}>
      <span className="drop" style={{ backgroundImage: `url(/img/gota-${tone}.webp)` }}><Icon name={icon} /></span>
      <span className="name">{name}</span>
      <span className={`v${text ? ' text' : ''}`}>{value}</span>
      <span className="sub">{sub}</span>
      {children && <span className="mini-plot" aria-hidden>{children}</span>}
    </button>
  );
}
