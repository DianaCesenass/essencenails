'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { InstallPrompt } from '@/components/InstallPrompt';
import { AVATARS, LEDGER_LABEL, STATUS_LABEL, fmtDay, fmtTime, money, type LedgerRow, type Summary } from '@/lib/types';

const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
const greeting = () => {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Mexico_City' }));
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};

export default function Tarjeta() {
  const { profile, loading } = useProfile();
  const [sum, setSum] = useState<Summary | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    const refresh = async () => {
      const [{ data: s }, { data: l }] = await Promise.all([
        sb.rpc('client_summary'),
        sb.from('wallet_ledger').select('id, kind, amount, note, created_at').order('created_at', { ascending: false }).limit(15),
      ]);
      setSum(s as Summary);
      setLedger((l as LedgerRow[]) ?? []);
    };
    refresh();
    // Actualiza el saldo al volver a la app (por ejemplo, justo después de que le escanean el QR)
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(refresh, 20000);
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(t); };
  }, [profile]);

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  const first = profile.full_name.split(' ')[0];
  const progress = sum?.next_level
    ? Math.max(4, Math.min(100, Math.round((sum.visits_in_window - sum.level.min_visits) / (sum.next_level.min_visits - sum.level.min_visits) * 100)))
    : 100;

  return (
    <main className="wrap">
      <header className="row between" style={{ marginBottom: 20 }}>
        <div>
          <div className="muted">{greeting()}</div>
          <h1>{first}</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {profile.role === 'admin' && <a className="btn ghost small" href="/admin">Panel</a>}
          <Link href="/app/perfil" className="avatar" aria-label="Mi perfil" style={{ textDecoration: 'none' }}>{AVATARS[profile.avatar] ?? '💅'}</Link>
        </div>
      </header>

      <section className={`hero lv${sum?.level.id ?? 1}`} aria-label="Tu tarjeta Essence">
        <div className="row between">
          <span style={{ fontFamily: 'var(--serif)', letterSpacing: '.28em', fontSize: 13 }}>ESSENCE</span>
          <span className="badge gold">{sum?.level.name ?? '—'}</span>
        </div>
        <div style={{ margin: '34px 0 26px' }}>
          <div className="muted">Tu saldo</div>
          <div className="big">{sum ? money(sum.balance) : '—'}</div>
          {sum && <div className="muted" style={{ marginTop: 6 }}>Ganas {Number(sum.level.cashback_pct)}% en cada visita</div>}
        </div>
        {sum && (
          <div>
            <div className="bar"><span style={{ width: `${progress}%` }} /></div>
            <div className="muted" style={{ marginTop: 8 }}>
              {sum.next_level
                ? `${sum.visits_to_next === 1 ? 'Te falta 1 visita' : `Te faltan ${sum.visits_to_next} visitas`} para ${sum.next_level.name}`
                : 'Nivel más alto. Gracias por ser parte de Essence.'}
            </div>
          </div>
        )}
      </section>

      <div style={{ height: 12 }} />

      {sum?.is_birthday_month && (
        <div className="card" style={{ background: 'var(--blush)' }}>
          <h3>{sum.is_birthday_today ? `Feliz cumpleaños, ${first}` : `Es tu mes, ${first}`}</h3>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {sum.birthday_bonus_granted
              ? `Ya tienes ${money(sum.level.birthday_bonus)} de regalo en tu saldo.`
              : `El día de tu cumpleaños te regalamos ${money(sum.level.birthday_bonus)} en tu saldo.`}
            {sum.gift_pending && ` En tu próxima visita te espera tu ${sum.level.birthday_gift?.toLowerCase()}.`}
          </p>
        </div>
      )}

      {sum?.next_appointment ? (
        <Link href="/app/agendar" className="card row between" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div>
            <div className="muted">Tu próxima cita</div>
            <div style={{ fontWeight: 600 }}>{fmtDay(sum.next_appointment.starts_at)}, {fmtTime(sum.next_appointment.starts_at)}</div>
            <div className="muted">{sum.next_appointment.services_label}</div>
          </div>
          <span className={`status ${sum.next_appointment.status}`}>{STATUS_LABEL[sum.next_appointment.status]}</span>
        </Link>
      ) : sum?.last_visit_at && daysSince(sum.last_visit_at) >= 14 ? (
        <div className="card stack">
          <div>
            <h3>Van {daysSince(sum.last_visit_at)} días desde tu última visita</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>Agenda tu retoque antes de que se levante el producto.</p>
          </div>
          <Link className="btn rose" href="/app/agendar">Agendar retoque</Link>
        </div>
      ) : (
        <Link className="btn rose" href="/app/agendar" style={{ marginBottom: 12 }}>Agendar cita</Link>
      )}

      <section className="card center">
        <h3>Tu código</h3>
        <p className="muted" style={{ margin: '2px 0 8px' }}>Muéstralo al pagar para sumar tu visita.</p>
        <div className="qr-box">
          <QRCodeSVG value={`essence:${profile.qr_token}`} size={196} level="M" fgColor="#261A21" />
        </div>
      </section>

      <InstallPrompt />

      <div className="section-title">Movimientos</div>
      <section className="card">
        {ledger.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Aquí verás tu cashback y tus regalos. En tu primera visita recibes tu bono de bienvenida.</p>
        ) : (
          <ul className="list">
            {ledger.map((r) => (
              <li key={r.id}>
                <div>
                  <div>{r.note ?? LEDGER_LABEL[r.kind]}</div>
                  <div className="muted">{new Date(r.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' })}</div>
                </div>
                <span className={Number(r.amount) > 0 ? 'pos' : 'neg'}>
                  {Number(r.amount) > 0 ? '+' : '−'}{money(Math.abs(Number(r.amount)))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Tabs />
    </main>
  );
}
