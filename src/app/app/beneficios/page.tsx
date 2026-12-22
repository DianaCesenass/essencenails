'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { LevelNotice } from '@/components/LevelNotice';
import { Tabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Group, Item, Lead, PageHead, PageSkeleton } from '@/components/ui';
import type { Level, Summary } from '@/lib/types';

export default function Beneficios() {
  const { profile, loading } = useProfile();
  const [levels, setLevels] = useState<Level[]>([]);
  const [sum, setSum] = useState<Summary | null>(null);
  const [cfg, setCfg] = useState<{ welcome_bonus: number; max_redeem_pct: number } | null>(null);

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
    sb.rpc('client_summary').then(({ data }) => setSum(data as Summary));
    sb.from('settings').select('welcome_bonus, max_redeem_pct').single().then(({ data }) => setCfg(data));
  }, [profile]);

  if (loading || !profile) return <PageSkeleton />;

  const span = sum?.next_level ? sum.next_level.min_visits - sum.level.min_visits : 1;
  const pct = sum?.next_level ? Math.max(4, ((sum.visits_in_window - sum.level.min_visits) / span) * 100) : 100;

  return (
    <main className="wrap">
      <PageHead title="Niveles" sub={`Cuentan tus visitas de los últimos ${sum?.window_months ?? 12} meses.`} />
      <div className="cols">
        <div>
          {sum && (
            <Group title="Tu avance">
              <div className="row" style={{ gap: 18 }}>
                <span className={`swatch lg lv${sum.level.id}`} />
                <div className="grow">
                  <h3>Nivel {sum.level.name}</h3>
                  <p className="muted">
                    {sum.visits_in_window === 1 ? 'Llevas 1 visita. ' : `Llevas ${sum.visits_in_window} visitas. `}
                    {sum.next_level ? `Con ${sum.visits_to_next} más subes a ${sum.next_level.name}.` : 'Es el nivel más alto.'}
                  </p>
                  <div className="bar on-light" style={{ marginTop: 12, color: 'var(--wine)' }}><span style={{ width: `${pct}%` }} /></div>
                </div>
              </div>
            </Group>
          )}
          {sum && <LevelNotice sum={sum} cta />}
          <Group title="Qué incluye cada nivel" flush>
            <ul className="rows">
              {levels.map((l) => (
                <li key={l.id} className="lvl-row">
                  <span className={`swatch lv${l.id}`} />
                  <div className="grow">
                    <div className="row between">
                      <h3>{l.name}</h3>
                      {sum?.level.id === l.id && <span className="status">Tu nivel</span>}
                    </div>
                    <p className="muted" style={{ marginBottom: 12 }}>{l.min_visits === 0 ? 'Desde tu registro' : `Desde ${l.min_visits} visitas`}</p>
                    <ul className="ticks">
                      {l.perks.split('·').map((p) => <li key={p}><Icon name="check" /><span>{p.trim()}</span></li>)}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </Group>
        </div>
        {cfg && (
          <div>
            <Group title="Cómo funciona tu saldo" flush>
              <ul className="rows">
                <li><Item lead={<Lead icon="wallet" />} title="Ganas en cada visita" sub="Un porcentaje de tu ticket regresa como saldo." /></li>
                <li><Item lead={<Lead icon="gift" />} title={`$${Number(cfg.welcome_bonus)} de bienvenida`} sub="En tu primera visita registrada." /></li>
                <li><Item lead={<Lead icon="cake" />} title="Regalo de cumpleaños" sub="Saldo según tu nivel, ese mismo día." /></li>
                <li><Item lead={<Lead icon="qr" />} title={`Paga hasta el ${Number(cfg.max_redeem_pct)}% con saldo`} sub="De cada ticket, al momento de cobrar." /></li>
              </ul>
            </Group>
            <Link href="/terminos">Términos del programa</Link>
          </div>
        )}
      </div>
      <Tabs qr={profile.qr_token} />
    </main>
  );
}
