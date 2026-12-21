'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { ServicePicker, quote } from '@/components/ServicePicker';
import { SlotPicker } from '@/components/SlotPicker';
import {
  STATUS_LABEL, fmtDay, fmtDur, fmtTime, money, waLink,
  type Appointment, type Service, type Slot, type Staff, type Summary,
} from '@/lib/types';

type Booked = { id: string; status: string; est_price: number; label: string; deposit_amount: number; deposit_info: string; hold_hours: number };

export default function Agendar() {
  const { profile, loading } = useProfile();
  const [sum, setSum] = useState<Summary | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [mine, setMine] = useState<Appointment[]>([]);
  const [cancelHours, setCancelHours] = useState(24);
  const [step, setStep] = useState<'list' | 'services' | 'time' | 'confirm' | 'done'>('list');
  const [ids, setIds] = useState<number[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [booked, setBooked] = useState<Booked | null>(null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const wa = process.env.NEXT_PUBLIC_WHATSAPP;

  const loadMine = async () => {
    const { data } = await supabase().from('appointments').select('*')
      .in('status', ['pending_deposit', 'confirmed']).gt('starts_at', new Date().toISOString()).order('starts_at');
    setMine((data as Appointment[]) ?? []);
  };

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.rpc('client_summary').then(({ data }) => setSum(data as Summary));
    sb.from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
    sb.from('staff').select('id, name').eq('active', true).order('sort').then(({ data }) => setStaff((data as Staff[]) ?? []));
    sb.from('settings').select('cancel_hours').single().then(({ data }) => data && setCancelHours(data.cancel_hours));
    loadMine();
  }, [profile]);

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  const nailArtFree = sum?.nail_art_status === 'available' || sum?.nail_art_status === 'included';
  const q = quote(services, ids, nailArtFree);
  const start = () => { setIds([]); setSlot(null); setNotes(''); setMsg(null); setStep('services'); };

  const book = async () => {
    if (!slot) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase().rpc('book_appointment', {
      p_start: slot.slot_start, p_staff: slot.slot_staff_id, p_service_ids: ids, p_notes: notes || null,
    });
    setBusy(false);
    if (error) { setMsg({ t: 'err', m: error.message }); if (error.message.includes('horario')) setStep('time'); return; }
    setBooked(data as Booked); setStep('done'); loadMine();
  };

  const cancel = async (a: Appointment) => {
    if (!confirm(`¿Cancelar tu cita del ${fmtDay(a.starts_at)} a las ${fmtTime(a.starts_at)}?`)) return;
    const { error } = await supabase().rpc('cancel_appointment', { p_id: a.id });
    if (error) setMsg({ t: 'err', m: error.message }); else { setMsg({ t: 'ok', m: 'Cita cancelada.' }); loadMine(); }
  };

  const canCancel = (a: Appointment) =>
    a.status === 'pending_deposit' || new Date(a.starts_at).getTime() - Date.now() >= cancelHours * 3600_000;

  return (
    <main className="wrap" style={{ paddingBottom: step === 'list' || step === 'done' ? 96 : 180 }}>
      {step !== 'list' && step !== 'done' && (
        <button className="btn ghost small" style={{ marginBottom: 12 }}
                onClick={() => setStep(step === 'services' ? 'list' : step === 'time' ? 'services' : 'time')}>← Atrás</button>
      )}

      {step === 'list' && (
        <>
          <h1 style={{ marginBottom: 14 }}>Agendar</h1>
          {mine.map((a) => (
            <div key={a.id} className="card stack">
              <div className="row between">
                <strong>{fmtDay(a.starts_at)}, {fmtTime(a.starts_at)}</strong>
                <span className={`status ${a.status}`}>{STATUS_LABEL[a.status]}</span>
              </div>
              <div>{a.services_label}</div>
              <div className="muted">Aprox. {money(a.est_price)}</div>
              {a.status === 'pending_deposit' && (
                <div className="msg" style={{ background: '#FFF3DC', color: '#8A5A00' }}>
                  Tu horario está apartado. Envía tu anticipo para confirmarlo o se liberará.
                </div>
              )}
              {canCancel(a) ? (
                <button className="btn ghost small" onClick={() => cancel(a)}>Cancelar cita</button>
              ) : wa && (
                <a className="btn ghost small" target="_blank" rel="noopener noreferrer"
                   href={waLink(wa, `Hola, soy ${profile.full_name}. Necesito mover mi cita del ${fmtDay(a.starts_at)} a las ${fmtTime(a.starts_at)}.`)}>
                  Faltan menos de {cancelHours} h · Escríbenos
                </a>
              )}
            </div>
          ))}
          {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
          <div className="card stack">
            <h2>Aparta tu cita</h2>
            <p className="muted" style={{ margin: 0 }}>
              Ves horarios hasta {sum?.level.booking_window_days ?? 14} días adelante
              {sum && sum.level.booking_window_days > 14 ? ` por ser ${sum.level.name} ✨` : ''}.
              {sum?.needs_deposit ? ' Para tu primera cita pedimos un anticipo que se descuenta de tu servicio.' : ''}
            </p>
            <button className="btn rose" onClick={start}>Agendar cita</button>
          </div>
          <Tabs />
        </>
      )}

      {step === 'services' && (
        <>
          <h1>¿Qué te vas a hacer?</h1>
          {sum?.nail_art_status === 'available' && <p className="muted">Tu nail art sencillo de este mes es gratis.</p>}
          {sum?.nail_art_status === 'included' && <p className="muted">Por ser nivel Ébano, tu nail art sencillo es gratis en cada visita.</p>}
          <ServicePicker services={services} selected={ids} onChange={setIds} nailArtFree={nailArtFree} />
          <div className="sticky-cta"><div>
            <button className="btn" disabled={!q.hasMain} onClick={() => setStep('time')}>
              {q.hasMain ? `Continuar · ${fmtDur(q.duration)} · ${q.from ? 'desde ' : ''}${money(q.price)}` : 'Elige un servicio de manos o pies'}
            </button>
          </div></div>
        </>
      )}

      {step === 'time' && (
        <>
          <h1>¿Cuándo?</h1>
          <p className="muted">Tu cita dura aprox. {fmtDur(q.duration)}.</p>
          {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
          <SlotPicker serviceIds={ids} maxDays={sum?.level.booking_window_days ?? 14} staff={staff} value={slot} onChange={setSlot} />
          <div className="sticky-cta"><div>
            <button className="btn" disabled={!slot} onClick={() => { setMsg(null); setStep('confirm'); }}>
              {slot ? `Continuar · ${fmtTime(slot.slot_start)}` : 'Elige un horario'}
            </button>
          </div></div>
        </>
      )}

      {step === 'confirm' && slot && (
        <>
          <h1 style={{ marginBottom: 14 }}>Confirma tu cita</h1>
          <div className={`hero lv${sum?.level.id ?? 2} stack`} style={{ marginBottom: 12 }}>
            <div><b>{fmtDay(slot.slot_start)}</b></div>
            <div className="big" style={{ fontSize: 36 }}>{fmtTime(slot.slot_start)}</div>
            <div>{services.filter((s) => ids.includes(s.id)).map((s) => s.name).join(' + ')}</div>
            <div className="muted">{staff.length > 1 ? `Con ${slot.slot_staff_name} · ` : ''}{fmtDur(q.duration)} · {q.from ? 'desde ' : ''}{money(q.price)}</div>
          </div>
          <div className="card stack">
            <label htmlFor="n">¿Algo que debamos saber? (opcional)</label>
            <textarea id="n" maxLength={280} placeholder="Ej. forma almendra, tono nude, traigo foto de referencia"
                      value={notes} onChange={(e) => setNotes(e.target.value)} />
            {wa && <p className="muted" style={{ margin: 0 }}>¿Tienes foto del diseño? Mándala por WhatsApp después de agendar.</p>}
          </div>
          {sum?.needs_deposit && (
            <div className="msg" style={{ background: '#FFF3DC', color: '#8A5A00', marginBottom: 14 }}>
              Para tu primera cita pedimos un anticipo. Al confirmar te damos los datos; se descuenta de tu servicio.
            </div>
          )}
          <p className="muted">Puedes cancelar desde la app hasta {cancelHours} horas antes.</p>
          {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
          <div className="sticky-cta"><div>
            <button className="btn rose" disabled={busy} onClick={book}>{busy ? 'Apartando…' : 'Confirmar cita'}</button>
          </div></div>
        </>
      )}

      {step === 'done' && booked && slot && (
        <>
          <div className="card stack center" style={{ marginTop: 24 }}>
            <div><span className={`swatch lg lv${sum?.level.id ?? 2}`} /></div>
            <h2>{booked.status === 'confirmed' ? '¡Cita confirmada!' : 'Horario apartado'}</h2>
            <p style={{ margin: 0 }}>{fmtDay(slot.slot_start)} · {fmtTime(slot.slot_start)}</p>
            <p className="muted" style={{ margin: 0 }}>{booked.label}</p>
          </div>
          {booked.status === 'pending_deposit' && (
            <div className="card stack">
              <strong>Envía tu anticipo de {money(booked.deposit_amount)}</strong>
              <p style={{ margin: 0 }}>{booked.deposit_info}</p>
              <p className="muted" style={{ margin: 0 }}>Si no lo recibimos en {booked.hold_hours} horas, el horario se libera para otra clienta.</p>
              {wa && (
                <a className="btn rose" target="_blank" rel="noopener noreferrer"
                   href={waLink(wa, `Hola, soy ${profile.full_name}. Aparté cita el ${fmtDay(slot.slot_start)} a las ${fmtTime(slot.slot_start)} (${booked.label}). Aquí va mi comprobante de anticipo:`)}>
                  Mandar comprobante por WhatsApp
                </a>
              )}
            </div>
          )}
          <button className="btn ghost" onClick={() => setStep('list')}>Ver mis citas</button>
          <Tabs />
        </>
      )}
    </main>
  );
}
