'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { Count } from '@/components/finanzas/partes';
import { Field, Group, Item, Num, PageHead, PageSkeleton, Sheet, ask, notify } from '@/components/ui';
import { money0, hourGoal, monthlyGoals, plural, workHours, type FinanceSettings, type FixedCost } from '@/lib/finance';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const STATION = 2000; // renta de estación para comparar

type Draft = { id: number | null; name: string; amount: number; active: boolean };
type Goal = 'sueldo' | 'ideal' | 'cobro' | 'horas' | 'material' | 'fondo' | 'dias';
const TITLE: Record<Goal, string> = {
  sueldo: 'Tu sueldo', ideal: 'Lo ideal', cobro: 'Cobro por cita', horas: 'Horas de trabajo', material: 'Material', fondo: 'Fondo de equipo', dias: 'Citas por día',
};

export default function AjustesFinanzas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [s, setS] = useState<FinanceSettings | null>(null);
  const [d, setD] = useState<FinanceSettings | null>(null); // lo que se está escribiendo en la hoja abierta
  const [edit, setEdit] = useState<Goal | null>(null);
  const [fixed, setFixed] = useState<FixedCost[]>([]);
  const [cost, setCost] = useState<Draft | null>(null);
  const [stations, setStations] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const sb = supabase();
    const [a, b] = await Promise.all([sb.from('finance_settings').select('*').single(), sb.from('fixed_costs').select('*').order('sort')]);
    setS(a.data as FinanceSettings); setFixed((b.data as FixedCost[]) ?? []);
  };
  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile]);

  if (loading || !s) return <PageSkeleton />;

  const base = monthlyGoals(s, fixed, []);
  const visits = (x: FinanceSettings, v: number) => Math.ceil(v / Number(x.target_ticket || 1) - 1e-9);
  const rent = (k: number) => monthlyGoals(s, fixed, Array.from({ length: k }, (_, i) => ({ id: i, month: '', tenant: '', shift: '', amount: STATION, paid: true }))).goals;
  const open = (g: Goal) => { setErr(null); setD({ ...s, weekday_capacity: [...s.weekday_capacity], work_hours: workHours(s) }); setEdit(g); };
  const set = (k: keyof FinanceSettings) => (v: number) => setD((x) => x && { ...x, [k]: v });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d || !edit) return;
    const keys: Record<Goal, (keyof FinanceSettings)[]> = {
      sueldo: ['profit_goal'], ideal: ['strong_profit_goal'], cobro: ['target_ticket'], horas: ['work_hours'], material: ['supplies_pct'], fondo: ['reserve_pct', 'include_reserve'], dias: ['weekday_capacity'],
    };
    const row = Object.fromEntries(keys[edit].map((k) => [k, d[k]]));
    const { error } = await supabase().from('finance_settings').update(row).eq('id', true);
    if (error) return setErr(error.message.includes('check') ? 'Revisa el número: lo ideal debe ser mayor o igual a tu sueldo.' : error.message);
    setS({ ...s, ...row }); setEdit(null); notify('Guardado.');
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
  const row = (g: Goal, value: string, sub?: string) => <li key={g}><Item title={TITLE[g]} sub={sub} end={<span className="num">{value}</span>} onClick={() => open(g)} /></li>;
  const open7 = WEEK.filter((i) => Number(s.weekday_capacity[i]) > 0);
  const live = d && monthlyGoals(d, fixed, []);

  return (
    <main className="wrap slim">
      <PageHead title="Mis metas" back={{ href: '/admin/finanzas', label: 'Finanzas' }} />
      <section className="lift need">
        <div><p className="big">{visits(s, base.goals.keep)}</p><p className="muted">citas al mes cubren el local</p></div>
        <div><p className="big">{visits(s, base.goals.gain)}</p><p className="muted">citas cubren también tu sueldo</p></div>
      </section>

      <Group title="Lo que quieres ganar" flush>
        <ul className="rows">
          {row('sueldo', money0(Number(s.profit_goal)), 'Al mes')}
          {row('ideal', money0(Number(s.strong_profit_goal)), 'Libre para ti al mes')}
          {row('cobro', money0(Number(s.target_ticket)), 'En promedio')}
          {row('horas', String(workHours(s)), `Cada hora tiene que dejarte ${money0(hourGoal(s))}`)}
          {row('dias', `${open7.reduce((a, i) => a + Number(s.weekday_capacity[i]), 0)} a la semana`, `Abres ${plural(open7.length, 'día')}`)}
        </ul>
      </Group>
      <Group title="Lo que apartas de cada cobro" flush>
        <ul className="rows">
          {row('material', `${Number(s.supplies_pct)}%`, 'Estimado')}
          {row('fondo', `${Number(s.reserve_pct)}%`, s.include_reserve ? 'Cuenta en tus metas' : 'No cuenta en tus metas')}
        </ul>
      </Group>
      <Group title="Gastos fijos del mes" flush action={<button type="button" className="link" onClick={() => openCost({ id: null, name: '', amount: 0, active: true })}>Agregar</button>}>
        <ul className="rows">
          {fixed.map((c) => <li key={c.id}><Item className={c.active ? '' : 'off'} title={c.name} sub={c.active ? undefined : 'Pausado'} end={<span className="num">{money0(Number(c.amount))}</span>} onClick={() => openCost(c)} /></li>)}
          <li><Item className="sum" title="Total" end={<span className="num">{money0(base.fixedBudget)}</span>} /></li>
        </ul>
      </Group>
      <Group flush><Item title="¿Y si rento una estación?" sub="Mira cuántas citas menos necesitarías" onClick={() => setStations(true)} /></Group>

      {edit && d && live && (
        <Sheet title={TITLE[edit]} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            {edit === 'sueldo' && <Field label="Al mes" hint="Salario mínimo 2027: $10,589 al mes."><Num pre="$" value={Number(d.profit_goal)} onChange={set('profit_goal')} /></Field>}
            {edit === 'ideal' && <Field label="Libre para ti al mes"><Num pre="$" value={Number(d.strong_profit_goal)} onChange={set('strong_profit_goal')} /></Field>}
            {edit === 'cobro' && <Field label="Lo que cobras en promedio"><Num pre="$" min={1} value={Number(d.target_ticket)} onChange={set('target_ticket')} /></Field>}
            {edit === 'horas' && <Field label="Al mes"><Num suf="horas" min={1} max={400} value={workHours(d)} onChange={set('work_hours')} /></Field>}
            {edit === 'material' && <Field label="De cada cobro" hint="Anota lo que compras en Gastos y en Lo que te quedó verás tu número real."><Num suf="%" max={80} value={Number(d.supplies_pct)} onChange={set('supplies_pct')} /></Field>}
            {edit === 'fondo' && (
              <>
                <Field label="De cada cobro"><Num suf="%" max={30} value={Number(d.reserve_pct)} onChange={set('reserve_pct')} /></Field>
                <label className="check-row"><input type="checkbox" checked={d.include_reserve} onChange={(e) => setD({ ...d, include_reserve: e.target.checked })} /><span>Contarlo en mis metas</span></label>
              </>
            )}
            {edit === 'dias' && (
              <>
                <p className="muted">Un día con más citas tiene una meta más alta. Pon 0 si no abres.</p>
                <div className="caps">{WEEK.map((i) => (
                  <Field key={i} label={DAYS[i]}><Num max={20} inputMode="numeric" value={Number(d.weekday_capacity[i])} onChange={(v) => { const c = [...d.weekday_capacity]; c[i] = v; setD({ ...d, weekday_capacity: c }); }} /></Field>
                ))}</div>
              </>
            )}
            <div className="msg" aria-live="polite">
              {edit === 'horas' ? <>Cada hora tiene que dejarte <b><Count value={hourGoal(d)} format={money0} /></b>.</>
                : edit === 'dias' ? <>Son <b>{d.weekday_capacity.reduce((a, v) => a + Number(v), 0)} citas</b> a la semana como máximo.</>
                : edit === 'ideal' ? <>Para lo ideal son <b><Count value={visits(d, live.goals.strong)} /> citas</b> al mes.</>
                : <><b><Count value={visits(d, live.goals.keep)} /> citas</b> cubren el local y <b><Count value={visits(d, live.goals.gain)} /></b> también tu sueldo.</>}
            </div>
            {err && <div className="msg err" role="alert">{err}</div>}
            <button className="btn">Guardar</button>
          </form>
        </Sheet>
      )}

      {stations && (
        <Sheet title="Si rentas estaciones" onClose={() => setStations(false)}>
          <p className="muted">Cada una de {money0(STATION)} al mes.</p>
          <table>
            <thead><tr><th scope="col">Citas para</th><th scope="col">Ninguna</th><th scope="col">1</th><th scope="col">2</th></tr></thead>
            <tbody>
              {([['El local', 'keep'], ['Tu sueldo', 'gain'], ['Lo ideal', 'strong']] as const).map(([label, k]) => (
                <tr key={k}><th scope="row">{label}</th>{[0, 1, 2].map((i) => { const g = rent(i); return <td key={i}><b>{visits(s, g[k])}</b><br /><span className="muted small">{money0(g[k])}</span></td>; })}</tr>
              ))}
            </tbody>
          </table>
        </Sheet>
      )}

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
      <AdminTabs />
    </main>
  );
}
