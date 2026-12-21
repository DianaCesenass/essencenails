'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { ServicePicker, quote } from '@/components/ServicePicker';
import { SlotPicker } from '@/components/SlotPicker';
import {
  STATUS_LABEL, addDays, fmtDay, fmtDur, fmtTime, money, mxToday, waLink,
  type Appointment, type Service, type Slot, type Staff,
} from '@/lib/types';

type Row = Appointment & { profiles: { full_name: string; phone: string | null; qr_token: string } | null };
type ClientHit = { id: string; full_name: string; phone: string | null };

export default function Agenda() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [date, setDate] = useState(mxToday());
  const [rows, setRows] = useState<Row[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    const start = new Date(`${date}T00:00:00-06:00`).toISOString();
    const end = new Date(`${addDays(date, 1)}T00:00:00-06:00`).toISOString();
    const { data, error } = await supabase().from('appointments')
      .select('*, profiles!appointments_client_id_fkey(full_name, phone, qr_token)')
      .gte('starts_at', start).lt('starts_at', end).order('starts_at');
    if (error) setMsg({ t: 'err', m: error.message }); else setRows((data as Row[]) ?? []);
  };

  useEffect(() => {
    if (!profile) return;
    supabase().from('staff').select('id, name').eq('active', true).order('sort').then(({ data }) => setStaff((data as Staff[]) ?? []));
    supabase().from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
  }, [profile]);
  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile, date]);

  const staffName = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s.name])), [staff]);
  const active = rows.filter((r) => r.status === 'confirmed' || r.status === 'pending_deposit' || r.status === 'completed');
  const total = active.reduce((a, r) => a + Number(r.est_price), 0);

  const setStatus = async (r: Row, status: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    const { error } = await supabase().rpc('set_appointment_status', { p_id: r.id, p_status: status });
    if (error) setMsg({ t: 'err', m: error.message }); else { setMsg(null); load(); }
  };

  if (loading) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  if (creating) {
    return <NewAppointment services={services} staff={staff}
      onDone={(d) => { setCreating(false); if (d) { setDate(d); setMsg({ t: 'ok', m: 'Cita creada.' }); } }} />;
  }

  return (
    <main className="wrap">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h1>Agenda</h1>
        <Link className="btn ghost small" href="/admin/ajustes">Ajustes</Link>
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn ghost small" onClick={() => setDate(addDays(date, -1))} aria-label="Día anterior">‹</button>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ flex: 1 }} />
        <button className="btn ghost small" onClick={() => setDate(addDays(date, 1))} aria-label="Día siguiente">›</button>
      </div>
      <div className="row between" style={{ marginBottom: 14 }}>
        <span className="muted">
          {fmtDay(`${date}T12:00:00-06:00`)} · {active.length} citas · {money(total)} estimado
        </span>
        {date !== mxToday() && <button className="btn ghost small" onClick={() => setDate(mxToday())}>Hoy</button>}
      </div>

      <button className="btn rose" style={{ marginBottom: 14 }} onClick={() => setCreating(true)}>+ Nueva cita</button>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}

      <div className="card">
        {rows.length === 0 && <p className="muted" style={{ margin: 0 }}>Sin citas este día.</p>}
        <ul className="list">
          {rows.map((r) => {
            const name = r.profiles?.full_name ?? `${r.guest_name} (sin cuenta)`;
            const phone = r.profiles?.phone ?? r.guest_phone;
            const started = new Date(r.starts_at).getTime() <= Date.now();
            return (
              <li key={r.id} style={{ display: 'block' }}>
                <div className={`appt ${r.status} stack`} style={{ gap: 6 }}>
                  <div className="row between">
                    <strong>{fmtTime(r.starts_at)} – {fmtTime(r.ends_at)}</strong>
                    <span className={`status ${r.status}`}>{STATUS_LABEL[r.status]}</span>
                  </div>
                  <div>{name}{staff.length > 1 ? ` · ${staffName[r.staff_id] ?? ''}` : ''}</div>
                  <div className="muted">{r.services_label} · {money(r.est_price)}</div>
                  {r.notes && <div className="muted">Nota: {r.notes}</div>}
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    {r.status === 'pending_deposit' && (
                      <button className="btn small" onClick={() => setStatus(r, 'confirmed')}>Anticipo recibido</button>
                    )}
                    {r.status === 'confirmed' && r.profiles && (
                      <Link className="btn small" href={`/admin?qr=${r.profiles.qr_token}`}>Cobrar y sumar visita</Link>
                    )}
                    {r.status === 'confirmed' && !r.profiles && (
                      <Link className="btn small" href={`/admin/finanzas/movimientos?tab=cobros&appt=${r.id}&name=${encodeURIComponent(r.guest_name ?? '')}&amount=${r.est_price}&service=${encodeURIComponent(r.services_label.split(' + ')[0])}`}>Cobrar</Link>
                    )}
                    {(r.status === 'confirmed' || r.status === 'pending_deposit') && started && (
                      <button className="btn small ghost" onClick={() => setStatus(r, 'no_show', '¿Marcar que no asistió? Su próxima cita pedirá anticipo.')}>No asistió</button>
                    )}
                    {(r.status === 'confirmed' || r.status === 'pending_deposit') && (
                      <button className="btn small ghost" onClick={() => setStatus(r, 'cancelled', '¿Cancelar esta cita?')}>Cancelar</button>
                    )}
                    {phone && (
                      <a className="btn small ghost" target="_blank" rel="noopener noreferrer"
                         href={waLink(phone, `Hola ${name.split(' ')[0]}, te escribimos de Essence sobre tu cita del ${fmtDay(r.starts_at)} a las ${fmtTime(r.starts_at)}.`)}>WhatsApp</a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <Tabs admin />
    </main>
  );
}

function NewAppointment({ services, staff, onDone }: { services: Service[]; staff: Staff[]; onDone: (date?: string) => void }) {
  const [mode, setMode] = useState<'client' | 'guest'>('client');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ClientHit[]>([]);
  const [client, setClient] = useState<ClientHit | null>(null);
  const [guest, setGuest] = useState({ name: '', phone: '' });
  const [ids, setIds] = useState<number[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'client' || client) return;
    const term = q.trim().replace(/[%,()]/g, '');
    if (term.length < 2) { setHits([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase().from('profiles').select('id, full_name, phone')
        .eq('role', 'client').or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`).limit(8);
      setHits((data as ClientHit[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, mode, client]);

  const qt = quote(services, ids);
  const who = mode === 'client' ? !!client : guest.name.trim().length >= 2;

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
    onDone(new Date(slot.slot_start).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }));
  };

  return (
    <main className="wrap" style={{ paddingBottom: 180 }}>
      <button className="btn ghost small" style={{ marginBottom: 12 }} onClick={() => onDone()}>← Volver a la agenda</button>
      <h1 style={{ marginBottom: 12 }}>Nueva cita</h1>

      <div className="card stack">
        <div className="row">
          <button className={`btn small ${mode === 'client' ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setMode('client')}>Clienta registrada</button>
          <button className={`btn small ${mode === 'guest' ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setMode('guest')}>Sin cuenta</button>
        </div>
        {mode === 'client' ? (
          client ? (
            <div className="perk"><span><b>{client.full_name}</b> {client.phone && `· ${client.phone}`}</span>
              <button className="btn small ghost" onClick={() => { setClient(null); setQ(''); }}>Cambiar</button></div>
          ) : (
            <>
              <input placeholder="Buscar por nombre o celular" value={q} onChange={(e) => setQ(e.target.value)} />
              <ul className="list">
                {hits.map((h) => (
                  <li key={h.id}><span>{h.full_name}<br /><span className="muted">{h.phone ?? ''}</span></span>
                    <button className="btn small" onClick={() => setClient(h)}>Elegir</button></li>
                ))}
              </ul>
            </>
          )
        ) : (
          <>
            <input placeholder="Nombre" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
            <input placeholder="Celular (10 dígitos)" inputMode="numeric" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
          </>
        )}
      </div>

      <ServicePicker services={services} selected={ids} onChange={(v) => { setIds(v); setSlot(null); }} />

      {qt.hasMain && (
        <>
          <p className="muted" style={{ marginTop: 16 }}>Duración: {fmtDur(qt.duration)} · {qt.from ? 'desde ' : ''}{money(qt.price)}</p>
          <SlotPicker serviceIds={ids} maxDays={60} staff={staff} value={slot} onChange={setSlot} />
          <div className="card stack" style={{ marginTop: 12 }}>
            <textarea maxLength={280} placeholder="Notas (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <label className="row" style={{ fontWeight: 400 }}>
              <input type="checkbox" style={{ width: 20, height: 20 }} checked={!confirmed} onChange={(e) => setConfirmed(!e.target.checked)} />
              Queda pendiente de anticipo
            </label>
          </div>
        </>
      )}
      {err && <div className="msg err">{err}</div>}
      <div className="sticky-cta"><div>
        <button className="btn rose" disabled={!who || !slot || busy} onClick={save}>
          {busy ? 'Guardando…' : !who ? 'Elige a la clienta' : !slot ? 'Elige servicio y horario' : `Agendar ${fmtTime(slot.slot_start)}`}
        </button>
      </div></div>
      <Tabs admin />
    </main>
  );
}
