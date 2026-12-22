'use client';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { Scanner } from '@/components/Scanner';
import { ClientSearch } from '@/components/ClientSearch';
import { Icon } from '@/components/Icon';
import { Chips, Field, Group, Item, Lead, PageHead, PageSkeleton, Skeleton, notify } from '@/components/ui';
import { CashChange, cashChange } from '@/components/CashChange';
import { APPT_SELECT, dayStart, mxDate, type ApptRow } from '@/lib/appointments';
import { AVATARS, addDays, fmtDay, fmtTime, money, mxToday, type Summary } from '@/lib/types';

type Result = { cashback: number; welcome_bonus: number; leveled_up: boolean; summary: Summary };
type Done = Result & { amount: number; used: number; due: number; method: string; change: number | null };
type Rules = { max_redeem_pct: number; deposit_amount: number };
const METHODS = ['Efectivo', 'Transferencia', 'Tarjeta'];
const cents = (n: number) => Math.round(n * 100) / 100;

function Cobrar() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const router = useRouter();
  const [client, setClient] = useState<Summary | null>(null);
  const [appt, setAppt] = useState<ApptRow | null>(null);
  const [serviceNames, setServiceNames] = useState<string[] | null>(null);
  const [rules, setRules] = useState<Rules | null>(null);
  const [amount, setAmount] = useState('');
  const [service, setService] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState('Efectivo');
  const [paid, setPaid] = useState('');
  const [source, setSource] = useState('');
  const [redeem, setRedeem] = useState('');
  const [deposit, setDeposit] = useState(false);
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(true);
  const [done, setDone] = useState<Done | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clientId = params.get('clienta');
  const apptId = params.get('cita');

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.from('settings').select('max_redeem_pct, deposit_amount').single().then(({ data }) => data && setRules(data as Rules));
    sb.from('services').select('name').in('category', ['manos', 'pies']).eq('active', true).order('category').order('sort')
      .then(({ data }) => setServiceNames([...(data ?? []).map((x: { name: string }) => x.name), 'Otro']));
  }, [profile]);

  /** Carga a la clienta con su cita: la indicada en el enlace o la de hoy más cercana a esta hora */
  const open = useCallback(async (c: Summary, cita?: string | null) => {
    const sb = supabase();
    const today = mxToday();
    let q = sb.from('appointments').select(APPT_SELECT).eq('client_id', c.client_id).in('status', ['requested', 'pending_deposit', 'confirmed']);
    q = cita ? q.eq('id', cita) : q.gte('starts_at', dayStart(today)).lt('starts_at', dayStart(addDays(today, 1)));
    const [{ data: a }, { data: n }] = await Promise.all([q, sb.from('client_notes').select('notes').eq('client_id', c.client_id).maybeSingle()]);
    const gap = (r: ApptRow) => Math.abs(new Date(r.starts_at).getTime() - Date.now());
    const mine = ((a as ApptRow[]) ?? []).sort((x, y) => gap(x) - gap(y))[0] ?? null;
    setAppt(mine);
    if (mine) setAmount(String(Number(mine.est_price)));
    setNotes(n?.notes ?? ''); setNotesSaved(true);
    setClient(c);
  }, []);

  /** El código sirve una sola vez: la base lo cambia en cuanto se lee */
  const scan = useCallback(async (token: string) => {
    setErr(null);
    const { data, error } = await supabase().rpc('scan_client_qr', { p_qr: token });
    if (error) { setErr(error.message); return false; }
    if (navigator.vibrate) navigator.vibrate(60);
    const c = data as Summary;
    await open(c);
    router.replace(`/admin/cobrar?clienta=${c.client_id}`);
    return true;
  }, [open, router]);

  useEffect(() => {
    if (!profile || !clientId || client?.client_id === clientId || done) return;
    setErr(null);
    supabase().rpc('client_summary', { p_client: clientId }).then(({ data, error }) => {
      if (error) setErr(error.message); else open(data as Summary, apptId);
    });
  }, [profile, clientId, apptId, client, done, open]);

  // Lo que eligió al agendar: el servicio principal y el resto a adicionales
  useEffect(() => {
    if (!appt || !serviceNames) return;
    const parts = appt.services_label.split(' + ');
    const main = parts.find((x) => serviceNames.includes(x));
    if (main) setService(main);
    setNote(parts.filter((x) => x !== main).join(', ').slice(0, 140));
  }, [appt, serviceNames]);

  const reset = () => {
    setClient(null); setAppt(null); setAmount(''); setNote(''); setService(''); setSource(''); setMethod('Efectivo');
    setPaid(''); setRedeem(''); setDeposit(false); setDone(null); setErr(null);
    router.replace('/admin/cobrar');
  };

  const total = Number(amount) || 0;
  const used = Number(redeem) || 0;
  const due = Math.max(0, cents(total - used - (deposit ? Number(rules?.deposit_amount ?? 0) : 0)));

  const applyNailArt = async () => {
    const { data, error } = await supabase().rpc('use_nail_art', { p_client: client!.client_id });
    if (error) return notify(error.message, 'err');
    setClient(data as Summary); notify('Nail art del mes aplicado.');
  };
  const giveGift = async () => {
    const { error } = await supabase().from('birthday_gifts')
      .insert({ client_id: client!.client_id, year: new Date().getFullYear(), note: client!.level.birthday_gift });
    if (error) return notify(error.message, 'err');
    setClient({ ...client!, gift_pending: false }); notify('Regalo de cumpleaños entregado.');
  };
  const saveNotes = async () => {
    const { error } = await supabase().from('client_notes')
      .upsert({ client_id: client!.client_id, notes: notes.slice(0, 500), updated_at: new Date().toISOString() });
    if (error) notify(error.message, 'err'); else { setNotesSaved(true); notify('Notas guardadas.'); }
  };

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !(total > 0)) return;
    if (!service) return setErr('Elige el servicio.');
    setBusy(true); setErr(null);
    const { data, error } = await supabase().rpc('checkout_client', {
      p_client: client.client_id, p_amount: total, p_method: method, p_service: service, p_redeem: used,
      p_source: source || null, p_extras: note || null, p_appointment: appt?.id ?? null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setDone({ ...(data as { visit: Result }).visit, amount: total, used, due, method, change: method === 'Efectivo' ? cashChange(due, paid) : null });
    window.scrollTo(0, 0);
  };

  if (loading || !profile) return <PageSkeleton />;

  if (done) {
    const s = done.summary;
    return (
      <main className="wrap slim">
        <PageHead title="Cobro registrado" sub={s.full_name} />
        {!!done.change && done.change > 0 && <div className="msg change ok" style={{ marginBottom: 20 }}><span>Dale de feria</span><b>{money(done.change)}</b></div>}
        <Group flush>
          <ul className="rows">
            <li><Item title="Total de la cuenta" end={<span className="num">{money(done.amount)}</span>} /></li>
            {done.used > 0 && <li><Item title="Pagó con saldo" end={<span className="num">−{money(done.used)}</span>} /></li>}
            <li><Item title={`Recibes en ${done.method.toLowerCase()}`} end={<b className="num">{money(done.due)}</b>} /></li>
            <li><Item title="Cashback que ganó" end={<span className="num pos">+{money(done.cashback)}</span>} /></li>
            {done.welcome_bonus > 0 && <li><Item title="Bono de bienvenida" end={<span className="num pos">+{money(done.welcome_bonus)}</span>} /></li>}
            <li><Item className="sum" title="Su saldo ahora" end={<span className="num">{money(s.balance)}</span>} /></li>
          </ul>
        </Group>
        {done.leveled_up && <div className="msg" style={{ marginBottom: 28 }}><b>Subió a nivel {s.level.name}.</b> Desde ahora gana {Number(s.level.cashback_pct)}% en cada visita.</div>}
        <div className="stack tight">
          <button type="button" className="btn" onClick={reset}>Cobrar a otra clienta</button>
          <Link className="btn line" href="/admin">Volver a Hoy</Link>
        </div>
        <AdminTabs />
      </main>
    );
  }

  if (!client) {
    return (
      <main className="wrap">
        <PageHead title="Cobrar" />
        {err && <div className="msg err" role="alert" style={{ marginBottom: 20 }}>{err}</div>}
        {clientId && !err ? <Skeleton heights={[120, 300]} /> : (
          <div className="cols">
            <Group title="Escanea su código" note="Está en su app, en el botón Mi código." bare><Scanner onScan={scan} /></Group>
            <div>
              <Group title="O búscala" bare><ClientSearch onPick={(c) => { setErr(null); router.replace(`/admin/cobrar?clienta=${c.id}`); }} /></Group>
              <Group title="¿No usa la app?" flush>
                <Item lead={<Lead icon="wallet" />} title="Cobrar sin cuenta" sub="Registra la venta, sin cashback." href="/admin/finanzas/movimientos?tab=cobros&nuevo=1" />
              </Group>
            </div>
          </div>
        )}
        <AdminTabs />
      </main>
    );
  }

  const bal = Number(client.balance);
  const maxUse = Math.floor(Math.min(bal, total * Number(rules?.max_redeem_pct ?? 0) / 100) * 100) / 100;
  const cashback = cents(total * Number(client.level.cashback_pct) / 100);
  const perks = client.gift_pending || client.nail_art_status === 'available' || client.nail_art_status === 'included';

  return (
    <main className="wrap">
      <PageHead title="Cobrar" onBack={reset} />
      <div className="cols">
        <div>
          <section className={`hero lv${client.level.id}`} style={{ marginBottom: 28, padding: 18 }}>
            <div className="row">
              <span className="avatar">{AVATARS[client.avatar] ?? '💅'}</span>
              <div className="grow">
                <h2>{client.full_name}</h2>
                <p className="muted">{client.level.name} · {client.total_visits === 1 ? '1 visita' : `${client.total_visits} visitas`}{client.is_birthday_today ? ' · Cumple hoy' : client.is_birthday_month ? ' · Cumple este mes' : ''}</p>
              </div>
              <div style={{ textAlign: 'right' }}><div className="muted">Saldo</div><div className="big" style={{ fontSize: 26 }}>{money(bal)}</div></div>
            </div>
          </section>

          {perks && (
            <Group title="Sus beneficios" flush>
              <ul className="rows">
                {client.gift_pending && <li><Item lead={<Lead icon="gift" />} title={client.level.birthday_gift ?? 'Regalo'} sub="Regalo de cumpleaños"
                  end={<button type="button" className="btn soft sm" onClick={giveGift}>Entregar</button>} /></li>}
                {client.nail_art_status === 'available' && <li><Item lead={<Lead icon="polish" />} title="Nail art sencillo gratis" sub="Una vez este mes"
                  end={<button type="button" className="btn soft sm" onClick={applyNailArt}>Usar</button>} /></li>}
                {client.nail_art_status === 'included' && <li><Item lead={<Lead icon="polish" />} title="Nail art sencillo gratis" sub="Incluido en cada visita" /></li>}
              </ul>
            </Group>
          )}

          <form onSubmit={register}>
            <Group title="Cuenta" note={appt ? `Cita de ${mxDate(appt.starts_at) === mxToday() ? 'hoy' : fmtDay(appt.starts_at).toLowerCase()}, ${fmtTime(appt.starts_at)}` : 'No tiene cita hoy. Escribe el total.'}>
              <div className="stack" style={{ gap: 20 }}>
                <Field label="Total de la cuenta" hint={appt ? `Eligió ${money(appt.est_price)} al agendar. Cámbialo si se hizo algo más o algo menos.` : undefined}>
                  <span className="affix amount has-pre"><span className="pre">$</span>
                    <input type="number" inputMode="decimal" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></span>
                </Field>
                <Field label="Servicio">
                  <select required value={service} onChange={(e) => setService(e.target.value)}>
                    <option value="">Elige…</option>
                    {(serviceNames ?? []).map((x) => <option key={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Adicionales (opcional)"><input maxLength={140} placeholder="Retiro, diseño, cristalería…" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              </div>
            </Group>

            <Group title="Pago">
              <div className="stack" style={{ gap: 20 }}>
                {bal > 0 && (
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <div className="grow">
                      <Field label="Usar su saldo (opcional)" hint={total > 0 ? `Tiene ${money(bal)}. Puede usar hasta ${money(maxUse)} en esta cuenta.` : `Tiene ${money(bal)}. Escribe primero el total.`}>
                        <span className="affix has-pre"><span className="pre">$</span>
                          <input type="number" inputMode="decimal" min="0" step="0.01" max={maxUse} disabled={!(maxUse > 0)} value={redeem} onChange={(e) => setRedeem(e.target.value)} /></span>
                      </Field>
                    </div>
                    <button type="button" className="btn soft sm" style={{ marginTop: 30 }} disabled={!(maxUse > 0)} onClick={() => setRedeem(used === maxUse ? '' : String(maxUse))}>{used > 0 && used === maxUse ? 'Quitar' : 'Máximo'}</button>
                  </div>
                )}
                {appt && client.needs_deposit && Number(rules?.deposit_amount) > 0 && (
                  <label className="check-row"><input type="checkbox" checked={deposit} onChange={(e) => setDeposit(e.target.checked)} /><span>Ya dejó su anticipo de {money(rules!.deposit_amount)}</span></label>
                )}
                <Chips label="Método de pago" options={METHODS} value={method} onChange={setMethod} />
                {method === 'Efectivo' && <CashChange due={due} paid={paid} onPaid={setPaid} />}
                {client.total_visits === 0 && <Chips label="¿Cómo nos conoció?" options={['Instagram', 'Maps', 'Recomendación', 'Obsession', 'Otro']} value={source} onChange={setSource} />}
              </div>
            </Group>

            {total > 0 && (
              <Group title="Antes de registrar" flush>
                <ul className="rows">
                  <li><Item title="Total" end={<span className="num">{money(total)}</span>} /></li>
                  {used > 0 && <li><Item title="Paga con saldo" end={<span className="num neg">−{money(used)}</span>} /></li>}
                  {deposit && <li><Item title="Anticipo" end={<span className="num neg">−{money(rules!.deposit_amount)}</span>} /></li>}
                  <li><Item className="sum" title="Te paga" end={<span className="num">{money(due)}</span>} /></li>
                  <li><Item title={`Gana ${Number(client.level.cashback_pct)}% de cashback`} sub="Sobre el total" end={<span className="num pos">+{money(cashback)}</span>} /></li>
                </ul>
              </Group>
            )}
            {err && <div className="msg err" role="alert" style={{ marginBottom: 16 }}>{err}</div>}
            <button className="btn full" style={{ marginBottom: 28 }} disabled={busy}>{busy ? 'Guardando…' : 'Registrar cobro'}</button>
          </form>
        </div>

        <Group title="Notas del equipo" note="Ella no las ve.">
          <div className="stack" style={{ gap: 12 }}>
            <textarea aria-label="Notas de la clienta" maxLength={500} placeholder="Forma, largo, tonos favoritos…"
                      value={notes} onChange={(e) => { setNotes(e.target.value); setNotesSaved(false); }} />
            {!notesSaved && <button type="button" className="btn line sm" onClick={saveNotes}><Icon name="check" />Guardar notas</button>}
          </div>
        </Group>
      </div>
      <AdminTabs />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Cobrar /></Suspense>;
}
