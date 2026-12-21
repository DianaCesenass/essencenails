'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { money0, monthlyGoals, type FinanceSettings, type FixedCost } from '@/lib/finance';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export default function AjustesFinanzas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [s, setS] = useState<FinanceSettings | null>(null);
  const [fixed, setFixed] = useState<FixedCost[]>([]);
  const [newCost, setNewCost] = useState({ name: '', amount: '' });
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);

  const load = async () => {
    const sb = supabase();
    const [a, b] = await Promise.all([sb.from('finance_settings').select('*').single(), sb.from('fixed_costs').select('*').order('sort')]);
    setS(a.data as FinanceSettings); setFixed((b.data as FixedCost[]) ?? []);
  };
  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile]);

  if (loading || !s) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  const preview = monthlyGoals(s, fixed, []);
  const rentPerStation = 2000;
  const fake = (k: number) => Array.from({ length: k }, (_, i) => ({ id: i, month: '', tenant: '', shift: '', amount: rentPerStation, paid: true }));
  const scenarios = [0, 1, 2].map((k) => monthlyGoals(s, fixed, fake(k)).goals);
  const set = (k: keyof FinanceSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value) });

  const saveSettings = async () => {
    const { error } = await supabase().from('finance_settings').update({
      supplies_pct: s.supplies_pct, reserve_pct: s.reserve_pct, profit_goal: s.profit_goal,
      strong_profit_goal: s.strong_profit_goal, target_ticket: s.target_ticket, weekday_capacity: s.weekday_capacity,
      include_reserve: s.include_reserve,
    }).eq('id', true);
    setMsg(error ? { t: 'err', m: error.message.includes('check') ? 'Revisa los valores: lo ideal debe ser mayor o igual a tu sueldo.' : error.message } : { t: 'ok', m: 'Metas guardadas.' });
  };
  const saveCost = async (c: FixedCost) => {
    const { error } = await supabase().from('fixed_costs').update({ name: c.name, amount: Number(c.amount), active: c.active }).eq('id', c.id);
    setMsg(error ? { t: 'err', m: error.message } : { t: 'ok', m: `“${c.name}” guardado.` });
  };
  const addCost = async () => {
    if (newCost.name.trim().length < 2 || !(Number(newCost.amount) >= 0)) return setMsg({ t: 'err', m: 'Escribe nombre y monto.' });
    const { error } = await supabase().from('fixed_costs').insert({ name: newCost.name.trim(), amount: Number(newCost.amount), sort: fixed.length + 1 });
    if (error) return setMsg({ t: 'err', m: error.message });
    setNewCost({ name: '', amount: '' }); load();
  };
  const delCost = async (id: number) => {
    if (!confirm('¿Quitar este gasto fijo del presupuesto?')) return;
    await supabase().from('fixed_costs').delete().eq('id', id); load();
  };
  const editCost = (id: number, p: Partial<FixedCost>) => setFixed(fixed.map((c) => (c.id === id ? { ...c, ...p } : c)));

  return (
    <main className="wrap">
      <Link href="/admin/finanzas" className="muted">← Finanzas</Link>
      <h1 style={{ margin: '12px 0' }}>Ajustes de finanzas</h1>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}

      <section className="card">
        <h3>Con estos números</h3>
        <p className="muted" style={{ margin: '4px 0 10px' }}>Venta mensual que necesitas según cuántas estaciones rentes.</p>
        <table>
          <thead><tr><th></th><th>Sin rentar</th><th>1 estación</th><th>2 estaciones</th></tr></thead>
          <tbody>
            {([['yellow', 'Sostener', 'keep'], ['green', 'Con sueldo', 'gain'], ['top', 'Ideal', 'strong']] as const).map(([l, label, k]) => (
              <tr key={k}>
                <td><span className="row" style={{ gap: 6 }}><span className={`light ${l}`} style={{ width: 10, height: 10 }} />{label}</span></td>
                {scenarios.map((g, i) => <td key={i}>{money0(g[k])}<br /><span className="muted">{Math.ceil(g[k] / s.target_ticket)} citas</span></td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0' }}>
          De cada $100 que cobras te quedan ${Math.round(preview.margin * 100)} después de insumos{s.include_reserve ? ' y fondo' : ''}. Calculado con estaciones de {money0(rentPerStation)} al mes.
        </p>
      </section>

      <div className="section-title">Gastos fijos del mes</div>
      <section className="card">
        {fixed.map((c) => (
          <div key={c.id} className="stack" style={{ gap: 6, padding: '10px 0', borderBottom: '1px solid var(--line)', opacity: c.active ? 1 : .5 }}>
            <input value={c.name} onChange={(e) => editCost(c.id, { name: e.target.value })} />
            <div className="row">
              <input type="number" min={0} value={c.amount} onChange={(e) => editCost(c.id, { amount: Number(e.target.value) })} style={{ flex: 1 }} />
              <label className="row" style={{ fontWeight: 400, margin: 0, gap: 6 }}><input type="checkbox" style={{ width: 18 }} checked={c.active} onChange={(e) => editCost(c.id, { active: e.target.checked })} />Activo</label>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost small" onClick={() => delCost(c.id)}>Quitar</button>
              <button className="btn small" onClick={() => saveCost(c)}>Guardar</button>
            </div>
          </div>
        ))}
        <div className="stack" style={{ marginTop: 12 }}>
          <input placeholder="Nuevo gasto fijo (por ejemplo, tu sueldo)" value={newCost.name} onChange={(e) => setNewCost({ ...newCost, name: e.target.value })} />
          <div className="row">
            <input type="number" min={0} placeholder="Monto mensual" value={newCost.amount} onChange={(e) => setNewCost({ ...newCost, amount: e.target.value })} />
            <button className="btn small" onClick={addCost}>Agregar</button>
          </div>
        </div>
      </section>

      <div className="section-title">Metas</div>
      <section className="card stack">
        <div><label>Nivel 2 · tu sueldo base al mes ($)</label><input type="number" min={0} value={s.profit_goal} onChange={set('profit_goal')} />
          <p className="muted" style={{ margin: '4px 0 0' }}>Salario mínimo 2027: $10,589 al mes.</p></div>
        <div><label>Nivel 3 · lo ideal: libre para ti al mes ($)</label><input type="number" min={0} value={s.strong_profit_goal} onChange={set('strong_profit_goal')} /></div>
        <div className="row">
          <div style={{ flex: 1 }}><label>Insumos (% de ventas)</label><input type="number" min={0} max={80} value={s.supplies_pct} onChange={set('supplies_pct')} /></div>
          <div style={{ flex: 1 }}><label>Fondo de equipo (%)</label><input type="number" min={0} max={30} value={s.reserve_pct} onChange={set('reserve_pct')} /></div>
        </div>
        <label className="row" style={{ fontWeight: 400, alignItems: 'flex-start' }}>
          <input type="checkbox" style={{ width: 20, height: 20, marginTop: 2 }} checked={s.include_reserve} onChange={(e) => setS({ ...s, include_reserve: e.target.checked })} />
          <span>Contar el fondo de equipo en las metas<br /><span className="muted">Si lo activas, cada meta incluye lo que debes apartar para reponer equipo y pagar trámites.</span></span>
        </label>
        <div><label>Ticket promedio objetivo ($)</label><input type="number" min={1} value={s.target_ticket} onChange={set('target_ticket')} /></div>
      </section>

      <div className="section-title">Citas posibles por día</div>
      <section className="card">
        <p className="muted" style={{ marginTop: 0 }}>Reparte la meta del mes: un día con más citas posibles tiene una meta más alta. Pon 0 en los días que no abres.</p>
        {DAYS.map((d, i) => (
          <div key={d} className="row between" style={{ padding: '6px 0' }}>
            <span>{d}</span>
            <input type="number" min={0} max={20} style={{ width: 90 }} value={s.weekday_capacity[i]}
                   onChange={(e) => { const c = [...s.weekday_capacity]; c[i] = Number(e.target.value); setS({ ...s, weekday_capacity: c }); }} />
          </div>
        ))}
      </section>
      <button className="btn rose" style={{ marginBottom: 12 }} onClick={saveSettings}>Guardar metas</button>
      <Tabs admin />
    </main>
  );
}
