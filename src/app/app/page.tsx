'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Icon } from '@/components/Icon';
import { Tabs, useQrSheet } from '@/components/Tabs';
import { Empty, Group, Item, Lead, PageSkeleton } from '@/components/ui';
import { LevelNotice } from '@/components/LevelNotice';
import { InstallPrompt } from '@/components/InstallPrompt';
import { Cost, bySort } from '@/components/Menu';
import { levelCard } from '@/lib/studio';
import { LEDGER_LABEL, STATUS_LABEL, fmtDay, fmtTime, money, type LedgerRow, type Service, type Summary } from '@/lib/types';

const SHORT = 4;
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
const greeting = () => {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Mexico_City' }));
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};

export default function Tarjeta() {
  const { profile, loading } = useProfile();
  const [sum, setSum] = useState<Summary | null>(null);
  const qr = useQrSheet(profile?.qr_token ?? '');
  const [all, setAll] = useState(false);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [rebook, setRebook] = useState(21);
  const [services, setServices] = useState<Service[]>([]);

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
    sb.from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
    sb.from('settings').select('rebook_days').single().then(({ data }) => { if (data) setRebook(data.rebook_days); });
    // Actualiza el saldo al volver a la app (por ejemplo, justo después de que le escanean el QR)
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(refresh, 20000);
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(t); };
  }, [profile]);

  if (loading || !profile) return <PageSkeleton />;

  const first = profile.full_name.split(' ')[0];
  const next = sum?.next_appointment;
  const since = sum?.last_visit_at ? daysSince(sum.last_visit_at) : 0;

  const perks = sum ? [
    sum.is_birthday_month && {
      k: 'b', icon: 'cake', title: sum.is_birthday_today ? `Feliz cumpleaños, ${first}` : 'Es tu mes de cumpleaños',
      sub: sum.birthday_bonus_granted
        ? `Ya tienes ${money(sum.level.birthday_bonus)} de regalo en tu saldo.`
        : `Ese día te regalo ${money(sum.level.birthday_bonus)} en tu saldo.`,
    },
    sum.gift_pending && sum.level.birthday_gift && { k: 'g', icon: 'gift', title: sum.level.birthday_gift, sub: 'Te lo doy en tu próxima visita.' },
    sum.nail_art_status === 'available' && { k: 'n', icon: 'polish', title: 'Nail art sencillo gratis', sub: 'Disponible una vez este mes.' },
    sum.nail_art_status === 'included' && { k: 'n', icon: 'polish', title: 'Nail art sencillo gratis', sub: 'Incluido en cada visita.' },
  ].filter((x) => !!x) : [];

  // Cada visita es una gota: las que ya llevas y las que faltan para el siguiente nivel
  const total = sum?.next_level ? sum.next_level.min_visits - sum.level.min_visits : 0;
  const got = sum ? sum.visits_in_window - sum.level.min_visits : 0;
  // El retoque se cuenta con los días que pusiste en Ajustes (21): la misma cuenta que usan los avisos
  const left = rebook - since;
  const due = !!sum?.last_visit_at && left <= 0;
  const quick = services.filter((s) => s.category === 'manos').sort(bySort).slice(0, 3);

  return (
    <main className="wrap glow">
      <header className="head" style={{ alignItems: 'center', marginBottom: 8 }}>
        <span className="wordmark" role="img" aria-label="Essence" />
        {profile.role === 'admin' && <div className="acts"><Link className="btn line sm" href="/admin">Panel</Link></div>}
      </header>
      <h1>{greeting()}, {first}</h1>

      <div className="cols" style={{ marginTop: 14 }}>
        <div>
          <button type="button" className="club" onClick={qr.show} aria-label={sum ? `Tu tarjeta: nivel ${sum.level.name}, saldo ${money(sum.balance)}. Mostrar mi código` : 'Tu tarjeta'}>
            {sum && <img src={levelCard(sum.level.name)} width={1080} height={612} alt="" />}
            <span className="name">{sum?.level.name}</span>
            <span className="sum">Tu saldo{sum ? <span className="big">{money(sum.balance)}</span> : <span className="sk" style={{ display: 'block' }} />}</span>
            <span className="code"><span><Icon name="qr" /></span>Mi código</span>
          </button>
          {sum && (
            <div style={{ margin: '16px 0 26px' }}>
              {total > 0 && total <= 12 && <ul className={`drops lv${sum.level.id}`} aria-hidden>{Array.from({ length: total }, (_, i) => <li key={i} className={i < got ? '' : 'off'} />)}</ul>}
              <p className="muted" style={{ fontSize: 15 }}>
                {sum.next_level
                  ? `${sum.visits_to_next === 1 ? 'Te falta 1 visita' : `Te faltan ${sum.visits_to_next} visitas`} para ser ${sum.next_level.name}. `
                  : 'Estás en el nivel más alto. '}
                Hoy te regresa {Number(sum.level.cashback_pct)}% en cada visita.
              </p>
            </div>
          )}

          {sum && <LevelNotice sum={sum} />}

          {next ? (
            <Group title="Tu próxima cita" action={<Link className="link" href="/app/agendar">Ver citas</Link>} bare>
              <Link href="/app/agendar" className="when" style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
                <span className="row between"><span className="day">{fmtDay(next.starts_at)}</span><span className={`status ${next.status}`}>{STATUS_LABEL[next.status]}</span></span>
                <span className="time" style={{ display: 'block', margin: '2px 0 4px' }}>{fmtTime(next.starts_at)}</span>
                <span className="muted">{next.services_label}</span>
              </Link>
            </Group>
          ) : sum && (
            <Group title={due ? 'Ya toca tu retoque' : sum.last_visit_at ? `Tu retoque toca en ${left} ${left === 1 ? 'día' : 'días'}` : 'Tu primera cita'} bare>
              <Link className="btn" href="/app/agendar?nueva=1">{sum.last_visit_at ? 'Agendar mi retoque' : 'Agendar mi cita'}</Link>
              <p className="muted" style={{ margin: '22px 0 2px' }}>O elige aquí y pasa directo a tu hora</p>
              <div className="menu" style={{ margin: 0 }}>
                {quick.map((s) => (
                  <Link key={s.id} className="line" href={`/app/agendar?servicio=${s.id}`}>
                    <span><span className="t">{s.name}</span>{s.description && <span className="s">{s.description}</span>}</span><Cost s={s} />
                  </Link>
                ))}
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
              <Empty icon="wallet" title="Aquí verás crecer tu saldo">En tu primera visita recibes tu bono de bienvenida.</Empty>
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
      {qr.sheet}
      <Tabs qr={profile.qr_token} />
    </main>
  );
}
