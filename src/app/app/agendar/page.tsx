'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Empty, Field, Group, Item, Lead, PageHead, PageSkeleton, Skeleton, ask, notify } from '@/components/ui';
import { Cost } from '@/components/Menu';
import { ServicePicker, priceOf, quote } from '@/components/ServicePicker';
import { SlotPicker } from '@/components/SlotPicker';
import { useRefresh } from '@/components/useRefresh';
import { PushRow } from '@/components/PushRow';
import { notifyAppt } from '@/lib/push';
import { LATE_MIN, depositReady, type Deposit } from '@/lib/appointments';
import {
  STATUS_LABEL, fmtDay, fmtDur, fmtTime, money, waLink,
  type Appointment, type Service, type Slot, type Staff, type Summary,
} from '@/lib/types';

type Booked = { id: string; label: string };

function Agendar() {
  const params = useSearchParams();
  const { profile, loading } = useProfile();
  const [sum, setSum] = useState<Summary | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [mine, setMine] = useState<Appointment[] | null>(null);
  const [cancelHours, setCancelHours] = useState(24);
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [step, setStep] = useState<'list' | 'services' | 'time' | 'confirm' | 'done'>(params.get('servicio') ? 'time' : params.get('nueva') ? 'services' : 'list');
  const [ids, setIds] = useState<number[]>(() => { const s = Number(params.get('servicio')); return s ? [s] : []; });
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [booked, setBooked] = useState<Booked | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wa = process.env.NEXT_PUBLIC_WHATSAPP;

  const loadMine = async () => {
    // La admin puede leer todas las citas: aquí solo van las propias
    const { data } = await supabase().from('appointments').select('*').eq('client_id', profile!.id)
      .in('status', ['requested', 'pending_deposit', 'confirmed']).gt('starts_at', new Date().toISOString()).order('starts_at');
    setMine((data as Appointment[]) ?? []);
  };

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.rpc('client_summary').then(({ data }) => setSum(data as Summary));
    sb.from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
    sb.from('staff').select('id, name').eq('active', true).order('sort').then(({ data }) => setStaff((data as Staff[]) ?? []));
    sb.from('settings').select('cancel_hours, deposit_amount, deposit_info, deposit_hold_hours').single()
      .then(({ data }) => { if (data) { setCancelHours(data.cancel_hours); setDeposit(data as Deposit); } });
    loadMine();
  }, [profile]);

  useRefresh(loadMine, !!profile && step === 'list');   // para ver cuando el salón acepta la cita

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  if (loading || !profile) return <PageSkeleton />;

  const nailArtFree = sum?.nail_art_status === 'available' || sum?.nail_art_status === 'included';
  const q = quote(services, ids, nailArtFree);
  const start = () => { setIds([]); setSlot(null); setNotes(''); setMsg(null); setStep('services'); };
  const price = `${q.from ? 'desde ' : ''}${money(q.price)}`;

  const book = async () => {
    if (!slot) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase().rpc('book_appointment', {
      p_start: slot.slot_start, p_staff: slot.slot_staff_id, p_service_ids: ids, p_notes: notes || null,
    });
    setBusy(false);
    if (error) { setMsg(error.message); if (error.message.includes('horario')) setStep('time'); return; }
    setBooked(data as Booked); notifyAppt((data as Booked).id); setStep('done'); loadMine();
  };

  const cancel = async (a: Appointment) => {
    if (!await ask({ title: '¿Cancelar tu cita?', text: `${fmtDay(a.starts_at)} a las ${fmtTime(a.starts_at)} El horario quedará libre para otra clienta.`, ok: 'Sí, cancelar cita', no: 'Conservar mi cita', danger: true })) return;
    const { error } = await supabase().rpc('cancel_appointment', { p_id: a.id });
    if (error) notify(error.message, 'err'); else { notify('Cita cancelada.'); notifyAppt(a.id); loadMine(); }
  };

  const canCancel = (a: Appointment) =>
    a.status !== 'confirmed' || new Date(a.starts_at).getTime() - Date.now() >= cancelHours * 3600_000;

  const nStep = step === 'services' ? 1 : step === 'time' ? 2 : 3;
  const inFlow = step === 'services' || step === 'time' || step === 'confirm';

  return (
    <main className={`wrap slim glow${inFlow ? ' has-cta' : ''}`}>
      {inFlow && (
        <>
          <PageHead title={step === 'services' ? '¿Qué te vas a hacer?' : step === 'time' ? '¿Cuándo vienes?' : 'Revisa tu cita'}
                    
                    onBack={() => { setMsg(null); setStep(step === 'services' ? 'list' : step === 'time' ? 'services' : 'time'); }} />
          <div className="steps" role="img" aria-label={`Paso ${nStep} de 3`}>{[1, 2, 3].map((n) => <i key={n} className={n <= nStep ? 'on' : ''} />)}</div>
        </>
      )}
      {msg && inFlow && <div className="msg err" role="alert" style={{ marginBottom: 20 }}>{msg}</div>}

      {step === 'list' && (
        <>
          <PageHead title="Tus citas">
            {!!mine?.length && <button type="button" className="btn sm" onClick={start}><Icon name="plus" />Agendar</button>}
          </PageHead>
          {!mine ? <Skeleton heights={[150]} /> : mine.length === 0 ? (
            <section style={{ marginBottom: 36 }}>
              <img className="scene" src="/img/agenda.webp" width={900} height={625} alt="" />
              <h2 style={{ marginTop: 4 }}>Aún no tienes cita</h2>
              <p className="muted" style={{ fontSize: 16, margin: '6px 0 18px' }}>Elige servicio, día y hora. Puedes apartar hasta {sum?.level.booking_window_days ?? 14} días adelante.</p>
              <button type="button" className="btn" onClick={start}>Agendar mi cita</button>
            </section>
          ) : (
            <Group bare>
              {mine.map((a) => {
                return (
                  <article key={a.id} className="when stack" style={{ marginBottom: 14 }}>
                    <div>
                      <div className="row between wraps" style={{ gap: 6 }}><span className="day">{fmtDay(a.starts_at)}</span><span className={`status ${a.status}`}>{STATUS_LABEL[a.status]}</span></div>
                      <p className="time">{fmtTime(a.starts_at)}</p>
                      <p style={{ marginTop: 4 }}>{a.services_label}</p>
                      <p className="muted">Aprox. {money(a.est_price)}</p>
                    </div>
                    {a.status === 'requested' && <div className="msg">Tu horario está apartado. Te confirmo por WhatsApp.</div>}
                    {a.status === 'pending_deposit' && (
                      <>
                        <div className="msg warn">Para confirmarla, mándame tu anticipo{deposit ? ` de ${money(deposit.deposit_amount)}` : ''} o el horario se liberará.</div>
                        {deposit && depositReady(deposit) && <p style={{ whiteSpace: 'pre-line' }}>{deposit.deposit_info}</p>}
                        {wa && (
                          <a className="btn" target="_blank" rel="noopener noreferrer"
                             href={waLink(wa, `Hola, soy ${profile.full_name}. Aparté cita el ${fmtDay(a.starts_at)} a las ${fmtTime(a.starts_at)} (${a.services_label}). Aquí va mi comprobante de anticipo:`)}>
                            Enviar comprobante
                          </a>
                        )}
                      </>
                    )}
                    {canCancel(a) ? (
                      <button type="button" className="btn line" onClick={() => cancel(a)}>Cancelar cita</button>
                    ) : wa && (
                      <div className="stack tight">
                        <p className="muted">Faltan menos de {cancelHours} horas. Para moverla, escríbeme.</p>
                        <a className="btn line" target="_blank" rel="noopener noreferrer"
                           href={waLink(wa, `Hola, soy ${profile.full_name}. Necesito mover mi cita del ${fmtDay(a.starts_at)} a las ${fmtTime(a.starts_at)}.`)}>
                          <Icon name="chat" />Escribir por WhatsApp
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </Group>
          )}
          <Group title="Antes de agendar" flush>
            <ul className="rows">
              <li><Item title={`Hasta ${sum?.level.booking_window_days ?? 14} días adelante`} sub={sum ? `Por tu nivel ${sum.level.name}` : undefined} lead={<Lead icon="calendar" tone="ice" />} /></li>
              <li><Item title={`Cancela hasta ${cancelHours} horas antes`} sub="Desde esta pantalla" lead={<Lead icon="clock" tone="ice" />} /></li>
              {sum?.needs_deposit && <li><Item title="Tu primera cita lleva anticipo" sub="Se descuenta de tu servicio" lead={<Lead icon="wallet" />} /></li>}
            </ul>
          </Group>
        </>
      )}

      {step === 'services' && (
        <>
          {nailArtFree && <div className="msg" style={{ marginBottom: 20 }}>Tu nail art sencillo es gratis {sum?.nail_art_status === 'included' ? 'en cada visita' : 'este mes'} por ser nivel {sum?.level.name}.</div>}
          {services.length === 0 ? <Skeleton heights={[260, 160]} /> : <ServicePicker services={services} selected={ids} onChange={setIds} nailArtFree={nailArtFree} />}
          <div className="cta"><div>
            <div className="sumup">{q.hasMain ? <><b>{price}</b><span className="muted">{fmtDur(q.duration)}</span></> : <span className="muted">Elige un servicio de manos o pies</span>}</div>
            <button type="button" className="btn" disabled={!q.hasMain} onClick={() => setStep('time')}>Elegir horario</button>
          </div></div>
        </>
      )}

      {step === 'time' && (
        <>
          <SlotPicker serviceIds={ids} maxDays={sum?.level.booking_window_days ?? 14} staff={staff} value={slot} onChange={setSlot} />
          <div className="cta"><div>
            <div className="sumup">{slot ? <><b>{fmtTime(slot.slot_start)}</b><span className="muted">{fmtDay(slot.slot_start)}</span></> : <span className="muted">Tu cita dura aprox. {fmtDur(q.duration)}</span>}</div>
            <button type="button" className="btn" disabled={!slot} onClick={() => { setMsg(null); setStep('confirm'); }}>Continuar</button>
          </div></div>
        </>
      )}

      {step === 'confirm' && slot && (
        <>
          <section className="when" style={{ marginBottom: 28 }}>
            <p className="day">{fmtDay(slot.slot_start)}</p>
            <p className="time">{fmtTime(slot.slot_start)}</p>
            <p className="muted" style={{ marginTop: 4 }}>{staff.length > 1 ? `Con ${slot.slot_staff_name} · ` : ''}{fmtDur(q.duration)}</p>
          </section>
          <div className="menu">
            {services.filter((s) => ids.includes(s.id)).map((s) => (
              <div key={s.id} className="line"><span className="t">{s.name}</span><Cost s={{ ...s, price: priceOf(s, nailArtFree) }} free={priceOf(s, nailArtFree) === 0} dur={false} /></div>
            ))}
            <div className="line"><span className="t">Total aproximado</span><span className="cost" style={{ fontSize: 32 }}>{q.from && <small>desde</small>}{money(q.price)}</span></div>
          </div>
          <Group bare>
            <Field label="Cuéntame tu idea (opcional)" hint="Si tienes foto del diseño, me la mandas por WhatsApp al terminar.">
              <textarea maxLength={280} placeholder="Forma almendra, tono nude…" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </Group>
          {sum?.needs_deposit && <div className="msg warn" style={{ marginBottom: 12 }}>Pido un anticipo que se descuenta de tu servicio. Cuando acepte tu cita te mando los datos por WhatsApp.</div>}
          <p className="muted">Aparto tu horario y te confirmo por WhatsApp{profile.phone ? ` al ${profile.phone}` : ''}. Puedes cancelar desde la app hasta {cancelHours} horas antes. El día de tu cita te espero hasta {LATE_MIN} minutos; con más retraso podría reducir tu servicio o reagendarlo.</p>
          <div className="cta"><div>
            <button type="button" className="btn full" disabled={busy} onClick={book}>{busy ? 'Enviando…' : 'Solicitar cita'}</button>
          </div></div>
        </>
      )}

      {step === 'done' && booked && slot && (
        <>
          <img className="scene" src="/img/agenda.webp" width={900} height={625} alt="" style={{ marginTop: -20 }} />
          <h1>Tu hora está apartada</h1>
          <p style={{ fontFamily: 'var(--serif)', fontSize: 23, margin: '10px 0 2px' }}>{fmtDay(slot.slot_start)}, {fmtTime(slot.slot_start)}</p>
          <p className="muted" style={{ fontSize: 15 }}>{booked.label}</p>
          <p style={{ margin: '18px 0 22px' }}>Reviso tu cita y te confirmo por WhatsApp{profile.phone ? ` al ${profile.phone}` : ''}.{sum?.needs_deposit ? ' Ahí te mando los datos para tu anticipo.' : ''}</p>
          {wa && (
            <a className="btn" style={{ marginBottom: 12 }} target="_blank" rel="noopener noreferrer"
               href={waLink(wa, `Hola, soy ${profile.full_name}. Aparté cita el ${fmtDay(slot.slot_start)} a las ${fmtTime(slot.slot_start)} (${booked.label}). Este es el diseño que me gusta:`)}>
              <Icon name="chat" />Mandar foto de mi diseño
            </a>
          )}
          <button type="button" className="btn line" onClick={() => setStep('list')}>Ver mis citas</button>
          <div style={{ height: 28 }} />
          <PushRow invite title="Avísame en este celular" sub="Cuando confirme tu cita y un día antes." />
        </>
      )}
      <Tabs qr={profile.qr_token} />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Agendar /></Suspense>;
}
