'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import type { Level, Summary } from '@/lib/types';

export default function Beneficios() {
  const { profile, loading } = useProfile();
  const [levels, setLevels] = useState<Level[]>([]);
  const [sum, setSum] = useState<Summary | null>(null);
  const [cfg, setCfg] = useState<{ welcome_bonus: number; max_redeem_pct: number; cancel_hours: number } | null>(null);

  useEffect(() => {
    if (!profile) return;
    const sb = supabase();
    sb.from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
    sb.rpc('client_summary').then(({ data }) => setSum(data as Summary));
    sb.from('settings').select('welcome_bonus, max_redeem_pct, cancel_hours').single().then(({ data }) => setCfg(data));
  }, [profile]);

  if (loading) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  return (
    <main className="wrap">
      <h1>Niveles</h1>
      <p className="muted" style={{ margin: '6px 0 20px' }}>
        Se calculan con tus visitas de los últimos {sum?.window_months ?? 12} meses{sum ? `. Llevas ${sum.visits_in_window}.` : '.'}
      </p>
      {levels.map((l) => {
        const mine = sum?.level.id === l.id;
        const reached = sum ? sum.visits_in_window >= l.min_visits : false;
        return (
          <section key={l.id} className="card" style={mine ? { boxShadow: '0 0 0 1.5px var(--rose) inset' } : undefined}>
            <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
              <span className={`swatch lg lv${l.id}${reached ? '' : ' dim'}`} />
              <div style={{ flex: 1 }}>
                <div className="row between">
                  <h2>{l.name}</h2>
                  {mine && <span className="badge">Tu nivel</span>}
                </div>
                <div className="muted" style={{ marginBottom: 8 }}>
                  {l.min_visits === 0 ? 'Desde tu registro' : `Desde ${l.min_visits} visitas al año`}
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {l.perks.split('·').map((p) => <li key={p}>{p.trim()}</li>)}
                </ul>
              </div>
            </div>
          </section>
        );
      })}
      {cfg && (
        <>
          <div className="section-title">Cómo funciona</div>
          <section className="card">
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.65 }}>
              <li>En cada visita te regresamos un porcentaje de tu ticket como saldo.</li>
              <li>En tu primera visita registrada recibes ${Number(cfg.welcome_bonus)} de bienvenida.</li>
              <li>El día de tu cumpleaños te regalamos saldo según tu nivel.</li>
              <li>Puedes pagar con saldo hasta el {Number(cfg.max_redeem_pct)}% de cada ticket.</li>
              <li>Mientras más alto tu nivel, con más anticipación apartas tu cita.</li>
              <li>Cancela desde la app hasta {cfg.cancel_hours} horas antes.</li>
            </ul>
            <p style={{ margin: '12px 0 0' }}><a href="/terminos">Términos del programa</a></p>
          </section>
        </>
      )}
      <Tabs />
    </main>
  );
}
