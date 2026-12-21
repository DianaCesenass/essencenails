'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { MonthSwitch } from '@/components/MonthSwitch';
import { Tabs } from '@/components/Tabs';
import { mxToday } from '@/lib/types';
import { money0, monthDays } from '@/lib/finance';

type Tab = 'cobros' | 'gastos' | 'rentas';
const METHODS = ['Efectivo', 'Transferencia', 'Tarjeta'];
const SOURCES = ['Instagram', 'Maps', 'Recomendación', 'Obsession', 'App', 'Otro'];
const KINDS = ['Insumo', 'Fijo', 'Equipo', 'Trámite', 'Otro'];
const dshort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="chips" style={{ flexWrap: 'wrap' }}>
      {options.map((o) => <button type="button" key={o} className="chip" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}
    </div>
  );
}

function Movimientos() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const router = useRouter();
  const today = mxToday();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'cobros');
  const { data, reload } = useFinance(ym, !!profile);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [services, setServices] = useState<string[]>([]);
  const lastDay = monthDays(ym).at(-1)!;
  const defDate = ym === today.slice(0, 7) ? today : lastDay;

  // --- cobro ---
  const [sale, setSale] = useState({ date: today, name: params.get('name') ?? '', service: params.get('service') ?? '', extras: '',
    amount: params.get('amount') ?? '', method: 'Efectivo', source: 'Instagram' });
  const appt = params.get('appt');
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

  const ok = (m: string) => { setMsg({ t: 'ok', m }); reload(); };
  const fail = (m: string) => setMsg({ t: 'err', m });
  const switchTab = (t: Tab) => { setTab(t); setMsg(null); router.replace(`/admin/finanzas/movimientos?tab=${t}`); };

  const saveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().rpc('checkout', {
      p_amount: Number(sale.amount), p_method: sale.method, p_service: sale.service, p_source: sale.source,
      p_extras: sale.extras || null, p_client_name: sale.name, p_date: sale.date, p_appointment: appt,
    });
    if (error) return fail(error.message);
    setSale({ ...sale, name: '', amount: '', extras: '' });
    ok('Cobro registrado.');
  };
  const delSale = async (id: string) => {
    if (!confirm('¿Borrar este cobro?')) return;
    const { error } = await supabase().from('sales').delete().eq('id', id);
    error ? fail(error.message) : ok('Cobro borrado.');
  };

  const saveExp = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().from('expenses').insert({
      spent_on: exp.date, kind: exp.kind, concept: exp.concept.trim(), amount: Number(exp.amount), receipt_url: exp.url.trim() || null,
    });
    if (error) return fail(error.message.includes('receipt') ? 'El comprobante debe ser un enlace que empiece con https://' : error.message);
    setExp({ ...exp, concept: '', amount: '', url: '' });
    ok('Gasto registrado.');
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
    if (!confirm('¿Borrar este gasto?')) return;
    const { error } = await supabase().from('expenses').delete().eq('id', id);
    error ? fail(error.message) : ok('Gasto borrado.');
  };

  const saveRent = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase().from('station_rentals').insert({ month: ym, tenant: rent.tenant.trim(), shift: rent.shift, amount: Number(rent.amount) });
    if (error) return fail(error.message);
    setRent({ ...rent, tenant: '' });
    ok('Renta registrada. Ya cuenta para bajar tus metas del mes.');
  };
  const togglePaid = async (id: number, paid: boolean) => {
    const { error } = await supabase().from('station_rentals').update({ paid: !paid, paid_at: !paid ? new Date().toISOString() : null }).eq('id', id);
    error ? fail(error.message) : reload();
  };
  const delRent = async (id: number) => {
    if (!confirm('¿Quitar esta renta del mes?')) return;
    const { error } = await supabase().from('station_rentals').delete().eq('id', id);
    error ? fail(error.message) : ok('Renta quitada.');
  };

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;
  const total = (xs: { amount: number }[]) => xs.reduce((a, x) => a + Number(x.amount), 0);

  return (
    <main className="wrap">
      <Link href="/admin/finanzas" className="muted">← Finanzas</Link>
      <h1 style={{ margin: '12px 0' }}>Movimientos</h1>
      <MonthSwitch ym={ym} onChange={setYm} />
      <div className="seg" role="tablist">
        {(['cobros', 'gastos', 'rentas'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-pressed={tab === t} onClick={() => switchTab(t)}>
            {t === 'cobros' ? 'Cobros' : t === 'gastos' ? 'Gastos' : 'Rentas'}
          </button>
        ))}
      </div>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}

      {tab === 'cobros' && (
        <>
          <form className="card stack" onSubmit={saveSale}>
            <h3>Registrar cobro</h3>
            <p className="muted" style={{ margin: 0 }}>Para clientas con app, cobra desde Escanear: así también suman su visita y su cashback.</p>
            <div className="row">
              <div style={{ flex: 1 }}><label htmlFor="sd">Fecha</label><input id="sd" type="date" max={today} value={sale.date} onChange={(e) => setSale({ ...sale, date: e.target.value })} /></div>
              <div style={{ flex: 1 }}><label htmlFor="sa">Total</label><input id="sa" type="number" inputMode="decimal" min={1} step="0.01" required value={sale.amount} onChange={(e) => setSale({ ...sale, amount: e.target.value })} /></div>
            </div>
            <div><label htmlFor="sn">Clienta</label><input id="sn" required maxLength={80} value={sale.name} onChange={(e) => setSale({ ...sale, name: e.target.value })} /></div>
            <div>
              <label htmlFor="ss">Servicio</label>
              <select id="ss" required value={sale.service} onChange={(e) => setSale({ ...sale, service: e.target.value })}>
                <option value="">Elige…</option>
                {services.map((s) => <option key={s}>{s}</option>)}
                {sale.service && !services.includes(sale.service) && <option>{sale.service}</option>}
              </select>
            </div>
            <div><label htmlFor="se">Adicionales (opcional)</label><input id="se" maxLength={200} placeholder="Retiro, diseño, cristalería…" value={sale.extras} onChange={(e) => setSale({ ...sale, extras: e.target.value })} /></div>
            <div><label>Pagó con</label><Chips options={METHODS} value={sale.method} onChange={(v) => setSale({ ...sale, method: v })} /></div>
            <div><label>¿Cómo nos conoció?</label><Chips options={SOURCES} value={sale.source} onChange={(v) => setSale({ ...sale, source: v })} /></div>
            <button className="btn rose">Registrar cobro</button>
          </form>
          <section className="card">
            <div className="row between"><h3>Cobros del mes</h3><strong>{data ? money0(total(data.sales)) : ''}</strong></div>
            <ul className="list" style={{ marginTop: 6 }}>
              {data?.sales.map((s) => (
                <li key={s.id}>
                  <span>{s.client_name} · {s.service}<br /><span className="muted">{dshort(s.sold_on)} · {s.payment_method} · {s.source}{s.extras ? ` · ${s.extras}` : ''}</span></span>
                  <span className="row" style={{ gap: 8 }}>
                    <b style={{ fontVariantNumeric: 'tabular-nums' }}>{money0(Number(s.amount))}</b>
                    {!s.visit_id && <button className="btn ghost small" aria-label="Borrar cobro" onClick={() => delSale(s.id)}>✕</button>}
                  </span>
                </li>
              ))}
              {data?.sales.length === 0 && <li className="muted">Sin cobros este mes.</li>}
            </ul>
          </section>
        </>
      )}

      {tab === 'gastos' && (
        <>
          <form className="card stack" onSubmit={saveExp}>
            <h3>Registrar gasto</h3>
            <div><label>Tipo</label><Chips options={KINDS} value={exp.kind} onChange={(v) => setExp({ ...exp, kind: v })} /></div>
            <div><label htmlFor="ec">Concepto</label><input id="ec" required minLength={2} maxLength={80} placeholder={exp.kind === 'Insumo' ? 'Geles, tips, limas, sanitizante…' : ''} value={exp.concept} onChange={(e) => setExp({ ...exp, concept: e.target.value })} /></div>
            <div className="row">
              <div style={{ flex: 1 }}><label htmlFor="ed">Fecha</label><input id="ed" type="date" max={today} value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} /></div>
              <div style={{ flex: 1 }}><label htmlFor="ea">Monto</label><input id="ea" type="number" inputMode="decimal" min={1} step="0.01" required value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></div>
            </div>
            <div><label htmlFor="eu">Enlace al comprobante (opcional)</label><input id="eu" type="url" placeholder="https://…" value={exp.url} onChange={(e) => setExp({ ...exp, url: e.target.value })} /></div>
            <button className="btn rose">Registrar gasto</button>
            <button type="button" className="btn ghost" onClick={loadFixed}>Cargar gastos fijos del mes</button>
          </form>
          <section className="card">
            <div className="row between"><h3>Gastos del mes</h3><strong>{data ? money0(total(data.expenses)) : ''}</strong></div>
            <ul className="list" style={{ marginTop: 6 }}>
              {data?.expenses.map((x) => (
                <li key={x.id}>
                  <span>{x.concept}<br /><span className="muted">{dshort(x.spent_on)} · {x.kind}{x.receipt_url && <> · <a href={x.receipt_url} target="_blank" rel="noopener noreferrer">comprobante</a></>}</span></span>
                  <span className="row" style={{ gap: 8 }}>
                    <b style={{ fontVariantNumeric: 'tabular-nums' }}>{money0(Number(x.amount))}</b>
                    <button className="btn ghost small" aria-label="Borrar gasto" onClick={() => delExp(x.id)}>✕</button>
                  </span>
                </li>
              ))}
              {data?.expenses.length === 0 && <li className="muted">Sin gastos este mes.</li>}
            </ul>
          </section>
        </>
      )}

      {tab === 'rentas' && (
        <>
          <form className="card stack" onSubmit={saveRent}>
            <h3>Rentar una estación</h3>
            <p className="muted" style={{ margin: 0 }}>Cada renta del mes se descuenta de tus gastos fijos y baja tu meta diaria.</p>
            <div><label htmlFor="rt">Quién la renta</label><input id="rt" required minLength={2} maxLength={80} value={rent.tenant} onChange={(e) => setRent({ ...rent, tenant: e.target.value })} /></div>
            <div><label>Turno</label><Chips options={['Vespertino', 'Completo']} value={rent.shift} onChange={(v) => setRent({ ...rent, shift: v })} /></div>
            <div><label htmlFor="ra">Monto mensual</label><input id="ra" type="number" min={1} required value={rent.amount} onChange={(e) => setRent({ ...rent, amount: e.target.value })} /></div>
            <button className="btn rose">Agregar a este mes</button>
          </form>
          <section className="card">
            <h3>Rentas del mes</h3>
            <ul className="list" style={{ marginTop: 6 }}>
              {data?.rentals.map((r) => (
                <li key={r.id}>
                  <span>{r.tenant}<br /><span className="muted">{r.shift} · {money0(Number(r.amount))}</span></span>
                  <span className="row" style={{ gap: 8 }}>
                    <button className={`btn small ${r.paid ? 'ghost' : ''}`} onClick={() => togglePaid(r.id, r.paid)}>{r.paid ? 'Pagada' : 'Marcar pagada'}</button>
                    <button className="btn ghost small" aria-label="Quitar renta" onClick={() => delRent(r.id)}>✕</button>
                  </span>
                </li>
              ))}
              {data?.rentals.length === 0 && <li className="muted">No rentas estaciones este mes.</li>}
            </ul>
          </section>
        </>
      )}
      <Tabs admin />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<main className="wrap"><p className="muted">Cargando…</p></main>}><Movimientos /></Suspense>;
}
