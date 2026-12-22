'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AuthShell } from '@/components/AuthShell';
import { PageSkeleton, PasswordField } from '@/components/ui';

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

  if (loading || !profile) return <PageSkeleton />;

  return (
    <AuthShell title="Crea tu nueva contraseña" sub={profile.must_change_password
      ? 'Entraste con una contraseña temporal. Elige una nueva que solo tú conozcas.'
      : 'Escribe tu nueva contraseña.'}>
      <form className="stack" onSubmit={submit}>
        <PasswordField label="Nueva contraseña" hint="Mínimo 8 caracteres." autoComplete="new-password" minLength={8} value={pw} onChange={setPw} />
        <PasswordField label="Repítela" autoComplete="new-password" minLength={8} value={pw2} onChange={setPw2} />
        {msg && <div className="msg err" role="alert">{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar y entrar'}</button>
      </form>
    </AuthShell>
  );
}
