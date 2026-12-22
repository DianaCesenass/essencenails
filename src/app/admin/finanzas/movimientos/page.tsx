'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch, useMonth } from '@/components/MonthSwitch';
import { AdminTabs } from '@/components/Tabs';
import { CashChange, cashChange } from '@/components/CashChange';
import { Icon } from '@/components/Icon';
import { Chips, Empty, FINANCE_TABS, Field, Group, Item, Lead, PageHead, PageSkeleton, SegLinks, Sheet, Skeleton, ask, notify } from '@/components/ui';
import { money, mxToday } from '@/lib/types';
import { money0, monthDays, monthName } from '@/lib/finance';

type Tab = 'cobros' | 'gastos' | 'rentas';
const METHODS = ['Efectivo', 'Transferencia', 'Tarjeta'];
const SOURCES = ['Instagram', 'Maps', 'Recomendación', 'Obsession', 'App', 'Otro'];
const KINDS = ['Insumo', 'Fijo', 'Equipo', 'Trámite', 'Otro'];
const dshort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Movimientos() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const router = useRouter();
  const today = mxToday();
  const [ym, setYm] = useMonth();
  const [adding, setAdding] = useState(!!params.get('nuevo'));
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'cobros');
  const { data, reload } = useFinance(ym, !!profile);
  const [err, setErr] = useState<string | null>(null);
  const [services, setServices] = useState<string[]>([]);
  const lastDay = monthDays(ym).at(-1)!;
  const defDate = ym === today.slice(0, 7) ? today : lastDay;

  // --- cobro ---
  const [sale, setSale] = useState({ date: today, name: params.get('name') ?? '', service: params.get('service') ?? '', extras: '',
    amount: params.get('amount') ?? '', method: 'Efectivo', source: 'Instagram' });
  const [paid, setPaid] = useState('');
  const [appt, setAppt] = useState(params.get('appt'));
  // --- gasto ---
  const [exp, setExp] = useState({ date: today, kind: 'Insumo', concept: '', amount: '', url: '' });
  // --- renta ---
  const [rent, setRent] = useState({ tenant: '', shift: 'Vespertino', amount: '2000' });

  useEffect(() => {
    if (!profile) return;
    supabase().from('services').select('name, category').in('category', ['manos', 'pies']).eq('active', true).order('category').order('sort')
      .then(({ data }) => setServices([...(data ?? []).map((s: { name: string }) => s.name), 'Otro']));
  }, [profile]);
  useEffect(() => { setSale((s) => ({ ...s, date: defDate })); setExp((e) => ({ ...e, date: defDate })); }, [defDate]);

  const ok = (m: string) => { notify(m); reload(); };
  const fail = (m: string) => notify(m, 'err');
  // Los errores del formulario se muestran dentro de la hoja abierta
  const saved = (m: string) => { setAdding(false); setErr(null); ok(m); };
  const close = () => { setAdding(false); setErr(null); setAppt(null); setPaid(''); };
  const switchTab = (t: Tab) => { setTab(t); router.replace(`/admin/finanzas/movimientos?tab=${t}`); };

  const saveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().rpc('checkout', {
      p_amount: Number(sale.amount), p_method: sale.method, p_service: sale.service, p_source: sale.source,
      p_extras: sale.extras || null, p_client_name: sale.name, p_date: sale.date, p_appointment: appt,
    });
    if (error) return setErr(error.message);
    const change = sale.method === 'Efectivo' ? cashChange(Number(sale.amount), paid) : null;
    setSale({ ...sale, name: '', amount: '', extras: '', service: '' }); setAppt(null); setPaid('');
    saved(change && change > 0 ? `Cobro registrado. Feria: ${money(change)}.` : 'Cobro registrado.');
  };
  const delSale = async (id: string) => {
    if (!await ask({ title: '¿Borrar este cobro?', text: 'Se quita de tus ventas del mes.', ok: 'Borrar cobro', danger: true })) return;
    const { error } = await supabase().from('sales').delete().eq('id', id);
    error ? fail(error.message) : ok('Cobro borrado.');
  };

  const saveExp = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().from('expenses').insert({
      spent_on: exp.date, kind: exp.kind, concept: exp.concept.trim(), amount: Number(exp.amount), receipt_url: exp.url.trim() || null,
    });
    if (error) return setErr(error.message.includes('receipt') ? 'El comprobante debe ser un enlace que empiece con https://' : error.message);
    setExp({ ...exp, concept: '', amount: '', url: '' });
    saved('Gasto registrado.');
  };
  const loadFixed = async () => {
    if (!data) return;
    const have = new Set(data.expenses.filter((x) => x.kind === 'Fijo').map((x) => x.concept));
    const rows = data.fixed.filter((f) => f.active && !have.has(f.name) && Number(f.amount) > 0)
      .map((f) => ({ spent_on: defDate, kind: 'Fijo', concept: f.name, amount: Number(f.amount) }));
    if (!rows.length) return fail('Los gastos fijos de este mes ya están registrados.');
    const { error } = await supabase().from('expenses').insert(rows);
    error ? fail(error.message) : ok(`${rows.length} gastos fijos registrados. Ajusta el monto real si cambió (por ejemplo la luz).`);
  };
  const delExp = async (id: number) => {
    if (!await ask({ title: '¿Borrar este gasto?', ok: 'Borrar gasto', danger: true })) return;
    const { error } = await supabase().from('expenses').delete().eq('id', id);
    error ? fail(error.message) : ok('Gasto borrado.');
  };

  const saveRent = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().from('station_rentals').insert({ month: ym, tenant: rent.tenant.trim(), shift: rent.shift, amount: Number(rent.amount) });
    if (error) return setErr(error.message);
    setRent({ ...rent, tenant: '' });
    saved('Renta registrada. Ya cuenta para bajar tus metas del mes.');
  };
  const togglePaid = async (id: number, paid: boolean) => {
    const { error } = await supabase().from('station_rentals').update({ paid: !paid, paid_at: !paid ? new Date().toISOString() : null }).eq('id', id);
    error ? fail(error.message) : reload();
  };
  const delRent = async (id: number) => {
    if (!await ask({ title: '¿Quitar esta renta del mes?', text: 'Tus metas volverán a subir.', ok: 'Quitar renta', danger: true })) return;
    const { error } = await supabase().from('station_rentals').delete().eq('id', id);
    error ? fail(error.message) : ok('Renta quitada.');
  };

  if (loading || !profile) return <PageSkeleton />;
  const total = (xs: { amount: number }[]) => xs.reduce((a, x) => a + Number(x.amount), 0);
  const del = (label: string, fn: () => void) => <button type="button" className="icon-btn bare" aria-label={label} onClick={fn}><Icon name="close" /></button>;
  const NEW = { cobros: 'Cobro', gastos: 'Gasto', rentas: 'Renta' }[tab];

  return (
    <main className="wrap slim">
      <PageHead title="Finanzas">
        <button type="button" className="btn sm" onClick={() => setAdding(true)}><Icon name="plus" />{NEW}</button>
        <Link className="icon-btn" href="/admin/finanzas/ajustes" aria-label="Metas y gastos fijos"><Icon name="gear" /></Link>
      </PageHead>
      <SegLinks label="Secciones de finanzas" links={FINANCE_TABS} />
      <MonthSwitch ym={ym} onChange={setYm} />
      <div className="chips" role="group" aria-label="Tipo de movimiento" style={{ marginBottom: 20 }}>
        {(['cobros', 'gastos', 'rentas'] as Tab[]).map((t) => (
          <button type="button" key={t} className="chip" aria-pressed={tab === t} onClick={() => switchTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {!data ? <Skeleton heights={[260]} /> : (
        <>
          {tab === 'cobros' && (
            <Group title="Cobros del mes" action={<b className="num">{money0(total(data.sales))}</b>} flush={!!data.sales.length}>
              {data.sales.length === 0 ? <Empty icon="wallet" title="Sin cobros este mes" /> : (
                <ul className="rows">
                  {data.sales.map((s) => (
                    <li key={s.id}><Item title={s.client_name} sub={<>{s.service}{s.extras ? `, ${s.extras}` : ''}<br />{dshort(s.sold_on)} · {s.payment_method} · {s.source}</>}
                      end={<><b className="num">{money0(Number(s.amount))}</b>{!s.visit_id && del('Borrar cobro', () => delSale(s.id))}</>} /></li>
                  ))}
                </ul>
              )}
            </Group>
          )}
          {tab === 'gastos' && (
            <>
              <Group title="Gastos del mes" action={<b className="num">{money0(total(data.expenses))}</b>} flush={!!data.expenses.length}>
                {data.expenses.length === 0 ? <Empty icon="doc" title="Sin gastos este mes" /> : (
                  <ul className="rows">
                    {data.expenses.map((x) => (
                      <li key={x.id}><Item title={x.concept}
                        sub={<>{dshort(x.spent_on)} · {x.kind}{x.receipt_url && <> · <a href={x.receipt_url} target="_blank" rel="noopener noreferrer">Comprobante</a></>}</>}
                        end={<><b className="num">{money0(Number(x.amount))}</b>{del('Borrar gasto', () => delExp(x.id))}</>} /></li>
                    ))}
                  </ul>
                )}
              </Group>
              <Group flush><Item lead={<Lead icon="calendar" />} title="Cargar gastos fijos del mes" sub="Agrega renta, luz y los demás de una vez." onClick={loadFixed} /></Group>
            </>
          )}
          {tab === 'rentas' && (
            <Group title="Rentas de estación" note="Cada renta baja tu meta diaria." flush={!!data.rentals.length}>
              {data.rentals.length === 0 ? <Empty icon="users" title="No rentas estaciones este mes" /> : (
                <ul className="rows">
                  {data.rentals.map((r) => (
                    <li key={r.id}><Item title={r.tenant} sub={`${r.shift} · ${money0(Number(r.amount))}`}
                      end={<><button type="button" className={`btn sm ${r.paid ? 'line' : 'soft'}`} aria-pressed={r.paid} onClick={() => togglePaid(r.id, r.paid)}>{r.paid ? 'Pagada' : 'Marcar pagada'}</button>{del('Quitar renta', () => delRent(r.id))}</>} /></li>
                  ))}
                </ul>
              )}
            </Group>
          )}
        </>
      )}

      {adding && tab === 'cobros' && (
        <Sheet title="Registrar cobro" onClose={close}>
          <p className="muted">Si la clienta usa la app, <Link href="/admin/cobrar">cobra con su código</Link> para sumar su visita y su cashback.</p>
          <form className="stack" onSubmit={saveSale}>
            <Field label="Total"><span className="affix amount has-pre"><span className="pre">$</span><input type="number" inputMode="decimal" min={1} step="0.01" required value={sale.amount} onChange={(e) => setSale({ ...sale, amount: e.target.value })} /></span></Field>
            <Field label="Clienta"><input required maxLength={80} value={sale.name} onChange={(e) => setSale({ ...sale, name: e.target.value })} /></Field>
            <Field label="Servicio">
              <select required value={sale.service} onChange={(e) => setSale({ ...sale, service: e.target.value })}>
                <option value="">Elige…</option>
                {services.map((s) => <option key={s}>{s}</option>)}
                {sale.service && !services.includes(sale.service) && <option>{sale.service}</option>}
              </select>
            </Field>
            <Field label="Adicionales (opcional)"><input maxLength={200} placeholder="Retiro, diseño, cristalería…" value={sale.extras} onChange={(e) => setSale({ ...sale, extras: e.target.value })} /></Field>
            <Chips label="Método de pago" options={METHODS} value={sale.method} onChange={(v) => setSale({ ...sale, method: v })} />
            {sale.method === 'Efectivo' && <CashChange due={Number(sale.amount)} paid={paid} onPaid={setPaid} />}
            <Chips label="¿Cómo nos conoció?" options={SOURCES} value={sale.source} onChange={(v) => setSale({ ...sale, source: v })} />
            <Field label="Fecha"><input type="date" max={today} value={sale.date} onChange={(e) => setSale({ ...sale, date: e.target.value })} /></Field>
            {err && <div className="msg err" role="alert">{err}</div>}
            <button className="btn">Registrar cobro</button>
          </form>
        </Sheet>
      )}
      {adding && tab === 'gastos' && (
        <Sheet title="Registrar gasto" onClose={close}>
          <form className="stack" onSubmit={saveExp}>
            <Field label="Monto"><span className="affix amount has-pre"><span className="pre">$</span><input type="number" inputMode="decimal" min={1} step="0.01" required value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></span></Field>
            <Chips label="Tipo" options={KINDS} value={exp.kind} onChange={(v) => setExp({ ...exp, kind: v })} />
            <Field label="Concepto"><input required minLength={2} maxLength={80} placeholder={exp.kind === 'Insumo' ? 'Geles, tips, limas…' : ''} value={exp.concept} onChange={(e) => setExp({ ...exp, concept: e.target.value })} /></Field>
            <Field label="Fecha"><input type="date" max={today} value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} /></Field>
            <Field label="Enlace al comprobante (opcional)"><input type="url" placeholder="https://…" value={exp.url} onChange={(e) => setExp({ ...exp, url: e.target.value })} /></Field>
            {err && <div className="msg err" role="alert">{err}</div>}
            <button className="btn">Registrar gasto</button>
          </form>
        </Sheet>
      )}
      {adding && tab === 'rentas' && (
        <Sheet title="Rentar una estación" onClose={close}>
          <form className="stack" onSubmit={saveRent}>
            <Field label="Quién la renta"><input required minLength={2} maxLength={80} value={rent.tenant} onChange={(e) => setRent({ ...rent, tenant: e.target.value })} /></Field>
            <Chips label="Turno" options={['Vespertino', 'Completo']} value={rent.shift} onChange={(v) => setRent({ ...rent, shift: v })} />
            <Field label="Monto mensual"><span className="affix has-pre"><span className="pre">$</span><input type="number" inputMode="decimal" min={1} required value={rent.amount} onChange={(e) => setRent({ ...rent, amount: e.target.value })} /></span></Field>
            {err && <div className="msg err" role="alert">{err}</div>}
            <button className="btn">Agregar a {monthName(ym).toLowerCase()}</button>
          </form>
        </Sheet>
      )}
      <AdminTabs />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Movimientos /></Suspense>;
}
