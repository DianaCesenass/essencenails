'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { CLIENT_TABS, Empty, Group, Initials, Item, PageHead, PageSkeleton, SegLinks, Skeleton, notify } from '@/components/ui';
import { money, waLink } from '@/lib/types';

type B = { client_id: string; full_name: string; phone: string | null; next_birthday: string; days_left: number; turning: number; level_name: string; bonus: number; gift: string | null; gift_given: boolean };

export default function Cumpleanos() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [rows, setRows] = useState<B[] | null>(null);
  const [days, setDays] = useState(30);

  const load = async () => {
    const { data, error } = await supabase().rpc('upcoming_birthdays', { p_days: days });
    if (error) notify(error.message, 'err'); setRows((data as B[]) ?? []);
  };

  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile, days]);

  const markGift = async (b: B) => {
    const year = Number(b.next_birthday.slice(0, 4));
    const { error } = b.gift_given
      ? await supabase().from('birthday_gifts').delete().match({ client_id: b.client_id, year })
      : await supabase().from('birthday_gifts').insert({ client_id: b.client_id, year });
    if (error) return notify(error.message, 'err');
    notify(b.gift_given ? 'Regalo marcado como pendiente.' : 'Regalo entregado.'); load();
  };

  if (loading || !profile) return <PageSkeleton />;

  return (
    <main className="wrap slim">
      <PageHead title="Clientas" />
      <SegLinks label="Secciones de clientas" links={CLIENT_TABS} />
      <div className="chips" role="group" aria-label="Rango de días" style={{ marginBottom: 20 }}>
        {[7, 30, 90].map((d) => <button type="button" key={d} className="chip" aria-pressed={days === d} onClick={() => setDays(d)}>{d} días</button>)}
      </div>
      <Group title="Próximos cumpleaños" note="El saldo de regalo se abona solo ese día." bare={!rows} flush={!!rows?.length}>
        {!rows ? <Skeleton heights={[200]} /> : rows.length === 0 ? <Empty icon="cake" title="Nadie cumple en estos días">Prueba con un rango más largo.</Empty> : (
          <ul className="rows">
            {rows.map((b) => {
              const wa = b.phone && waLink(b.phone, `¡Feliz cumpleaños, ${b.full_name.split(' ')[0]}! 🎂💅 Te dejamos ${money(b.bonus)} de regalo en tu monedero Essence${b.gift ? ` y un ${b.gift.toLowerCase()} esperándote en tu próxima visita` : ''}. ¿Te apartamos cita?`);
              return (
                <li key={b.client_id}>
                  <Item lead={<Initials name={b.full_name} />} title={b.full_name}
                        sub={<>Cumple {b.turning} · {b.level_name}<br />{money(b.bonus)} de saldo{b.gift ? ` y ${b.gift.toLowerCase()}` : ''}</>}
                        end={<span className={`status${b.days_left === 0 ? '' : ' completed'}`} style={b.days_left ? { background: 'var(--bg)', color: 'var(--muted)' } : undefined}>{b.days_left === 0 ? 'Hoy' : b.days_left === 1 ? 'Mañana' : `En ${b.days_left} días`}</span>} />
                  {(wa || b.gift) && (
                    <div className="row wraps" style={{ gap: 8, padding: '0 16px 16px 70px' }}>
                      {wa && <a className="btn line sm" href={wa} target="_blank" rel="noopener noreferrer"><Icon name="chat" />Felicitar</a>}
                      {b.gift && <button type="button" className={`btn sm ${b.gift_given ? 'line' : 'soft'}`} aria-pressed={b.gift_given} onClick={() => markGift(b)}>{b.gift_given ? <><Icon name="check" />Entregado</> : 'Entregar regalo'}</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Group>
      <AdminTabs />
    </main>
  );
}
