'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { AuthShell } from '@/components/AuthShell';
import { Field, PasswordField } from '@/components/ui';

export default function Registro() {
  const router = useRouter();
  const [f, setF] = useState({ full_name: '', email: '', phone: '', birthday: '', password: '', privacy: false });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const phone = f.phone.replace(/\D/g, '');
    if (phone && phone.length !== 10) return setMsg('El celular debe tener 10 dígitos.');
    if (f.password.length < 8) return setMsg('La contraseña debe tener al menos 8 caracteres.');
    if (!f.privacy) return setMsg('Necesitas aceptar el aviso de privacidad.');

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
      setMsg(error.message.includes('already') ? 'Ese correo ya tiene cuenta.' : 'No se pudo crear la cuenta. Revisa tus datos.');
      return;
    }
    if (data.session) { router.replace('/app/agendar?nueva=1'); return; }   // sin confirmación por correo: entra directo
    setDone(true);
  };

  if (done) {
    return (
      <AuthShell title="Revisa tu correo" sub="Te mandé un enlace para confirmar tu cuenta. Al abrirlo entras a tu tarjeta Essence.">
        <Link className="btn" href="/login" style={{ marginTop: 24 }}>Ir a entrar</Link>
      </AuthShell>
    );
  }

  const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() - 13)).toISOString().slice(0, 10);

  return (
    <AuthShell title="Tu primera cita" sub={<>Crea tu cuenta y elige día y hora. ¿Ya tienes una? <Link href="/login">Entra aquí</Link></>}>
      <form className="stack" onSubmit={submit} style={{ gap: 32 }}>
        <fieldset className="stack">
          <legend>Sobre ti</legend>
          <Field label="Nombre completo"><input required minLength={2} maxLength={80} autoComplete="name" value={f.full_name} onChange={set('full_name')} /></Field>
          <Field label="Fecha de nacimiento" hint="Para tu regalo de cumpleaños. Después no se puede cambiar.">
            <input type="date" required min="1920-01-01" max={maxDate} value={f.birthday} onChange={set('birthday')} />
          </Field>
          <Field label="Celular (opcional)" hint="10 dígitos, para confirmarte por WhatsApp.">
            <input type="tel" inputMode="numeric" autoComplete="tel-national" value={f.phone} onChange={set('phone')} />
          </Field>
        </fieldset>
        <fieldset className="stack">
          <legend>Para entrar</legend>
          <Field label="Correo"><input type="email" inputMode="email" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
          <PasswordField label="Contraseña" hint="Mínimo 8 caracteres." autoComplete="new-password" minLength={8} value={f.password} onChange={(password) => setF({ ...f, password })} />
        </fieldset>
        <div className="stack">
          <label className="check-row">
            <input type="checkbox" checked={f.privacy} onChange={set('privacy')} />
            <span>Acepto el <Link href="/aviso-privacidad" target="_blank">aviso de privacidad</Link> y los <Link href="/terminos" target="_blank">términos del programa</Link>.</span>
          </label>
          {msg && <div className="msg err" role="alert">{msg}</div>}
          <button className="btn" disabled={busy}>{busy ? 'Creando…' : 'Crear cuenta y agendar'}</button>
        </div>
      </form>
    </AuthShell>
  );
}
