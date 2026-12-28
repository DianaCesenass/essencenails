'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { Field, Group, Item, Num, PageHead, PageSkeleton, Sheet, ask, notify } from '@/components/ui';
import { money0, hourGoal, monthlyGoals, workHours, type FinanceSettings, type FixedCost } from '@/lib/finance';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

type Draft = { id: number | null; name: string; amount: number; active: boolean };

export default function AjustesFinanzas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [s, setS] = useState<FinanceSettings | null>(null);
  const [fixed, setFixed] = useState<FixedCost[]>([]);
  const [cost, setCost] = useState<Draft | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const sb = supabase();
    const [a, b] = await Promise.all([sb.from('finance_settings').select('*').single(), sb.from('fixed_costs').select('*').order('sort')]);
    setS(a.data as FinanceSettings); setFixed((b.data as FixedCost[]) ?? []);
  };
  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile]);

  if (loading || !s) return <PageSkeleton />;

  const preview = monthlyGoals(s, fixed, []);
  const rentPerStation = 2000;
  const fake = (k: number) => Array.from({ length: k }, (_, i) => ({ id: i, month: '', tenant: '', shift: '', amount: rentPerStation, paid: true }));
  const scenarios = [0, 1, 2].map((k) => monthlyGoals(s, fixed, fake(k)).goals);
  const set = (k: keyof FinanceSettings) => (v: number) => setS({ ...s, [k]: v });

  const saveSettings = async () => {
    const { error } = await supabase().from('finance_settings').update({
      supplies_pct: s.supplies_pct, reserve_pct: s.reserve_pct, profit_goal: s.profit_goal,
      strong_profit_goal: s.strong_profit_goal, target_ticket: s.target_ticket, weekday_capacity: s.weekday_capacity,
      include_reserve: s.include_reserve, work_hours: workHours(s),
    }).eq('id', true);
    if (error) notify(error.message.includes('check') ? 'Revisa los valores: lo ideal debe ser mayor o igual a tu sueldo.' : error.message, 'err');
    else notify('Metas guardadas.');
  };
  const reloadCosts = async () => {
    const { data } = await supabase().from('fixed_costs').select('*').order('sort');
    setFixed((data as FixedCost[]) ?? []);
  };
  const saveCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cost) return;
    const row = { name: cost.name.trim(), amount: Number(cost.amount) };
    const { error } = cost.id === null
      ? await supabase().from('fixed_costs').insert({ ...row, sort: fixed.length + 1 })
      : await supabase().from('fixed_costs').update({ ...row, active: cost.active }).eq('id', cost.id);
    if (error) return setErr(error.message);
    setCost(null); notify('Gasto fijo guardado.'); reloadCosts();
  };
  const delCost = async (id: number) => {
    if (!await ask({ title: '¿Quitar este gasto fijo?', text: 'Dejará de contar en tus metas.', ok: 'Quitar gasto', danger: true })) return;
    const { error } = await supabase().from('fixed_costs').delete().eq('id', id);
    if (error) return setErr(error.message);
    setCost(null); reloadCosts();
  };
  const openCost = (c: Draft) => { setErr(null); setCost({ ...c }); };

  return (
    <main className="wrap has-cta">
      <PageHead title="Metas y gastos fijos" back={{ href: '/admin/finanzas', label: 'Finanzas' }} />
      <div className="cols">
        <div>
          <Group title="Tus metas">
            <div className="stack">
              <Field label="Tu sueldo base al mes" hint="Salario mínimo 2027: $10,589 al mes."><Num pre="$" value={s.profit_goal} onChange={set('profit_goal')} /></Field>
              <Field label="Lo ideal: libre para ti al mes"><Num pre="$" value={s.strong_profit_goal} onChange={set('strong_profit_goal')} /></Field>
              <Field label="Cobro promedio por cita"><Num pre="$" min={1} value={s.target_ticket} onChange={set('target_ticket')} /></Field>
              <Field label="Horas de trabajo al mes" hint={`Cada hora tiene que dejarte ${money0(hourGoal(s))} para llegar a tu sueldo.`}><Num suf="horas" min={1} max={400} value={workHours(s)} onChange={set('work_hours')} /></Field>
            </div>
          </Group>
          <Group title="Lo que apartas de cada venta">
            <div className="stack">
              <div className="two">
                <Field label="Material (estimado)"><Num suf="%" max={80} value={s.supplies_pct} onChange={set('supplies_pct')} /></Field>
                <Field label="Fondo de equipo"><Num suf="%" max={30} value={s.reserve_pct} onChange={set('reserve_pct')} /></Field>
              </div>
              <p className="muted">El material es un estimado: de un cobro de {money0(Number(s.target_ticket))} son {money0(Number(s.target_ticket) * Number(s.supplies_pct) / 100)}. Registra lo que compras en Movimientos y en Resultados verás tu número real.</p>
              <label className="check-row">
                <input type="checkbox" checked={s.include_reserve} onChange={(e) => setS({ ...s, include_reserve: e.target.checked })} />
                <span>Contar el fondo en las metas<br /><span className="muted">Cada meta incluirá lo que apartas para equipo y trámites.</span></span>
              </label>
            </div>
          </Group>
          <Group title="Citas posibles por día" note="Un día con más citas tiene una meta más alta. Pon 0 si no abres.">
            <div className="caps">
              {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                <Field key={i} label={DAYS[i]}><Num max={20} inputMode="numeric" value={s.weekday_capacity[i]}
                  onChange={(v) => { const c = [...s.weekday_capacity]; c[i] = v; setS({ ...s, weekday_capacity: c }); }} /></Field>
              ))}
            </div>
          </Group>
        </div>
        <div>
          <Group title="Gastos fijos del mes" flush action={<button type="button" className="link" onClick={() => openCost({ id: null, name: '', amount: 0, active: true })}>Agregar</button>}>
            <ul className="rows">
              {fixed.map((c) => <li key={c.id}><Item className={c.active ? '' : 'off'} title={c.name} sub={c.active ? undefined : 'Pausado'} end={<span className="num">{money0(Number(c.amount))}</span>} onClick={() => openCost(c)} /></li>)}
              <li><Item className="sum" title="Total" end={<span className="num">{money0(preview.fixedBudget)}</span>} /></li>
            </ul>
          </Group>
          <Group title="Cuánto necesitas vender" note={`Al mes, si rentas estaciones de ${money0(rentPerStation)}.`}>
            <table>
              <thead><tr><th scope="col"><span className="sr">Meta</span></th><th scope="col">Ninguna</th><th scope="col">1</th><th scope="col">2</th></tr></thead>
              <tbody>
                {([['yellow', 'Mínimo', 'keep'], ['green', 'Sueldo', 'gain'], ['top', 'Ideal', 'strong']] as const).map(([l, label, k]) => (
                  <tr key={k}>
                    <td><span className="row" style={{ gap: 6 }}><span className={`light ${l}`} />{label}</span></td>
                    {scenarios.map((g, i) => <td key={i}><b>{money0(g[k])}</b><br /><span className="muted small">{Math.ceil(g[k] / s.target_ticket)} citas</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ marginTop: 12 }}>De cada $100 que cobras te quedan ${Math.round(preview.margin * 100)} después de material{s.include_reserve ? ' y fondo' : ''}.</p>
          </Group>
        </div>
      </div>

      {cost && (
        <Sheet title={cost.id === null ? 'Nuevo gasto fijo' : 'Editar gasto fijo'} onClose={() => setCost(null)}>
          <form className="stack" onSubmit={saveCost}>
            <Field label="Nombre"><input required minLength={2} maxLength={60} value={cost.name} onChange={(e) => setCost({ ...cost, name: e.target.value })} /></Field>
            <Field label="Monto al mes"><Num pre="$" value={cost.amount} onChange={(v) => setCost({ ...cost, amount: v })} /></Field>
            {cost.id !== null && <label className="check-row"><input type="checkbox" checked={cost.active} onChange={(e) => setCost({ ...cost, active: e.target.checked })} /><span>Contarlo en mis metas</span></label>}
            {err && <div className="msg err" role="alert">{err}</div>}
            <div className="stack tight">
              <button className="btn">Guardar</button>
              {cost.id !== null && <button type="button" className="btn danger" onClick={() => delCost(cost.id!)}>Quitar gasto</button>}
            </div>
          </form>
        </Sheet>
      )}
      <div className="cta"><div><button type="button" className="btn full" onClick={saveSettings}>Guardar metas</button></div></div>
      <AdminTabs />
    </main>
  );
}
