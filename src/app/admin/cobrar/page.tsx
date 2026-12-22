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
import { Chips, Field, Group, Item, Lead, PageHead, PageSkeleton, Seg, Skeleton, notify } from '@/components/ui';
import { AVATARS, money, type Summary } from '@/lib/types';

type Result = { cashback: number; welcome_bonus: number; leveled_up: boolean; summary: Summary };

function Cobrar() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [client, setClient] = useState<Summary | null>(null);
  const [serviceNames, setServiceNames] = useState<string[]>([]);
  const [maxPct, setMaxPct] = useState<number | null>(null);
  const [mode, setMode] = useState<'visit' | 'redeem'>('visit');
  const [amount, setAmount] = useState('');
  const [service, setService] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState('Efectivo');
  const [source, setSource] = useState('');
  const [redeem, setRedeem] = useState('');
  const [used, setUsed] = useState(0);
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(true);
  const [done, setDone] = useState<(Result & { amount: number; used: number }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const qr = params.get('qr');

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.from('settings').select('max_redeem_pct').single().then(({ data }) => data && setMaxPct(Number(data.max_redeem_pct)));
    sb.from('services').select('name').in('category', ['manos', 'pies']).eq('active', true).order('category').order('sort')
      .then(({ data }) => {
        const names = (data ?? []).map((x: { name: string }) => x.name);
        setServiceNames([...names, 'Otro']);
        // Viene de una cita: deja listo el servicio principal y manda el resto a adicionales
        const parts = (params.get('servicio') ?? '').split(' + ').filter(Boolean);
        const main = parts.find((p) => names.includes(p));
        if (main) { setService(main); setNote(parts.filter((p) => p !== main).join(', ').slice(0, 140)); }
      });
    setAmount(params.get('monto') ?? '');
  }, [profile, params]);

  const lookup = useCallback(async (t: string) => {
    setErr(null);
    const { data, error } = await supabase().rpc('find_client_by_qr', { p_qr: t });
    if (error) { setErr(error.message); return; }
    const c = data as Summary;
    setToken(t); setClient(c);
    const { data: n } = await supabase().from('client_notes').select('notes').eq('client_id', c.client_id).maybeSingle();
    setNotes(n?.notes ?? ''); setNotesSaved(true);
    if (navigator.vibrate) navigator.vibrate(60);
  }, []);
  useEffect(() => { if (qr && profile) lookup(qr); }, [qr, profile, lookup]);

  const reset = () => {
    setToken(null); setClient(null); setAmount(''); setNote(''); setService(''); setSource(''); setMethod('Efectivo');
    setRedeem(''); setUsed(0); setMode('visit'); setDone(null); setErr(null);
    router.replace('/admin/cobrar');
  };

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

  const registerVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!token || !(n > 0)) return;
    if (!service) return setErr('Elige el servicio.');
    setBusy(true); setErr(null);
    const { data, error } = await supabase().rpc('checkout', {
      p_qr: token, p_amount: n, p_method: method, p_service: service, p_source: source || null,
      p_extras: note || null, p_note: note || null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setDone({ ...(data as { visit: Result }).visit, amount: n, used });
    window.scrollTo(0, 0);
  };

  const doRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase().rpc('redeem_cashback', {
      p_client: client.client_id, p_amount: Number(redeem), p_ticket: Number(amount),
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setUsed(used + Number(redeem)); setClient(data as Summary); setRedeem(''); setMode('visit');
  };

  if (loading || !profile) return <PageSkeleton />;

  if (done) {
    const s = done.summary;
    return (
      <main className="wrap slim">
        <PageHead title="Cobro registrado" sub={s.full_name} />
        <Group flush>
          <ul className="rows">
            <li><Item title="Total del ticket" end={<span className="num">{money(done.amount)}</span>} /></li>
            {done.used > 0 && <li><Item title="Pagó con saldo" end={<span className="num">−{money(done.used)}</span>} /></li>}
            {done.used > 0 && <li><Item title="Recibiste" end={<b className="num">{money(done.amount - done.used)}</b>} /></li>}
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
        {qr && !err ? <Skeleton heights={[120, 300]} /> : (
          <div className="cols">
            <Group title="Escanea su código" note="Está en su app, en el botón Mi código." bare><Scanner onScan={lookup} /></Group>
            <div>
              <Group title="O búscala" bare><ClientSearch onPick={(c) => lookup(c.qr_token)} /></Group>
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
  const maxUse = Math.floor(Math.min(bal, Number(amount || 0) * (maxPct ?? 100) / 100) * 100) / 100;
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

          <Group title={mode === 'visit' ? 'Ticket' : 'Pagar con saldo'}>
            <div className="stack" style={{ gap: 20 }}>
              <Seg label="Qué vas a registrar" value={mode} onChange={(m) => { setMode(m); setErr(null); }}
                   options={[{ k: 'visit', label: 'Cobrar' }, { k: 'redeem', label: 'Usar saldo', disabled: bal <= 0 }]} />
              <form className="stack" style={{ gap: 20 }} onSubmit={mode === 'visit' ? registerVisit : doRedeem}>
                <Field label="Total del ticket" hint={mode === 'visit' && Number(amount) > 0
                  ? `Gana ${money(Math.round(Number(amount) * Number(client.level.cashback_pct)) / 100)} de cashback` : undefined}>
                  <span className="affix amount has-pre"><span className="pre">$</span>
                    <input type="number" inputMode="decimal" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></span>
                </Field>
                {mode === 'visit' ? (
                  <>
                    {used > 0 && <div className="msg ok">Ya se usaron {money(used)} de saldo. Recibe <b>{money(Math.max(0, Number(amount) - used))}</b> y registra el ticket completo.</div>}
                    <Field label="Servicio">
                      <select required value={service} onChange={(e) => setService(e.target.value)}>
                        <option value="">Elige…</option>
                        {serviceNames.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </Field>
                    <Field label="Adicionales (opcional)"><input maxLength={140} placeholder="Retiro, diseño, cristalería…" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                    <Chips label="Pagó con" options={['Efectivo', 'Transferencia', 'Tarjeta']} value={method} onChange={setMethod} />
                    {client.total_visits === 0 && <Chips label="¿Cómo nos conoció?" options={['Instagram', 'Maps', 'Recomendación', 'Obsession', 'Otro']} value={source} onChange={setSource} />}
                  </>
                ) : (
                  <Field label="Saldo a usar" hint={Number(amount) > 0
                    ? `Máximo ${money(maxUse)} en este ticket` : `Tiene ${money(bal)}${maxPct ? `. Puede cubrir hasta el ${maxPct}% del ticket` : ''}`}>
                    <span className="affix has-pre"><span className="pre">$</span>
                      <input type="number" inputMode="decimal" min="0.01" step="0.01" max={maxUse || bal} required value={redeem} onChange={(e) => setRedeem(e.target.value)} /></span>
                  </Field>
                )}
                {err && <div className="msg err" role="alert">{err}</div>}
                <button className="btn" disabled={busy}>{busy ? 'Guardando…' : mode === 'visit' ? 'Registrar cobro' : 'Usar saldo'}</button>
              </form>
            </div>
          </Group>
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
