'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { PushRow } from '@/components/PushRow';
import { signOut } from '@/lib/push';
import { Icon } from '@/components/Icon';
import { Empty, Field, Group, Item, Lead, Num, PageHead, PageSkeleton, Sheet, notify } from '@/components/ui';
import { BlockSheet, offWhen, unblock, type Off } from '@/components/BlockSheet';
import { fmtDur, money, mxToday, type Service, type Staff } from '@/lib/types';

type Settings = {
  deposit_amount: number; deposit_info: string; deposit_hold_hours: number; cancel_hours: number;
  buffer_min: number; min_lead_hours: number; rebook_days: number; welcome_bonus: number; max_active_appointments: number;
};
type Hours = { staff_id: string; weekday: number; start_time: string; end_time: string };

type View = 'servicios' | 'horario' | 'citas' | 'anticipos';
type Draft = Pick<Service, 'category' | 'name' | 'duration_min' | 'price' | 'price_from' | 'active'> & { id: number | null };

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const CATS: { k: Service['category']; label: string }[] = [
  { k: 'manos', label: 'Manos' }, { k: 'pies', label: 'Pies' }, { k: 'retiro', label: 'Retiro' }, { k: 'extra', label: 'Extras' },
];

function Ajustes() {
  const params = useSearchParams();
  const router = useRouter();
  const view = params.get('ver') as View | null;
  const { profile, loading } = useProfile({ adminOnly: true });
  const [services, setServices] = useState<Service[]>([]);
  const [cfg, setCfg] = useState<Settings | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [hours, setHours] = useState<Hours[]>([]);
  const [off, setOff] = useState<Off[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [svc, setSvc] = useState<Draft | null>(null);
  const [blocking, setBlocking] = useState(false);

  const load = async () => {
    const sb = supabase();
    const [a, b, c, d, e] = await Promise.all([
      sb.from('services').select('*').order('category').order('sort'),
      sb.from('settings').select('deposit_amount, deposit_info, deposit_hold_hours, cancel_hours, buffer_min, min_lead_hours, rebook_days, welcome_bonus, max_active_appointments').single(),
      sb.from('staff').select('id, name').order('sort'),
      sb.from('staff_hours').select('*').order('weekday').order('start_time'),
      sb.from('time_off').select('*').gte('ends_at', new Date().toISOString()).order('starts_at'),
    ]);
    setServices((a.data as Service[]) ?? []); setCfg(b.data as Settings); setStaff((c.data as Staff[]) ?? []);
    setHours((d.data as Hours[]) ?? []); setOff((e.data as Off[]) ?? []);
  };
  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile]);

  const [allOff, setAllOff] = useState(false);
  const go = (v: View | null) => { router.push(v ? `/admin/ajustes?ver=${v}` : '/admin/ajustes'); };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svc) return;
    const row = { name: svc.name.trim(), price: Number(svc.price), duration_min: Number(svc.duration_min), price_from: svc.price_from };
    const { error } = svc.id === null
      ? await supabase().from('services').insert({ ...row, category: svc.category, sort: 99 })
      : await supabase().from('services').update({ ...row, active: svc.active }).eq('id', svc.id);
    if (error) return setErr(error.message);
    setSvc(null); notify(`“${row.name}” guardado.`); load();
  };

  const saveCfg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    const { error } = await supabase().from('settings').update(cfg).eq('id', true);
    if (error) notify(error.message, 'err'); else notify('Reglas guardadas.');
  };

  const logout = async () => { await signOut(); router.replace('/'); };

  if (loading || !cfg) return <PageSkeleton />;
  const set = (k: keyof Settings) => (v: number) => setCfg({ ...cfg, [k]: v });
  const back = { href: '/admin/ajustes', label: 'Ajustes' };

  return (
    <main className={`wrap slim${view === 'citas' || view === 'anticipos' ? ' has-cta' : ''}`}>
      {!view && (
        <>
          <PageHead title="Ajustes" />
          <Group title="Salón" flush>
            <ul className="rows">
              <li><Item lead={<Lead icon="polish" />} title="Servicios y precios" sub={`${services.filter((s) => s.active).length} activos`} onClick={() => go('servicios')} /></li>
              <li><Item lead={<Lead icon="clock" tone="ice" />} title="Horario y días bloqueados" sub={off.length ? `${off.length} ${off.length === 1 ? 'bloqueo próximo' : 'bloqueos próximos'}` : 'Sin bloqueos próximos'} onClick={() => go('horario')} /></li>
            </ul>
          </Group>
          <Group title="Citas y clientas" flush>
            <ul className="rows">
              <li><Item lead={<Lead icon="calendar" tone="ice" />} title="Reglas para agendar" sub={`Cancelan hasta ${cfg.cancel_hours} horas antes`} onClick={() => go('citas')} /></li>
              <li><Item lead={<Lead icon="wallet" />} title="Anticipo y bienvenida" sub={`Anticipo de $${cfg.deposit_amount}, bono de $${cfg.welcome_bonus}`} onClick={() => go('anticipos')} /></li>
            </ul>
          </Group>
          <Group title="Dinero" flush>
            <Item lead={<Lead icon="chart" />} title="Metas y gastos fijos" sub="Tu sueldo, material y local" href="/admin/finanzas/ajustes" />
          </Group>
          <Group title="Este celular" flush>
            <PushRow title="Avisos en este celular" sub="Solicitudes y cancelaciones al momento, y tu resumen a las 8:00 a.m." />
          </Group>
          <Group title="Cuenta" flush>
            <ul className="rows">
              <li><Item lead={<Lead icon="user" />} title="Ver la app como clienta" href="/app" /></li>
              <li><Item lead={<Lead icon="exit" />} title="Cerrar sesión" onClick={logout} /></li>
            </ul>
          </Group>
          <AdminTabs />
        </>
      )}

      {view === 'servicios' && (
        <>
          <PageHead title="Servicios y precios" back={back}>
            <button type="button" className="btn sm" onClick={() => { setErr(null); setSvc({ id: null, category: 'manos', name: '', duration_min: 45, price: 0, price_from: false, active: true }); }}><Icon name="plus" />Servicio</button>
          </PageHead>
          {CATS.map(({ k, label }) => {
            const items = services.filter((s) => s.category === k);
            return items.length > 0 && (
              <Group key={k} title={label} flush>
                <ul className="rows">
                  {items.map((s) => (
                    <li key={s.id}><Item className={s.active ? '' : 'off'} title={s.name} sub={s.active ? fmtDur(s.duration_min) : 'Oculto para clientas'}
                      end={<span className="num">{s.price_from ? 'desde ' : ''}{money(s.price)}</span>} onClick={() => { setErr(null); setSvc({ ...s }); }} /></li>
                  ))}
                </ul>
              </Group>
            );
          })}
          <AdminTabs />
        </>
      )}

      {view === 'horario' && (
        <>
          <PageHead title="Horario" back={back}>
            <button type="button" className="btn sm" onClick={() => setBlocking(true)}><Icon name="plus" />Bloqueo</button>
          </PageHead>
          <Group title="Días bloqueados" note="Nadie puede agendar en estos horarios." flush={!!off.length}>
            {off.length === 0 ? <Empty icon="clock" title="Sin bloqueos próximos" /> : (
              <ul className="rows">
                {(allOff ? off : off.slice(0, 3)).map((o) => (
                  <li key={o.id}><Item title={o.reason || 'Bloqueado'} sub={<>{offWhen(o)}<br />{o.staff_id ? staff.find((s) => s.id === o.staff_id)?.name : 'Todo el local'}</>}
                    end={<button type="button" className="icon-btn bare" aria-label="Quitar bloqueo" onClick={async () => { if (await unblock(o.id)) load(); }}><Icon name="close" /></button>} /></li>
                ))}
                {off.length > 3 && !allOff && <li><Item title={`Ver los ${off.length}`} onClick={() => setAllOff(true)} /></li>}
              </ul>
            )}
          </Group>
          {staff.map((s) => (
            <Group key={s.id} title={`Horario de ${s.name}`} flush>
              <ul className="rows">
                {[1, 2, 3, 4, 5, 6, 0].map((i) => {
                  const h = hours.filter((x) => x.staff_id === s.id && x.weekday === i);
                  return <li key={i}><Item className={h.length ? '' : 'off'} title={DAYS[i]} end={<span className="num">{h.length ? h.map((x) => `${x.start_time.slice(0, 5)} a ${x.end_time.slice(0, 5)}`).join(', ') : 'Cerrado'}</span>} /></li>;
                })}
              </ul>
            </Group>
          ))}
          <p className="muted">Tu horario de la semana se cambia en la base de datos: pídele a Claude que lo ajuste.</p>
          <AdminTabs />
        </>
      )}

      {(view === 'citas' || view === 'anticipos') && (
        <form onSubmit={saveCfg}>
          <PageHead title={view === 'citas' ? 'Reglas para agendar' : 'Anticipo y bienvenida'} back={back} />
          {view === 'citas' ? (
            <>
              <Group title="Lo que puede hacer la clienta">
                <div className="stack">
                  <Field label="Agendar con mínimo"><Num suf="horas" max={72} value={cfg.min_lead_hours} onChange={set('min_lead_hours')} /></Field>
                  <Field label="Cancelar desde la app hasta" hint="Antes de la cita."><Num suf="horas" max={168} value={cfg.cancel_hours} onChange={set('cancel_hours')} /></Field>
                  <Field label="Citas próximas al mismo tiempo"><Num suf="citas" min={1} max={10} value={cfg.max_active_appointments} onChange={set('max_active_appointments')} /></Field>
                </div>
              </Group>
              <Group title="Lo que hace la app sola">
                <div className="stack">
                  <Field label="Limpieza entre citas"><Num suf="min" max={60} step={5} value={cfg.buffer_min} onChange={set('buffer_min')} /></Field>
                  <Field label="Recordar el retoque después de"><Num suf="días" min={7} max={90} value={cfg.rebook_days} onChange={set('rebook_days')} /></Field>
                </div>
              </Group>
            </>
          ) : (
            <>
              <Group title="Anticipo" note="Para clientas nuevas o que faltaron a una cita.">
                <div className="stack">
                  <Field label="Monto" hint="Pon 0 para no pedirlo."><Num pre="$" value={cfg.deposit_amount} onChange={set('deposit_amount')} /></Field>
                  <Field label="Tiempo para pagarlo" hint="Después, el horario se libera."><Num suf="horas" min={1} max={72} value={cfg.deposit_hold_hours} onChange={set('deposit_hold_hours')} /></Field>
                  <Field label="Datos para pagar" hint="Se le mandan a la clienta cuando aceptas su cita con anticipo."><textarea value={cfg.deposit_info} maxLength={300} onChange={(e) => setCfg({ ...cfg, deposit_info: e.target.value })} /></Field>
                </div>
              </Group>
              <Group title="Bienvenida">
                <Field label="Bono en su primera visita"><Num pre="$" value={cfg.welcome_bonus} onChange={set('welcome_bonus')} /></Field>
              </Group>
            </>
          )}
          <div className="cta"><div><button className="btn full">Guardar</button></div></div>
          <AdminTabs />
        </form>
      )}

      {svc && (
        <Sheet title={svc.id === null ? 'Nuevo servicio' : 'Editar servicio'} onClose={() => setSvc(null)}>
          <form className="stack" onSubmit={saveService}>
            <Field label="Nombre"><input required minLength={2} value={svc.name} onChange={(e) => setSvc({ ...svc, name: e.target.value })} /></Field>
            {svc.id === null && (
              <Field label="Categoría">
                <select value={svc.category} onChange={(e) => setSvc({ ...svc, category: e.target.value as Service['category'] })}>
                  {CATS.map((c) => <option key={c.k} value={c.k}>{c.label}</option>)}
                </select>
              </Field>
            )}
            <div className="two">
              <Field label="Precio"><Num pre="$" value={svc.price} onChange={(v) => setSvc({ ...svc, price: v })} /></Field>
              <Field label="Duración"><Num suf="min" step={5} value={svc.duration_min} onChange={(v) => setSvc({ ...svc, duration_min: v })} /></Field>
            </div>
            <div>
              <label className="check-row"><input type="checkbox" checked={svc.price_from} onChange={(e) => setSvc({ ...svc, price_from: e.target.checked })} /><span>El precio puede subir (se muestra “desde”)</span></label>
              {svc.id !== null && <label className="check-row"><input type="checkbox" checked={svc.active} onChange={(e) => setSvc({ ...svc, active: e.target.checked })} /><span>Las clientas lo pueden agendar</span></label>}
            </div>
            {err && <div className="msg err" role="alert">{err}</div>}
            <button className="btn">Guardar servicio</button>
          </form>
        </Sheet>
      )}
      {blocking && <BlockSheet date={mxToday()} staff={staff} onClose={() => setBlocking(false)} onDone={() => { setBlocking(false); load(); }} />}
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Ajustes /></Suspense>;
}
