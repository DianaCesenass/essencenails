'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { money } from '@/lib/types';
import { currentSubscription, disablePush, enablePush, isStandalone, pushSupported } from '@/lib/push';

type B = { client_id: string; full_name: string; phone: string | null; next_birthday: string; days_left: number; turning: number; level_name: string; bonus: number; gift: string | null; gift_given: boolean };

export default function Cumpleanos() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [rows, setRows] = useState<B[]>([]);
  const [days, setDays] = useState(30);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);

  const load = async () => {
    const { data, error } = await supabase().rpc('upcoming_birthdays', { p_days: days });
    if (error) setMsg({ t: 'err', m: error.message }); else setRows((data as B[]) ?? []);
  };

  useEffect(() => { if (profile) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile, days]);
  useEffect(() => { currentSubscription().then((s) => setPushOn(!!s)).catch(() => setPushOn(false)); }, []);

  const togglePush = async () => {
    setMsg(null);
    if (pushOn) { await disablePush(); setPushOn(false); return; }
    const r = await enablePush();
    if (r === 'ok') { setPushOn(true); setMsg({ t: 'ok', m: 'Listo: cada mañana a las 8:00 te llegará el resumen del día: citas, anticipos pendientes y cumpleaños.' }); }
    else setMsg({ t: 'err', m: r });
  };

  const markGift = async (b: B) => {
    const year = Number(b.next_birthday.slice(0, 4));
    const { error } = b.gift_given
      ? await supabase().from('birthday_gifts').delete().match({ client_id: b.client_id, year })
      : await supabase().from('birthday_gifts').insert({ client_id: b.client_id, year });
    if (error) setMsg({ t: 'err', m: error.message }); else load();
  };

  if (loading) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  const iosNotInstalled = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent) && !isStandalone();

  return (
    <main className="wrap">
      <h1 style={{ marginBottom: 14 }}>Cumpleaños</h1>

      <div className="card stack">
        <div className="row between">
          <div><strong>Avisos en este celular</strong><div className="muted">Resumen diario a las 8:00 a.m.</div></div>
          <button className={`btn small ${pushOn ? 'ghost' : 'rose'}`} onClick={togglePush} disabled={pushOn === null || (!pushSupported() && !iosNotInstalled)}>
            {pushOn ? 'Desactivar' : 'Activar'}
          </button>
        </div>
        {iosNotInstalled && <p className="muted" style={{ margin: 0 }}>En iPhone: instala la app en tu pantalla de inicio y ábrela desde ahí para activar los avisos.</p>}
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        {[7, 30, 90].map((d) => (
          <button key={d} className={`btn small ${days === d ? '' : 'ghost'}`} style={{ flex: 1 }} onClick={() => setDays(d)}>{d} días</button>
        ))}
      </div>

      <div className="card">
        <ul className="list">
          {rows.map((b) => {
            const wa = b.phone
              ? `https://wa.me/52${b.phone}?text=${encodeURIComponent(`¡Feliz cumpleaños, ${b.full_name.split(' ')[0]}! 🎂💅 Te dejamos ${money(b.bonus)} de regalo en tu monedero Essence${b.gift ? ` y un ${b.gift.toLowerCase()} esperándote en tu próxima visita` : ''}. ¿Te apartamos cita?`)}`
              : null;
            return (
              <li key={b.client_id} style={{ flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div><strong>{b.full_name}</strong></div>
                  <div className="muted">
                    {b.days_left === 0 ? 'Hoy' : b.days_left === 1 ? 'Mañana' : `En ${b.days_left} días`} · cumple {b.turning} · {b.level_name}
                  </div>
                  <div className="muted">Regalo: {money(b.bonus)} en monedero (automático){b.gift ? ` + ${b.gift.toLowerCase()}` : ''}</div>
                </div>
                <div className="row">
                  {wa && <a className="btn small ghost" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                  {b.gift && (
                    <button className={`btn small ${b.gift_given ? 'ghost' : ''}`} onClick={() => markGift(b)}>
                      {b.gift_given ? '✓ Entregado' : 'Marcar entregado'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {rows.length === 0 && <li className="muted">No hay cumpleaños en este rango.</li>}
        </ul>
      </div>
      <Tabs admin />
    </main>
  );
}
