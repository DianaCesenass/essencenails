'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { BrandHeader } from '@/components/BrandHeader';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setMsg({ t: 'err', m: 'Correo o contraseña incorrectos.' });
      return;
    }
    router.replace('/app');
  };

  const wa = process.env.NEXT_PUBLIC_WHATSAPP;
  const forgotLink = wa
    ? `https://wa.me/52${wa}?text=${encodeURIComponent(`Hola, olvidé mi contraseña de la app Essence. Mi correo es ${email || '(escribe tu correo)'}.`)}`
    : null;

  return (
    <main className="wrap stack" style={{ paddingTop: 48 }}>
      <BrandHeader />
      <form className="card stack" onSubmit={submit}>
        <h2>Entrar</h2>
        <div><label htmlFor="e">Correo</label><input id="e" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="p">Contraseña</label><input id="p" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        {forgotLink && (
          <a className="btn ghost" href={forgotLink} target="_blank" rel="noopener noreferrer">Olvidé mi contraseña</a>
        )}
        <p className="muted center" style={{ margin: 0 }}>Te mandamos una contraseña temporal por WhatsApp.</p>
      </form>
      <p className="center muted">¿Nueva? <Link href="/registro">Crea tu cuenta</Link></p>
    </main>
  );
}
