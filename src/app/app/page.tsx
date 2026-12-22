'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { QrSheet, Tabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Empty, Group, Item, Lead, PageSkeleton } from '@/components/ui';
import { LevelNotice } from '@/components/LevelNotice';
import { InstallPrompt } from '@/components/InstallPrompt';
import { AVATARS, LEDGER_LABEL, STATUS_LABEL, dayChip, fmtTime, money, type LedgerRow, type Summary } from '@/lib/types';

const SHORT = 4;
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
const greeting = () => {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Mexico_City' }));
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};

export default function Tarjeta() {
  const { profile, loading } = useProfile();
  const [sum, setSum] = useState<Summary | null>(null);
  const [qr, setQr] = useState(false);
  const [all, setAll] = useState(false);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    const refresh = async () => {
      const [{ data: s }, { data: l }] = await Promise.all([
        sb.rpc('client_summary'),
        sb.from('wallet_ledger').select('id, kind, amount, note, created_at').eq('client_id', profile.id).order('created_at', { ascending: false }).limit(15),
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

  if (loading || !profile) return <PageSkeleton />;

  const first = profile.full_name.split(' ')[0];
  const progress = sum?.next_level
    ? Math.max(4, Math.min(100, Math.round((sum.visits_in_window - sum.level.min_visits) / (sum.next_level.min_visits - sum.level.min_visits) * 100)))
    : 100;
  const next = sum?.next_appointment;
  const since = sum?.last_visit_at ? daysSince(sum.last_visit_at) : 0;
  const chip = next && dayChip(new Date(next.starts_at).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }));

  const perks = sum ? [
    sum.is_birthday_month && {
      k: 'b', icon: 'cake', title: sum.is_birthday_today ? `Feliz cumpleaños, ${first}` : 'Es tu mes de cumpleaños',
      sub: sum.birthday_bonus_granted
        ? `Ya tienes ${money(sum.level.birthday_bonus)} de regalo en tu saldo.`
        : `Ese día te regalamos ${money(sum.level.birthday_bonus)} en tu saldo.`,
    },
    sum.gift_pending && sum.level.birthday_gift && { k: 'g', icon: 'gift', title: sum.level.birthday_gift, sub: 'Te lo entregamos en tu próxima visita.' },
    sum.nail_art_status === 'available' && { k: 'n', icon: 'polish', title: 'Nail art sencillo gratis', sub: 'Disponible una vez este mes.' },
    sum.nail_art_status === 'included' && { k: 'n', icon: 'polish', title: 'Nail art sencillo gratis', sub: 'Incluido en cada visita.' },
  ].filter((x) => !!x) : [];

  return (
    <main className="wrap">
      <header className="head" style={{ alignItems: 'center' }}>
        <h1 style={{ fontSize: 28 }}>{greeting()}, {first}</h1>
        <div className="acts">
          {profile.role === 'admin' && <Link className="btn line sm" href="/admin">Panel</Link>}
          <Link href="/app/perfil" className="avatar" aria-label="Mi perfil">{AVATARS[profile.avatar] ?? '💅'}</Link>
        </div>
      </header>

      <div className="cols">
        <div>
          <section className={`hero lv${sum?.level.id ?? 1}`} aria-label="Tu tarjeta Essence" style={{ marginBottom: 28 }}>
            <div className="row between">
              <span className="wordmark" role="img" aria-label="Essence" />
              <span className="lvl">{sum ? `Nivel ${sum.level.name}` : '…'}</span>
            </div>
            <div style={{ margin: '28px 0 24px' }}>
              <div className="muted">Tu saldo</div>
              <div className="big" style={{ marginTop: 4 }}>{sum ? money(sum.balance) : '…'}</div>
              {sum && <div className="muted" style={{ marginTop: 8 }}>Ganas {Number(sum.level.cashback_pct)}% en cada visita</div>}
            </div>
            {sum && (
              <>
                <div className="bar"><span style={{ width: `${progress}%` }} /></div>
                <div className="muted" style={{ margin: '8px 0 20px' }}>
                  {sum.next_level
                    ? `${sum.visits_to_next === 1 ? 'Te falta 1 visita' : `Te faltan ${sum.visits_to_next} visitas`} para ${sum.next_level.name}`
                    : 'Estás en el nivel más alto'}
                </div>
              </>
            )}
            <button type="button" className="btn" onClick={() => setQr(true)}><Icon name="qr" />Mostrar mi código</button>
          </section>

          {sum && <LevelNotice sum={sum} />}

          {next && chip ? (
            <Group title="Tu próxima cita" action={<Link className="link" href="/app/agendar">Ver citas</Link>}>
              <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
                <div className="date-tile"><span>{chip.dow}</span><b>{chip.day}</b><span>{chip.month}</span></div>
                <div className="grow stack" style={{ gap: 6 }}>
                  <div className="row between wraps" style={{ gap: 6 }}>
                    <h3>{fmtTime(next.starts_at)}</h3>
                    <span className={`status ${next.status}`}>{STATUS_LABEL[next.status]}</span>
                  </div>
                  <p className="muted">{next.services_label}</p>
                </div>
              </div>
            </Group>
          ) : sum && (
            <Group title={since >= 14 ? 'Ya toca retoque' : 'Tu próxima cita'}>
              <div className="stack">
                <p className="muted" style={{ fontSize: 15 }}>
                  {since >= 14 ? `Van ${since} días desde tu última visita. Agenda antes de que se levante el producto.` : 'Aún no tienes cita. Elige servicio, día y hora.'}
                </p>
                <Link className="btn" href="/app/agendar?nueva=1">{since >= 14 ? 'Agendar retoque' : 'Agendar cita'}</Link>
              </div>
            </Group>
          )}
        </div>

        <div>
          {perks.length > 0 && (
            <Group title="Para ti" flush>
              <ul className="rows">
                {perks.map((p) => <li key={p.k}><Item lead={<Lead icon={p.icon} />} title={p.title} sub={p.sub} /></li>)}
              </ul>
            </Group>
          )}
          <InstallPrompt />
          <Group title="Movimientos de tu saldo" flush={ledger.length > 0}
                 action={ledger.length > SHORT && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Ver menos' : 'Ver más'}</button>}>
            {ledger.length === 0 ? (
              <Empty icon="wallet" title="Aquí verás tu cashback">En tu primera visita recibes tu bono de bienvenida.</Empty>
            ) : (
              <ul className="rows">
                {(all ? ledger : ledger.slice(0, SHORT)).map((r) => (
                  <li key={r.id}>
                    <Item title={r.note ?? LEDGER_LABEL[r.kind]}
                          sub={new Date(r.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' })}
                          end={<span className={`num ${Number(r.amount) > 0 ? 'pos' : 'neg'}`}>{Number(r.amount) > 0 ? '+' : '−'}{money(Math.abs(Number(r.amount)))}</span>} />
                  </li>
                ))}
              </ul>
            )}
          </Group>
        </div>
      </div>
      {qr && <QrSheet token={profile.qr_token} onClose={() => setQr(false)} />}
      <Tabs qr={profile.qr_token} />
    </main>
  );
}
