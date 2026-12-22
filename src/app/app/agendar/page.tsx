'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Empty, Field, Group, Item, Lead, PageHead, PageSkeleton, Skeleton, ask, notify } from '@/components/ui';
import { ServicePicker, priceOf, quote } from '@/components/ServicePicker';
import { SlotPicker } from '@/components/SlotPicker';
import { useRefresh } from '@/components/useRefresh';
import { PushRow } from '@/components/PushRow';
import { notifyAppt } from '@/lib/push';
import { LATE_MIN, depositReady, type Deposit } from '@/lib/appointments';
import {
  STATUS_LABEL, dayChip, fmtDay, fmtDur, fmtTime, money, waLink,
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
  const [step, setStep] = useState<'list' | 'services' | 'time' | 'confirm' | 'done'>(params.get('nueva') ? 'services' : 'list');
  const [ids, setIds] = useState<number[]>([]);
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
    <main className={`wrap slim${inFlow ? ' has-cta' : ''}`}>
      {inFlow && (
        <>
          <PageHead title={step === 'services' ? '¿Qué te vas a hacer?' : step === 'time' ? '¿Cuándo vienes?' : 'Revisa tu cita'}
                    sub={`Paso ${nStep} de 3`}
                    onBack={() => { setMsg(null); setStep(step === 'services' ? 'list' : step === 'time' ? 'services' : 'time'); }} />
          <div className="steps" aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={n <= nStep ? 'on' : ''} />)}</div>
        </>
      )}
      {msg && inFlow && <div className="msg err" role="alert" style={{ marginBottom: 20 }}>{msg}</div>}

      {step === 'list' && (
        <>
          <PageHead title="Tus citas">
            {!!mine?.length && <button type="button" className="btn sm" onClick={start}><Icon name="plus" />Agendar</button>}
          </PageHead>
          {!mine ? <Skeleton heights={[150]} /> : mine.length === 0 ? (
            <div className="box">
              <Empty icon="calendar" title="Aún no tienes cita" action={<button type="button" className="btn" onClick={start}>Agendar cita</button>}>
                Puedes apartar hasta {sum?.level.booking_window_days ?? 14} días adelante.
              </Empty>
            </div>
          ) : (
            <Group title="Próximas" bare>
              {mine.map((a) => {
                const c = dayChip(new Date(a.starts_at).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }));
                return (
                  <article key={a.id} className="box stack">
                    <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
                      <div className="date-tile"><span>{c.dow}</span><b>{c.day}</b><span>{c.month}</span></div>
                      <div className="grow stack" style={{ gap: 6 }}>
                        <div className="row between wraps" style={{ gap: 6 }}>
                          <h3>{fmtTime(a.starts_at)}</h3>
                          <span className={`status ${a.status}`}>{STATUS_LABEL[a.status]}</span>
                        </div>
                        <p>{a.services_label}</p>
                        <p className="muted">Aprox. {money(a.est_price)}</p>
                      </div>
                    </div>
                    {a.status === 'requested' && <div className="msg">Tu horario está apartado. Te confirmamos por WhatsApp.</div>}
                    {a.status === 'pending_deposit' && (
                      <>
                        <div className="msg warn">Para confirmarla, envía tu anticipo{deposit ? ` de ${money(deposit.deposit_amount)}` : ''} o el horario se liberará.</div>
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
                        <p className="muted">Faltan menos de {cancelHours} horas. Para moverla, escríbenos.</p>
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
          <section className="next" style={{ marginBottom: 28 }}>
            <p style={{ fontWeight: 600 }}>{fmtDay(slot.slot_start)}</p>
            <p className="time" style={{ margin: '6px 0 0' }}>{fmtTime(slot.slot_start)}</p>
            <p className="muted" style={{ marginTop: 8 }}>{staff.length > 1 ? `Con ${slot.slot_staff_name} · ` : ''}{fmtDur(q.duration)}</p>
          </section>
          <Group title="Tu servicio" flush>
            <ul className="rows">
              {services.filter((s) => ids.includes(s.id)).map((s) => (
                <li key={s.id}><Item title={s.name} end={<span className="num">{priceOf(s, nailArtFree) === 0 ? 'Gratis' : `${s.price_from ? 'desde ' : ''}${money(priceOf(s, nailArtFree))}`}</span>} /></li>
              ))}
              <li><Item className="sum" title="Total aproximado" end={<span className="num">{price}</span>} /></li>
            </ul>
          </Group>
          <Group title="Detalles">
            <Field label="¿Algo que debamos saber? (opcional)" hint="Si tienes foto del diseño, mándala por WhatsApp después de agendar.">
              <textarea maxLength={280} placeholder="Forma almendra, tono nude…" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </Group>
          {sum?.needs_deposit && <div className="msg warn" style={{ marginBottom: 12 }}>Pedimos un anticipo que se descuenta de tu servicio. Cuando aceptemos tu cita te mandamos los datos por WhatsApp.</div>}
          <p className="muted">Apartamos tu horario y te confirmamos por WhatsApp{profile.phone ? ` al ${profile.phone}` : ''}. Puedes cancelar desde la app hasta {cancelHours} horas antes. El día de tu cita te esperamos hasta {LATE_MIN} minutos; con más retraso podríamos reducir tu servicio o reagendarlo.</p>
          <div className="cta"><div>
            <button type="button" className="btn full" disabled={busy} onClick={book}>{busy ? 'Enviando…' : 'Solicitar cita'}</button>
          </div></div>
        </>
      )}

      {step === 'done' && booked && slot && (
        <>
          <PageHead title="Solicitud enviada" sub="Tu horario ya está apartado" />
          <section className="next" style={{ marginBottom: 28 }}>
            <p style={{ fontWeight: 600 }}>{fmtDay(slot.slot_start)}</p>
            <p className="time" style={{ margin: '6px 0 0' }}>{fmtTime(slot.slot_start)}</p>
            <p className="muted" style={{ marginTop: 8 }}>{booked.label}</p>
          </section>
          <Group title="Qué sigue" flush>
            <ul className="rows">
              <li><Item lead={<Lead icon="clock" tone="ice" />} title="Revisamos tu solicitud" sub="Mientras tanto nadie más puede tomar tu horario." /></li>
              <li><Item lead={<Lead icon="chat" tone="ice" />} title="Te confirmamos por WhatsApp" sub={sum?.needs_deposit ? 'Ahí te mandamos los datos para tu anticipo.' : profile.phone ? `Al ${profile.phone}` : undefined} /></li>
            </ul>
          </Group>
          <PushRow invite title="Avísame en este celular" sub="Cuando confirmemos tu cita y un día antes." />
          <button type="button" className="btn full" onClick={() => setStep('list')}>Ver mis citas</button>
        </>
      )}
      <Tabs qr={profile.qr_token} />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Agendar /></Suspense>;
}
