'use client';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { hourGoal, money0, perVisit, workHours, type FinanceSettings, type Month } from '@/lib/finance';
import { fmtDur, money, type Service } from '@/lib/types';

/** Lo que deja cada servicio por hora, del que más al que menos. Al tocar uno se ve a dónde se va su precio. */
export function Servicios({ m, cfg, services }: { m: Month; cfg: FinanceSettings; services: Service[] }) {
  const [on, setOn] = useState<number | null>(null);
  const goal = hourGoal(cfg);
  const rows = services.map((s) => ({ s, ...perVisit(s.price, s.duration_min, cfg, m.margin, m.fixedNet) })).sort((a, b) => b.hour - a.hour);
  const top = Math.max(goal, ...rows.map((r) => r.hour), 1);
  const groups = [['Llegan a tu meta', rows.filter((r) => r.hour >= goal)], ['Abajo de tu meta', rows.filter((r) => r.hour < goal)]] as const;
  return (
    <>
      <section className="lift">
        <p className="big">{money0(goal)}</p>
        <p className="muted">es tu meta por hora: tu sueldo de {money0(Number(cfg.profit_goal))} entre {workHours(cfg)} horas al mes. En cada barra, la raya la marca.</p>
      </section>
      {groups.filter(([, list]) => list.length).map(([title, list], g) => (
        <section className="group" key={title}>
          <h2>{title}</h2>
          <ul className="hours">
            {list.map(({ s, hour, apart, local, you }) => (
              <li key={s.id} className={g ? 'low' : ''}>
                <button type="button" aria-expanded={on === s.id} onClick={() => setOn(on === s.id ? null : s.id)}>
                  <span className="row between"><span><b>{s.name}</b><small>{money(s.price)}, {fmtDur(s.duration_min)}</small></span><span className="v">{money0(hour)}<small>la hora</small></span><Icon name="right" className="turn" /></span>
                  <span className="bar2" aria-hidden><span style={{ width: `${Math.max(2, (hour / top) * 100)}%` }} /><i style={{ left: `${(goal / top) * 100}%` }} /></span>
                </button>
                {on === s.id && (
                  <div className="detail">
                    <p>De {money(s.price)} apartas {money0(apart)} {cfg.include_reserve ? 'para material y fondo' : 'para material'} y {money0(local)} del local por su tiempo. <b>Te quedan {money0(you)}</b>{hour >= goal ? '.' : `, ${money0(goal - hour)} menos por hora que tu meta.`}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
