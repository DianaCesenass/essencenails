'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { AuthShell } from '@/components/AuthShell';
import { Field, PasswordField } from '@/components/ui';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setMsg('Correo o contraseña incorrectos.');
      return;
    }
    router.replace('/app');
  };

  const wa = process.env.NEXT_PUBLIC_WHATSAPP;
  const forgotLink = wa
    ? `https://wa.me/52${wa}?text=${encodeURIComponent(`Hola, olvidé mi contraseña de la app Essence. Mi correo es ${email || '(escribe tu correo)'}.`)}`
    : null;

  return (
    <AuthShell title="Hola de nuevo" sub="Entra para ver tu saldo y tus citas.">
      <form className="stack" onSubmit={submit}>
        <Field label="Correo"><input type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <PasswordField label="Contraseña" autoComplete="current-password" value={password} onChange={setPassword} />
        {msg && <div className="msg err" role="alert">{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      {forgotLink && (
        <p className="muted center" style={{ marginTop: 20 }}>
          ¿Olvidaste tu contraseña? <a href={forgotLink} target="_blank" rel="noopener noreferrer">Pide una temporal por WhatsApp</a>
        </p>
      )}
      <p className="center" style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--line)', fontSize: 15 }}>
        ¿Primera vez? <Link href="/registro"><b>Crea tu cuenta</b></Link>
      </p>
    </AuthShell>
  );
}
