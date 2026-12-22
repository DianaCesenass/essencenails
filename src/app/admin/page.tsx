'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { useRefresh } from '@/components/useRefresh';
import { AdminTabs } from '@/components/Tabs';
import { PushRow } from '@/components/PushRow';
import { GoalTrack, Verdict } from '@/components/Goals';
import { Icon } from '@/components/Icon';
import { Empty, Group, Item, Lead, PageHead, PageSkeleton, Skeleton } from '@/components/ui';
import { STATUS_LABEL, addDays, fmtDay, fmtTime, money, mxToday } from '@/lib/types';
import { LIGHT_LABEL, buildMonth, lightFor, money0 } from '@/lib/finance';
import { APPT_SELECT, apptName, chargeHref, dayStart, mxDate, type ApptRow } from '@/lib/appointments';

type Bday = { client_id: string; full_name: string; days_left: number; gift: string | null; gift_given: boolean };

export default function Hoy() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [rows, setRows] = useState<ApptRow[] | null>(null);
  const [requests, setRequests] = useState<ApptRow[]>([]);
  const [pending, setPending] = useState<ApptRow[]>([]);
  const [bdays, setBdays] = useState<Bday[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const { data } = useFinance(today.slice(0, 7), !!profile);

  const load = useCallback(() => {
    const sb = supabase();
    sb.from('appointments').select(APPT_SELECT).gte('starts_at', dayStart(today)).lt('starts_at', dayStart(addDays(today, 1))).order('starts_at')
      .then(({ data, error }) => { if (error) setErr(error.message); setRows((data as ApptRow[]) ?? []); });
    sb.from('appointments').select(APPT_SELECT).eq('status', 'requested').gte('starts_at', new Date().toISOString()).order('starts_at')
      .then(({ data }) => setRequests((data as ApptRow[]) ?? []));
    sb.from('appointments').select(APPT_SELECT).eq('status', 'pending_deposit').gte('starts_at', new Date().toISOString()).order('starts_at').limit(5)
      .then(({ data }) => setPending((data as ApptRow[]) ?? []));
    sb.rpc('upcoming_birthdays', { p_days: 7 }).then(({ data }) => setBdays((data as Bday[]) ?? []));
  }, [today]);
  useEffect(() => { if (profile) load(); }, [profile, load]);
  useRefresh(load, !!profile);

  const m = useMemo(() => data && buildMonth(today.slice(0, 7), today, data.settings, data.fixed, data.rentals, data.sales), [data, today]);

  if (loading || !profile) return <PageSkeleton />;

  const open = (rows ?? []).filter((r) => r.status === 'confirmed' || r.status === 'pending_deposit');
  const next = open.find((r) => new Date(r.ends_at).getTime() > Date.now()) ?? open[0];
  const rest = (rows ?? []).filter((r) => r !== next && r.status !== 'cancelled' && r.status !== 'requested');
  const goal = m?.today;
  const light = goal && lightFor(goal.row.sales, goal.adjusted);
  const missing = goal ? goal.adjusted.keep - goal.row.sales : 0;
  const citas = (v: number) => Math.max(0, Math.ceil(v / Number(data?.settings.target_ticket || 1)));
  const todo = pending.length + bdays.length;

  return (
    <main className="wrap">
      <PageHead title="Hoy" sub={fmtDay(`${today}T12:00:00-06:00`)}>
        <Link className="btn line sm" href="/admin/agenda?nueva=1"><Icon name="plus" />Cita</Link>
        <Link className="icon-btn" href="/admin/ajustes" aria-label="Ajustes"><Icon name="gear" /></Link>
      </PageHead>
      {err && <div className="msg err" role="alert" style={{ marginBottom: 20 }}>{err}</div>}

      <PushRow invite title="Avísame en este celular" sub="Cuando una clienta pida o cancele una cita." />
      <div className="cols">
        <div>
          {requests.length > 0 && (
            <Group title="Citas por aceptar" note="El horario ya está apartado mientras respondes." flush>
              <ul className="rows">
                {requests.map((r) => (
                  <li key={r.id}><Item lead={<Lead icon="calendar" tone="ice" />} title={apptName(r)}
                    sub={<>{fmtDay(r.starts_at)}, {fmtTime(r.starts_at)}<br />{r.services_label} · {money(r.est_price)}</>}
                    href={`/admin/agenda?fecha=${mxDate(r.starts_at)}&cita=${r.id}`} /></li>
                ))}
              </ul>
            </Group>
          )}
          {!rows ? <Skeleton heights={[190, 120]} /> : (
            <>
              {next ? (
                <section className="next stack" style={{ marginBottom: 28 }}>
                  <div className="row between"><h2>{new Date(next.ends_at).getTime() <= Date.now() ? 'Falta cobrar' : new Date(next.starts_at).getTime() <= Date.now() ? 'Cita en curso' : 'Siguiente cita'}</h2><span className={`status ${next.status}`}>{STATUS_LABEL[next.status]}</span></div>
                  <div>
                    <p className="time">{fmtTime(next.starts_at)}</p>
                    <h3 style={{ marginTop: 12 }}>{apptName(next)}</h3>
                    <p className="muted">{next.services_label} · {money(next.est_price)}</p>
                    {next.notes && <p className="muted">Nota: {next.notes}</p>}
                  </div>
                  {next.status === 'confirmed'
                    ? <Link className="btn" href={chargeHref(next)}>Cobrar esta cita</Link>
                    : <Link className="btn" href="/admin/agenda">Revisar anticipo</Link>}
                </section>
              ) : (
                <div className="box" style={{ marginBottom: 28 }}>
                  <Empty icon="calendar" title="Sin citas por atender hoy" action={<Link className="btn line sm" href="/admin/agenda?nueva=1">Agendar cita</Link>} />
                </div>
              )}
              {rest.length > 0 && (
                <Group title="También hoy" flush action={<Link className="link" href="/admin/agenda">Ver agenda</Link>}>
                  <ul className="rows">
                    {rest.map((r) => (
                      <li key={r.id}><Item title={apptName(r)} sub={`${fmtTime(r.starts_at)} · ${r.services_label}`} href="/admin/agenda"
                        end={<span className={`status ${r.status}`}>{STATUS_LABEL[r.status]}</span>} /></li>
                    ))}
                  </ul>
                </Group>
              )}
            </>
          )}
        </div>

        <div>
          <Group title="Venta de hoy" action={<Link className="link" href="/admin/finanzas">Ver metas</Link>}>
            {!m || !goal || !light ? <Skeleton heights={[120]} /> : goal.row.slots > 0 || goal.row.sales > 0 ? (
              <div className="stack">
                <div className="big">{money0(goal.row.sales)}</div>
                <Verdict light={light}>{missing > 0 ? `Faltan ${money0(missing)} para sostener el local` : LIGHT_LABEL[light]}</Verdict>
                <GoalTrack have={goal.row.sales} goals={goal.adjusted} light={light} citas={citas} />
              </div>
            ) : <p className="muted">Hoy no abres. La meta se reparte entre los días con citas.</p>}
          </Group>

          {todo > 0 && (
            <Group title="Por resolver" flush>
              <ul className="rows">
                {pending.map((r) => (
                  <li key={r.id}><Item lead={<Lead icon="clock" tone="warn" />} title={`Anticipo de ${apptName(r)}`}
                    sub={`${fmtDay(r.starts_at)}, ${fmtTime(r.starts_at)}`} href={`/admin/agenda?fecha=${mxDate(r.starts_at)}`} /></li>
                ))}
                {bdays.map((b) => (
                  <li key={b.client_id}><Item lead={<Lead icon="cake" />} title={`Cumple ${b.full_name}`}
                    sub={`${b.days_left === 0 ? 'Hoy' : b.days_left === 1 ? 'Mañana' : `En ${b.days_left} días`}${b.gift && !b.gift_given ? ' · Regalo por entregar' : ''}`} href="/admin/cumpleanos" /></li>
                ))}
              </ul>
            </Group>
          )}
        </div>
      </div>
      <AdminTabs />
    </main>
  );
}
