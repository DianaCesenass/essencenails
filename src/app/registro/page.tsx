'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { BrandHeader } from '@/components/BrandHeader';

export default function Registro() {
  const router = useRouter();
  const [f, setF] = useState({ full_name: '', email: '', phone: '', birthday: '', password: '', privacy: false });
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const phone = f.phone.replace(/\D/g, '');
    if (phone && phone.length !== 10) return setMsg({ t: 'err', m: 'El celular debe tener 10 dígitos.' });
    if (f.password.length < 8) return setMsg({ t: 'err', m: 'La contraseña debe tener al menos 8 caracteres.' });
    if (!f.privacy) return setMsg({ t: 'err', m: 'Necesitas aceptar el aviso de privacidad.' });

    setBusy(true);
    const { data, error } = await supabase().auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        emailRedirectTo: `${location.origin}/app`,
        data: { full_name: f.full_name.trim(), phone, birthday: f.birthday, privacy_accepted: true },
      },
    });
    setBusy(false);
    if (error) {
      setMsg({ t: 'err', m: error.message.includes('already') ? 'Ese correo ya tiene cuenta.' : 'No se pudo crear la cuenta. Revisa tus datos.' });
      return;
    }
    if (data.session) { router.replace('/app'); return; }   // sin confirmación por correo: entra directo
    setDone(true);
  };

  if (done) {
    return (
      <main className="wrap stack" style={{ paddingTop: 48 }}>
        <div className="card stack center">
          <div><span className="swatch lg lv1" /></div>
          <h2>Revisa tu correo</h2>
          <p className="muted">Te mandamos un enlace para confirmar tu cuenta. Al abrirlo entrarás a tu tarjeta Essence.</p>
          <Link className="btn ghost" href="/login">Ir a entrar</Link>
        </div>
      </main>
    );
  }

  const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() - 13)).toISOString().slice(0, 10);

  return (
    <main className="wrap stack" style={{ paddingTop: 32 }}>
      <BrandHeader />
      <form className="card stack" onSubmit={submit}>
        <h2>Crea tu cuenta</h2>
        <div><label htmlFor="n">Nombre</label><input id="n" required minLength={2} maxLength={80} autoComplete="name" value={f.full_name} onChange={set('full_name')} /></div>
        <div><label htmlFor="e">Correo</label><input id="e" type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></div>
        <div><label htmlFor="t">Celular (opcional)</label><input id="t" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10 dígitos" value={f.phone} onChange={set('phone')} /></div>
        <div>
          <label htmlFor="b">Fecha de nacimiento</label>
          <input id="b" type="date" required min="1920-01-01" max={maxDate} value={f.birthday} onChange={set('birthday')} />
          <p className="muted" style={{ margin: '6px 0 0' }}>Para consentirte en tu cumpleaños. No se puede cambiar después.</p>
        </div>
        <div><label htmlFor="p">Contraseña</label><input id="p" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} /></div>
        <label className="row" style={{ fontWeight: 400, alignItems: 'flex-start' }}>
          <input type="checkbox" style={{ width: 20, height: 20, marginTop: 2 }} checked={f.privacy} onChange={set('privacy')} />
          <span>Acepto el <Link href="/aviso-privacidad" target="_blank">aviso de privacidad</Link> y los <Link href="/terminos" target="_blank">términos del programa</Link>.</span>
        </label>
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        <button className="btn rose" disabled={busy}>{busy ? 'Creando…' : 'Crear cuenta'}</button>
      </form>
      <p className="center muted">¿Ya tienes cuenta? <Link href="/login">Entra</Link></p>
    </main>
  );
}
