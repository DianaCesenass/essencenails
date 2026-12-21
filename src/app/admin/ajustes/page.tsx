'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { mxToday, type Service, type Staff } from '@/lib/types';

type Settings = {
  deposit_amount: number; deposit_info: string; deposit_hold_hours: number; cancel_hours: number;
  buffer_min: number; min_lead_hours: number; rebook_days: number; welcome_bonus: number; max_active_appointments: number;
};
type Hours = { staff_id: string; weekday: number; start_time: string; end_time: string };
type Off = { id: number; staff_id: string | null; starts_at: string; ends_at: string; reason: string | null };

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const CATS: Service['category'][] = ['manos', 'pies', 'retiro', 'extra'];

export default function Ajustes() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [services, setServices] = useState<Service[]>([]);
  const [cfg, setCfg] = useState<Settings | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [hours, setHours] = useState<Hours[]>([]);
  const [off, setOff] = useState<Off[]>([]);
  const [blk, setBlk] = useState({ date: mxToday(), from: '10:00', to: '19:00', staff: '', reason: '' });
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [newSvc, setNewSvc] = useState({ category: 'manos' as Service['category'], name: '', duration_min: 45, price: 0 });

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

  const ok = (m: string) => setMsg({ t: 'ok', m });
  const fail = (m: string) => setMsg({ t: 'err', m });

  const saveService = async (s: Service) => {
    const { error } = await supabase().from('services').update({
      name: s.name, price: Number(s.price), duration_min: Number(s.duration_min), active: s.active, price_from: s.price_from,
    }).eq('id', s.id);
    error ? fail(error.message) : ok(`“${s.name}” guardado.`);
  };
  const edit = (id: number, patch: Partial<Service>) => setServices(services.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const addService = async () => {
    if (newSvc.name.trim().length < 2) return fail('Escribe el nombre del servicio.');
    const { error } = await supabase().from('services').insert({ ...newSvc, name: newSvc.name.trim(), sort: 99 });
    if (error) return fail(error.message);
    setNewSvc({ ...newSvc, name: '' }); ok('Servicio agregado.'); load();
  };

  const saveCfg = async () => {
    if (!cfg) return;
    const { error } = await supabase().from('settings').update(cfg).eq('id', true);
    error ? fail(error.message) : ok('Reglas guardadas.');
  };

  const block = async () => {
    const { error } = await supabase().from('time_off').insert({
      staff_id: blk.staff || null,
      starts_at: new Date(`${blk.date}T${blk.from}:00-06:00`).toISOString(),
      ends_at: new Date(`${blk.date}T${blk.to}:00-06:00`).toISOString(),
      reason: blk.reason || null,
    });
    if (error) return fail(error.message);
    ok('Horario bloqueado. Las citas ya agendadas en ese rango no se mueven: revísalas en la agenda.'); load();
  };
  const unblock = async (id: number) => { await supabase().from('time_off').delete().eq('id', id); load(); };

  if (loading || !cfg) return <main className="wrap"><p className="muted">Cargando…</p></main>;
  const num = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => setCfg({ ...cfg, [k]: Number(e.target.value) });
  const fmt = (iso: string) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Mexico_City' });

  return (
    <main className="wrap">
      <Link href="/admin/agenda" className="muted">← Agenda</Link>
      <h1 style={{ margin: '12px 0' }}>Ajustes</h1>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}

      <div className="section-title">Servicios, precios y tiempos</div>
      {CATS.map((cat) => (
        <div className="card" key={cat}>
          <h3 style={{ textTransform: 'capitalize', marginBottom: 8 }}>{cat}</h3>
          {services.filter((s) => s.category === cat).map((s) => (
            <div key={s.id} className="stack" style={{ gap: 6, padding: '10px 0', borderBottom: '1px solid var(--line)', opacity: s.active ? 1 : .5 }}>
              <input value={s.name} onChange={(e) => edit(s.id, { name: e.target.value })} />
              <div className="row">
                <label style={{ flex: 1, fontWeight: 400 }}>$<input type="number" min={0} value={s.price} onChange={(e) => edit(s.id, { price: Number(e.target.value) })} /></label>
                <label style={{ flex: 1, fontWeight: 400 }}>min<input type="number" min={0} step={5} value={s.duration_min} onChange={(e) => edit(s.id, { duration_min: Number(e.target.value) })} /></label>
              </div>
              <div className="row between">
                <label className="row" style={{ fontWeight: 400, margin: 0 }}><input type="checkbox" style={{ width: 18 }} checked={s.price_from} onChange={(e) => edit(s.id, { price_from: e.target.checked })} />“desde”</label>
                <label className="row" style={{ fontWeight: 400, margin: 0 }}><input type="checkbox" style={{ width: 18 }} checked={s.active} onChange={(e) => edit(s.id, { active: e.target.checked })} />Activo</label>
                <button className="btn small" onClick={() => saveService(s)}>Guardar</button>
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="card stack">
        <strong>Agregar servicio</strong>
        <select value={newSvc.category} onChange={(e) => setNewSvc({ ...newSvc, category: e.target.value as Service['category'] })}>
          {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input placeholder="Nombre" value={newSvc.name} onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })} />
        <div className="row">
          <label style={{ flex: 1, fontWeight: 400 }}>$<input type="number" min={0} value={newSvc.price} onChange={(e) => setNewSvc({ ...newSvc, price: Number(e.target.value) })} /></label>
          <label style={{ flex: 1, fontWeight: 400 }}>min<input type="number" min={0} step={5} value={newSvc.duration_min} onChange={(e) => setNewSvc({ ...newSvc, duration_min: Number(e.target.value) })} /></label>
        </div>
        <button className="btn" onClick={addService}>Agregar</button>
      </div>

      <div className="section-title">Bloquear día u horario</div>
      <div className="card stack">
        <input type="date" value={blk.date} onChange={(e) => setBlk({ ...blk, date: e.target.value })} />
        <div className="row">
          <input type="time" value={blk.from} onChange={(e) => setBlk({ ...blk, from: e.target.value })} />
          <input type="time" value={blk.to} onChange={(e) => setBlk({ ...blk, to: e.target.value })} />
        </div>
        <select value={blk.staff} onChange={(e) => setBlk({ ...blk, staff: e.target.value })}>
          <option value="">Todo el local</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input placeholder="Motivo (opcional)" value={blk.reason} onChange={(e) => setBlk({ ...blk, reason: e.target.value })} />
        <button className="btn" onClick={block}>Bloquear</button>
        <ul className="list">
          {off.map((o) => (
            <li key={o.id}><span>{fmt(o.starts_at)} – {fmt(o.ends_at)}<br /><span className="muted">{o.staff_id ? staff.find((s) => s.id === o.staff_id)?.name : 'Todo el local'}{o.reason ? ` · ${o.reason}` : ''}</span></span>
              <button className="btn small ghost" onClick={() => unblock(o.id)}>Quitar</button></li>
          ))}
        </ul>
      </div>

      <div className="section-title">Reglas de la agenda</div>
      <div className="card stack">
        <div><label>Anticipo para clientas nuevas o con inasistencia ($, 0 = no pedir)</label><input type="number" min={0} value={cfg.deposit_amount} onChange={num('deposit_amount')} /></div>
        <div><label>Datos para el anticipo</label><textarea value={cfg.deposit_info} maxLength={300} onChange={(e) => setCfg({ ...cfg, deposit_info: e.target.value })} /></div>
        <div><label>Horas para pagar el anticipo antes de liberar el horario</label><input type="number" min={1} max={72} value={cfg.deposit_hold_hours} onChange={num('deposit_hold_hours')} /></div>
        <div><label>Cancelar desde la app hasta (horas antes)</label><input type="number" min={0} max={168} value={cfg.cancel_hours} onChange={num('cancel_hours')} /></div>
        <div><label>Limpieza entre citas (min)</label><input type="number" min={0} max={60} step={5} value={cfg.buffer_min} onChange={num('buffer_min')} /></div>
        <div><label>Anticipación mínima para agendar (horas)</label><input type="number" min={0} max={72} value={cfg.min_lead_hours} onChange={num('min_lead_hours')} /></div>
        <div><label>Recordatorio de retoque (días después de la visita)</label><input type="number" min={7} max={90} value={cfg.rebook_days} onChange={num('rebook_days')} /></div>
        <div><label>Citas próximas máximas por clienta</label><input type="number" min={1} max={10} value={cfg.max_active_appointments} onChange={num('max_active_appointments')} /></div>
        <div><label>Bono de bienvenida ($)</label><input type="number" min={0} value={cfg.welcome_bonus} onChange={num('welcome_bonus')} /></div>
        <button className="btn rose" onClick={saveCfg}>Guardar reglas</button>
      </div>

      <div className="section-title">Horario de manicuristas</div>
      <div className="card">
        {staff.map((s) => (
          <div key={s.id} style={{ marginBottom: 10 }}>
            <strong>{s.name}</strong>
            <div className="muted">
              {DAYS.map((d, i) => {
                const h = hours.filter((x) => x.staff_id === s.id && x.weekday === i);
                return h.length ? `${d} ${h.map((x) => `${x.start_time.slice(0, 5)}–${x.end_time.slice(0, 5)}`).join(', ')}` : null;
              }).filter(Boolean).join(' · ') || 'Sin horario'}
            </div>
          </div>
        ))}
        <p className="muted" style={{ margin: 0 }}>Para cambiar horarios o agregar manicuristas: Supabase → Table Editor → <code>staff</code> y <code>staff_hours</code>.</p>
      </div>
      <Tabs admin />
    </main>
  );
}
