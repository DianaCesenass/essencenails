'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';

type Row = { id: string; full_name: string; phone: string | null; birthday: string; qr_token: string; created_at: string };

export default function Clientas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [reset, setReset] = useState<{ name: string; phone: string | null; temp: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const resetPassword = async (r: Row) => {
    if (!confirm(`¿Crear una contraseña temporal para ${r.full_name}? Su contraseña actual dejará de funcionar.`)) return;
    setErr(null);
    const { data, error } = await supabase().rpc('admin_reset_password', { p_client: r.id });
    if (error) return setErr(error.message);
    setReset({ name: r.full_name, phone: r.phone, temp: data as string });
  };

  useEffect(() => {
    if (!profile) return;
    const t = setTimeout(async () => {
      let query = supabase().from('profiles')
        .select('id, full_name, phone, birthday, qr_token, created_at', { count: 'exact' })
        .eq('role', 'client').order('full_name').limit(50);
      const term = q.trim().replace(/[%,()]/g, '');
      if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
      const { data, count } = await query;
      setRows((data as Row[]) ?? []); setCount(count);
    }, 250);
    return () => clearTimeout(t);
  }, [q, profile]);

  if (loading) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  return (
    <main className="wrap">
      <h1 style={{ marginBottom: 6 }}>Clientas</h1>
      <p className="muted" style={{ marginTop: 0 }}>{count ?? '…'} registradas</p>
      <input placeholder="Buscar por nombre o celular" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 14 }} />
      {err && <div className="msg err" style={{ marginBottom: 12 }}>{err}</div>}
      {reset && (
        <div className="card stack" style={{ boxShadow: '0 0 0 1.5px var(--rose) inset' }}>
          <h3>Contraseña temporal de {reset.name.split(' ')[0]}</h3>
          <div className="big" style={{ fontSize: 26, fontFamily: 'var(--sans)', letterSpacing: '.02em', userSelect: 'all' }}>{reset.temp}</div>
          <p className="muted" style={{ margin: 0 }}>Antes de mandarla, confirma que hablas con ella (escríbele al número que tiene registrado). Al entrar, la app le pedirá crear una contraseña nueva.</p>
          <div className="row">
            {reset.phone && (
              <a className="btn rose small" target="_blank" rel="noopener noreferrer"
                 href={`https://wa.me/52${reset.phone}?text=${encodeURIComponent(`Hola ${reset.name.split(' ')[0]}, tu contraseña temporal de la app Essence es: ${reset.temp}\nEntra con tu correo y esta contraseña; la app te pedirá crear una nueva.`)}`}>
                Mandar por WhatsApp
              </a>
            )}
            <button className="btn ghost small" onClick={() => navigator.clipboard?.writeText(reset.temp)}>Copiar</button>
            <button className="btn ghost small" onClick={() => setReset(null)}>Cerrar</button>
          </div>
        </div>
      )}
      <div className="card">
        <ul className="list">
          {rows.map((r) => (
            <li key={r.id}>
              <div>
                <div>{r.full_name}</div>
                <div className="muted">{r.phone ?? 'Sin celular'} · cumple el {new Date(r.birthday + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</div>
              </div>
              <span className="row" style={{ gap: 6 }}>
                <button className="btn ghost small" onClick={() => resetPassword(r)}>Contraseña</button>
                <Link className="btn small" href={`/admin?qr=${r.qr_token}`}>Atender</Link>
              </span>
            </li>
          ))}
          {rows.length === 0 && <li className="muted">Sin resultados</li>}
        </ul>
      </div>
      <Tabs admin />
    </main>
  );
}
