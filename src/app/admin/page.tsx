'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { Scanner } from '@/components/Scanner';
import { AVATARS, money, type Summary } from '@/lib/types';

type Result = { cashback: number; welcome_bonus: number; leveled_up: boolean; summary: Summary };

function AdminScan() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const params = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [client, setClient] = useState<Summary | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [service, setService] = useState('');
  const [method, setMethod] = useState('Efectivo');
  const [source, setSource] = useState('');
  const [serviceNames, setServiceNames] = useState<string[]>([]);

  useEffect(() => {
    supabase().from('services').select('name').in('category', ['manos', 'pies']).eq('active', true).order('category').order('sort')
      .then(({ data }) => setServiceNames([...(data ?? []).map((x: { name: string }) => x.name), 'Otro']));
  }, []);
  const [redeem, setRedeem] = useState('');
  const [ticket, setTicket] = useState('');
  const [mode, setMode] = useState<'visit' | 'redeem'>('visit');
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(true);

  const lookup = useCallback(async (t: string) => {
    setMsg(null);
    const { data, error } = await supabase().rpc('find_client_by_qr', { p_qr: t });
    if (error) { setMsg({ t: 'err', m: error.message }); return; }
    const c = data as Summary;
    setToken(t); setClient(c);
    const { data: n } = await supabase().from('client_notes').select('notes').eq('client_id', c.client_id).maybeSingle();
    setNotes(n?.notes ?? ''); setNotesSaved(true);
    if (navigator.vibrate) navigator.vibrate(60);
  }, []);

  const applyNailArt = async () => {
    if (!client) return;
    const { data, error } = await supabase().rpc('use_nail_art', { p_client: client.client_id });
    if (error) return setMsg({ t: 'err', m: error.message });
    setClient(data as Summary); setMsg({ t: 'ok', m: 'Nail art del mes aplicado.' });
  };

  const giveGift = async () => {
    if (!client) return;
    const { error } = await supabase().from('birthday_gifts')
      .insert({ client_id: client.client_id, year: new Date().getFullYear(), note: client.level.birthday_gift });
    if (error) return setMsg({ t: 'err', m: error.message });
    setClient({ ...client, gift_pending: false }); setMsg({ t: 'ok', m: 'Regalo de cumpleaños entregado.' });
  };

  const saveNotes = async () => {
    if (!client) return;
    const { error } = await supabase().from('client_notes')
      .upsert({ client_id: client.client_id, notes: notes.slice(0, 500), updated_at: new Date().toISOString() });
    if (error) setMsg({ t: 'err', m: error.message }); else setNotesSaved(true);
  };

  useEffect(() => {
    const q = params.get('qr');
    if (q && profile) lookup(q);
  }, [params, profile, lookup]);

  const reset = () => { setToken(null); setClient(null); setAmount(''); setNote(''); setRedeem(''); setTicket(''); setMode('visit'); };

  const registerVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!token || !(n > 0)) return;
    setBusy(true); setMsg(null);
    if (!service) return setMsg({ t: 'err', m: 'Elige el servicio.' });
    const { data, error } = await supabase().rpc('checkout', {
      p_qr: token, p_amount: n, p_method: method, p_service: service, p_source: source || null,
      p_extras: note || null, p_note: note || null,
    });
    setBusy(false);
    if (error) return setMsg({ t: 'err', m: error.message });
    const r = (data as { visit: Result }).visit;
    const parts = [`Cobro registrado. Cashback: ${money(r.cashback)}`];
    if (r.welcome_bonus > 0) parts.push(`+ bono de bienvenida ${money(r.welcome_bonus)}`);
    if (r.leveled_up) parts.push(`· Subió a nivel ${r.summary.level.name}`);
    setMsg({ t: 'ok', m: parts.join(' ') });
    setClient(r.summary); setAmount(''); setNote(''); setService(''); setSource('');
  };

  const doRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase().rpc('redeem_cashback', {
      p_client: client.client_id, p_amount: Number(redeem), p_ticket: Number(ticket),
    });
    setBusy(false);
    if (error) return setMsg({ t: 'err', m: error.message });
    setMsg({ t: 'ok', m: `Canje aplicado: ${money(Number(redeem))}. Cobra ${money(Number(ticket) - Number(redeem))}.` });
    setClient(data as Summary); setRedeem(''); setTicket('');
  };

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  return (
    <main className="wrap">
      <h1 style={{ marginBottom: 14 }}>Registrar visita</h1>

      {!client ? (
        <div className="card stack">
          <Scanner onScan={lookup} />
          <p className="muted center" style={{ margin: 0 }}>Apunta la cámara al QR de la clienta.</p>
          {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        </div>
      ) : (
        <>
          <div className={`hero lv${client.level.id} stack`} style={{ marginBottom: 12 }}>
            <div className="row">
              <div className="avatar">{AVATARS[client.avatar] ?? '💅'}</div>
              <div style={{ flex: 1 }}>
                <h2>{client.full_name}</h2>
                <div className="muted">{client.level.name} · {Number(client.level.cashback_pct)}% · {client.total_visits} visitas</div>
              </div>
            </div>
            <div className="row between">
              <div><div className="muted">Saldo</div><div className="big" style={{ fontSize: 34 }}>{money(client.balance)}</div></div>
              {client.is_birthday_month && <span className="badge gold">{client.is_birthday_today ? 'Cumple hoy' : 'Mes de cumpleaños'}</span>}
            </div>
          </div>

          <div className="card stack">
            {client.gift_pending && (
              <div className="perk">
                <span>Entregar <b>{client.level.birthday_gift?.toLowerCase()}</b> de cumpleaños</span>
                <button className="btn small rose" onClick={giveGift}>Entregado</button>
              </div>
            )}
            {client.nail_art_status === 'available' && (
              <div className="perk"><span>Nail art sencillo del mes: <b>disponible</b></span>
                <button className="btn small" onClick={applyNailArt}>Usar</button></div>
            )}
            {client.nail_art_status === 'used' && <div className="perk"><span>Nail art de este mes: ya usado</span></div>}
            {client.nail_art_status === 'included' && <div className="perk"><span>Nail art sencillo <b>incluido</b> en cada visita (nivel Ébano)</span></div>}
            <div>
              <label htmlFor="cn">Notas de la clienta (solo las ve el equipo)</label>
              <textarea id="cn" maxLength={500} placeholder="Forma, largo, tonos favoritos, si es puntual…"
                        value={notes} onChange={(e) => { setNotes(e.target.value); setNotesSaved(false); }} />
              {!notesSaved && <button className="btn small ghost" style={{ marginTop: 6 }} onClick={saveNotes}>Guardar notas</button>}
            </div>
          </div>

          <div className="row" style={{ marginBottom: 14 }}>
            <button className={`btn small ${mode === 'visit' ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setMode('visit')}>Cobrar</button>
            <button className={`btn small ${mode === 'redeem' ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setMode('redeem')} disabled={Number(client.balance) <= 0}>Canjear saldo</button>
          </div>

          {mode === 'visit' ? (
            <form className="card stack" onSubmit={registerVisit}>
              <div><label htmlFor="a">Total del ticket (MXN)</label><input id="a" type="number" inputMode="decimal" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></div>
              {Number(amount) > 0 && (
                <p className="muted" style={{ margin: 0 }}>
                  Ganará {money(Math.round(Number(amount) * Number(client.level.cashback_pct)) / 100)} de cashback
                </p>
              )}
              <div>
                <label htmlFor="sv">Servicio</label>
                <select id="sv" required value={service} onChange={(e) => setService(e.target.value)}>
                  <option value="">Elige…</option>
                  {serviceNames.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              <div><label htmlFor="no">Adicionales (opcional)</label><input id="no" maxLength={140} placeholder="Retiro, diseño, cristalería…" value={note} onChange={(e) => setNote(e.target.value)} /></div>
              <div>
                <label>Pagó con</label>
                <div className="chips">
                  {['Efectivo', 'Transferencia', 'Tarjeta'].map((x) => <button type="button" key={x} className="chip" aria-pressed={method === x} onClick={() => setMethod(x)}>{x}</button>)}
                </div>
              </div>
              {client.total_visits === 0 && (
                <div>
                  <label>¿Cómo nos conoció?</label>
                  <div className="chips" style={{ flexWrap: 'wrap' }}>
                    {['Instagram', 'Maps', 'Recomendación', 'Obsession', 'Otro'].map((x) => <button type="button" key={x} className="chip" aria-pressed={source === x} onClick={() => setSource(x)}>{x}</button>)}
                  </div>
                </div>
              )}
              <button className="btn rose" disabled={busy}>{busy ? 'Guardando…' : 'Cobrar y sumar visita'}</button>
            </form>
          ) : (
            <form className="card stack" onSubmit={doRedeem}>
              <div><label htmlFor="tk">Total del ticket (MXN)</label><input id="tk" type="number" inputMode="decimal" min="1" step="0.01" required value={ticket} onChange={(e) => setTicket(e.target.value)} /></div>
              <div><label htmlFor="r">Saldo a usar</label><input id="r" type="number" inputMode="decimal" min="1" step="0.01" max={client.balance} required value={redeem} onChange={(e) => setRedeem(e.target.value)} /></div>
              <button className="btn" disabled={busy}>{busy ? 'Aplicando…' : 'Aplicar canje'}</button>
            </form>
          )}

          {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
          <button className="btn ghost" onClick={reset}>Escanear a otra clienta</button>
        </>
      )}
      <Tabs admin />
    </main>
  );
}

export default function AdminPage() {
  return <Suspense fallback={<main className="wrap"><p className="muted">Cargando…</p></main>}><AdminScan /></Suspense>;
}
