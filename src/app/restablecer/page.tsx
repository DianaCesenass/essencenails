'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';

export default function Restablecer() {
  const router = useRouter();
  const { profile, loading } = useProfile();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setMsg('Usa al menos 8 caracteres.');
    if (pw !== pw2) return setMsg('Las dos contraseñas no coinciden.');
    if (pw.startsWith('essence-')) return setMsg('Elige una contraseña distinta a la temporal.');
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: pw });
    if (error) { setBusy(false); return setMsg('No se pudo guardar. Intenta de nuevo.'); }
    await supabase().rpc('password_changed');
    router.replace('/app');
  };

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <form className="card stack" onSubmit={submit}>
        <h2>Crea tu nueva contraseña</h2>
        <p className="muted" style={{ margin: 0 }}>
          {profile.must_change_password
            ? 'Entraste con una contraseña temporal. Elige una nueva que solo tú conozcas.'
            : 'Escribe tu nueva contraseña.'}
        </p>
        <div><label htmlFor="p1">Nueva contraseña</label><input id="p1" type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <div><label htmlFor="p2">Repítela</label><input id="p2" type="password" autoComplete="new-password" minLength={8} required value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
        {msg && <div className="msg err">{msg}</div>}
        <button className="btn rose" disabled={busy}>{busy ? 'Guardando…' : 'Guardar y entrar'}</button>
      </form>
    </main>
  );
}
