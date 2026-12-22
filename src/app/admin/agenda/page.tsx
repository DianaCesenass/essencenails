'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { ServicePicker, quote } from '@/components/ServicePicker';
import { SlotPicker } from '@/components/SlotPicker';
import { ClientSearch, type ClientHit } from '@/components/ClientSearch';
import { Icon } from '@/components/Icon';
import { Empty, Field, Group, Initials, Item, PageHead, PageSkeleton, Seg, Sheet, Skeleton, ask, notify } from '@/components/ui';
import {
  STATUS_LABEL, addDays, dayChip, fmtDay, fmtDur, fmtTime, money, mxToday, waLink,
  type Service, type Slot, type Staff,
} from '@/lib/types';
import { APPT_SELECT, apptName, apptPhone, chargeHref, dayStart, mxDate, type ApptRow } from '@/lib/appointments';

const isYmd = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
/** Lunes de la semana de una fecha */
const monday = (ymd: string) => addDays(ymd, -((new Date(ymd + 'T12:00:00Z').getUTCDay() + 6) % 7));
const LIVE = ['confirmed', 'pending_deposit', 'completed'];

function Agenda() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const today = mxToday();
  const [date, setDate] = useState(() => (isYmd(params.get('fecha')) ? params.get('fecha')! : today));
  const [rows, setRows] = useState<ApptRow[] | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(!!params.get('nueva'));
  const [picked, setPicked] = useState<ApptRow | null>(null);
  const [seq, setSeq] = useState(0);
  const week = monday(date);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const reload = () => setSeq((n) => n + 1);

  useEffect(() => {
    if (!profile) return;
    supabase().from('staff').select('id, name').eq('active', true).order('sort').then(({ data }) => setStaff((data as Staff[]) ?? []));
    supabase().from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
  }, [profile]);
  useEffect(() => {
    if (!profile) return;
    let live = true;
    supabase().from('appointments').select(APPT_SELECT)
      .gte('starts_at', dayStart(week)).lt('starts_at', dayStart(addDays(week, 7))).order('starts_at')
      .then(({ data, error }) => { if (live) { setErr(error?.message ?? null); setRows((data as ApptRow[]) ?? []); } });
    return () => { live = false; };
  }, [profile, week, seq]);

  if (loading || !profile) return <PageSkeleton />;

  if (creating) {
    return <NewAppointment services={services} staff={staff}
      onDone={(d) => { setCreating(false); if (d) { setDate(d); reload(); notify('Cita creada.'); } }} />;
  }

  const byDay = (d: string) => (rows ?? []).filter((r) => mxDate(r.starts_at) === d);
  const list = byDay(date);
  const active = list.filter((r) => LIVE.includes(r.status));
  const total = active.reduce((a, r) => a + Number(r.est_price), 0);
  const staffName = Object.fromEntries(staff.map((s) => [s.id, s.name]));
  const go = (d: string) => { if (monday(d) !== week) setRows(null); setDate(d); };

  const setStatus = async (r: ApptRow, status: string, q?: Parameters<typeof ask>[0]) => {
    if (q && !await ask(q)) return;
    const { error } = await supabase().rpc('set_appointment_status', { p_id: r.id, p_status: status });
    if (error) return notify(error.message, 'err');
    setPicked(null); reload();
    notify(status === 'confirmed' ? 'Anticipo recibido. Cita confirmada.' : status === 'no_show' ? 'Marcada como no asistió.' : 'Cita cancelada.');
  };

  return (
    <main className="wrap slim">
      <PageHead title="Agenda" sub={`${dayChip(days[0]).day} ${dayChip(days[0]).month} al ${dayChip(days[6]).day} ${dayChip(days[6]).month}`}>
        {date !== today && <button type="button" className="btn line sm" onClick={() => go(today)}>Hoy</button>}
        <button type="button" className="btn sm" onClick={() => setCreating(true)}><Icon name="plus" />Cita</button>
      </PageHead>

      <div className="week">
        <button type="button" className="icon-btn bare" aria-label="Semana anterior" onClick={() => go(addDays(date, -7))}><Icon name="left" /></button>
        <div>
          {days.map((d) => (
            <button type="button" key={d} className={`d${d === today ? ' today' : ''}`} aria-pressed={d === date} onClick={() => go(d)}
                    aria-label={`${fmtDay(`${d}T12:00:00-06:00`)}, ${byDay(d).filter((r) => LIVE.includes(r.status)).length} citas`}>
              {dayChip(d).dow}<b>{dayChip(d).day}</b>
              {byDay(d).some((r) => LIVE.includes(r.status)) && <i />}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn bare" aria-label="Semana siguiente" onClick={() => go(addDays(date, 7))}><Icon name="right" /></button>
      </div>

      {err && <div className="msg err" role="alert" style={{ marginBottom: 20 }}>{err}</div>}
      <Group title={fmtDay(`${date}T12:00:00-06:00`)} flush={!!list.length} bare={!rows}
             note={active.length ? `${active.length} ${active.length === 1 ? 'cita' : 'citas'} · ${money(total)} estimado` : undefined}>
        {!rows ? <Skeleton heights={[90, 90]} /> : list.length === 0 ? (
          <Empty icon="calendar" title="Sin citas este día" />
        ) : (
          <ul className="rows">
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" className={`item${r.status === 'cancelled' || r.status === 'no_show' ? ' off' : ''}`} style={{ alignItems: 'flex-start' }} onClick={() => setPicked(r)}>
                  <span className="appt grow">
                    <span className="hr">{fmtTime(r.starts_at)}<small>{fmtTime(r.ends_at)}</small></span>
                    <span>
                      <span className="t">{apptName(r)}</span>
                      <span className="s">{r.services_label}</span>
                      <span className="s">{money(r.est_price)}{staff.length > 1 ? ` · ${staffName[r.staff_id] ?? ''}` : ''}{!r.profiles ? ' · Sin cuenta' : ''}</span>
                      <span className={`status ${r.status}`} style={{ marginTop: 8 }}>{STATUS_LABEL[r.status]}</span>
                    </span>
                  </span>
                  <span className="end" style={{ alignSelf: 'center' }}><Icon name="right" className="chev" /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Group>
      <label className="field"><span className="l">Ir a otra fecha</span>
        <input type="date" value={date} onChange={(e) => isYmd(e.target.value) && go(e.target.value)} /></label>

      {picked && <ApptSheet r={picked} staff={staff.length > 1 ? staffName[picked.staff_id] : undefined} onClose={() => setPicked(null)} setStatus={setStatus} />}
      <AdminTabs />
    </main>
  );
}

function ApptSheet({ r, staff, onClose, setStatus }: {
  r: ApptRow; staff?: string; onClose: () => void;
  setStatus: (r: ApptRow, s: string, q?: Parameters<typeof ask>[0]) => void;
}) {
  const phone = apptPhone(r);
  const open = r.status === 'confirmed' || r.status === 'pending_deposit';
  const started = new Date(r.starts_at).getTime() <= Date.now();
  const wa = phone && waLink(phone, `Hola ${apptName(r).split(' ')[0]}, te escribimos de Essence sobre tu cita del ${fmtDay(r.starts_at)} a las ${fmtTime(r.starts_at)}.`);
  return (
    <Sheet title={apptName(r)} onClose={onClose}>
      <div className="stack tight">
        <span><span className={`status ${r.status}`}>{STATUS_LABEL[r.status]}</span></span>
        <h3>{fmtDay(r.starts_at)}, {fmtTime(r.starts_at)} a {fmtTime(r.ends_at)}</h3>
        <p>{r.services_label}</p>
        <p className="muted">Aprox. {money(r.est_price)}{staff ? ` · Con ${staff}` : ''}{phone ? ` · ${phone}` : ''}</p>
        {r.notes && <div className="msg">Nota: {r.notes}</div>}
      </div>
      <div className="stack tight">
        {r.status === 'pending_deposit' && <button type="button" className="btn" onClick={() => setStatus(r, 'confirmed')}>Anticipo recibido</button>}
        {r.status === 'confirmed' && <Link className="btn" href={chargeHref(r)}>Cobrar esta cita</Link>}
        {wa && <a className="btn line" href={wa} target="_blank" rel="noopener noreferrer"><Icon name="chat" />Escribir por WhatsApp</a>}
        {open && started && (
          <button type="button" className="btn line" onClick={() => setStatus(r, 'no_show', { title: '¿No asistió?', text: 'Su próxima cita pedirá anticipo.', ok: 'Marcar que no asistió' })}>No asistió</button>
        )}
        {open && (
          <button type="button" className="btn danger" onClick={() => setStatus(r, 'cancelled', { title: '¿Cancelar esta cita?', text: 'El horario quedará libre.', ok: 'Sí, cancelar cita', danger: true })}>Cancelar cita</button>
        )}
      </div>
    </Sheet>
  );
}

function NewAppointment({ services, staff, onDone }: { services: Service[]; staff: Staff[]; onDone: (date?: string) => void }) {
  const [mode, setMode] = useState<'client' | 'guest'>('client');
  const [client, setClient] = useState<ClientHit | null>(null);
  const [guest, setGuest] = useState({ name: '', phone: '' });
  const [ids, setIds] = useState<number[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(true);
  const [step, setStep] = useState(1);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const qt = quote(services, ids);
  const who = mode === 'client' ? !!client : guest.name.trim().length >= 2;
  const name = mode === 'client' ? client?.full_name : guest.name.trim();

  const save = async () => {
    if (!slot) return;
    setBusy(true); setErr(null);
    const { error } = await supabase().rpc('admin_book_appointment', {
      p_start: slot.slot_start, p_staff: slot.slot_staff_id, p_service_ids: ids,
      p_client: mode === 'client' ? client?.id : null,
      p_guest_name: mode === 'guest' ? guest.name : null,
      p_guest_phone: mode === 'guest' ? guest.phone.replace(/\D/g, '') || null : null,
      p_notes: notes || null, p_confirmed: confirmed,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone(mxDate(slot.slot_start));
  };

  return (
    <main className="wrap slim has-cta">
      <PageHead title={['¿Para quién es?', '¿Qué se va a hacer?', '¿Cuándo viene?'][step - 1]} sub={`Nueva cita · Paso ${step} de 3`}
                onBack={() => (step === 1 ? onDone() : setStep(step - 1))} />
      <div className="steps" aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={n <= step ? 'on' : ''} />)}</div>

      {step === 1 && (
        <>
          <Seg label="Tipo de clienta" value={mode} onChange={setMode} options={[{ k: 'client', label: 'Con cuenta' }, { k: 'guest', label: 'Sin cuenta' }]} />
          {mode === 'client' ? (client ? (
            <div className="box flush"><Item lead={<Initials name={client.full_name} />} title={client.full_name} sub={client.phone ?? 'Sin celular'}
              end={<button type="button" className="btn line sm" onClick={() => setClient(null)}>Cambiar</button>} /></div>
          ) : <ClientSearch onPick={(c) => { setClient(c); setStep(2); }} />) : (
            <div className="box stack">
              <Field label="Nombre"><input value={guest.name} maxLength={80} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></Field>
              <Field label="Celular (opcional)" hint="10 dígitos"><input type="tel" inputMode="numeric" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} /></Field>
            </div>
          )}
        </>
      )}
      {step === 2 && <ServicePicker services={services} selected={ids} onChange={(v) => { setIds(v); setSlot(null); }} />}
      {step === 3 && (
        <>
          <SlotPicker serviceIds={ids} maxDays={60} staff={staff} value={slot} onChange={setSlot} />
          <Group title="Detalles">
            <div className="stack">
              <Field label="Notas (opcional)"><textarea maxLength={280} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
              <label className="check-row"><input type="checkbox" checked={!confirmed} onChange={(e) => setConfirmed(!e.target.checked)} /><span>Queda pendiente de anticipo</span></label>
            </div>
          </Group>
        </>
      )}
      {err && <div className="msg err" role="alert">{err}</div>}

      <div className="cta"><div>
        <div className="sumup">
          {step === 1 && (who ? <b>{name}</b> : <span className="muted">Elige a la clienta</span>)}
          {step === 2 && (qt.hasMain ? <><b>{qt.from ? 'desde ' : ''}{money(qt.price)}</b><span className="muted">{fmtDur(qt.duration)}</span></> : <span className="muted">Elige un servicio de manos o pies</span>)}
          {step === 3 && (slot ? <><b>{fmtTime(slot.slot_start)}</b><span className="muted">{name}</span></> : <span className="muted">Elige día y hora</span>)}
        </div>
        {step < 3
          ? <button type="button" className="btn" disabled={step === 1 ? !who : !qt.hasMain} onClick={() => setStep(step + 1)}>Continuar</button>
          : <button type="button" className="btn" disabled={!slot || busy} onClick={save}>{busy ? 'Guardando…' : 'Agendar'}</button>}
      </div></div>
      <AdminTabs />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Agenda /></Suspense>;
}
