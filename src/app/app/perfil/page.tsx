'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { AVATARS } from '@/lib/types';
import { currentSubscription, disablePush, enablePush } from '@/lib/push';

export default function Perfil() {
  const router = useRouter();
  const { profile, loading, reload } = useProfile();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('nails');
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => { currentSubscription().then((s) => setPushOn(!!s)).catch(() => setPushOn(false)); }, []);
  const togglePush = async () => {
    setPushMsg(null);
    if (pushOn) { await disablePush(); setPushOn(false); return; }
    const r = await enablePush();
    if (r === 'ok') setPushOn(true); else setPushMsg(r);
  };

  useEffect(() => {
    if (profile) { setName(profile.full_name); setPhone(profile.phone ?? ''); setAvatar(profile.avatar); }
  }, [profile]);

  if (loading || !profile) return <main className="wrap"><p className="muted">Cargando…</p></main>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = phone.replace(/\D/g, '');
    if (p && p.length !== 10) return setMsg({ t: 'err', m: 'El celular debe tener 10 dígitos.' });
    const { error } = await supabase().from('profiles')
      .update({ full_name: name.trim(), phone: p || null, avatar }).eq('id', profile.id);
    setMsg(error ? { t: 'err', m: 'No se pudo guardar.' } : { t: 'ok', m: 'Listo, guardado.' });
    if (!error) reload();
  };

  const newQr = async () => {
    if (!confirm('Tu código QR anterior dejará de funcionar. ¿Continuar?')) return;
    const { error } = await supabase().rpc('regenerate_qr');
    setMsg(error ? { t: 'err', m: 'No se pudo cambiar el QR.' } : { t: 'ok', m: 'Tu QR es nuevo.' });
    reload();
  };

  const logout = async () => { await supabase().auth.signOut(); router.replace('/'); };
  const bday = new Date(profile.birthday + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });

  return (
    <main className="wrap">
      <h1 style={{ marginBottom: 14 }}>Mi perfil</h1>
      <form className="card stack" onSubmit={save}>
        <div>
          <label>Elige tu ícono</label>
          <div className="avatars">
            {Object.entries(AVATARS).map(([k, v]) => (
              <button type="button" key={k} aria-pressed={avatar === k} aria-label={k} onClick={() => setAvatar(k)}>{v}</button>
            ))}
          </div>
        </div>
        <div><label htmlFor="n">Nombre</label><input id="n" value={name} minLength={2} maxLength={80} required onChange={(e) => setName(e.target.value)} /></div>
        <div><label htmlFor="t">Celular</label><input id="t" type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><label>Cumpleaños</label><input value={bday} disabled /></div>
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        <button className="btn">Guardar cambios</button>
      </form>
      <div className="card stack">
        <div className="row between">
          <div><strong>Recordatorios</strong><div className="muted">Un día antes de tu cita y cuando toque tu retoque.</div></div>
          <button className={`btn small ${pushOn ? 'ghost' : 'rose'}`} disabled={pushOn === null} onClick={togglePush}>
            {pushOn ? 'Desactivar' : 'Activar'}
          </button>
        </div>
        {pushMsg && <div className="msg err">{pushMsg}</div>}
      </div>
      <div className="card stack">
        <button className="btn ghost" onClick={newQr}>Cambiar mi código QR</button>
        <p className="muted" style={{ margin: 0 }}>Úsalo si alguien tomó foto de tu código.</p>
      </div>
      <div className="card stack">
        <Link href="/aviso-privacidad">Aviso de privacidad</Link>
        <Link href="/terminos">Términos del programa</Link>
        <button className="btn ghost" onClick={logout}>Cerrar sesión</button>
      </div>
      <Tabs />
    </main>
  );
}
